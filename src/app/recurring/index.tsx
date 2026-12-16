import { Stack, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Card, CategoryIcon, Divider, EmptyState, ListRow } from '@/components/Surfaces';
import { useFormat } from '@/hooks/useFormat';
import { useCategories, useRecurringRules, useWallets } from '@/state/queries';

export default function RecurringScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const format = useFormat();
  const rules = useRecurringRules();
  const wallets = useWallets(true);
  const categories = useCategories();

  return (
    <Screen inset={false}>
      <Stack.Screen options={{ headerRight: () => <Button label={t('common.add')} icon="plus" compact onPress={() => router.push('/recurring/new')} /> }} />
      <Card padded={false}>
        {(rules.data ?? []).length === 0 ? (
          <EmptyState icon="repeat" message={t('recurring.empty')} />
        ) : (
          (rules.data ?? []).map((rule, index) => {
            const wallet = wallets.data?.find((entry) => entry.id === rule.walletId);
            const category = categories.data?.find((entry) => entry.id === rule.categoryId);
            const amount = wallet ? format.money(rule.kind === 'expense' ? -rule.amountMinor : rule.amountMinor, wallet.currency) : '';
            const schedule = rule.interval > 1 ? `${t('recurring.everyN', { count: rule.interval })} · ${t(`recurring.${rule.frequency}`)}` : t(`recurring.${rule.frequency}`);
            const next = rule.paused ? t('recurring.paused') : rule.nextDate ? t('recurring.next', { date: format.dayFull(rule.nextDate) }) : '';
            return (
              <View key={rule.id}>
                {index > 0 ? <Divider /> : null}
                <ListRow
                  title={`${rule.note || category?.name || t('common.uncategorized')} · ${amount}`}
                  subtitle={[schedule, next].filter(Boolean).join(' · ')}
                  right={<CategoryIcon icon={category?.icon ?? 'repeat'} color={category?.color ?? null} size={32} />}
                  onPress={() => router.push(`/recurring/${rule.id}`)}
                />
              </View>
            );
          })
        )}
      </Card>
    </Screen>
  );
}

