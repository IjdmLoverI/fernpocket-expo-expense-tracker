# Hosting the public demo

The web demo is a static export served by a small Node process. It has no database, no
accounts and no API keys.

## Run it

```bash
docker compose up -d --build
```

- Address: `http://localhost:8083` (set `FERNPOCKET_PORT` to use another host port).
- Health check: `GET /healthz` returns `ok`. The container also reports it to Docker.
- Memory: the container is capped at 256 MB; it idled at 14.75 MiB when measured in CI. The image is 345 MB.
- Put it behind HTTPS (Caddy, Nginx or a platform proxy). Browsers only give the page
  cross-origin isolation, which SQLite in WebAssembly needs, on HTTPS or `localhost`.
  The server already sends the `COOP`/`COEP` headers; the proxy must keep them.

## Why it is safe for strangers

- All data lives in each visitor's own browser (SQLite in WebAssembly). The server stores
  nothing, so there is nothing to reset and no personal data to keep.
- The server accepts only `GET` and `HEAD`, serves files from one folder and cannot be
  made to write anything. It runs as a non-root user with a read-only file system.
- No provider key is built in. Receipt scanning uses the offline demo parser, so the demo
  cannot run up an API bill. Cloud sync is off.

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `FERNPOCKET_PORT` | `8083` | Host port in `docker-compose.yml` |
| `PORT` | `8083` | Port inside the container |
| `HOST` | `0.0.0.0` (image) | Bind address of the server |

The image is built without any `EXPO_PUBLIC_*` value. To use the real receipt proxy or
Supabase sync, put them in `.env` and build the web export yourself (`npm run build:web`);
they are compiled into the bundle. See `docs/receipts.md` and `docs/sync.md`.
