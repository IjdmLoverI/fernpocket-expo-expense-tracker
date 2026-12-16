import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { ProgressBar } from '@/components/ProgressBar';
import { CategoryIcon } from '@/components/Surfaces';
import type { BudgetWithProgress } from '@/db/repositories/budgets';
import { useFormat } from '@/hooks/useFormat';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/components/Icon';

interface BudgetCardProps {
  budget: BudgetWithProgress;
  onPress?: () => void;
  compact?: boolean;
}

export function BudgetCard({ budget, onPress, compact }: BudgetCardProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const format = useFormat();
  const { progress, currency } = budget;
  const name = budget.categoryName ?? t('budgets.overall');
  const statusText = t(`budgets.status.${progress.status}`);
  // The dashboard and the Budgets tab can both be mounted, so their test ids differ.
  const idSuffix = `${compact ? 'home-' : ''}${budget.categoryId ?? 'overall'}`;
  const statusTone = progress.status === 'over' ? 'danger' : progress.status === 'warning' ? 'warning' : 'muted';

  const detail =
    progress.status === 'over'
      ? t('budgets.over', { amount: format.money(-progress.remainingMinor, currency) })
      : [
          t('budgets.left', { amount: format.money(progress.remainingMinor, currency) }),
          progress.daysLeft > 0 ? t('budgets.perDay', { amount: format.money(progress.dailyAllowanceMinor, currency) }) : null,
        ]
          .filter(Boolean)
          .join(' · ');

  const body = (
    <>
      <View style={styles.header}>
        {budget.categoryId ? (
          <CategoryIcon icon={budget.categoryIcon} color={budget.categoryColor} size={compact ? 32 : 40} />
        ) : (
          <View style={[styles.overallIcon, { backgroundColor: colors.primarySoft, width: compact ? 32 : 40, height: compact ? 32 : 40 }]}>
            <Icon name="chart-donut" size={compact ? 18 : 22} color={colors.primary} />
          </View>
        )}
        <View style={styles.titles}>
          <AppText variant="headline" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="caption" tone="muted" tabular>
            {t('budgets.spentOf', { spent: format.money(progress.spentMinor, currency), limit: format.money(progress.limitMinor, currency) })}
          </AppText>
        </View>
        <AppText variant="callout" weight="700" tone={statusTone} tabular testID={`budget-percent-${idSuffix}`}>
          {progress.percent} %
        </AppText>
      </View>
      <ProgressBar
        ratio={progress.ratio}
        status={progress.status}
        markerRatio={budget.alertThreshold / 100}
        label={t('budgets.progressLabel', { name, percent: progress.percent, status: statusText })}
        testID={`budget-bar-${idSuffix}`}
      />
      {!compact ? (
        <View style={styles.footer}>
          <AppText variant="caption" tone={statusTone === 'muted' ? 'muted' : statusTone} weight="600">
            {statusText}
          </AppText>
          <AppText variant="caption" tone="muted" style={styles.detail} align="right">
            {detail}
          </AppText>
        </View>
      ) : null}
    </>
  );

  const containerStyle = [styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, compact && styles.compact];
  if (!onPress) return <View style={containerStyle}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityHint={t('common.edit')} onPress={onPress} style={({ pressed }) => [...containerStyle, pressed && { opacity: 0.85 }]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg, gap: spacing.md },
  compact: { padding: spacing.md, gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  overallIcon: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1, gap: 2 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  detail: { flex: 1 },
});
