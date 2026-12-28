import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { createHandler, type AppOptions } from '../src/app.ts';
import { readConfig } from '../src/config.ts';
import { createDemoProvider } from '../src/providers/demo.ts';
import { ProviderError, type ReceiptProvider } from '../src/providers/types.ts';

const image = Buffer.from('a demo receipt image, not really a jpeg').toString('base64');

async function start(provider: ReceiptProvider, accessToken = 'secret', limits: Partial<AppOptions> = {}) {
  const handler = createHandler({
    provider,
    accessToken,
    allowedOrigins: ['http://127.0.0.1:8083'],
    maxBodyBytes: 4096,
    maxPerMinute: 100,
    maxPerDay: 100,
    ...limits,
  });
  const server = createServer((req, res) => void handler(req, res));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${port}` };
}

describe('receipt proxy HTTP API', () => {
  let server: Server;
  let url: string;

  before(async () => {
    ({ server, url } = await start(createDemoProvider(() => new Date('2026-11-07T00:00:00Z'))));
  });
  after(() => server.close());

  const post = (body: unknown, headers: Record<string, string> = { Authorization: 'Bearer secret' }) =>
    fetch(`${url}/v1/receipts/extract`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

  it('reports health without a token', async () => {
    const response = await fetch(`${url}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, provider: 'demo' });
  });

  it('extracts a receipt for an authorised client', async () => {
    const response = await post({ image, mimeType: 'image/jpeg', currencyHint: 'EUR' });
    assert.equal(response.status, 200);
    const body = (await response.json()) as { provider: string; currency: string; date: string };
    assert.equal(body.provider, 'demo');
    assert.equal(body.currency, 'EUR');
    assert.equal(body.date, '2026-11-07');
  });

  it('rejects a missing or wrong token', async () => {
    assert.equal((await post({ image, mimeType: 'image/jpeg' }, {})).status, 401);
    assert.equal((await post({ image, mimeType: 'image/jpeg' }, { Authorization: 'Bearer nope' })).status, 401);
  });

  it('validates the body and its size', async () => {
    assert.equal((await post({ image: 'short', mimeType: 'image/jpeg' })).status, 400);
    assert.equal((await post({ image, mimeType: 'application/pdf' })).status, 400);
    const huge = await post({ image: 'A'.repeat(10_000), mimeType: 'image/png' }).catch(() => null);
    assert.ok(huge === null || huge.status === 413);
  });

  it('answers CORS preflight for allowed origins only', async () => {
    const allowed = await fetch(`${url}/v1/receipts/extract`, { method: 'OPTIONS', headers: { Origin: 'http://127.0.0.1:8083' } });
    assert.equal(allowed.status, 204);
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://127.0.0.1:8083');
    const denied = await fetch(`${url}/v1/receipts/extract`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
    assert.equal(denied.headers.get('access-control-allow-origin'), null);
  });

  it('returns 404 and 405 for unknown routes and methods', async () => {
    assert.equal((await fetch(`${url}/nope`)).status, 404);
    assert.equal((await fetch(`${url}/v1/receipts/extract`)).status, 405);
  });
});

describe('provider failures', () => {
  it('passes provider status codes through', async () => {
    const failing: ReceiptProvider = {
      name: 'failing',
      extract: async () => {
        throw new ProviderError('The model is rate limited, try again shortly', 503, true);
      },
    };
    const { server, url } = await start(failing, '');
    const response = await fetch(`${url}/v1/receipts/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image, mimeType: 'image/png' }),
    });
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: 'The model is rate limited, try again shortly', retryable: true });
    server.close();
  });
});

describe('limits', () => {
  const extract = (url: string, token = 'secret') =>
    fetch(`${url}/v1/receipts/extract`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ image, mimeType: 'image/png' }),
    }).then((response) => response.status);

  it('limits one address per minute, wrong tokens included', async () => {
    let time = Date.UTC(2026, 10, 7);
    const { server, url } = await start(createDemoProvider(), 'secret', { maxPerMinute: 2, now: () => time });
    assert.equal(await extract(url, 'nope'), 401);
    assert.equal(await extract(url), 200);
    assert.equal(await extract(url), 429);
    time += 60_000;
    assert.equal(await extract(url), 200);
    server.close();
  });

  it('stops calling the provider when the day is used up', async () => {
    let time = Date.UTC(2026, 10, 7);
    const { server, url } = await start(createDemoProvider(), 'secret', { maxPerDay: 1, now: () => time });
    assert.equal(await extract(url, 'nope'), 401);
    assert.equal(await extract(url), 200);
    assert.equal(await extract(url), 429);
    time += 86_400_000;
    assert.equal(await extract(url), 200);
    server.close();
  });
});

describe('config', () => {
  it('defaults to the demo provider and requires keys for real ones', () => {
    assert.equal(readConfig({}).provider, 'demo');
    assert.throws(() => readConfig({ RECEIPT_PROVIDER: 'anthropic' }), /ANTHROPIC_API_KEY/);
    assert.throws(() => readConfig({ RECEIPT_PROVIDER: 'openai' }), /OPENAI_API_KEY/);
    assert.throws(() => readConfig({ RECEIPT_PROVIDER: 'other' }), /RECEIPT_PROVIDER/);
    const config = readConfig({ RECEIPT_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'test-key', PROXY_ACCESS_TOKEN: 'secret', LLM_MODEL: 'claude-haiku-5-5' });
    assert.equal(config.model, 'claude-haiku-5-5');
  });

  it('refuses a paid provider without an access token', () => {
    assert.throws(() => readConfig({ RECEIPT_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'test-key' }), /PROXY_ACCESS_TOKEN/);
    assert.throws(() => readConfig({ RECEIPT_PROVIDER: 'openai', OPENAI_API_KEY: 'test-key', PROXY_ACCESS_TOKEN: ' ' }), /PROXY_ACCESS_TOKEN/);
  });

  it('listens on this machine only unless told otherwise', () => {
    assert.equal(readConfig({}).host, '127.0.0.1');
    assert.equal(readConfig({ PROXY_HOST: '0.0.0.0' }).host, '0.0.0.0');
  });

  it('rejects limits that would switch the check off', () => {
    assert.throws(() => readConfig({ PROXY_MAX_PER_DAY: 'many' }), /PROXY_MAX_PER_DAY/);
    assert.throws(() => readConfig({ PROXY_MAX_PER_MINUTE: '0' }), /PROXY_MAX_PER_MINUTE/);
  });
});
