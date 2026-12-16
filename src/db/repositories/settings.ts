import type { RepoContext } from '../context';

/** Key/value storage in the same database, so a backup or sync carries preferences with the data. */
export function settingsRepository(ctx: RepoContext) {
  const { db } = ctx;
  return {
    async get(key: string): Promise<string | null> {
      const row = await db.first<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
      return row?.value ?? null;
    },
    async set(key: string, value: string): Promise<void> {
      await db.run('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [key, value]);
    },
    async remove(key: string): Promise<void> {
      await db.run('DELETE FROM settings WHERE key = ?', [key]);
    },
  };
}

export type SettingsRepository = ReturnType<typeof settingsRepository>;
