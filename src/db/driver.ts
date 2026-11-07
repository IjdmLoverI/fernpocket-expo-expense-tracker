export type SqlValue = string | number | null;

/**
 * The slice of SQLite the app needs. expo-sqlite implements it on device and on web;
 * tests run the same repositories against Node's built-in `node:sqlite`.
 */
export interface SqlDriver {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: readonly SqlValue[]): Promise<{ changes: number }>;
  all<T>(sql: string, params?: readonly SqlValue[]): Promise<T[]>;
  first<T>(sql: string, params?: readonly SqlValue[]): Promise<T | null>;
  /** Runs `work` inside BEGIN/COMMIT, rolling back on error. Calls are serialised. */
  transaction<T>(work: () => Promise<T>): Promise<T>;
}

/** Serialises transactions on one connection so two writers never interleave BEGIN blocks. */
export function createTransactionQueue(exec: (sql: string) => Promise<void>) {
  let tail: Promise<unknown> = Promise.resolve();
  return function transaction<T>(work: () => Promise<T>): Promise<T> {
    const next = tail.then(async () => {
      await exec('BEGIN');
      try {
        const result = await work();
        await exec('COMMIT');
        return result;
      } catch (error) {
        await exec('ROLLBACK');
        throw error;
      }
    });
    tail = next.catch(() => undefined);
    return next;
  };
}
