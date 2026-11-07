import type { Category, TransactionKind } from '@/domain/types';
import { timestamp, type RepoContext } from '../context';

interface CategoryRow {
  id: string;
  name: string;
  kind: TransactionKind;
  icon: string;
  color: string;
  sort_order: number;
}

export interface CategoryInput {
  name: string;
  kind: TransactionKind;
  icon: string;
  color: string;
}

function toCategory(row: CategoryRow): Category {
  return { id: row.id, name: row.name, kind: row.kind, icon: row.icon, color: row.color, sortOrder: row.sort_order };
}

export function categoriesRepository(ctx: RepoContext) {
  const { db } = ctx;

  return {
    async list(kind?: TransactionKind): Promise<Category[]> {
      const rows = await db.all<CategoryRow>(
        `SELECT * FROM categories WHERE deleted_at IS NULL ${kind ? 'AND kind = ?' : ''} ORDER BY kind, sort_order, name`,
        kind ? [kind] : [],
      );
      return rows.map(toCategory);
    },

    async get(id: string): Promise<Category | null> {
      const row = await db.first<CategoryRow>('SELECT * FROM categories WHERE id = ?', [id]);
      return row ? toCategory(row) : null;
    },

    async create(input: CategoryInput, id: string = ctx.newId()): Promise<string> {
      const now = timestamp(ctx);
      const order = await db.first<{ next: number }>(
        'SELECT IFNULL(MAX(sort_order), -1) + 1 AS next FROM categories WHERE kind = ?',
        [input.kind],
      );
      await db.run(
        `INSERT INTO categories (id, name, kind, icon, color, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, input.name.trim(), input.kind, input.icon, input.color, order?.next ?? 0, now, now],
      );
      return id;
    },

    async update(id: string, input: CategoryInput): Promise<void> {
      await db.run(
        'UPDATE categories SET name = ?, kind = ?, icon = ?, color = ?, updated_at = ? WHERE id = ?',
        [input.name.trim(), input.kind, input.icon, input.color, timestamp(ctx), id],
      );
    },

    /** Soft delete: past transactions keep pointing at the category so their history still reads correctly. */
    async remove(id: string): Promise<void> {
      const now = timestamp(ctx);
      await db.transaction(async () => {
        await db.run('UPDATE categories SET deleted_at = ?, updated_at = ? WHERE id = ?', [now, now, id]);
        await db.run('UPDATE budgets SET deleted_at = ?, updated_at = ? WHERE category_id = ? AND deleted_at IS NULL', [now, now, id]);
      });
    },
  };
}

export type CategoriesRepository = ReturnType<typeof categoriesRepository>;
