# Fernpocket

Fernpocket is an offline-first expense tracker for people who want their money data on their own
device: wallets in several currencies, budgets with alerts, charts, receipt scanning, English and
Ukrainian. One Expo app runs on iOS, Android and the web.

> A personal portfolio project by Kyrylo Buchynskyi, not client work. "Fernpocket" is a made-up
> brand; every shop, person and amount in the demo data and sample receipts is fictional.

![Dashboard](docs/screenshots/dashboard.png)

## Try it

You need only Docker. No Node, no accounts, no API keys.

```bash
docker compose up
```

Open <http://localhost:8083>. There is no login: tap **Skip**, then **Start** to get a demo
ledger with three months of history, budgets and recurring payments. Your data stays in your
browser (SQLite in WebAssembly). Another port: `FERNPOCKET_PORT=9000 docker compose up`.

| Add expense | Receipt scan result | Budgets | Dark mode |
| --- | --- | --- | --- |
| ![Add expense](docs/screenshots/add-expense.png) | ![Receipt result](docs/screenshots/receipt-result.png) | ![Budgets](docs/screenshots/budgets.png) | ![Dark mode](docs/screenshots/dark-dashboard.png) |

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
- **Sync adapter for Supabase** over its REST API, off by default. It needs a sign-in screen,
  which is not included. See [docs/sync.md](docs/sync.md).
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

- Money is always an **integer number of minor units**; amounts are parsed with string
  arithmetic, ISO 4217 exponents and half-away-from-zero rounding.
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

## Develop

Details, native builds, environment variables and the optional receipt proxy are in
[docs/development.md](docs/development.md). Public hosting notes: [docs/demo-hosting.md](docs/demo-hosting.md).

Everything works with no keys. Receipt scanning uses an offline parser for the bundled sample
receipts; the sync adapter and the LLM receipt proxy are off unless you configure them.

## Tests

```bash
npm run lint
npm run typecheck
npm test                             # Jest: unit (Node) + components (jest-expo, Testing Library)
npm run build:web && npm run e2e     # Playwright on the web export, phone viewport, axe
cd server/receipt-proxy && npm test  # node:test, SDK clients stubbed
```

CI runs lint, types, Jest, the proxy tests, Playwright (including a layout check at ten window
widths from 320 to 1920 px) and a `docker compose up` smoke test on every pull request.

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
