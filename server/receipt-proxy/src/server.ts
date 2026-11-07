import { createServer } from 'node:http';
import { createHandler } from './app.ts';
import { readConfig } from './config.ts';
import { createProvider } from './providers/index.ts';

const config = readConfig();
const provider = createProvider(config);
const handler = createHandler({
  provider,
  accessToken: config.accessToken,
  allowedOrigins: config.allowedOrigins,
  maxBodyBytes: config.maxBodyBytes,
  log: (message) => console.log(`[receipt-proxy] ${message}`),
});

createServer((req, res) => void handler(req, res)).listen(config.port, () => {
  console.log(`[receipt-proxy] ${provider.name} provider listening on http://localhost:${config.port}`);
  if (!config.accessToken) console.log('[receipt-proxy] PROXY_ACCESS_TOKEN is empty: any client can call this server. Set it outside local development.');
});
