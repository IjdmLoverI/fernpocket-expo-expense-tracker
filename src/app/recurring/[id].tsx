import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { confirmAction } from '@/components/confirm';
import type { RecurringRuleInput } from '@/domain/types';
import { RecurringForm } from '@/features/recurring/RecurringForm';
import { useCategories, useLedgerMutation, useRecurringRule, useToday, useWallets } from '@/state/queries';
import { useServices } from '@/state/services';

export default function EditRecurringScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { repos } = useServices();
  const today = useToday();
  const rule = useRecurringRule(id);
  const wallets = useWallets(true);
  const categories = useCategories();
  const save = useLedgerMutation(async (input: RecurringRuleInput) => {
    await repos.recurring.update(id, input);
    await repos.recurring.materializeDue(today);
  });
  const remove = useLedgerMutation(() => repos.recurring.remove(id));

  if (!rule.data || !wallets.data || !categories.data) return null;
  return (
    <RecurringForm
      title={t('recurring.editTitle')}
      wallets={wallets.data}
      categories={categories.data}
      today={today}
      initial={rule.data}
      saving={save.isPending}
      onSubmit={(input) => save.mutate(input, { onSuccess: () => router.back() })}
      onDelete={async () => {
        if (await confirmAction(t('common.delete'), t('recurring.deleteConfirm'), t('common.delete'), t('common.cancel'))) {
          remove.mutate(undefined, { onSuccess: () => router.back() });
        }
      }}
    />
  );
}
