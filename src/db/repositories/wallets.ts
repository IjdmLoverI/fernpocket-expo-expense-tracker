import type { CurrencyCode } from '@/domain/money';
import type { Wallet, WalletWithBalance } from '@/domain/types';
import { timestamp, type RepoContext } from '../context';

interface WalletRow {
  id: string;
  name: string;
  currency: string;
  icon: string;
  color: string;
  opening_balance_minor: number;
  archived: number;
  sort_order: number;
  balance_minor?: number;
}

export interface WalletInput {
  name: string;
  currency: CurrencyCode;
  icon: string;
  color: string;
  openingBalanceMinor: number;
}

function toWallet(row: WalletRow): Wallet {
  return {
    id: row.id,
    name: row.name,
    currency: row.currency as CurrencyCode,
    icon: row.icon,
    color: row.color,
    openingBalanceMinor: row.opening_balance_minor,
    archived: row.archived === 1,
    sortOrder: row.sort_order,
  };
}

const BALANCE_SQL = `
  SELECT w.*, w.opening_balance_minor + IFNULL(SUM(
    CASE WHEN t.kind = 'income' THEN t.amount_minor ELSE -t.amount_minor END
  ), 0) AS balance_minor
  FROM wallets w
  LEFT JOIN transactions t ON t.wallet_id = w.id AND t.deleted_at IS NULL
  WHERE w.deleted_at IS NULL`;

export function walletsRepository(ctx: RepoContext) {
  const { db } = ctx;

  return {
    async list(includeArchived = false): Promise<WalletWithBalance[]> {
      const rows = await db.all<WalletRow>(
        `${BALANCE_SQL} ${includeArchived ? '' : 'AND w.archived = 0'} GROUP BY w.id ORDER BY w.sort_order, w.created_at`,
      );
      return rows.map((row) => ({ ...toWallet(row), balanceMinor: row.balance_minor ?? row.opening_balance_minor }));
    },

    async get(id: string): Promise<WalletWithBalance | null> {
      const row = await db.first<WalletRow>(`${BALANCE_SQL} AND w.id = ? GROUP BY w.id`, [id]);
      return row ? { ...toWallet(row), balanceMinor: row.balance_minor ?? row.opening_balance_minor } : null;
    },

    async create(input: WalletInput): Promise<string> {
      const id = ctx.newId();
      const now = timestamp(ctx);
      const order = await db.first<{ next: number }>('SELECT IFNULL(MAX(sort_order), -1) + 1 AS next FROM wallets');
      await db.run(
        `INSERT INTO wallets (id, name, currency, icon, color, opening_balance_minor, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, input.name.trim(), input.currency, input.icon, input.color, input.openingBalanceMinor, order?.next ?? 0, now, now],
      );
      return id;
    },

    /** The currency is fixed once a wallet has transactions, since amounts are stored in its minor units. */
    async update(id: string, input: WalletInput): Promise<void> {
      const used = await db.first<{ count: number }>(
        'SELECT COUNT(*) AS count FROM transactions WHERE wallet_id = ? AND deleted_at IS NULL',
        [id],
      );
      const current = await db.first<WalletRow>('SELECT * FROM wallets WHERE id = ?', [id]);
      if (!current) throw new Error('Wallet not found');
      if ((used?.count ?? 0) > 0 && current.currency !== input.currency) {
        throw new Error('A wallet with transactions cannot change currency');
      }
      await db.run(
        `UPDATE wallets SET name = ?, currency = ?, icon = ?, color = ?, opening_balance_minor = ?, updated_at = ? WHERE id = ?`,
        [input.name.trim(), input.currency, input.icon, input.color, input.openingBalanceMinor, timestamp(ctx), id],
      );
    },

    async setArchived(id: string, archived: boolean): Promise<void> {
      await db.run('UPDATE wallets SET archived = ?, updated_at = ? WHERE id = ?', [archived ? 1 : 0, timestamp(ctx), id]);
    },

    async count(): Promise<number> {
      const row = await db.first<{ count: number }>('SELECT COUNT(*) AS count FROM wallets WHERE deleted_at IS NULL');
      return row?.count ?? 0;
    },
  };
}

export type WalletsRepository = ReturnType<typeof walletsRepository>;
