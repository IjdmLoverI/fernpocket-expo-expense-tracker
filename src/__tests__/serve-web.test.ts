import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Runs scripts/serve-web.mjs against a temporary folder, next to a sibling folder it must not serve. */
const PORT = 18000 + Math.floor(Math.random() * 1000);
let server: ChildProcess;
let base: string;

/** Raw request: fetch() would clean up the paths these tests need to send as they are. */
function send(method: string, path: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port: PORT, method, path }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

beforeAll(async () => {
  base = mkdtempSync(join(tmpdir(), 'serve-web-'));
  mkdirSync(join(base, 'dist'));
  mkdirSync(join(base, 'dist-evil'));
  writeFileSync(join(base, 'dist', 'index.html'), '<div id="root"></div>');
  writeFileSync(join(base, 'dist-evil', 'secret.txt'), 'SECRET');
  server = spawn(process.execPath, ['scripts/serve-web.mjs', join(base, 'dist')], { env: { ...process.env, PORT: String(PORT) } });
  await new Promise<void>((resolve, reject) => {
    server.stdout?.on('data', (chunk) => String(chunk).includes('Fernpocket web build') && resolve());
    server.on('error', reject);
    server.on('exit', (code) => reject(new Error(`server exited with ${code}`)));
  });
});

afterAll(() => {
  server.removeAllListeners('exit');
  server.kill();
  rmSync(base, { recursive: true, force: true });
});

describe('scripts/serve-web.mjs', () => {
  it('answers 400 to a bad percent escape instead of crashing, and keeps serving', async () => {
    expect((await send('GET', '/%E0%A4%A')).status).toBe(400);
    expect((await send('GET', '/healthz')).status).toBe(200);
  });

  it('refuses a sibling folder whose name starts with the served folder name', async () => {
    const res = await send('GET', '/..%2Fdist-evil%2Fsecret.txt');
    expect(res.status).toBe(403);
    expect(res.body).not.toContain('SECRET');
  });

  it('accepts only GET and HEAD', async () => {
    expect((await send('POST', '/')).status).toBe(405);
    expect((await send('DELETE', '/')).status).toBe(405);
    expect((await send('GET', '/')).status).toBe(200);
    expect((await send('HEAD', '/')).status).toBe(200);
  });
});
