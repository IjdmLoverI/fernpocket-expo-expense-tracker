import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { BudgetAlert } from '@/features/budgets/alerts';
import { useFormat } from '@/hooks/useFormat';
import { useSaveTransaction } from '@/state/queries';
import { useServices } from '@/state/services';
import { useSettings } from '@/state/settings';
import { showToast } from '@/state/toast';

/**
 * Saves the form and turns crossed budget levels into a system notification (iOS/Android)
 * plus an in-app banner, then leaves the screen.
 */
export function useTransactionSave() {
  const { t } = useTranslation();
  const router = useRouter();
  const format = useFormat();
  const { notifier } = useServices();
  const budgetAlerts = useSettings((state) => state.budgetAlerts);

  const announce = (alerts: BudgetAlert[]) => {
    if (!budgetAlerts) return;
    for (const { budget, threshold } of alerts) {
      const name = budget.categoryName ?? t('budgets.overall');
      const { progress, currency } = budget;
      const title =
        threshold >= 100
          ? t('notifications.budgetOverTitle', { name })
          : t('notifications.budgetWarningTitle', { name, percent: progress.percent });
      const body =
        threshold >= 100
          ? t('notifications.budgetOverBody', { spent: format.money(progress.spentMinor, currency), limit: format.money(progress.limitMinor, currency) })
          : t('notifications.budgetWarningBody', { left: format.money(progress.remainingMinor, currency) });
      showToast({ message: `${title}. ${body}`, tone: threshold >= 100 ? 'danger' : 'warning', durationMs: 6000 });
      void notifier.notifyNow({ title, body });
    }
  };

  const mutation = useSaveTransaction(announce);

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return { mutation, leave };
}
