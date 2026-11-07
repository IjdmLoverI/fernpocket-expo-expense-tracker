import { computeBudgetProgress, type BudgetProgress } from '@/domain/budget';
import { monthEnd, monthStart, type LocalDate, type MonthKey } from '@/domain/date';
import type { CurrencyCode } from '@/domain/money';
import type { Budget, BudgetInput } from '@/domain/types';
import { timestamp, type RepoContext } from '../context';

interface BudgetRow {
  id: string;
  category_id: string | null;
  currency: string;
  limit_minor: number;
  alert_threshold: number;
  category_name: string | null;
  category_icon: string | null;
  category_color: string | null;
}

export interface BudgetWithProgress extends Budget {
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  progress: BudgetProgress;
}

export class DuplicateBudgetError extends Error {
  constructor() {
    super('A budget for this category and currency already exists');
    this.name = 'DuplicateBudgetError';
  }
}

function toBudget(row: BudgetRow): Budget {
  return {
    id: row.id,
    categoryId: row.category_id,
    currency: row.currency as CurrencyCode,
    limitMinor: row.limit_minor,
    alertThreshold: row.alert_threshold,
  };
}

const SELECT_SQL = `
  SELECT b.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
  FROM budgets b LEFT JOIN categories c ON c.id = b.category_id
  WHERE b.deleted_at IS NULL`;

export function budgetsRepository(ctx: RepoContext) {
  const { db } = ctx;

  async function assertUnique(input: BudgetInput, exceptId?: string): Promise<void> {
    const existing = await db.first<{ id: string }>(
      `SELECT id FROM budgets WHERE deleted_at IS NULL AND IFNULL(category_id, '') = ? AND currency = ? AND id != ?`,
      [input.categoryId ?? '', input.currency, exceptId ?? ''],
    );
    if (existing) throw new DuplicateBudgetError();
  }

  return {
    async list(): Promise<Budget[]> {
      return (await db.all<BudgetRow>(`${SELECT_SQL} ORDER BY b.category_id IS NOT NULL, b.created_at`)).map(toBudget);
    },

    async get(id: string): Promise<Budget | null> {
      const row = await db.first<BudgetRow>(`${SELECT_SQL} AND b.id = ?`, [id]);
      return row ? toBudget(row) : null;
    },

    /** Budgets with what has been spent against them in `month`; the overall budget comes first. */
    async withProgress(month: MonthKey, today: LocalDate): Promise<BudgetWithProgress[]> {
      const rows = await db.all<BudgetRow & { spent: number }>(
        `SELECT b.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
           IFNULL((
             SELECT SUM(t.amount_minor) FROM transactions t
             WHERE t.deleted_at IS NULL AND t.kind = 'expense' AND t.currency = b.currency
               AND (b.category_id IS NULL OR t.category_id = b.category_id)
               AND t.occurred_on BETWEEN ? AND ?
           ), 0) AS spent
         FROM budgets b LEFT JOIN categories c ON c.id = b.category_id
         WHERE b.deleted_at IS NULL
         ORDER BY b.category_id IS NOT NULL, b.created_at`,
        [monthStart(month), monthEnd(month)],
      );
      return rows.map((row) => {
        const budget = toBudget(row);
        return {
          ...budget,
          categoryName: row.category_name,
          categoryIcon: row.category_icon,
          categoryColor: row.category_color,
          progress: computeBudgetProgress(budget, row.spent, month, today),
        };
      });
    },

    async create(input: BudgetInput): Promise<string> {
      await assertUnique(input);
      const id = ctx.newId();
      const now = timestamp(ctx);
      await db.run(
        `INSERT INTO budgets (id, category_id, currency, limit_minor, alert_threshold, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, input.categoryId, input.currency, input.limitMinor, input.alertThreshold, now, now],
      );
      return id;
    },

    async update(id: string, input: BudgetInput): Promise<void> {
      await assertUnique(input, id);
      await db.run(
        'UPDATE budgets SET category_id = ?, currency = ?, limit_minor = ?, alert_threshold = ?, updated_at = ? WHERE id = ?',
        [input.categoryId, input.currency, input.limitMinor, input.alertThreshold, timestamp(ctx), id],
      );
    },

    async remove(id: string): Promise<void> {
      const now = timestamp(ctx);
      await db.run('UPDATE budgets SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
    },

    /** Records that an alert fired. Returns false when it had already fired this month, so it is never sent twice. */
    async claimAlert(budgetId: string, month: MonthKey, threshold: number): Promise<boolean> {
      const result = await db.run(
        'INSERT OR IGNORE INTO budget_alerts (budget_id, month, threshold, sent_at) VALUES (?, ?, ?, ?)',
        [budgetId, month, threshold, timestamp(ctx)],
      );
      return result.changes > 0;
    },
  };
}

export type BudgetsRepository = ReturnType<typeof budgetsRepository>;
