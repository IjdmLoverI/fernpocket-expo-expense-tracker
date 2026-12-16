import { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { addDays, daysInMonthKey, monthKeyOf, monthStart, shiftMonth, weekdayMondayFirst, type LocalDate } from '@/domain/date';
import { useFormat } from '@/hooks/useFormat';
import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { IconButton } from './Button';
import { Chip, FieldLabel } from './Inputs';

interface DateFieldProps {
  label: string;
  value: LocalDate;
  today: LocalDate;
  onChange: (value: LocalDate) => void;
  error?: string;
}

/** Today / Yesterday shortcuts plus a month calendar that works the same on iOS, Android and web. */
export function DateField({ label, value, today, onChange, error }: DateFieldProps) {
  const { t } = useTranslation();
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const yesterday = addDays(today, -1);
  const custom = value !== today && value !== yesterday;

  return (
    <View>
      <FieldLabel>{label}</FieldLabel>
      <View style={styles.chips}>
        <Chip label={t('common.today')} selected={value === today} onPress={() => onChange(today)} />
        <Chip label={t('common.yesterday')} selected={value === yesterday} onPress={() => onChange(yesterday)} />
        <Chip
          role="button"
          icon="calendar-month-outline"
          label={custom ? format.dayFull(value) : t('common.pickDate')}
          accessibilityLabel={`${t('common.pickDate')}, ${format.dayFull(value)}`}
          selected={custom}
          onPress={() => setOpen(true)}
        />
      </View>
      {error ? (
        <AppText variant="caption" tone="danger">
          {error}
        </AppText>
      ) : null}
      <CalendarModal visible={open} value={value} today={today} onClose={() => setOpen(false)} onPick={(date) => { onChange(date); setOpen(false); }} />
    </View>
  );
}

function CalendarModal({ visible, value, today, onClose, onPick }: { visible: boolean; value: LocalDate; today: LocalDate; onClose: () => void; onPick: (date: LocalDate) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const format = useFormat();
  const [month, setMonth] = useState(monthKeyOf(value));

  const cells = useMemo(() => {
    const first = monthStart(month);
    const offset = weekdayMondayFirst(first);
    const days = Array.from({ length: daysInMonthKey(month) }, (_, index) => addDays(first, index));
    return [...Array<null>(offset).fill(null), ...days];
  }, [month]);

  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, index) => format.weekdayShort(addDays('2026-11-02', index))), [format]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel={t('common.close')} accessibilityRole="button">
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]} onPress={() => undefined} accessibilityViewIsModal>
          <View style={styles.header}>
            <IconButton icon="chevron-left" label={t('common.previousMonth')} onPress={() => setMonth(shiftMonth(month, -1))} />
            <AppText variant="headline" accessibilityRole="header" accessibilityLiveRegion="polite">
              {format.month(month)}
            </AppText>
            <IconButton icon="chevron-right" label={t('common.nextMonth')} onPress={() => setMonth(shiftMonth(month, 1))} />
          </View>
          <View style={styles.grid}>
            {weekdays.map((day) => (
              <View key={day} style={styles.cell}>
                <AppText variant="caption" tone="muted">
                  {day}
                </AppText>
              </View>
            ))}
            {cells.map((date, index) =>
              date === null ? (
                <View key={`blank-${index}`} style={styles.cell} />
              ) : (
                <Pressable
                  key={date}
                  accessibilityRole="radio"
                  accessibilityLabel={format.dayFull(date)}
                  aria-checked={date === value}
                  onPress={() => onPick(date)}
                  style={[
                    styles.cell,
                    styles.day,
                    date === value && { backgroundColor: colors.primary },
                    date === today && date !== value && { borderColor: colors.primary, borderWidth: 1 },
                  ]}
                >
                  <AppText tone={date === value ? 'onPrimary' : 'default'} weight={date === today ? '700' : '400'}>
                    {Number(date.slice(8))}
                  </AppText>
                </Pressable>
              ),
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  sheet: { borderRadius: radius.xl, padding: spacing.lg, maxWidth: 420, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, minHeight: touchTarget.min, alignItems: 'center', justifyContent: 'center' },
  day: { borderRadius: radius.pill },
});
