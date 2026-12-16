import type { DatabaseSync as DatabaseSyncType, SQLInputValue } from 'node:sqlite';
import { createTransactionQueue, type SqlDriver, type SqlValue } from '@/db/driver';

/**
 * Node's built-in SQLite behind the app's driver interface, so repository and migration
 * tests run real SQL in-process. Loaded through getBuiltinModule because Jest's resolver
 * does not know the prefix-only `node:sqlite` module.
 */
export function createNodeSqliteDriver(): SqlDriver & { close(): void } {
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as { DatabaseSync: typeof DatabaseSyncType };
  const db = new DatabaseSync(':memory:');
  const exec = async (sql: string) => {
    db.exec(sql);
  };
  const args = (params: readonly SqlValue[] = []) => params as SQLInputValue[];

  return {
    exec,
    async run(sql, params) {
      const result = db.prepare(sql).run(...args(params));
      return { changes: Number(result.changes) };
    },
    async all<T>(sql: string, params?: readonly SqlValue[]) {
      return db.prepare(sql).all(...args(params)) as T[];
    },
    async first<T>(sql: string, params?: readonly SqlValue[]) {
      return (db.prepare(sql).get(...args(params)) as T | undefined) ?? null;
    },
    transaction: createTransactionQueue(exec),
    close: () => db.close(),
  };
}

let counter = 0;
export function sequentialIds(prefix = 'id'): () => string {
  return () => `${prefix}-${String(++counter).padStart(4, '0')}`;
}

export function fixedClock(iso = '2026-11-07T10:00:00.000Z'): () => Date {
  return () => new Date(iso);
}
