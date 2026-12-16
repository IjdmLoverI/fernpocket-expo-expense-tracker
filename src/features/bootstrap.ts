import * as Crypto from 'expo-crypto';
import { config } from '@/config';
import { openExpoDriver } from '@/db/expoDriver';
import { openRepositories } from '@/db/database';
import { todayLocal } from '@/domain/date';
import { createNotifier } from '@/features/notifications/notifier';
import { createExtractor } from '@/features/receipts/extractors';
import { createSupabaseSync, offlineSync } from '@/features/sync/supabaseSync';
import { initI18n } from '@/i18n';
import type { AppServices } from '@/state/services';
import { hydrateSettings, useSettings } from '@/state/settings';

/** Opens and migrates the database, loads preferences and catches up recurring payments. */
export async function createAppServices(now: () => Date = () => new Date()): Promise<AppServices> {
  const driver = await openExpoDriver();
  const repos = await openRepositories(driver, { now, newId: () => Crypto.randomUUID() });

  await hydrateSettings({
    getItem: (key) => repos.settings.get(key),
    setItem: (key, value) => repos.settings.set(key, value),
    removeItem: (key) => repos.settings.remove(key),
  });
  const settings = useSettings.getState();
  initI18n(settings.language);

  if (settings.onboarded) await repos.recurring.materializeDue(todayLocal(now()));

  const notifier = createNotifier();
  notifier.configure();

  return {
    repos,
    extractor: createExtractor(config),
    sync:
      config.supabaseUrl && config.supabaseAnonKey
        ? createSupabaseSync({ db: driver, url: config.supabaseUrl, anonKey: config.supabaseAnonKey, getAccessToken: async () => null, now })
        : offlineSync,
    notifier,
    now,
  };
}
