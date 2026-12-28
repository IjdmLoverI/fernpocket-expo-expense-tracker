import { clearAllData, openRepositories, type Repositories } from '../database';
import { currentVersion, LATEST_VERSION, migrate, MIGRATIONS } from '../migrations';
import { DuplicateBudgetError } from '../repositories/budgets';
import { DEFAULT_CATEGORIES, seedDefaultCategories, seedDemoData } from '../seed';
import { createNodeSqliteDriver, fixedClock, sequentialIds } from '@/test-utils/nodeSqliteDriver';
import { parseCsv, transactionsToCsv } from '@/domain/csv';

async function setup() {
  const db = createNodeSqliteDriver();
  const repos = await openRepositories(db, { now: fixedClock(), newId: sequentialIds('t') });
  await seedDefaultCategories(repos, 'en');
  const wallet = await repos.wallets.create({ name: 'Main', currency: 'UAH', icon: 'wallet', color: '#000', openingBalanceMinor: 100_000 });
  return { db, repos, wallet };
}

describe('migrations', () => {
  it('brings an empty database to the latest version once', async () => {
    const db = createNodeSqliteDriver();
    expect(await migrate(db)).toEqual(MIGRATIONS.map((migration) => migration.version));
    expect(await currentVersion(db)).toBe(LATEST_VERSION);
    expect(await migrate(db)).toEqual([]);
  });

  it('upgrades an older database without losing rows', async () => {
    const db = createNodeSqliteDriver();
    await migrate(db, MIGRATIONS.slice(0, 1));
    await db.run(
      `INSERT INTO wallets (id, name, currency, color, created_at, updated_at) VALUES ('w1', 'Old', 'UAH', '#000', 'x', 'x')`,
    );
    await db.run(
      `INSERT INTO transactions (id, wallet_id, kind, amount_minor, currency, occurred_on, note, created_at, updated_at)
       VALUES ('t1', 'w1', 'expense', 500, 'UAH', '2026-01-01', 'Old Note', 'x', 'x')`,
    );
    expect(await migrate(db)).toEqual([2, 3, 4]);
    const row = await db.first<{ search_text: string }>("SELECT search_text FROM transactions WHERE id = 't1'");
    expect(row?.search_text).toBe('old note');
  });

  it('rolls back a failing migration and keeps the previous version', async () => {
    const db = createNodeSqliteDriver();
    const broken = [...MIGRATIONS.slice(0, 1), { version: 2, name: 'broken', sql: 'CREATE TABLE ok (id TEXT); SELECT * FROM missing_table;' }];
    await expect(migrate(db, broken)).rejects.toThrow();
    expect(await currentVersion(db)).toBe(1);
    expect(await db.first("SELECT name FROM sqlite_master WHERE name = 'ok'")).toBeNull();
  });

  it('refuses a database created by a newer app', async () => {
    const db = createNodeSqliteDriver();
    await db.exec('PRAGMA user_version = 99');
    await expect(migrate(db)).rejects.toThrow(/newer/);
  });
});

describe('repositories', () => {
  let repos: Repositories;
  let wallet: string;

  beforeEach(async () => {
    ({ repos, wallet } = await setup());
  });

  it('seeds default categories idempotently', async () => {
    await seedDefaultCategories(repos, 'en');
    expect(await repos.categories.list()).toHaveLength(DEFAULT_CATEGORIES.length);
  });

  it('computes wallet balances from the opening balance and transactions', async () => {
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-salary', kind: 'income', amountMinor: 50_000, occurredOn: '2026-11-01', note: '' });
    const spend = await repos.transactions.create({ walletId: wallet, categoryId: 'cat-groceries', kind: 'expense', amountMinor: 12_345, occurredOn: '2026-11-02', note: '' });
    expect((await repos.wallets.get(wallet))?.balanceMinor).toBe(137_655);

    await repos.transactions.remove(spend);
    expect((await repos.wallets.get(wallet))?.balanceMinor).toBe(150_000);
    await repos.transactions.restore(spend);
    expect((await repos.wallets.get(wallet))?.balanceMinor).toBe(137_655);
  });

  it('stores the wallet currency on each transaction and rejects bad amounts', async () => {
    const id = await repos.transactions.create({ walletId: wallet, categoryId: null, kind: 'expense', amountMinor: 100, occurredOn: '2026-11-02', note: '' });
    expect((await repos.transactions.get(id))?.currency).toBe('UAH');
    await expect(
      repos.transactions.create({ walletId: wallet, categoryId: null, kind: 'expense', amountMinor: 0, occurredOn: '2026-11-02', note: '' }),
    ).rejects.toThrow();
    await expect(
      repos.transactions.create({ walletId: wallet, categoryId: null, kind: 'expense', amountMinor: 1.5, occurredOn: '2026-11-02', note: '' }),
    ).rejects.toThrow();
  });

  it('will not change the currency of a wallet that has transactions', async () => {
    await repos.transactions.create({ walletId: wallet, categoryId: null, kind: 'expense', amountMinor: 100, occurredOn: '2026-11-02', note: '' });
    await expect(
      repos.wallets.update(wallet, { name: 'Main', currency: 'USD', icon: 'wallet', color: '#000', openingBalanceMinor: 0 }),
    ).rejects.toThrow(/currency/);
  });

  it('searches notes case-insensitively in Cyrillic, category names and exact amounts', async () => {
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-dining', kind: 'expense', amountMinor: 8_500, occurredOn: '2026-11-03', note: 'Кава з Олею' });
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-transport', kind: 'expense', amountMinor: 1_250, occurredOn: '2026-11-04', note: 'Metro', merchant: 'City Transit' });
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-groceries', kind: 'expense', amountMinor: 30_000, occurredOn: '2026-11-05', note: '50% off' });

    const notes = async (search: string) => (await repos.transactions.list({ search })).map((row) => row.note);
    expect(await notes('КАВА')).toEqual(['Кава з Олею']);
    expect(await notes('transit')).toEqual(['Metro']);
    expect(await notes('dining')).toEqual(['Кава з Олею']);
    expect(await notes('12.50')).toEqual(['Metro']);
    expect(await notes('50%')).toEqual(['50% off']);
    expect(await notes('nothing like this')).toEqual([]);
  });

  it('filters by kind, wallet, categories and date range, newest first', async () => {
    const cash = await repos.wallets.create({ name: 'Cash', currency: 'UAH', icon: 'cash', color: '#111', openingBalanceMinor: 0 });
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-groceries', kind: 'expense', amountMinor: 100, occurredOn: '2026-10-30', note: 'a' });
    await repos.transactions.create({ walletId: cash, categoryId: 'cat-groceries', kind: 'expense', amountMinor: 200, occurredOn: '2026-11-02', note: 'b' });
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-salary', kind: 'income', amountMinor: 300, occurredOn: '2026-11-03', note: 'c' });

    const notes = async (filter: Parameters<typeof repos.transactions.list>[0]) => (await repos.transactions.list(filter)).map((row) => row.note);
    expect(await notes({})).toEqual(['c', 'b', 'a']);
    expect(await notes({ kind: 'expense' })).toEqual(['b', 'a']);
    expect(await notes({ walletId: cash })).toEqual(['b']);
    expect(await notes({ categoryIds: ['cat-salary'] })).toEqual(['c']);
    expect(await notes({ from: '2026-11-01', to: '2026-11-02' })).toEqual(['b']);
  });

  it('aggregates spending by category and by month', async () => {
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-groceries', kind: 'expense', amountMinor: 1_000, occurredOn: '2026-11-01', note: '' });
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-groceries', kind: 'expense', amountMinor: 2_000, occurredOn: '2026-11-02', note: '' });
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-dining', kind: 'expense', amountMinor: 500, occurredOn: '2026-11-02', note: '' });
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-dining', kind: 'expense', amountMinor: 700, occurredOn: '2026-09-15', note: '' });
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-salary', kind: 'income', amountMinor: 9_000, occurredOn: '2026-11-01', note: '' });

    const byCategory = await repos.transactions.spendingByCategory('2026-11', 'UAH');
    expect(byCategory.map((row) => [row.categoryId, row.totalMinor])).toEqual([
      ['cat-groceries', 3_000],
      ['cat-dining', 500],
    ]);

    expect(await repos.transactions.monthlyTrend(['2026-09', '2026-10', '2026-11'], 'UAH')).toEqual([
      { month: '2026-09', incomeMinor: 0, expenseMinor: 700 },
      { month: '2026-10', incomeMinor: 0, expenseMinor: 0 },
      { month: '2026-11', incomeMinor: 9_000, expenseMinor: 3_500 },
    ]);
    expect(await repos.transactions.totalsByCurrency('2026-11')).toEqual([{ currency: 'UAH', incomeMinor: 9_000, expenseMinor: 3_500 }]);
  });

  it('tracks budget progress per category and overall, in the budget currency only', async () => {
    const overall = await repos.budgets.create({ categoryId: null, currency: 'UAH', limitMinor: 10_000, alertThreshold: 80 });
    await repos.budgets.create({ categoryId: 'cat-groceries', currency: 'UAH', limitMinor: 2_000, alertThreshold: 80 });
    const usd = await repos.wallets.create({ name: 'USD', currency: 'USD', icon: 'cash', color: '#222', openingBalanceMinor: 0 });

    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-groceries', kind: 'expense', amountMinor: 2_500, occurredOn: '2026-11-03', note: '' });
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-dining', kind: 'expense', amountMinor: 1_000, occurredOn: '2026-11-04', note: '' });
    await repos.transactions.create({ walletId: usd, categoryId: 'cat-dining', kind: 'expense', amountMinor: 99_999, occurredOn: '2026-11-04', note: '' });

    const budgets = await repos.budgets.withProgress('2026-11', '2026-11-07');
    expect(budgets.map((budget) => [budget.categoryId, budget.progress.spentMinor, budget.progress.status])).toEqual([
      [null, 3_500, 'ok'],
      ['cat-groceries', 2_500, 'over'],
    ]);
    expect(budgets[1].categoryName).toBe('Groceries');

    await expect(repos.budgets.create({ categoryId: null, currency: 'UAH', limitMinor: 1, alertThreshold: 80 })).rejects.toThrow(DuplicateBudgetError);
    expect(await repos.budgets.claimAlert(overall, '2026-11', 80)).toBe(true);
    expect(await repos.budgets.claimAlert(overall, '2026-11', 80)).toBe(false);
    expect(await repos.budgets.claimAlert(overall, '2026-12', 80)).toBe(true);
  });

  it('materialises recurring rules once, even when run again', async () => {
    const rule = await repos.recurring.create({
      walletId: wallet,
      categoryId: 'cat-housing',
      kind: 'expense',
      amountMinor: 1_500_000,
      note: 'Rent',
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-09-05',
      endDate: null,
      paused: false,
    });
    expect(await repos.recurring.materializeDue('2026-11-07')).toBe(3);
    expect(await repos.recurring.materializeDue('2026-11-07')).toBe(0);
    const rent = await repos.transactions.list({ search: 'rent' });
    expect(rent.map((row) => row.occurredOn)).toEqual(['2026-11-05', '2026-10-05', '2026-09-05']);
    expect(rent.every((row) => row.recurringRuleId === rule)).toBe(true);

    const [view] = await repos.recurring.list();
    expect(view.nextDate).toBe('2026-12-05');
    expect(await repos.recurring.materializeDue('2026-12-05')).toBe(1);
  });

  it('skips paused rules', async () => {
    await repos.recurring.create({
      walletId: wallet, categoryId: null, kind: 'income', amountMinor: 100, note: 'Paused', frequency: 'daily', interval: 1,
      startDate: '2026-11-01', endDate: null, paused: true,
    });
    expect(await repos.recurring.materializeDue('2026-11-07')).toBe(0);
  });

  it('exports transactions oldest first as CSV rows', async () => {
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-groceries', kind: 'expense', amountMinor: 35_228, occurredOn: '2026-11-03', note: 'Хліб, молоко', merchant: 'Greenhill Market' });
    await repos.transactions.create({ walletId: wallet, categoryId: 'cat-salary', kind: 'income', amountMinor: 100_000, occurredOn: '2026-11-01', note: '' });
    const csv = parseCsv(transactionsToCsv(await repos.transactions.exportRows()));
    expect(csv.slice(1)).toEqual([
      ['2026-11-01', 'income', '1000.00', 'UAH', 'Salary', 'Main', '', ''],
      ['2026-11-03', 'expense', '-352.28', 'UAH', 'Groceries', 'Main', 'Greenhill Market', 'Хліб, молоко'],
    ]);
  });

  it('stores settings as key/value pairs', async () => {
    expect(await repos.settings.get('theme')).toBeNull();
    await repos.settings.set('theme', 'dark');
    await repos.settings.set('theme', 'light');
    expect(await repos.settings.get('theme')).toBe('light');
    await repos.settings.remove('theme');
    expect(await repos.settings.get('theme')).toBeNull();
  });
});

describe('demo data', () => {
  it('seeds a believable ledger and can be cleared', async () => {
    const { db, repos } = await setup();
    await clearAllData(db);
    await seedDefaultCategories(repos, 'uk');
    await seedDemoData(repos, { language: 'uk', currency: 'UAH', today: '2026-11-07' });

    const wallets = await repos.wallets.list();
    expect(wallets.map((entry) => entry.currency)).toEqual(['UAH', 'UAH', 'EUR']);
    expect((await repos.transactions.list()).length).toBeGreaterThan(50);
    expect(await repos.budgets.list()).toHaveLength(4);
    expect((await repos.recurring.list()).every((rule) => rule.lastGeneratedOn !== null)).toBe(true);

    await clearAllData(db);
    expect(await repos.wallets.count()).toBe(0);
  });
});
