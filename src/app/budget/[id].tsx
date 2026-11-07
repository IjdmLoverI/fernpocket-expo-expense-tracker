import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { confirmAction } from '@/components/confirm';
import { DuplicateBudgetError } from '@/db/repositories/budgets';
import type { BudgetInput } from '@/domain/types';
import { BudgetForm } from '@/features/budgets/BudgetForm';
import { useBudget, useCategories, useLedgerMutation, useUsedCurrencies } from '@/state/queries';
import { useServices } from '@/state/services';
import { useSettings } from '@/state/settings';

export default function EditBudgetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { repos } = useServices();
  const mainCurrency = useSettings((state) => state.mainCurrency);
  const budget = useBudget(id);
  const categories = useCategories('expense');
  const currencies = useUsedCurrencies();
  const save = useLedgerMutation((input: BudgetInput) => repos.budgets.update(id, input));
  const remove = useLedgerMutation(() => repos.budgets.remove(id));

  if (!budget.data || !categories.data || !currencies.data) return null;
  return (
    <BudgetForm
      title={t('budgets.editTitle')}
      categories={categories.data}
      currencies={[...new Set([budget.data.currency, mainCurrency, ...currencies.data])]}
      defaultCurrency={mainCurrency}
      initial={budget.data}
      saving={save.isPending}
      error={save.error instanceof DuplicateBudgetError ? t('budgets.duplicate') : save.error ? t('common.somethingWrong') : null}
      onSubmit={(input) => save.mutate(input, { onSuccess: () => router.back() })}
      onDelete={async () => {
        if (await confirmAction(t('common.delete'), t('budgets.deleteConfirm'), t('common.delete'), t('common.cancel'))) {
          remove.mutate(undefined, { onSuccess: () => router.back() });
        }
      }}
    />
  );
}
