# Architecture

```mermaid
flowchart TB
  subgraph UI["Expo Router screens (src/app)"]
    tabs["(tabs): Home · Activity · Budgets · Insights · Settings"]
    modals["Modals: transaction, receipt scan/result, budget, wallet, category, recurring"]
  end
  subgraph State["State"]
    rq["TanStack Query: reads keyed under 'ledger'"]
    zs["Zustand: settings (persisted to SQLite), toasts, scan hand-off"]
    rhf["react-hook-form + zod: every form"]
  end
  subgraph Domain["Pure domain (src/domain)"]
    money["money: integer minor units"]
    budget["budget: progress, thresholds"]
    rec["recurrence: rules → dates"]
    csv["csv: RFC 4180 + formula guard"]
  end
  subgraph Data["Data (src/db)"]
    repos["Repositories"]
    mig["Migrations (PRAGMA user_version)"]
    drv["SqlDriver"]
  end
  subgraph Adapters["Adapters (src/features)"]
    ext["Receipt extractor: demo | REST"]
    sync["Sync: offline | Supabase"]
    notif["Notifier: expo-notifications | web no-op"]
    lock["Biometric lock: expo-local-authentication"]
  end
  tabs & modals --> rq & zs & rhf
  rq --> repos --> drv
  repos --> Domain
  drv -->|device + web| sqlite[("expo-sqlite")]
  drv -->|unit tests| nodesqlite[("node:sqlite")]
  ext -->|optional| proxy["server/receipt-proxy → Claude / OpenAI"]
  sync -->|optional| supa["Supabase REST"]
```

## Layers

**Domain** (`src/domain`) is plain TypeScript with no React or Expo imports. Money is an
integer count of minor units everywhere (kopiyky, cents, yen); `parseAmount` and
`toDecimalString` do the only conversions, with string arithmetic so `1.005` never
becomes `1.00`. Each currency carries its ISO 4217 exponent (0 for JPY, 3 for KWD) and
rounding is half away from zero. Budgets, recurrence and CSV are pure functions with their
own tests.

**Data** (`src/db`) talks to SQLite through a five-method `SqlDriver` interface. On iOS,
Android and web that is expo-sqlite (`expoDriver.ts`); in Jest it is Node's built-in
`node:sqlite` (`test-utils/nodeSqliteDriver.ts`), so the repository tests run the real SQL,
migrations included. Migrations are an append-only list applied in order, each inside its
own transaction, with the version kept in `PRAGMA user_version`. Rows are never hard
deleted: `deleted_at` tombstones keep undo cheap and let the sync adapter ship deletes.

**State.** Server-like data (the ledger) goes through TanStack Query. Every key starts
with `'ledger'`, so a write invalidates all screens with one call and nothing goes stale. A failed write shows one toast, raised by the
mutation cache (`state/queryClient.ts`).
Zustand holds UI state that is not in the ledger: settings (persisted into the same SQLite
database through a custom `StateStorage`), toasts, and the scan result that the receipt
screens hand to the transaction form.

**Adapters** wrap everything platform- or vendor-specific behind a small interface with a
safe default: the demo receipt parser, offline sync, a no-op notifier on web. The real
providers switch on through environment variables (see `.env.example`).

## Notable decisions

- **Amount keypad instead of a text field** for transactions: the reducer in
  `domain/keypad.ts` refuses a third decimal for UAH or any decimal for JPY, so invalid input
  cannot be typed in the first place.
- **Search** lower-cases notes in JavaScript into a `search_text` column, because SQLite's
  `lower()` and `LIKE` only fold ASCII and many notes are in Ukrainian. Category names are
  matched in JS and turned into an `IN (...)` clause; a numeric query also matches amounts.
- **Budget alerts fire once.** Saving a transaction compares budget progress before and
  after, and each crossed level is claimed with `INSERT OR IGNORE` into `budget_alerts`
  before a notification goes out. Editing the same expense twice cannot spam the user.
- **Recurring payments** are materialised on app start, on returning to the app on a new day
  and after editing a rule, inside a transaction that also advances the rule's watermark, so a
  crash cannot double-charge. Monthly rules are computed from the start date every time: a rule on the 31st returns to
  the 31st after February.
- **Web build.** The same code runs on react-native-web. expo-sqlite uses a WebAssembly
  SQLite in a worker there, which needs a cross-origin isolated page
  (`Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` headers, set in
  `metro.config.js` for dev and in `scripts/serve-web.mjs` for the static export). Biometric
  lock and system notifications have no web equivalent and are hidden or replaced by in-app
  banners.

## Accessibility

- Every control has a role and a label; icon-only buttons carry a text label.
- Touch targets are at least 44 pt (48 for list rows and buttons).
- Text scales with the system font size; only the large balance numbers cap the multiplier
  so they stay on one line.
- Progress bars expose `accessibilityValue`; charts have a text summary and a legend list.
- Colours pass WCAG AA in both themes; the Playwright suite runs axe on the main screens and
  fails on any serious or critical issue.
