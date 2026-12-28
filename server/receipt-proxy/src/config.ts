export type ProviderName = 'demo' | 'anthropic' | 'openai';

export interface ProxyConfig {
  provider: ProviderName;
  model: string | undefined;
  anthropicApiKey: string | undefined;
  openaiApiKey: string | undefined;
  accessToken: string;
  host: string;
  port: number;
  allowedOrigins: string[];
  maxBodyBytes: number;
  maxPerMinute: number;
  maxPerDay: number;
}

function limit(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const value = Number(env[name]?.trim() || fallback);
  if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a whole number above 0`);
  return value;
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): ProxyConfig {
  const provider = (env.RECEIPT_PROVIDER ?? 'demo').trim() as ProviderName;
  if (!['demo', 'anthropic', 'openai'].includes(provider)) {
    throw new Error(`RECEIPT_PROVIDER must be demo, anthropic or openai, got "${provider}"`);
  }
  if (provider === 'anthropic' && !env.ANTHROPIC_API_KEY) throw new Error('RECEIPT_PROVIDER=anthropic needs ANTHROPIC_API_KEY');
  if (provider === 'openai' && !env.OPENAI_API_KEY) throw new Error('RECEIPT_PROVIDER=openai needs OPENAI_API_KEY');
  const accessToken = env.PROXY_ACCESS_TOKEN?.trim() ?? '';
  if (provider !== 'demo' && !accessToken) throw new Error(`RECEIPT_PROVIDER=${provider} needs PROXY_ACCESS_TOKEN`);

  return {
    provider,
    model: env.LLM_MODEL?.trim() || undefined,
    anthropicApiKey: env.ANTHROPIC_API_KEY,
    openaiApiKey: env.OPENAI_API_KEY,
    accessToken,
    host: env.PROXY_HOST?.trim() || '127.0.0.1',
    port: Number(env.PROXY_PORT ?? 8787),
    allowedOrigins: (env.PROXY_ALLOWED_ORIGINS ?? 'http://localhost:8083,http://127.0.0.1:8083')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    // A phone photo at the picker's 0.6 quality is 1-3 MB; base64 adds a third.
    maxBodyBytes: Number(env.PROXY_MAX_BODY_BYTES ?? 8 * 1024 * 1024),
    maxPerMinute: limit(env, 'PROXY_MAX_PER_MINUTE', 10),
    maxPerDay: limit(env, 'PROXY_MAX_PER_DAY', 200),
  };
}
