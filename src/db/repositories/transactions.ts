import { monthEnd, monthStart, type MonthKey } from '@/domain/date';
import { parseAmount, type CurrencyCode } from '@/domain/money';
import type { ExportRow } from '@/domain/csv';
import type { Transaction, TransactionFilter, TransactionInput, TransactionKind, TransactionView } from '@/domain/types';
import type { SqlValue } from '../driver';
import { likePattern, placeholders, timestamp, type RepoContext } from '../context';

interface TransactionRow {
  id: string;
  wallet_id: string;
  category_id: string | null;
  kind: TransactionKind;
  amount_minor: number;
  currency: string;
  occurred_on: string;
  note: string;
  merchant: string | null;
  photo_uri: string | null;
  recurring_rule_id: string | null;
  created_at: string;
  updated_at: string;
}

interface TransactionViewRow extends TransactionRow {
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
  wallet_name: string;
}

function toTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    walletId: row.wallet_id,
    categoryId: row.category_id,
    kind: row.kind,
    amountMinor: row.amount_minor,
    currency: row.currency as CurrencyCode,
    occurredOn: row.occurred_on,
    note: row.note,
    merchant: row.merchant,
    photoUri: row.photo_uri,
    recurringRuleId: row.recurring_rule_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toView(row: TransactionViewRow): TransactionView {
  return {
    ...toTransaction(row),
    categoryName: row.category_name,
    categoryIcon: row.category_icon,
    categoryColor: row.category_color,
    walletName: row.wallet_name,
  };
}

/** Lower-cased in JS because SQLite's lower() and LIKE only fold ASCII, and notes are often Cyrillic. */
export function searchTextFor(note: string, merchant: string | null | undefined): string {
  return `${note} ${merchant ?? ''}`.trim().toLocaleLowerCase();
}

const VIEW_SQL = `
  SELECT t.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color, w.name AS wallet_name
  FROM transactions t
  JOIN wallets w ON w.id = t.wallet_id
  LEFT JOIN categories c ON c.id = t.category_id`;

export interface CurrencyTotals {
  currency: CurrencyCode;
  incomeMinor: number;
  expenseMinor: number;
}

export interface CategorySpend {
  categoryId: string | null;
  name: string | null;
  icon: string | null;
  color: string | null;
  totalMinor: number;
  count: number;
}

export interface MonthPoint {
  month: MonthKey;
  incomeMinor: number;
  expenseMinor: number;
}

export function transactionsRepository(ctx: RepoContext) {
  const { db } = ctx;

  async function buildWhere(filter: TransactionFilter): Promise<{ sql: string; params: SqlValue[] }> {
    const clauses = ['t.deleted_at IS NULL'];
    const params: SqlValue[] = [];

    if (filter.kind) {
      clauses.push('t.kind = ?');
      params.push(filter.kind);
    }
    if (filter.walletId) {
      clauses.push('t.wallet_id = ?');
      params.push(filter.walletId);
    }
    if (filter.categoryIds && filter.categoryIds.length > 0) {
      clauses.push(`t.category_id IN (${placeholders(filter.categoryIds.length)})`);
      params.push(...filter.categoryIds);
    }
    if (filter.from) {
      clauses.push('t.occurred_on >= ?');
      params.push(filter.from);
    }
    if (filter.to) {
      clauses.push('t.occurred_on <= ?');
      params.push(filter.to);
    }

    const term = filter.search?.trim().toLocaleLowerCase();
    if (term) {
      const alternatives = ["t.search_text LIKE ? ESCAPE '\\'"];
      const altParams: SqlValue[] = [likePattern(term)];

      const categories = await db.all<{ id: string; name: string }>('SELECT id, name FROM categories');
      const matching = categories.filter((category) => category.name.toLocaleLowerCase().includes(term)).map((category) => category.id);
      if (matching.length > 0) {
        alternatives.push(`t.category_id IN (${placeholders(matching.length)})`);
        altParams.push(...matching);
      }

      // "12.50" also finds transactions of that amount; the wallet currency decides the minor units.
      const asAmount = parseAmount(term, 'USD');
      if (asAmount !== null && asAmount > 0) {
        alternatives.push("(t.amount_minor = ? AND t.currency NOT IN ('JPY', 'KWD'))");
        altParams.push(asAmount);
      }
      clauses.push(`(${alternatives.join(' OR ')})`);
      params.push(...altParams);
    }

    return { sql: clauses.join(' AND '), params };
  }

  async function insert(input: TransactionInput, currency: CurrencyCode): Promise<string> {
    const id = ctx.newId();
    const now = timestamp(ctx);
    await db.run(
      `INSERT INTO transactions
        (id, wallet_id, category_id, kind, amount_minor, currency, occurred_on, note, merchant, photo_uri,
         recurring_rule_id, search_text, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.walletId,
        input.categoryId,
        input.kind,
        input.amountMinor,
        currency,
        input.occurredOn,
        input.note.trim(),
        input.merchant?.trim() || null,
        input.photoUri ?? null,
        input.recurringRuleId ?? null,
        searchTextFor(input.note, input.merchant),
        now,
        now,
      ],
    );
    return id;
  }

  async function walletCurrency(walletId: string): Promise<CurrencyCode> {
    const wallet = await db.first<{ currency: string }>('SELECT currency FROM wallets WHERE id = ? AND deleted_at IS NULL', [walletId]);
    if (!wallet) throw new Error('Wallet not found');
    return wallet.currency as CurrencyCode;
  }

  function assertAmount(amountMinor: number): void {
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new Error('Amount must be a positive whole number of minor units');
  }

  async function list(filter: TransactionFilter = {}): Promise<TransactionView[]> {
    const where = await buildWhere(filter);
    const limit = filter.limit ?? 500;
    const rows = await db.all<TransactionViewRow>(
      `${VIEW_SQL} WHERE ${where.sql} ORDER BY t.occurred_on DESC, t.created_at DESC LIMIT ?`,
      [...where.params, limit],
    );
    return rows.map(toView);
  }

  return {
    list,

    async count(filter: TransactionFilter = {}): Promise<number> {
      const where = await buildWhere(filter);
      const row = await db.first<{ total: number }>(`SELECT COUNT(*) AS total FROM transactions t WHERE ${where.sql}`, where.params);
      return row?.total ?? 0;
    },

    async get(id: string): Promise<TransactionView | null> {
      const row = await db.first<TransactionViewRow>(`${VIEW_SQL} WHERE t.id = ? AND t.deleted_at IS NULL`, [id]);
      return row ? toView(row) : null;
    },

    /** The transaction takes its wallet's currency; amounts are positive and the kind carries the sign. */
    async create(input: TransactionInput): Promise<string> {
      assertAmount(input.amountMinor);
      return insert(input, await walletCurrency(input.walletId));
    },

    async update(id: string, input: TransactionInput): Promise<void> {
      assertAmount(input.amountMinor);
      const currency = await walletCurrency(input.walletId);
      await db.run(
        `UPDATE transactions SET wallet_id = ?, category_id = ?, kind = ?, amount_minor = ?, currency = ?, occurred_on = ?,
           note = ?, merchant = ?, photo_uri = ?, search_text = ?, updated_at = ?
         WHERE id = ?`,
        [
          input.walletId,
          input.categoryId,
          input.kind,
          input.amountMinor,
          currency,
          input.occurredOn,
          input.note.trim(),
          input.merchant?.trim() || null,
          input.photoUri ?? null,
          searchTextFor(input.note, input.merchant),
          timestamp(ctx),
          id,
        ],
      );
    },

    async remove(id: string): Promise<void> {
      const now = timestamp(ctx);
      await db.run('UPDATE transactions SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
    },

    /** Undo for a swipe-to-delete. */
    async restore(id: string): Promise<void> {
      await db.run('UPDATE transactions SET deleted_at = NULL, updated_at = ? WHERE id = ?', [timestamp(ctx), id]);
    },

    async totalsByCurrency(month: MonthKey): Promise<CurrencyTotals[]> {
      const rows = await db.all<{ currency: string; income: number; expense: number }>(
        `SELECT currency,
           SUM(CASE WHEN kind = 'income' THEN amount_minor ELSE 0 END) AS income,
           SUM(CASE WHEN kind = 'expense' THEN amount_minor ELSE 0 END) AS expense
         FROM transactions WHERE deleted_at IS NULL AND occurred_on BETWEEN ? AND ?
         GROUP BY currency ORDER BY expense DESC`,
        [monthStart(month), monthEnd(month)],
      );
      return rows.map((row) => ({ currency: row.currency as CurrencyCode, incomeMinor: row.income, expenseMinor: row.expense }));
    },

    async spendingByCategory(month: MonthKey, currency: CurrencyCode): Promise<CategorySpend[]> {
      const rows = await db.all<{ category_id: string | null; name: string | null; icon: string | null; color: string | null; total: number; count: number }>(
        `SELECT t.category_id, c.name, c.icon, c.color, SUM(t.amount_minor) AS total, COUNT(*) AS count
         FROM transactions t LEFT JOIN categories c ON c.id = t.category_id
         WHERE t.deleted_at IS NULL AND t.kind = 'expense' AND t.currency = ? AND t.occurred_on BETWEEN ? AND ?
         GROUP BY t.category_id ORDER BY total DESC`,
        [currency, monthStart(month), monthEnd(month)],
      );
      return rows.map((row) => ({
        categoryId: row.category_id,
        name: row.name,
        icon: row.icon,
        color: row.color,
        totalMinor: row.total,
        count: row.count,
      }));
    },

    /** Income and expense per month for the given months (oldest first), zero-filled. */
    async monthlyTrend(months: readonly MonthKey[], currency: CurrencyCode): Promise<MonthPoint[]> {
      if (months.length === 0) return [];
      const rows = await db.all<{ month: string; income: number; expense: number }>(
        `SELECT substr(occurred_on, 1, 7) AS month,
           SUM(CASE WHEN kind = 'income' THEN amount_minor ELSE 0 END) AS income,
           SUM(CASE WHEN kind = 'expense' THEN amount_minor ELSE 0 END) AS expense
         FROM transactions
         WHERE deleted_at IS NULL AND currency = ? AND occurred_on BETWEEN ? AND ?
         GROUP BY month`,
        [currency, monthStart(months[0]), monthEnd(months[months.length - 1])],
      );
      const byMonth = new Map(rows.map((row) => [row.month, row]));
      return months.map((month) => ({
        month,
        incomeMinor: byMonth.get(month)?.income ?? 0,
        expenseMinor: byMonth.get(month)?.expense ?? 0,
      }));
    },

    /** Expense sums per (category, currency) for a month; budgets read their progress from this. */
    async expenseSums(month: MonthKey): Promise<{ categoryId: string | null; currency: CurrencyCode; totalMinor: number }[]> {
      const rows = await db.all<{ category_id: string | null; currency: string; total: number }>(
        `SELECT category_id, currency, SUM(amount_minor) AS total FROM transactions
         WHERE deleted_at IS NULL AND kind = 'expense' AND occurred_on BETWEEN ? AND ?
         GROUP BY category_id, currency`,
        [monthStart(month), monthEnd(month)],
      );
      return rows.map((row) => ({ categoryId: row.category_id, currency: row.currency as CurrencyCode, totalMinor: row.total }));
    },

    async exportRows(filter: TransactionFilter = {}): Promise<ExportRow[]> {
      const rows = await list({ ...filter, limit: filter.limit ?? 100_000 });
      return rows
        .slice()
        .reverse()
        .map((row) => ({
          occurredOn: row.occurredOn,
          kind: row.kind,
          amountMinor: row.amountMinor,
          currency: row.currency,
          category: row.categoryName,
          wallet: row.walletName,
          merchant: row.merchant,
          note: row.note,
        }));
    },

    async usedCurrencies(): Promise<CurrencyCode[]> {
      const rows = await db.all<{ currency: string }>(
        `SELECT currency FROM wallets WHERE deleted_at IS NULL AND archived = 0
         UNION SELECT currency FROM transactions WHERE deleted_at IS NULL`,
      );
      return rows.map((row) => row.currency as CurrencyCode);
    },

    /** Used by recurring rules: inserts with an explicit currency inside an outer transaction. */
    insertRaw: insert,
    walletCurrency,
  };
}

export type TransactionsRepository = ReturnType<typeof transactionsRepository>;
