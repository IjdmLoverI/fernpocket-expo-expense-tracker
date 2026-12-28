import { useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/Button';
import { Chip } from '@/components/Inputs';
import { MonthSwitcher } from '@/components/MonthSwitcher';
import { Fab, OptionRow, Sheet } from '@/components/Overlays';
import { CategoryIcon, EmptyState } from '@/components/Surfaces';
import { monthEnd, monthStart, type MonthKey } from '@/domain/date';
import type { TransactionFilter, TransactionKind, TransactionView } from '@/domain/types';
import { exportTransactionsCsv } from '@/features/export/exportCsv';
import { SwipeToDelete } from '@/features/transactions/SwipeToDelete';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import { useFormat } from '@/hooks/useFormat';
import { useCategories, useCurrentMonth, useDeleteTransaction, useRestoreTransaction, useTransactionCount, useTransactions, useWallets } from '@/state/queries';
import { useServices } from '@/state/services';
import { showToast } from '@/state/toast';
import { radius, spacing, touchTarget, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/components/Icon';

const PAGE_SIZE = 500;

interface Section {
  title: string;
  total: string;
  data: TransactionView[];
}

export default function ActivityScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const format = useFormat();
  const { repos } = useServices();
  const currentMonth = useCurrentMonth();

  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [kind, setKind] = useState<TransactionKind | undefined>();
  const [walletId, setWalletId] = useState<string | undefined>();
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [month, setMonth] = useState<MonthKey | null>(currentMonth);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [sheet, setSheet] = useState<'wallet' | 'category' | null>(null);

  const filter: TransactionFilter = useMemo(
    () => ({
      search: deferredSearch.trim() || undefined,
      kind,
      walletId,
      categoryIds: categoryIds.length ? categoryIds : undefined,
      from: month ? monthStart(month) : undefined,
      to: month ? monthEnd(month) : undefined,
    }),
    [categoryIds, deferredSearch, kind, month, walletId],
  );

  const transactions = useTransactions({ ...filter, limit });
  const count = useTransactionCount(filter).data ?? 0;
  const wallets = useWallets(true);
  const categories = useCategories();
  const remove = useDeleteTransaction();
  const restore = useRestoreTransaction();

  const sections: Section[] = useMemo(() => {
    const byDay = new Map<string, TransactionView[]>();
    for (const row of transactions.data ?? []) byDay.set(row.occurredOn, [...(byDay.get(row.occurredOn) ?? []), row]);
    return [...byDay.entries()].map(([day, rows]) => {
      const currency = rows[0].currency;
      const sameCurrency = rows.every((row) => row.currency === currency);
      const net = rows.reduce((sum, row) => sum + (row.kind === 'income' ? row.amountMinor : -row.amountMinor), 0);
      return { title: format.dayLong(day), total: sameCurrency ? format.money(net, currency, { signed: true }) : '', data: rows };
    });
  }, [format, transactions.data]);

  const onDelete = (id: string) => {
    remove.mutate(id, {
      onSuccess: () =>
        showToast({ message: t('activity.deleted'), action: { label: t('common.undo'), onPress: () => restore.mutate(id) } }),
    });
  };

  const onExport = async () => {
    const rows = await repos.transactions.exportRows(filter);
    if (rows.length === 0) {
      showToast({ message: t('activity.exportEmpty'), tone: 'warning' });
      return;
    }
    await exportTransactionsCsv(rows, month ?? 'all', t('activity.export'));
    showToast({ message: t('activity.exported', { count: rows.length }), tone: 'success' });
  };

  const walletName = wallets.data?.find((wallet) => wallet.id === walletId)?.name;

  const header = (
    <View style={styles.header}>
      <View style={styles.titleRow}>
        <AppText variant="display" accessibilityRole="header" style={styles.title}>
          {t('activity.title')}
        </AppText>
        <IconButton icon="tray-arrow-up" label={t('activity.export')} onPress={onExport} filled testID="export-csv" />
      </View>

      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Icon name="magnify" size={22} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('activity.searchPlaceholder')}
          placeholderTextColor={colors.textMuted}
          accessibilityLabel={t('activity.search')}
          returnKeyType="search"
          style={[styles.searchInput, { color: colors.text }]}
          testID="search-input"
        />
        {search ? <IconButton icon="close-circle" label={t('activity.clearSearch')} onPress={() => setSearch('')} size={20} /> : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label={t('activity.all')} selected={!kind} onPress={() => setKind(undefined)} />
        <Chip label={t('activity.expenses')} selected={kind === 'expense'} onPress={() => setKind('expense')} />
        <Chip label={t('activity.income')} selected={kind === 'income'} onPress={() => setKind('income')} />
        <Chip role="button" icon="wallet-outline" label={walletName ?? t('activity.allWallets')} selected={Boolean(walletId)} onPress={() => setSheet('wallet')} />
        <Chip
          role="button"
          icon="shape-outline"
          label={categoryIds.length ? t('activity.categoriesCount', { count: categoryIds.length }) : t('activity.allCategories')}
          selected={categoryIds.length > 0}
          onPress={() => setSheet('category')}
        />
        <Chip role="button" icon="calendar-blank-outline" label={t('activity.allTime')} selected={month === null} onPress={() => setMonth(month === null ? currentMonth : null)} />
      </ScrollView>

      {month ? <MonthSwitcher month={month} onChange={setMonth} max={currentMonth} /> : null}
      <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite" testID="result-count">
        {t('activity.resultCount', { count })}
      </AppText>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <SectionList
        testID="activity-list"
        sections={sections}
        onEndReached={() => {
          if ((transactions.data?.length ?? 0) >= limit) setLimit(limit + PAGE_SIZE);
        }}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <AppText variant="overline" tone="muted">
              {section.title}
            </AppText>
            <AppText variant="caption" tone="muted" tabular accessibilityLabel={`${t('activity.dayTotal')} ${section.total}`}>
              {section.total}
            </AppText>
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <View
            style={[
              styles.item,
              { backgroundColor: colors.surface, borderColor: colors.border },
              index === 0 && styles.first,
              index === section.data.length - 1 && styles.last,
            ]}
          >
            <SwipeToDelete label={t('activity.deleteAction')} onDelete={() => onDelete(item.id)}>
              <TransactionRow transaction={item} onPress={(id) => router.push(`/transaction/${id}`)} />
            </SwipeToDelete>
          </View>
        )}
        ListEmptyComponent={transactions.isFetched ? <EmptyState icon="text-search" message={t('activity.empty')} /> : undefined}
      />

      <Fab label={t('home.addExpense')} onPress={() => router.push('/transaction/new?kind=expense')} testID="fab-add-activity" />

      <Sheet visible={sheet === 'wallet'} title={t('activity.filterWallet')} onClose={() => setSheet(null)}>
        <OptionRow label={t('activity.allWallets')} selected={!walletId} onPress={() => { setWalletId(undefined); setSheet(null); }} />
        {(wallets.data ?? []).map((wallet) => (
          <OptionRow key={wallet.id} label={wallet.name} selected={walletId === wallet.id} onPress={() => { setWalletId(wallet.id); setSheet(null); }} />
        ))}
      </Sheet>

      <Sheet visible={sheet === 'category'} title={t('activity.filterCategories')} onClose={() => setSheet(null)}>
        <OptionRow label={t('activity.allCategories')} selected={categoryIds.length === 0} onPress={() => setCategoryIds([])} />
        {(categories.data ?? []).map((category) => (
          <OptionRow
            key={category.id}
            label={category.name}
            left={<CategoryIcon icon={category.icon} color={category.color} size={32} />}
            selected={categoryIds.includes(category.id)}
            onPress={() =>
              setCategoryIds((current) => (current.includes(category.id) ? current.filter((id) => id !== category.id) : [...current, category.id]))
            }
          />
        ))}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, width: '100%', maxWidth: 672, alignSelf: 'center' },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { flex: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingLeft: spacing.md,
    minHeight: touchTarget.comfortable,
  },
  searchInput: { ...typography.body, flex: 1, minHeight: touchTarget.comfortable, paddingVertical: spacing.sm },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: spacing.lg, marginBottom: spacing.xs, gap: spacing.md },
  item: { borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  first: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  last: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
});
