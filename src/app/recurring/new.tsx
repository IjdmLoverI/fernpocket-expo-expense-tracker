import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { RecurringRuleInput } from '@/domain/types';
import { RecurringForm } from '@/features/recurring/RecurringForm';
import { useCategories, useLedgerMutation, useToday, useWallets } from '@/state/queries';
import { useServices } from '@/state/services';

export default function NewRecurringScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { repos } = useServices();
  const today = useToday();
  const wallets = useWallets();
  const categories = useCategories();
  const create = useLedgerMutation(async (input: RecurringRuleInput) => {
    await repos.recurring.create(input);
    await repos.recurring.materializeDue(today);
  });

  if (!wallets.data || !categories.data) return null;
  return (
    <RecurringForm
      title={t('recurring.newTitle')}
      wallets={wallets.data}
      categories={categories.data}
      today={today}
      saving={create.isPending}
      onSubmit={(input) => create.mutate(input, { onSuccess: () => router.back() })}
    />
  );
}
