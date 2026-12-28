import type { SqlDriver, SqlValue } from '@/db/driver';
import { placeholders } from '@/db/context';

export interface SyncResult {
  pushed: number;
  pulled: number;
}

export interface SyncAdapter {
  readonly enabled: boolean;
  readonly label: string;
  sync(): Promise<SyncResult>;
}

/** Default adapter: the app is fully offline and nothing leaves the device. */
export const offlineSync: SyncAdapter = {
  enabled: false,
  label: 'off',
  async sync() {
    return { pushed: 0, pulled: 0 };
  },
};

/**
 * Columns mirrored to the server. photo_uri stays local because it points into this
 * device's file system; the remote tables add user_id (see docs/sync.md).
 */
export const SYNC_TABLES: Record<string, readonly string[]> = {
  wallets: ['id', 'name', 'currency', 'icon', 'color', 'opening_balance_minor', 'archived', 'sort_order', 'created_at', 'updated_at', 'deleted_at'],
  categories: ['id', 'name', 'kind', 'icon', 'color', 'sort_order', 'created_at', 'updated_at', 'deleted_at'],
  transactions: [
    'id', 'wallet_id', 'category_id', 'kind', 'amount_minor', 'currency', 'occurred_on', 'note', 'merchant',
    'recurring_rule_id', 'search_text', 'created_at', 'updated_at', 'deleted_at',
  ],
  budgets: ['id', 'category_id', 'currency', 'limit_minor', 'alert_threshold', 'created_at', 'updated_at', 'deleted_at'],
  recurring_rules: [
    'id', 'wallet_id', 'category_id', 'kind', 'amount_minor', 'note', 'frequency', 'interval_count', 'start_date', 'end_date',
    'last_generated_on', 'paused', 'created_at', 'updated_at', 'deleted_at',
  ],
};

type Row = Record<string, SqlValue>;

export interface SupabaseSyncOptions {
  db: SqlDriver;
  url: string;
  anonKey: string;
  /** The signed-in user's JWT. Row level security on the server scopes every row to that user. */
  getAccessToken: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  pageSize?: number;
}

/**
 * Last-write-wins sync over Supabase's REST API (PostgREST). Local rows changed since the
 * last push are upserted; remote rows are read in the order the server
 * received them (sync_seq) and merged in only when they are newer than the local copy. Deletes travel as tombstones in deleted_at.
 */
export function createSupabaseSync(options: SupabaseSyncOptions): SyncAdapter {
  const { db, url, anonKey, getAccessToken, fetchImpl = fetch, now = () => new Date(), pageSize = 500 } = options;
  const base = `${url.replace(/\/+$/, '')}/rest/v1`;

  async function headers(): Promise<Record<string, string>> {
    const token = (await getAccessToken()) ?? anonKey;
    return { apikey: anonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  }

  async function request(path: string, init: RequestInit): Promise<Response> {
    const response = await fetchImpl(`${base}/${path}`, { ...init, headers: { ...(await headers()), ...(init.headers as Record<string, string>) } });
    if (!response.ok) throw new Error(`Supabase answered ${response.status} for ${path.split('?')[0]}`);
    return response;
  }

  async function state(table: string) {
    return (
      (await db.first<{ last_pulled_seq: number | null; last_pushed_at: string | null }>(
        'SELECT last_pulled_seq, last_pushed_at FROM sync_state WHERE table_name = ?',
        [table],
      )) ?? { last_pulled_seq: null, last_pushed_at: null }
    );
  }

  async function saveState(table: string, field: 'last_pulled_seq' | 'last_pushed_at', value: SqlValue) {
    await db.run(
      `INSERT INTO sync_state (table_name, ${field}) VALUES (?, ?) ON CONFLICT (table_name) DO UPDATE SET ${field} = excluded.${field}`,
      [table, value],
    );
  }

  async function push(table: string, columns: readonly string[]): Promise<number> {
    const { last_pushed_at } = await state(table);
    const startedAt = now().toISOString();
    const rows = await db.all<Row>(
      `SELECT ${columns.join(', ')} FROM ${table} ${last_pushed_at ? 'WHERE updated_at > ?' : ''} ORDER BY updated_at`,
      last_pushed_at ? [last_pushed_at] : [],
    );
    for (let i = 0; i < rows.length; i += pageSize) {
      await request(`${table}?on_conflict=user_id,id`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows.slice(i, i + pageSize)),
      });
    }
    await saveState(table, 'last_pushed_at', startedAt);
    return rows.length;
  }

  async function pull(table: string, columns: readonly string[]): Promise<number> {
    let cursor = (await state(table)).last_pulled_seq ?? 0;
    let pulled = 0;
    for (;;) {
      const response = await request(
        `${table}?select=${columns.join(',')},sync_seq&order=sync_seq.asc&limit=${pageSize}&sync_seq=gt.${cursor}`,
        { method: 'GET' },
      );
      const rows = (await response.json()) as Row[];
      for (const row of rows) {
        const values = columns.map((column) => row[column] ?? null);
        const updates = columns.filter((column) => column !== 'id').map((column) => `${column} = excluded.${column}`);
        const result = await db.run(
          `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders(columns.length)})
           ON CONFLICT (id) DO UPDATE SET ${updates.join(', ')} WHERE excluded.updated_at > ${table}.updated_at`,
          values,
        );
        pulled += result.changes;
      }
      if (rows.length > 0) cursor = Number(rows[rows.length - 1].sync_seq);
      if (rows.length < pageSize) break;
    }
    if (cursor > 0) await saveState(table, 'last_pulled_seq', cursor);
    return pulled;
  }

  return {
    enabled: true,
    label: url,
    async sync() {
      let pushed = 0;
      let pulled = 0;
      // Parents before children so foreign keys resolve on both sides.
      for (const [table, columns] of Object.entries(SYNC_TABLES)) {
        pulled += await pull(table, columns);
        pushed += await push(table, columns);
      }
      return { pushed, pulled };
    },
  };
}
