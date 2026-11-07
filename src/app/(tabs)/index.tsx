import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Button, type IconName } from '@/components/Button';
import { Fab } from '@/components/Overlays';
import { Screen } from '@/components/Screen';
import { Card, DemoBadge, EmptyState, SectionHeader } from '@/components/Surfaces';
import type { CurrencyCode } from '@/domain/money';
import { BudgetCard } from '@/features/budgets/BudgetCard';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import { AddWalletCard, WalletCard } from '@/features/wallets/WalletCard';
import { useFormat } from '@/hooks/useFormat';
import { useBudgets, useCurrentMonth, useMonthTotals, useToday, useTransactions, useWallets } from '@/state/queries';
import { useServices } from '@/state/services';
import { useSettings } from '@/state/settings';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/components/Icon';

function greetingKey(hour: number) {
  if (hour < 12) return 'home.greetingMorning' as const;
  if (hour < 18) return 'home.greetingAfternoon' as const;
  return 'home.greetingEvening' as const;
}

export default function HomeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const format = useFormat();
  const { now } = useServices();
  const today = useToday();
  const month = useCurrentMonth();
  const mainCurrency = useSettings((state) => state.mainCurrency);
  const demoData = useSettings((state) => state.demoData);

  const wallets = useWallets();
  const totals = useMonthTotals(month);
  const budgets = useBudgets(month);
  const recent = useTransactions({ limit: 5 });

  const balances = new Map<CurrencyCode, number>();
  for (const wallet of wallets.data ?? []) balances.set(wallet.currency, (balances.get(wallet.currency) ?? 0) + wallet.balanceMinor);
  const mainBalance = balances.get(mainCurrency) ?? 0;
  const others = [...balances.entries()].filter(([currency]) => currency !== mainCurrency);
  const monthMain = totals.data?.find((row) => row.currency === mainCurrency);

  const quickActions: { label: string; icon: IconName; onPress: () => void; testID: string }[] = [
    { label: t('home.addExpense'), icon: 'minus-circle-outline', onPress: () => router.push('/transaction/new?kind=expense'), testID: 'quick-expense' },
    { label: t('home.addIncome'), icon: 'plus-circle-outline', onPress: () => router.push('/transaction/new?kind=income'), testID: 'quick-income' },
    { label: t('home.scanReceipt'), icon: 'receipt-text-outline', onPress: () => router.push('/receipt/scan'), testID: 'quick-scan' },
  ];

  return (
    <View style={styles.root}>
      <Screen>
        <View style={styles.greeting}>
          <View style={styles.greetingText}>
            <AppText variant="caption" tone="muted">
              {format.dayLong(today)}
            </AppText>
            <AppText variant="title" accessibilityRole="header">
              {t(greetingKey(now().getHours()))}
            </AppText>
          </View>
          {demoData ? <DemoBadge label={t('common.demoData')} /> : null}
        </View>

        <View style={[styles.balance, { backgroundColor: colors.primary }]} accessible accessibilityLabel={`${t('home.totalBalance')}: ${format.money(mainBalance, mainCurrency)}`}>
          <AppText variant="caption" tone="onPrimary">
            {t('home.totalBalance')}
          </AppText>
          <AppText variant="display" tone="onPrimary" tabular numberOfLines={1} adjustsFontSizeToFit testID="total-balance">
            {format.money(mainBalance, mainCurrency)}
          </AppText>
          {others.length > 0 ? (
            <AppText variant="caption" tone="onPrimary" numberOfLines={2}>
              {t('home.otherCurrencies')}: {others.map(([currency, minor]) => format.money(minor, currency)).join(' · ')}
            </AppText>
          ) : null}
          <View style={styles.monthRow}>
            <MonthStat icon="arrow-down" label={t('home.spent')} value={format.money(monthMain?.expenseMinor ?? 0, mainCurrency)} />
            <MonthStat icon="arrow-up" label={t('home.earned')} value={format.money(monthMain?.incomeMinor ?? 0, mainCurrency)} />
          </View>
        </View>

        <SectionHeader title={t('home.wallets')} action={{ label: t('common.seeAll'), onPress: () => router.push('/wallets') }} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.wallets}>
          {(wallets.data ?? []).map((wallet) => (
            <WalletCard key={wallet.id} wallet={wallet} onPress={() => router.push(`/wallets/${wallet.id}`)} />
          ))}
          <AddWalletCard label={t('home.addWallet')} onPress={() => router.push('/wallets/new')} />
        </ScrollView>

        <SectionHeader title={t('home.quickActions')} />
        <View style={styles.actions}>
          {quickActions.map((action) => (
            <Button key={action.testID} label={action.label} icon={action.icon} variant="secondary" onPress={action.onPress} testID={action.testID} style={styles.action} compact />
          ))}
        </View>

        <SectionHeader title={t('home.budgets')} action={{ label: t('common.seeAll'), onPress: () => router.push('/budgets') }} />
        {budgets.data && budgets.data.length > 0 ? (
          <View style={styles.stack}>
            {budgets.data.slice(0, 3).map((budget) => (
              <BudgetCard key={budget.id} budget={budget} compact onPress={() => router.push(`/budget/${budget.id}`)} />
            ))}
          </View>
        ) : (
          <Card>
            <EmptyState
              icon="chart-donut"
              message={t('home.noBudgets')}
              action={<Button label={t('home.createBudget')} variant="secondary" onPress={() => router.push('/budget/new')} />}
            />
          </Card>
        )}

        <SectionHeader title={t('home.recent')} action={{ label: t('common.seeAll'), onPress: () => router.push('/activity') }} />
        <Card padded={false} style={styles.list}>
          {recent.data && recent.data.length > 0 ? (
            recent.data.map((transaction) => (
              <TransactionRow key={transaction.id} transaction={transaction} showDate onPress={(id) => router.push(`/transaction/${id}`)} />
            ))
          ) : (
            <EmptyState icon="tray-arrow-down" message={t('home.noTransactions')} />
          )}
        </Card>
      </Screen>
      <Fab label={t('home.addExpense')} onPress={() => router.push('/transaction/new?kind=expense')} testID="fab-add" />
    </View>
  );
}

function MonthStat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.stat}>
      <Icon name={icon} size={18} color={colors.onPrimary} />
      <View style={styles.statText}>
        <AppText variant="caption" tone="onPrimary">
          {label}
        </AppText>
        <AppText variant="callout" tone="onPrimary" weight="700" tabular numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  greeting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginBottom: spacing.lg },
  greetingText: { flex: 1, gap: 2 },
  balance: { borderRadius: radius.xl, padding: spacing.xl, gap: spacing.xs },
  monthRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.md },
  // A darker inset keeps on-primary text above 4.5:1 in both themes.
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, padding: spacing.md, backgroundColor: 'rgba(0,0,0,0.18)' },
  statText: { flex: 1 },
  wallets: { gap: spacing.md, paddingRight: spacing.lg },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: { flexGrow: 1, flexBasis: 140 },
  stack: { gap: spacing.md },
  list: { overflow: 'hidden' },
});
