import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { CurrencyCode } from '@/domain/money';
import { deviceLanguage, type Language } from '@/i18n';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface SettingsValues {
  onboarded: boolean;
  language: Language;
  theme: ThemePreference;
  mainCurrency: CurrencyCode;
  appLock: boolean;
  budgetAlerts: boolean;
  dailyReminder: boolean;
  reminderHour: number;
  demoData: boolean;
}

interface SettingsState extends SettingsValues {
  hydrated: boolean;
  update: (patch: Partial<SettingsValues>) => void;
  reset: () => void;
}

export const DEFAULT_SETTINGS: SettingsValues = {
  onboarded: false,
  language: 'en',
  theme: 'system',
  mainCurrency: 'UAH',
  appLock: false,
  budgetAlerts: true,
  dailyReminder: false,
  reminderHour: 20,
  demoData: false,
};

/** Backed by the SQLite settings table once the database is open; in-memory until then. */
let backend: StateStorage | null = null;
const memory = new Map<string, string>();

const storage: StateStorage = {
  getItem: (name) => (backend ? backend.getItem(name) : memory.get(name) ?? null),
  setItem: (name, value) => (backend ? backend.setItem(name, value) : void memory.set(name, value)),
  removeItem: (name) => (backend ? backend.removeItem(name) : void memory.delete(name)),
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      language: safeDeviceLanguage(),
      hydrated: false,
      update: (patch) => set(patch),
      reset: () => set({ ...DEFAULT_SETTINGS, language: safeDeviceLanguage() }),
    }),
    {
      name: 'settings',
      version: 1,
      storage: createJSONStorage(() => storage),
      skipHydration: true,
      partialize: ({ hydrated: _hydrated, update: _update, reset: _reset, ...values }) => values,
      onRehydrateStorage: () => () => useSettings.setState({ hydrated: true }),
    },
  ),
);

function safeDeviceLanguage(): Language {
  try {
    return deviceLanguage();
  } catch {
    return 'en';
  }
}

/** Points persistence at the database and loads the saved values. */
export async function hydrateSettings(store: StateStorage): Promise<void> {
  backend = store;
  await useSettings.persist.rehydrate();
  useSettings.setState({ hydrated: true });
}
