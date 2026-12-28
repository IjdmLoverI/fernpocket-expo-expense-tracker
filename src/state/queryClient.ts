import { MutationCache, QueryClient } from '@tanstack/react-query';
import { DuplicateBudgetError } from '@/db/repositories/budgets';
import { i18n } from '@/i18n';
import { showToast } from './toast';

/** Every failed save, delete or restore ends up in one toast, so no screen has to handle it. */
export function createMutationCache() {
  return new MutationCache({
    onError: (error) => {
      // The budget form explains this one next to its fields.
      if (error instanceof DuplicateBudgetError) return;
      showToast({ message: i18n.t('common.saveFailed'), tone: 'danger' });
    },
  });
}

export function createQueryClient() {
  return new QueryClient({
    mutationCache: createMutationCache(),
    defaultOptions: { queries: { staleTime: 30_000, retry: false }, mutations: { retry: false } },
  });
}
