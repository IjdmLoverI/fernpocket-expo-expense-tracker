import type { IncomingMessage, ServerResponse } from 'node:http';
import { timingSafeEqual } from 'node:crypto';
import { extractRequestSchema } from './schema.ts';
import { ProviderError, type ReceiptProvider } from './providers/types.ts';

export interface AppOptions {
  provider: ReceiptProvider;
  /** Shared token the app sends as a bearer token. Empty disables the check (demo provider only). */
  accessToken: string;
  allowedOrigins: readonly string[];
  maxBodyBytes: number;
  /** Extract requests from one address per minute, counted before the token check. */
  maxPerMinute: number;
  /** Provider calls per UTC day, all clients together. */
  maxPerDay: number;
  now?: () => number;
  log?: (message: string) => void;
}

class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function readBody(req: IncomingMessage, limit: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        reject(new HttpError(413, 'Image is too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function tokenMatches(header: string | undefined, expected: string): boolean {
  const given = Buffer.from(header?.replace(/^Bearer\s+/i, '') ?? '');
  const wanted = Buffer.from(expected);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** Counts per key in fixed windows; all counters are dropped when a new window starts. */
function createLimiter(max: number, windowMs: number, now: () => number) {
  const counts = new Map<string, number>();
  let current = 0;
  return function take(key: string): boolean {
    const window = Math.floor(now() / windowMs);
    if (window !== current) {
      counts.clear();
      current = window;
    }
    const used = counts.get(key) ?? 0;
    if (used >= max) return false;
    counts.set(key, used + 1);
    return true;
  };
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

export function createHandler(options: AppOptions) {
  const { provider, accessToken, allowedOrigins, maxBodyBytes, maxPerMinute, maxPerDay, now = Date.now, log = () => undefined } = options;
  const takeMinute = createLimiter(maxPerMinute, 60_000, now);
  const takeDay = createLimiter(maxPerDay, 86_400_000, now);

  return async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const origin = req.headers.origin;
    if (origin && (allowedOrigins.includes('*') || allowedOrigins.includes(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    }

    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      if (req.method === 'OPTIONS') {
        res.writeHead(204).end();
        return;
      }
      if (req.method === 'GET' && url.pathname === '/health') {
        send(res, 200, { ok: true, provider: provider.name });
        return;
      }
      if (url.pathname !== '/v1/receipts/extract') throw new HttpError(404, 'Not found');
      if (req.method !== 'POST') throw new HttpError(405, 'Use POST');
      if (!takeMinute(req.socket.remoteAddress ?? '')) throw new HttpError(429, 'Too many requests, try again in a minute');
      if (accessToken && !tokenMatches(req.headers.authorization, accessToken)) throw new HttpError(401, 'Missing or wrong access token');

      let json: unknown;
      try {
        json = JSON.parse(await readBody(req, maxBodyBytes));
      } catch (error) {
        if (error instanceof HttpError) throw error;
        throw new HttpError(400, 'Body must be JSON');
      }
      const parsed = extractRequestSchema.safeParse(json);
      if (!parsed.success) throw new HttpError(400, parsed.error.issues.map((issue) => issue.message).join('; '));
      if (!takeDay('all')) throw new HttpError(429, 'The daily limit of receipts is used up');

      const started = Date.now();
      const receipt = await provider.extract(parsed.data);
      log(`extracted with ${provider.name} in ${Date.now() - started} ms`);
      send(res, 200, receipt);
    } catch (error) {
      if (error instanceof HttpError) {
        send(res, error.status, { error: error.message });
      } else if (error instanceof ProviderError) {
        log(`provider error: ${error.message}`);
        send(res, error.status, { error: error.message, retryable: error.retryable });
      } else {
        log(`unexpected error: ${error instanceof Error ? error.stack : String(error)}`);
        send(res, 500, { error: 'Internal error' });
      }
    }
  };
}
