import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { lastMonths, monthKeyOf, todayLocal, type MonthKey } from '@/domain/date';
import type { CurrencyCode } from '@/domain/money';
import type { TransactionFilter, TransactionInput, TransactionKind } from '@/domain/types';
import { findCrossedAlerts, strongestPerBudget, type BudgetAlert } from '@/features/budgets/alerts';
import { useServices } from './services';

/** Every query that reads the ledger lives under this root, so one invalidation refreshes all screens. */
export const LEDGER = 'ledger';

export const keys = {
  wallets: (archived: boolean) => [LEDGER, 'wallets', archived] as const,
  wallet: (id: string) => [LEDGER, 'wallet', id] as const,
  categories: (kind?: TransactionKind) => [LEDGER, 'categories', kind ?? 'all'] as const,
  transactions: (filter: TransactionFilter) => [LEDGER, 'transactions', filter] as const,
  transactionCount: (filter: TransactionFilter) => [LEDGER, 'transactionCount', filter] as const,
  transaction: (id: string) => [LEDGER, 'transaction', id] as const,
  budgets: (month: MonthKey) => [LEDGER, 'budgets', month] as const,
  budget: (id: string) => [LEDGER, 'budget', id] as const,
  totals: (month: MonthKey) => [LEDGER, 'totals', month] as const,
  byCategory: (month: MonthKey, currency: CurrencyCode) => [LEDGER, 'byCategory', month, currency] as const,
  trend: (month: MonthKey, currency: CurrencyCode) => [LEDGER, 'trend', month, currency] as const,
  recurring: () => [LEDGER, 'recurring'] as const,
  recurringRule: (id: string) => [LEDGER, 'recurringRule', id] as const,
  currencies: () => [LEDGER, 'currencies'] as const,
};

export function useToday() {
  const { now } = useServices();
  return todayLocal(now());
}

export function useCurrentMonth(): MonthKey {
  return monthKeyOf(useToday());
}

export function useWallets(includeArchived = false) {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.wallets(includeArchived), queryFn: () => repos.wallets.list(includeArchived) });
}

export function useWallet(id: string | undefined) {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.wallet(id ?? ''), queryFn: () => repos.wallets.get(id!), enabled: Boolean(id) });
}

export function useCategories(kind?: TransactionKind) {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.categories(kind), queryFn: () => repos.categories.list(kind) });
}

export function useTransactions(filter: TransactionFilter) {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.transactions(filter), queryFn: () => repos.transactions.list(filter), placeholderData: (previous) => previous });
}

export function useTransactionCount(filter: TransactionFilter) {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.transactionCount(filter), queryFn: () => repos.transactions.count(filter), placeholderData: (previous) => previous });
}

export function useTransaction(id: string | undefined) {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.transaction(id ?? ''), queryFn: () => repos.transactions.get(id!), enabled: Boolean(id) });
}

export function useBudgets(month: MonthKey) {
  const { repos } = useServices();
  const today = useToday();
  return useQuery({ queryKey: keys.budgets(month), queryFn: () => repos.budgets.withProgress(month, today) });
}

export function useBudget(id: string | undefined) {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.budget(id ?? ''), queryFn: () => repos.budgets.get(id!), enabled: Boolean(id) });
}

export function useMonthTotals(month: MonthKey) {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.totals(month), queryFn: () => repos.transactions.totalsByCurrency(month) });
}

export function useSpendingByCategory(month: MonthKey, currency: CurrencyCode) {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.byCategory(month, currency), queryFn: () => repos.transactions.spendingByCategory(month, currency) });
}

export function useTrend(month: MonthKey, currency: CurrencyCode, count = 6) {
  const { repos } = useServices();
  return useQuery({
    queryKey: keys.trend(month, currency),
    queryFn: () => repos.transactions.monthlyTrend(lastMonths(month, count), currency),
  });
}

export function useRecurringRules() {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.recurring(), queryFn: () => repos.recurring.list() });
}

export function useRecurringRule(id: string | undefined) {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.recurringRule(id ?? ''), queryFn: () => repos.recurring.get(id!), enabled: Boolean(id) });
}

export function useUsedCurrencies() {
  const { repos } = useServices();
  return useQuery({ queryKey: keys.currencies(), queryFn: () => repos.transactions.usedCurrencies() });
}

export function useInvalidateLedger() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: [LEDGER] });
}

export interface SaveTransactionArgs {
  id?: string;
  input: TransactionInput;
}

/**
 * Saves a transaction and reports which budget alerts the change crossed. The alert is
 * claimed in the database first, so it fires once per budget, level and month.
 */
export function useSaveTransaction(onAlerts?: (alerts: BudgetAlert[]) => void) {
  const { repos } = useServices();
  const invalidate = useInvalidateLedger();
  const today = useToday();

  return useMutation({
    mutationFn: async ({ id, input }: SaveTransactionArgs) => {
      const month = monthKeyOf(input.occurredOn);
      const before = await repos.budgets.withProgress(month, today);
      const savedId = id ? (await repos.transactions.update(id, input), id) : await repos.transactions.create(input);
      const after = await repos.budgets.withProgress(month, today);

      const fired: BudgetAlert[] = [];
      for (const alert of strongestPerBudget(findCrossedAlerts(before, after, month))) {
        if (await repos.budgets.claimAlert(alert.budget.id, month, alert.threshold)) fired.push(alert);
      }
      return { id: savedId, alerts: fired };
    },
    onSuccess: async ({ alerts }) => {
      await invalidate();
      if (alerts.length > 0) onAlerts?.(alerts);
    },
  });
}

export function useDeleteTransaction() {
  const { repos } = useServices();
  const invalidate = useInvalidateLedger();
  return useMutation({
    mutationFn: (id: string) => repos.transactions.remove(id),
    onSuccess: () => invalidate(),
  });
}

export function useRestoreTransaction() {
  const { repos } = useServices();
  const invalidate = useInvalidateLedger();
  return useMutation({
    mutationFn: (id: string) => repos.transactions.restore(id),
    onSuccess: () => invalidate(),
  });
}

/** Generic ledger mutation for the smaller forms (wallets, categories, budgets, rules). */
export function useLedgerMutation<TArgs, TResult>(work: (args: TArgs) => Promise<TResult>) {
  const invalidate = useInvalidateLedger();
  return useMutation({ mutationFn: work, onSuccess: () => invalidate() });
}
