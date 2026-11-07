import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import Anthropic from '@anthropic-ai/sdk';
import { createAnthropicProvider, DEFAULT_ANTHROPIC_MODEL } from '../src/providers/anthropic.ts';
import { createDemoProvider } from '../src/providers/demo.ts';
import { createOpenAIProvider, DEFAULT_OPENAI_MODEL } from '../src/providers/openai.ts';
import { ProviderError } from '../src/providers/types.ts';
import { normalizeReceipt, type ModelReceipt } from '../src/schema.ts';

const request = { image: 'aGVsbG8gcmVjZWlwdCBpbWFnZQ==', mimeType: 'image/jpeg' as const, currencyHint: 'UAH' as const };

const receipt: ModelReceipt = {
  merchant: ' Brightbean Coffee ',
  date: '2026-11-02',
  total: '9.34',
  currency: 'USD',
  items: [
    { name: 'Flat white', amount: '4.75' },
    { name: 'Almond croissant', amount: '$3.90' },
    { name: '', amount: '1.00' },
  ],
  categoryHint: 'dining',
  confidence: 0.93,
};

/** Stands in for the SDK client: records the request and returns a canned parsed message. */
function fakeAnthropic(result: Record<string, unknown> | Error) {
  const calls: unknown[] = [];
  const client = {
    beta: {
      messages: {
        parse: async (params: unknown) => {
          calls.push(params);
          if (result instanceof Error) throw result;
          return result;
        },
      },
    },
  };
  return { client: client as unknown as { beta: Pick<Anthropic['beta'], 'messages'> }, calls };
}

describe('anthropic provider', () => {
  it('sends the image with a structured output format and normalises the answer', async () => {
    const { client, calls } = fakeAnthropic({ stop_reason: 'end_turn', parsed_output: receipt, content: [] });
    const result = await createAnthropicProvider({ client }).extract(request);

    assert.deepEqual(result, {
      merchant: 'Brightbean Coffee',
      date: '2026-11-02',
      total: '9.34',
      currency: 'USD',
      items: [
        { name: 'Flat white', amount: '4.75' },
        { name: 'Almond croissant', amount: '3.90' },
      ],
      categoryHint: 'dining',
      confidence: 0.93,
      provider: 'anthropic',
    });

    const params = calls[0] as {
      model: string;
      betas: string[];
      fallbacks: unknown;
      output_config: { format: { type: string } };
      messages: { content: { type: string; source?: { media_type: string; data: string } }[] }[];
    };
    assert.equal(params.model, DEFAULT_ANTHROPIC_MODEL);
    assert.deepEqual(params.betas, ['server-side-fallback-2026-07-01']);
    assert.equal(params.fallbacks, 'default');
    assert.equal(params.output_config.format.type, 'json_schema');
    const [image, text] = params.messages[0].content;
    assert.equal(image.type, 'image');
    assert.equal(image.source?.media_type, 'image/jpeg');
    assert.equal(image.source?.data, request.image);
    assert.equal(text.type, 'text');
  });

  it('honours LLM_MODEL through the model option', async () => {
    const { client, calls } = fakeAnthropic({ stop_reason: 'end_turn', parsed_output: receipt, content: [] });
    await createAnthropicProvider({ client, model: 'claude-haiku-5-5' }).extract(request);
    assert.equal((calls[0] as { model: string }).model, 'claude-haiku-5-5');
  });

  it('turns refusals, truncation and empty parses into provider errors', async () => {
    for (const [result, status] of [
      [{ stop_reason: 'refusal', parsed_output: null, content: [] }, 422],
      [{ stop_reason: 'max_tokens', parsed_output: null, content: [] }, 422],
      [{ stop_reason: 'end_turn', parsed_output: null, content: [] }, 502],
    ] as const) {
      const { client } = fakeAnthropic(result);
      await assert.rejects(createAnthropicProvider({ client }).extract(request), (error: unknown) => error instanceof ProviderError && error.status === status);
    }
  });

  it('maps SDK errors to retryable or permanent failures', async () => {
    const rateLimited = new Anthropic.RateLimitError(429, { type: 'error', error: { type: 'rate_limit_error', message: 'slow down' } }, 'slow down', new Headers());
    const { client } = fakeAnthropic(rateLimited);
    await assert.rejects(createAnthropicProvider({ client }).extract(request), (error: unknown) => error instanceof ProviderError && error.status === 503 && error.retryable);
  });
});

describe('openai provider', () => {
  it('sends a data URL and reads the parsed message', async () => {
    const calls: unknown[] = [];
    const client = {
      chat: {
        completions: {
          parse: async (params: unknown) => {
            calls.push(params);
            return { choices: [{ message: { parsed: receipt, refusal: null } }] };
          },
        },
      },
    };
    const result = await createOpenAIProvider({ client: client as never }).extract(request);
    assert.equal(result.provider, 'openai');
    assert.equal(result.total, '9.34');

    const params = calls[0] as { model: string; response_format: { type: string }; messages: { content: unknown }[] };
    assert.equal(params.model, DEFAULT_OPENAI_MODEL);
    assert.equal(params.response_format.type, 'json_schema');
    const content = params.messages[1].content as { type: string; image_url?: { url: string } }[];
    assert.equal(content[0].image_url?.url, `data:image/jpeg;base64,${request.image}`);
  });

  it('reports refusals', async () => {
    const client = { chat: { completions: { parse: async () => ({ choices: [{ message: { parsed: null, refusal: 'no' } }] }) } } };
    await assert.rejects(createOpenAIProvider({ client: client as never }).extract(request), ProviderError);
  });
});

describe('demo provider', () => {
  it('is deterministic for the same image and labelled demo', async () => {
    const provider = createDemoProvider(() => new Date('2026-11-07T12:00:00Z'));
    const first = await provider.extract(request);
    assert.deepEqual(await provider.extract(request), first);
    assert.equal(first.provider, 'demo');
    assert.equal(first.date, '2026-11-07');
    assert.equal(first.currency, 'UAH');
  });
});

describe('normalizeReceipt', () => {
  it('drops malformed dates and amounts and clamps confidence', () => {
    const result = normalizeReceipt({ ...receipt, date: '02/11/2026', total: 'about ten', confidence: 7 }, 'x');
    assert.equal(result.date, null);
    assert.equal(result.total, null);
    assert.equal(result.confidence, 1);
  });
});
