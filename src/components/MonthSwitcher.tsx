import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { shiftMonth, type MonthKey } from '@/domain/date';
import { useFormat } from '@/hooks/useFormat';
import { spacing } from '@/theme/tokens';
import { AppText } from './AppText';
import { IconButton } from './Button';

export function MonthSwitcher({ month, onChange, max }: { month: MonthKey; onChange: (month: MonthKey) => void; max?: MonthKey }) {
  const { t } = useTranslation();
  const format = useFormat();
  const atMax = max !== undefined && month >= max;
  return (
    <View style={styles.row}>
      <IconButton icon="chevron-left" label={t('common.previousMonth')} onPress={() => onChange(shiftMonth(month, -1))} filled />
      <AppText variant="headline" accessibilityLiveRegion="polite" testID="month-label">
        {format.month(month)}
      </AppText>
      <IconButton
        icon="chevron-right"
        label={t('common.nextMonth')}
        onPress={() => onChange(shiftMonth(month, 1))}
        disabled={atMax}
        style={atMax ? styles.disabled : undefined}
        filled
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginBottom: spacing.md },
  disabled: { opacity: 0.35 },
});
