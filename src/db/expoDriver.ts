import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';
import { createTransactionQueue, type SqlDriver, type SqlValue } from './driver';

export const DATABASE_NAME = 'fernpocket.db';

/** expo-sqlite on iOS, Android and web (wa-sqlite in a worker on web). */
export async function openExpoDriver(name = DATABASE_NAME): Promise<SqlDriver> {
  const db = await SQLite.openDatabaseAsync(name);
  // WAL needs shared memory, which the browser's OPFS-backed SQLite does not offer.
  if (Platform.OS !== 'web') await db.execAsync('PRAGMA journal_mode = WAL');
  const exec = (sql: string) => db.execAsync(sql);
  const params = (values: readonly SqlValue[] = []) => values as SQLite.SQLiteBindParams;

  return {
    exec,
    async run(sql, values) {
      const result = await db.runAsync(sql, params(values));
      return { changes: result.changes };
    },
    all: <T>(sql: string, values?: readonly SqlValue[]) => db.getAllAsync<T>(sql, params(values)),
    first: <T>(sql: string, values?: readonly SqlValue[]) => db.getFirstAsync<T>(sql, params(values)),
    transaction: createTransactionQueue(exec),
  };
}
