import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, type RenderOptions } from '@testing-library/react-native';
import { useState, type ReactElement, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { openRepositories, type Repositories } from '@/db/database';
import { seedDefaultCategories } from '@/db/seed';
import { createDemoExtractor } from '@/features/receipts/extractors';
import { offlineSync } from '@/features/sync/supabaseSync';
import type { Notifier } from '@/features/notifications/notifier';
import { initI18n } from '@/i18n';
import { createMutationCache } from '@/state/queryClient';
import { ServicesProvider, type AppServices } from '@/state/services';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { createNodeSqliteDriver, fixedClock, sequentialIds } from './nodeSqliteDriver';

export const silentNotifier: Notifier = {
  configure: () => undefined,
  requestPermission: async () => true,
  notifyNow: jest.fn(async () => undefined),
  scheduleDailyReminder: jest.fn(async () => undefined),
};

/** Real repositories on in-memory SQLite, seeded with the default categories and one UAH wallet. */
export async function createTestServices(now = fixedClock('2026-11-07T10:00:00.000Z')): Promise<AppServices & { walletId: string }> {
  const repos: Repositories = await openRepositories(createNodeSqliteDriver(), { now, newId: sequentialIds('c') });
  await seedDefaultCategories(repos, 'en');
  const walletId = await repos.wallets.create({ name: 'Main card', currency: 'UAH', icon: 'credit-card-outline', color: '#2B8A3E', openingBalanceMinor: 100_000 });
  return { repos, extractor: createDemoExtractor(0), sync: offlineSync, notifier: silentNotifier, now, walletId };
}

const safeArea = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

export function Providers({ services, children }: { services?: AppServices; children: ReactNode }) {
  initI18n('en');
  const [client] = useState(() => new QueryClient({ mutationCache: createMutationCache(), defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } }));
  const content = services ? <ServicesProvider services={services}>{children}</ServicesProvider> : children;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={safeArea}>
        <ThemeProvider forced="light">
          <QueryClientProvider client={client}>{content}</QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export function renderWithProviders(ui: ReactElement, options: { services?: AppServices } & Omit<RenderOptions, 'wrapper'> = {}) {
  const { services, ...rest } = options;
  return render(ui, { wrapper: ({ children }) => <Providers services={services}>{children}</Providers>, ...rest });
}
