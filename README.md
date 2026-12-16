# Fernpocket

Offline-first personal expense tracker for **iOS, Android and the web**, built with Expo SDK 58,
Expo Router and SQLite. Wallets in several currencies, a calculator-style amount keypad,
receipt scanning that prefills the form, monthly budgets with alerts, charts, recurring
payments, CSV export, biometric lock, English and Ukrainian, light and dark themes.

> Portfolio demo. "Fernpocket" is a made-up brand; every shop, person and amount in the demo
> data and sample receipts is fictional.

| Dashboard | Add expense | Receipt scan result |
| --- | --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Add expense](docs/screenshots/add-expense.png) | ![Receipt result](docs/screenshots/receipt-result.png) |

| Budgets | Charts | Dark mode |
| --- | --- | --- |
| ![Budgets](docs/screenshots/budgets.png) | ![Insights](docs/screenshots/insights.png) | ![Dark mode](docs/screenshots/dark-dashboard.png) |

More in [docs/screenshots](docs/screenshots): onboarding, activity, receipt scan, dark budgets
and insights. They are taken by Playwright from the web export at a 390 × 844 phone viewport
(`npm run screenshots`).

## Features

- **Onboarding**: three illustrated slides, then language, main currency and the first wallet,
  or a one-tap demo ledger (three months of history, budgets and recurring payments).
- **Wallets with currencies**: UAH, USD, EUR, GBP, PLN, CZK, CHF, CAD, JPY, KWD. Balances are
  per wallet; the dashboard totals the main currency and lists the others. No made-up FX rates.
- **Add expense or income**: amount keypad that respects each currency's decimals, category
  chips, wallet, date (Today / Yesterday / calendar), note, receipt photo.
- **Receipt capture**: camera or photo library through `expo-image-picker`, then an
  extraction adapter fills the form. Demo mode parses the bundled sample receipts offline;
  the REST adapter calls `server/receipt-proxy`, which uses Claude (default) or OpenAI vision.
  See [docs/receipts.md](docs/receipts.md).
- **Categories with icons and colours**, editable, separate for expenses and income.
- **Monthly budgets**: overall or per category, per currency; animated progress bars with the
  alert threshold marked, money left, a daily allowance and the projected month-end spend.
  Crossing the threshold or the limit fires a local notification and an in-app banner, once
  per level per month.
- **Charts** (react-native-gifted-charts, SVG): spending by category as a donut with a legend,
  and income against expenses for the last six months.
- **Everyday tools**: search across notes, shops, categories and amounts (Cyrillic-aware);
  filters by type, wallet, categories and month; swipe to delete with undo; recurring rules
  (daily, weekly, monthly, yearly, every *n*); CSV export through the share sheet (a download
  on the web).
- **Biometric app lock** with `expo-local-authentication` (Face ID, fingerprint or device
  passcode), re-locking after 30 s in the background. Hidden on the web.
- **Local notifications** for budget alerts and an optional daily reminder.
- **Optional cloud sync** to Supabase over its REST API, off by default. See
  [docs/sync.md](docs/sync.md).
- **Accessibility**: roles, labels and states on every control, 44/48 pt touch targets,
  Dynamic Type, WCAG AA colours, axe checks in the e2e suite.
- **Web**: the same app runs in the browser (SQLite in WebAssembly) for demos.

## Architecture

```mermaid
flowchart LR
  UI["Expo Router screens<br/>react-hook-form + zod"] --> Q["TanStack Query<br/>(ledger cache)"]
  UI --> Z["Zustand<br/>settings · toasts · scan hand-off"]
  Q --> R["Repositories"]
  Z -->|persist| R
  R --> D["Domain: money · budgets · recurrence · CSV<br/>(pure TypeScript)"]
  R --> S[("SQLite<br/>expo-sqlite / node:sqlite in tests")]
  UI --> A["Adapters"]
  A --> X["Receipt extractor<br/>demo | REST"]
  A --> Y["Sync<br/>offline | Supabase"]
  A --> N["Notifications · biometric lock"]
  X -.->|optional| P["server/receipt-proxy<br/>Claude | OpenAI | demo"]
  Y -.->|optional| SB["Supabase"]
```

- Money is always an **integer number of minor units**; conversions go through string
  arithmetic with ISO 4217 exponents and half-away-from-zero rounding.
- SQL migrations are an append-only list tracked with `PRAGMA user_version`; every row has
  `updated_at` and a `deleted_at` tombstone.
- Interactions use Reanimated (press feedback, progress bars, scan animation, toasts) and
  Gesture Handler (swipe to delete).
- More in [docs/architecture.md](docs/architecture.md).

```
src/
  app/            Expo Router routes: (tabs), onboarding, transaction, receipt, budget, wallets, ...
  components/     Design system: text, buttons, inputs, keypad, progress bar, sheets, toasts
  domain/         Pure logic: money, dates, budgets, recurrence, CSV, keypad
  db/             Driver interface, migrations, repositories, seed and demo data
  features/       Receipts, budgets, transactions, sync, notifications, lock, export, onboarding
  i18n/           English and Ukrainian strings (typed: a missing key fails the typecheck)
  state/          TanStack Query hooks, Zustand stores, service container
  theme/          Light and dark palettes, spacing, type scale
server/receipt-proxy/   Node service that keeps LLM keys off the phone
e2e/              Playwright specs against the web export
```

## Run locally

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
RECEIPT_PROVIDER=anthropic ANTHROPIC_API_KEY=... npm start
```

Then set `EXPO_PUBLIC_RECEIPT_API_URL=http://<your-LAN-IP>:8787` in `.env` and restart Metro.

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
| Cloud sync | Off, data stays on the device | `EXPO_PUBLIC_SUPABASE_URL` + `EXPO_PUBLIC_SUPABASE_ANON_KEY` |
| Notifications | Local only, no push server | (nothing else needed) |

### Environment variables

| Variable | Where | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_RECEIPT_API_URL` | app | Base URL of the receipt service; empty = demo parser |
| `EXPO_PUBLIC_RECEIPT_API_TOKEN` | app | Shared token for the proxy (not a provider key) |
| `EXPO_PUBLIC_SUPABASE_URL` | app | Supabase project URL; empty = sync off |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | app | Supabase anon key (public; row level security protects data) |
| `RECEIPT_PROVIDER` | proxy | `demo`, `anthropic` or `openai` |
| `ANTHROPIC_API_KEY` | proxy | Anthropic key for Claude vision |
| `OPENAI_API_KEY` | proxy | OpenAI key |
| `LLM_MODEL` | proxy | Model override; defaults `claude-opus-5-5` / `gpt-5-mini` |
| `PROXY_ACCESS_TOKEN` | proxy | Bearer token the app must send |
| `PROXY_PORT` | proxy | Default 8787 |
| `PROXY_ALLOWED_ORIGINS` | proxy | CORS allow-list for the web build |

`EXPO_PUBLIC_*` values are compiled into the app, so provider keys only ever go to the proxy.
The Anthropic provider uses structured output, so the answer always matches the receipt
schema, and opts into server-side refusal fallbacks (`fallbacks: "default"`). For
high-volume scanning, `LLM_MODEL=claude-haiku-5-5` is a faster, much cheaper option than the
default Opus model.

## Tests

```bash
npm run lint
npm run typecheck
npm test                             # Jest: unit (Node) + components (jest-expo, Testing Library)
npm run build:web && npm run e2e     # Playwright on the web export, phone viewport, axe
cd server/receipt-proxy && npm test  # node:test, SDK clients stubbed
```

Latest local run: lint, typecheck and proxy typecheck exit 0; Jest 128 tests in 14 suites
(115 unit, 13 component); proxy 16 tests; Playwright 4 e2e tests plus the screenshot run, all
green.

- **Unit**: money math and currency rounding, dates, budgets and alert thresholds, recurrence
  rules (month ends, leap years, catch-up caps), CSV (escaping, formula injection, BOM),
  keypad, receipt parser, extractors with mocked `fetch`, migrations and every repository
  against real SQLite (`node:sqlite`), Supabase sync between two in-memory devices.
- **Components**: keypad, budget card, transaction form (validation, minor units, receipt
  prefill), and the dashboard, activity and budgets screens on a real in-memory database.
- **E2E**: onboard → create a budget → add an expense on the keypad → it shows in Activity →
  search finds it → the budget bar moves to 25 %; validation of an empty form; scan a sample
  receipt → prefilled form → saved; axe (serious/critical = 0) on dashboard, activity,
  budgets, insights, settings, add expense, receipt scan and result.

## License

MIT, see [LICENSE](LICENSE).
