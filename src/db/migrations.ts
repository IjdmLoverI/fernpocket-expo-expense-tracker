import type { SqlDriver } from './driver';

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

/**
 * Append-only. Never edit a migration that has shipped; add a new one instead.
 * Every table keeps updated_at and a soft-delete column so the optional sync adapter
 * can push changes and tombstones.
 */
export const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'core ledger',
    sql: `
      CREATE TABLE wallets (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        currency TEXT NOT NULL,
        icon TEXT NOT NULL DEFAULT 'wallet-outline',
        color TEXT NOT NULL,
        opening_balance_minor INTEGER NOT NULL DEFAULT 0,
        archived INTEGER NOT NULL DEFAULT 0,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE transactions (
        id TEXT PRIMARY KEY NOT NULL,
        wallet_id TEXT NOT NULL REFERENCES wallets (id),
        category_id TEXT REFERENCES categories (id),
        kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
        amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
        currency TEXT NOT NULL,
        occurred_on TEXT NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        photo_uri TEXT,
        recurring_rule_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE INDEX idx_transactions_day ON transactions (occurred_on DESC, created_at DESC);
      CREATE INDEX idx_transactions_wallet ON transactions (wallet_id);
      CREATE INDEX idx_transactions_category ON transactions (category_id);

      CREATE TABLE budgets (
        id TEXT PRIMARY KEY NOT NULL,
        category_id TEXT REFERENCES categories (id),
        currency TEXT NOT NULL,
        limit_minor INTEGER NOT NULL CHECK (limit_minor > 0),
        alert_threshold INTEGER NOT NULL DEFAULT 80 CHECK (alert_threshold BETWEEN 1 AND 100),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE UNIQUE INDEX ux_budgets_scope ON budgets (IFNULL(category_id, ''), currency) WHERE deleted_at IS NULL;

      CREATE TABLE recurring_rules (
        id TEXT PRIMARY KEY NOT NULL,
        wallet_id TEXT NOT NULL REFERENCES wallets (id),
        category_id TEXT REFERENCES categories (id),
        kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
        amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
        note TEXT NOT NULL DEFAULT '',
        frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly')),
        interval_count INTEGER NOT NULL DEFAULT 1 CHECK (interval_count >= 1),
        start_date TEXT NOT NULL,
        end_date TEXT,
        last_generated_on TEXT,
        paused INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );

      CREATE TABLE settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `,
  },
  {
    version: 2,
    name: 'receipts, search and budget alerts',
    sql: `
      ALTER TABLE transactions ADD COLUMN merchant TEXT;
      ALTER TABLE transactions ADD COLUMN search_text TEXT NOT NULL DEFAULT '';
      UPDATE transactions SET search_text = lower(note);

      CREATE TABLE budget_alerts (
        budget_id TEXT NOT NULL,
        month TEXT NOT NULL,
        threshold INTEGER NOT NULL,
        sent_at TEXT NOT NULL,
        PRIMARY KEY (budget_id, month, threshold)
      );
    `,
  },
  {
    version: 3,
    name: 'sync bookkeeping',
    sql: `
      CREATE TABLE sync_state (
        table_name TEXT PRIMARY KEY NOT NULL,
        last_pulled_at TEXT,
        last_pushed_at TEXT
      );
      CREATE INDEX idx_transactions_updated ON transactions (updated_at);
    `,
  },
  {
    version: 4,
    name: 'sync cursor from the server',
    sql: 'ALTER TABLE sync_state ADD COLUMN last_pulled_seq INTEGER;',
  },
];

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export async function currentVersion(db: SqlDriver): Promise<number> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/** Applies pending migrations in order, each in its own transaction. Returns the versions applied. */
export async function migrate(db: SqlDriver, migrations: readonly Migration[] = MIGRATIONS): Promise<number[]> {
  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  sorted.forEach((migration, index) => {
    if (migration.version !== index + 1) throw new Error(`Migration versions must be contiguous, found ${migration.version}`);
  });

  const from = await currentVersion(db);
  if (from > sorted.length) {
    throw new Error(`Database is at version ${from}, newer than this app (${sorted.length}). Update the app.`);
  }

  const applied: number[] = [];
  for (const migration of sorted.slice(from)) {
    await db.transaction(async () => {
      await db.exec(migration.sql);
      await db.exec(`PRAGMA user_version = ${migration.version}`);
    });
    applied.push(migration.version);
  }
  return applied;
}
