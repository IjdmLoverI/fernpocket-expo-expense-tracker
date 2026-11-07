import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { BarChart, PieChart } from 'react-native-gifted-charts';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Chip } from '@/components/Inputs';
import { MonthSwitcher } from '@/components/MonthSwitcher';
import { Screen } from '@/components/Screen';
import { Card, CategoryIcon, EmptyState, SectionHeader } from '@/components/Surfaces';
import { daysInMonthKey, monthKeyOf, shiftMonth } from '@/domain/date';
import { currencyExponent, type CurrencyCode } from '@/domain/money';
import { useFormat } from '@/hooks/useFormat';
import { useCurrentMonth, useSpendingByCategory, useToday, useTrend, useUsedCurrencies } from '@/state/queries';
import { useSettings } from '@/state/settings';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const toMajor = (minor: number, currency: CurrencyCode) => minor / 10 ** currencyExponent(currency);

export default function InsightsScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const format = useFormat();
  const { width } = useWindowDimensions();
  const today = useToday();
  const currentMonth = useCurrentMonth();
  const mainCurrency = useSettings((state) => state.mainCurrency);
  const [month, setMonth] = useState(currentMonth);
  // Follows the main currency until the user picks another one here.
  const [picked, setCurrency] = useState<CurrencyCode | null>(null);
  const currency = picked ?? mainCurrency;
  const currencies = useUsedCurrencies();

  const byCategory = useSpendingByCategory(month, currency);
  const trend = useTrend(month, currency);
  const previous = useSpendingByCategory(shiftMonth(month, -1), currency);

  const rows = byCategory.data ?? [];
  const total = rows.reduce((sum, row) => sum + row.totalMinor, 0);
  const previousTotal = (previous.data ?? []).reduce((sum, row) => sum + row.totalMinor, 0);
  const elapsedDays = month === monthKeyOf(today) ? Number(today.slice(8)) : daysInMonthKey(month);
  const change = previousTotal > 0 ? Math.round(((total - previousTotal) / previousTotal) * 100) : null;
  const top = rows[0];

  const chartWidth = Math.min(width, 640) - spacing.lg * 2 - spacing.lg * 2;
  const pieData = rows.map((row) => ({ value: toMajor(row.totalMinor, currency), color: row.color ?? colors.textMuted }));
  const pieSummary = rows
    .map((row) => `${row.name ?? t('common.uncategorized')} ${Math.round((row.totalMinor / Math.max(total, 1)) * 100)} %`)
    .join(', ');

  const trendPoints = trend.data ?? [];
  const barData = trendPoints.flatMap((point) => [
    {
      value: toMajor(point.expenseMinor, currency),
      label: format.monthShort(point.month),
      frontColor: colors.primary,
      spacing: 4,
      labelWidth: 48,
      labelTextStyle: { color: colors.textMuted, fontSize: 12 },
    },
    { value: toMajor(point.incomeMinor, currency), frontColor: colors.accent },
  ]);
  const trendSummary = trendPoints.map((point) => `${format.monthShort(point.month)} ${format.money(point.expenseMinor, currency, { compact: true })}`).join(', ');
  const barSlot = Math.max(10, Math.floor((chartWidth - 48) / (trendPoints.length * 2 + trendPoints.length)));

  const currencyOptions = [...new Set([mainCurrency, ...(currencies.data ?? [])])];

  return (
    <Screen title={t('insights.title')}>
      <MonthSwitcher month={month} onChange={setMonth} max={currentMonth} />
      {currencyOptions.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} accessibilityLabel={t('insights.currency')}>
          {currencyOptions.map((code) => (
            <Chip key={code} label={code} selected={code === currency} onPress={() => setCurrency(code)} />
          ))}
        </ScrollView>
      ) : null}

      <View style={styles.stats}>
        <Stat label={t('insights.totalSpent')} value={format.money(total, currency)} hint={change === null ? undefined : `${change > 0 ? '+' : ''}${change} % ${t('insights.vsLastMonth')}`} />
        <Stat label={t('insights.avgPerDay')} value={format.money(Math.round(total / Math.max(elapsedDays, 1)), currency)} />
      </View>

      <SectionHeader title={t('insights.byCategory')} />
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon="chart-arc" message={t('insights.noData')} />
        ) : (
          <>
            <View style={styles.pie} accessible accessibilityRole="image" accessibilityLabel={t('insights.chartSummary', { items: pieSummary })} testID="category-chart">
              <PieChart
                data={pieData}
                donut
                radius={Math.min(110, chartWidth / 2.6)}
                innerRadius={Math.min(72, chartWidth / 4)}
                innerCircleColor={colors.surface}
                strokeColor={colors.surface}
                strokeWidth={2}
                centerLabelComponent={() => (
                  <View style={styles.center}>
                    <AppText variant="caption" tone="muted">
                      {t('insights.totalSpent')}
                    </AppText>
                    <AppText variant="headline" tabular>
                      {format.money(total, currency, { compact: true })}
                    </AppText>
                  </View>
                )}
              />
            </View>
            <View style={styles.legend}>
              {rows.map((row) => (
                <View key={row.categoryId ?? 'none'} style={styles.legendRow}>
                  <CategoryIcon icon={row.icon} color={row.color} size={32} />
                  <AppText style={styles.legendName} numberOfLines={1}>
                    {row.name ?? t('common.uncategorized')}
                  </AppText>
                  <AppText variant="caption" tone="muted" tabular>
                    {Math.round((row.totalMinor / total) * 100)} %
                  </AppText>
                  <AppText weight="600" tabular style={styles.legendAmount}>
                    {format.money(row.totalMinor, currency)}
                  </AppText>
                </View>
              ))}
            </View>
          </>
        )}
      </Card>

      <SectionHeader title={t('insights.trend')} />
      <Card>
        <View accessible accessibilityRole="image" accessibilityLabel={t('insights.trendSummary', { items: trendSummary })} testID="trend-chart">
          <BarChart
            data={barData}
            width={chartWidth - 40}
            height={180}
            barWidth={barSlot}
            spacing={barSlot}
            initialSpacing={8}
            roundedTop
            noOfSections={4}
            yAxisThickness={0}
            xAxisThickness={1}
            xAxisColor={colors.border}
            rulesColor={colors.border}
            rulesType="solid"
            yAxisTextStyle={{ color: colors.textMuted, fontSize: 11 }}
            yAxisLabelWidth={40}
            formatYLabel={(label: string) => compactNumber(Number(label))}
            isAnimated
            animationDuration={500}
            disableScroll
          />
        </View>
        <View style={styles.keys}>
          <Key color={colors.primary} label={t('insights.expenses')} />
          <Key color={colors.accent} label={t('insights.income')} />
        </View>
      </Card>
      {top ? (
        <AppText variant="caption" tone="muted" style={styles.footnote}>
          {t('insights.topCategory')}: {top.name ?? t('common.uncategorized')} · {format.money(top.totalMinor, currency)}
        </AppText>
      ) : null}
    </Screen>
  );
}

function compactNumber(value: number): string {
  if (value >= 1_000_000) return `${Math.round(value / 100_000) / 10}M`;
  if (value >= 1_000) return `${Math.round(value / 100) / 10}k`;
  return String(Math.round(value));
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <AppText variant="headline" tabular numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
      {hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

function Key({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.key}>
      <View style={[styles.swatch, { backgroundColor: color }]} />
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { gap: spacing.sm, marginBottom: spacing.md },
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: spacing.md, gap: 2 },
  pie: { alignItems: 'center', paddingVertical: spacing.md },
  center: { alignItems: 'center' },
  legend: { gap: spacing.sm, marginTop: spacing.md },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  legendName: { flex: 1 },
  legendAmount: { minWidth: 96, textAlign: 'right' },
  keys: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.md },
  key: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  footnote: { marginTop: spacing.md },
});
