import type { SqlDriver } from './driver';
import type { RepoContext } from './context';
import { migrate } from './migrations';
import { budgetsRepository } from './repositories/budgets';
import { categoriesRepository } from './repositories/categories';
import { recurringRepository } from './repositories/recurring';
import { settingsRepository } from './repositories/settings';
import { transactionsRepository } from './repositories/transactions';
import { walletsRepository } from './repositories/wallets';

export function createRepositories(ctx: RepoContext) {
  const transactions = transactionsRepository(ctx);
  return {
    db: ctx.db,
    wallets: walletsRepository(ctx),
    categories: categoriesRepository(ctx),
    transactions,
    budgets: budgetsRepository(ctx),
    recurring: recurringRepository(ctx, transactions),
    settings: settingsRepository(ctx),
  };
}

export type Repositories = ReturnType<typeof createRepositories>;

export interface OpenOptions {
  now?: () => Date;
  newId: () => string;
}

/** Migrates the database and wires the repositories. */
export async function openRepositories(db: SqlDriver, options: OpenOptions): Promise<Repositories> {
  await db.exec('PRAGMA foreign_keys = ON');
  await migrate(db);
  return createRepositories({ db, now: options.now ?? (() => new Date()), newId: options.newId });
}

/** Wipes user data but keeps the schema, for "Reset demo" in settings. */
export async function clearAllData(db: SqlDriver): Promise<void> {
  await db.transaction(async () => {
    for (const table of ['transactions', 'recurring_rules', 'budget_alerts', 'budgets', 'categories', 'wallets', 'sync_state', 'settings']) {
      await db.exec(`DELETE FROM ${table}`);
    }
  });
}
