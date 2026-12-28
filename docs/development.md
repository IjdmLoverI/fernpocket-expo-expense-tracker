# Development

## Run without Docker

Requirements: Node 22.18+ (24 recommended).

```bash
npm ci
npm start            # Metro on :8082, then press i / a, or scan the QR code with a dev build
npm run web          # dev server in the browser on :8083
```

Static web build, as used by the e2e tests:

```bash
npm run build:web    # expo export -> dist/
npm run serve:web    # http://127.0.0.1:8083 with the COOP/COEP headers web SQLite needs
```

Receipt proxy (optional):

```bash
cd server/receipt-proxy
npm ci
npm start                                   # demo provider on :8787
RECEIPT_PROVIDER=anthropic ANTHROPIC_API_KEY=... PROXY_ACCESS_TOKEN=... npm start
```

Then set `EXPO_PUBLIC_RECEIPT_API_URL=http://localhost:8787` (and `EXPO_PUBLIC_RECEIPT_API_TOKEN`
if you set a token) in `.env` and restart Metro. The proxy listens on this machine only; for a
phone start it with `PROXY_HOST=0.0.0.0` and use `http://<your-LAN-IP>:8787`.

### Native builds

`eas.json` has `development` (dev client, internal, iOS simulator), `preview` (internal APK)
and `production` (store bundle, auto-incremented versions) profiles:

```bash
npx eas-cli build --profile preview --platform android
```

That needs an Expo account and, for iOS, an Apple developer account. A local Android APK
needs `npx expo prebuild` plus the Android SDK 37, NDK 27 and Gradle 9 that React Native 0.88
asks for; see [docs/builds.md](docs/builds.md).

## Demo mode and real providers

Everything works with no keys at all:

| Area | Demo / default | Real provider |
| --- | --- | --- |
| Receipt extraction | Offline parser for the three bundled sample receipts; other photos are attached for manual entry | `EXPO_PUBLIC_RECEIPT_API_URL` → `server/receipt-proxy` with `RECEIPT_PROVIDER=anthropic` or `openai` |
| Cloud sync | Off, data stays on the device | `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY`, plus a sign-in screen that is not included |
| Notifications | Local only, no push server | (nothing else needed) |

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_RECEIPT_API_URL` | app | Base URL of the receipt service; empty = demo parser |
| `EXPO_PUBLIC_RECEIPT_API_TOKEN` | app | Token for the proxy; readable in the app bundle, so not a secret |
| `EXPO_PUBLIC_SUPABASE_URL` | app | Supabase project URL; empty = sync off |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | app | Supabase anon key (public; row level security protects data) |
| `RECEIPT_PROVIDER` | proxy | `demo`, `anthropic` or `openai` |
| `ANTHROPIC_API_KEY` | proxy | Anthropic key for Claude vision |
| `OPENAI_API_KEY` | proxy | OpenAI key |
| `LLM_MODEL` | proxy | Model override; defaults `claude-opus-5-5` / `gpt-5-mini` |
| `PROXY_ACCESS_TOKEN` | proxy | Bearer token the app must send; required for `anthropic` and `openai` |
| `PROXY_HOST` | proxy | Default `127.0.0.1` |
| `PROXY_PORT` | proxy | Default 8787 |
| `PROXY_MAX_PER_MINUTE` | proxy | Requests per minute from one address, default 10 |
| `PROXY_MAX_PER_DAY` | proxy | Receipts per day in total, default 200 |
| `PROXY_ALLOWED_ORIGINS` | proxy | CORS allow-list for the web build |

`EXPO_PUBLIC_*` values are compiled into the app, so provider keys only ever go to the proxy.
The Anthropic provider uses structured output, so the answer always matches the receipt
schema, and opts into server-side refusal fallbacks (`fallbacks: "default"`). For
high-volume scanning, `LLM_MODEL=claude-haiku-5-5` is a faster, much cheaper option than the
default Opus model.
