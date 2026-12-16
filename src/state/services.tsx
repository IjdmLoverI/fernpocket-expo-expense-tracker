import { createContext, useContext, type ReactNode } from 'react';
import type { Repositories } from '@/db/database';
import type { ReceiptExtractor } from '@/features/receipts/types';
import type { SyncAdapter } from '@/features/sync/supabaseSync';
import type { Notifier } from '@/features/notifications/notifier';

export interface AppServices {
  repos: Repositories;
  extractor: ReceiptExtractor;
  sync: SyncAdapter;
  notifier: Notifier;
  /** Clock seam so tests and screenshots can pin "today". */
  now: () => Date;
}

const ServicesContext = createContext<AppServices | null>(null);

export function ServicesProvider({ services, children }: { services: AppServices; children: ReactNode }) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('useServices must be used inside ServicesProvider');
  return services;
}

export function useRepos(): Repositories {
  return useServices().repos;
}
