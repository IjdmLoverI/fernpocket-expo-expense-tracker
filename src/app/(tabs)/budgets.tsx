import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { MonthSwitcher } from '@/components/MonthSwitcher';
import { Screen } from '@/components/Screen';
import { Card, EmptyState } from '@/components/Surfaces';
import { BudgetCard } from '@/features/budgets/BudgetCard';
import { useBudgets, useCurrentMonth } from '@/state/queries';
import { spacing } from '@/theme/tokens';

export default function BudgetsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const currentMonth = useCurrentMonth();
  const [month, setMonth] = useState(currentMonth);
  const budgets = useBudgets(month);

  return (
    <Screen
      title={t('budgets.title')}
      headerRight={<Button label={t('budgets.add')} icon="plus" compact onPress={() => router.push('/budget/new')} testID="add-budget" />}
    >
      <MonthSwitcher month={month} onChange={setMonth} max={currentMonth} />
      {budgets.data && budgets.data.length > 0 ? (
        <View style={styles.list}>
          {budgets.data.map((budget) => (
            <BudgetCard key={budget.id} budget={budget} onPress={() => router.push(`/budget/${budget.id}`)} />
          ))}
        </View>
      ) : budgets.isFetched ? (
        <Card>
          <EmptyState icon="chart-donut" message={t('budgets.empty')} action={<Button label={t('budgets.add')} variant="secondary" onPress={() => router.push('/budget/new')} />} />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
});
