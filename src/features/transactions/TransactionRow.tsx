import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { CategoryIcon } from '@/components/Surfaces';
import type { TransactionView } from '@/domain/types';
import { useFormat } from '@/hooks/useFormat';
import { spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/components/Icon';

interface TransactionRowProps {
  transaction: TransactionView;
  onPress: (id: string) => void;
  showDate?: boolean;
}

export const TransactionRow = memo(function TransactionRow({ transaction, onPress, showDate }: TransactionRowProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const format = useFormat();
  const amount = format.money(transaction.kind === 'expense' ? -transaction.amountMinor : transaction.amountMinor, transaction.currency, {
    signed: transaction.kind === 'income',
  });
  const title = transaction.merchant || transaction.note || transaction.categoryName || t('common.uncategorized');
  const subtitle = [transaction.categoryName ?? t('common.uncategorized'), transaction.walletName, showDate ? format.day(transaction.occurredOn) : null]
    .filter(Boolean)
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${amount}, ${subtitle}`}
      accessibilityHint={t('common.edit')}
      onPress={() => onPress(transaction.id)}
      testID={`transaction-${transaction.id}`}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.surfaceAlt : colors.surface }]}
    >
      <CategoryIcon icon={transaction.categoryIcon} color={transaction.categoryColor} />
      <View style={styles.text}>
        <AppText numberOfLines={1} weight="500">
          {title}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {subtitle}
        </AppText>
      </View>
      <View style={styles.amount}>
        <AppText weight="600" tabular tone={transaction.kind === 'income' ? 'income' : 'default'}>
          {amount}
        </AppText>
        <View style={styles.badges}>
          {transaction.photoUri ? <Icon name="receipt-text-outline" size={14} color={colors.textMuted} /> : null}
          {transaction.recurringRuleId ? <Icon name="repeat" size={14} color={colors.textMuted} /> : null}
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: touchTarget.comfortable + 16,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  text: { flex: 1, gap: 2 },
  amount: { alignItems: 'flex-end', gap: 2 },
  badges: { flexDirection: 'row', gap: 4, minHeight: 14 },
});
