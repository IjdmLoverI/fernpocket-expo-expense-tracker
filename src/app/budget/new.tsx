import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { DuplicateBudgetError } from '@/db/repositories/budgets';
import type { BudgetInput } from '@/domain/types';
import { BudgetForm } from '@/features/budgets/BudgetForm';
import { useCategories, useLedgerMutation, useUsedCurrencies } from '@/state/queries';
import { useServices } from '@/state/services';
import { useSettings } from '@/state/settings';

export default function NewBudgetScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { repos } = useServices();
  const mainCurrency = useSettings((state) => state.mainCurrency);
  const categories = useCategories('expense');
  const currencies = useUsedCurrencies();
  const create = useLedgerMutation((input: BudgetInput) => repos.budgets.create(input));

  if (!categories.data || !currencies.data) return null;
  return (
    <BudgetForm
      title={t('budgets.newTitle')}
      categories={categories.data}
      currencies={[...new Set([mainCurrency, ...currencies.data])]}
      defaultCurrency={mainCurrency}
      saving={create.isPending}
      error={create.error instanceof DuplicateBudgetError ? t('budgets.duplicate') : create.error ? t('common.somethingWrong') : null}
      onSubmit={(input) => create.mutate(input, { onSuccess: () => router.back() })}
    />
  );
}
