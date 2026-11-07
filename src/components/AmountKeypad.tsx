import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { currencyExponent, CURRENCIES, type CurrencyCode } from '@/domain/money';
import { displayKeypadValue, pressKey, type KeypadKey } from '@/domain/keypad';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { usePressScale } from './Button';
import { Icon } from './Icon';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'back'],
];

interface AmountKeypadProps {
  value: string;
  currency: CurrencyCode;
  decimalSeparator: string;
  onChange: (value: string) => void;
}

function Key({ keyName, label, accessibilityLabel, onPress, disabled }: { keyName: KeypadKey; label: string; accessibilityLabel: string; onPress: (key: KeypadKey) => void; disabled?: boolean }) {
  const { colors } = useTheme();
  const press = usePressScale(0.92);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      aria-disabled={Boolean(disabled)}
      disabled={disabled}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      onPress={() => onPress(keyName)}
      onLongPress={keyName === 'back' ? () => onPress('clear') : undefined}
      testID={`key-${keyName}`}
      style={[styles.key, { backgroundColor: colors.surface, borderColor: colors.border, opacity: disabled ? 0.35 : 1 }, press.style]}
    >
      {keyName === 'back' ? (
        <Icon name="backspace-outline" size={24} color={colors.text} />
      ) : (
        <AppText variant="title" weight="500">
          {label}
        </AppText>
      )}
    </AnimatedPressable>
  );
}

/** Calculator-style amount entry; the reducer in domain/keypad enforces the currency's decimals. */
export function AmountKeypad({ value, currency, decimalSeparator, onChange }: AmountKeypadProps) {
  const { t } = useTranslation();
  const noDecimals = currencyExponent(currency) === 0;

  const handle = (key: KeypadKey) => {
    const next = pressKey(value, key, currency);
    if (next !== value) {
      onChange(next);
      if (Platform.OS !== 'web') void Haptics.selectionAsync();
    }
  };

  return (
    <View style={styles.grid}>
      {ROWS.map((row) => (
        <View key={row.join('')} style={styles.row}>
          {row.map((key) => (
            <Key
              key={key}
              keyName={key}
              label={key === '.' ? decimalSeparator : key}
              accessibilityLabel={key === '.' ? t('transaction.keypad.decimal') : key === 'back' ? t('transaction.keypad.backspace') : key}
              onPress={handle}
              disabled={key === '.' && noDecimals}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

export function AmountDisplay({ value, currency, decimalSeparator, kind, label }: { value: string; currency: CurrencyCode; decimalSeparator: string; kind: 'expense' | 'income'; label: string }) {
  const { colors } = useTheme();
  const text = displayKeypadValue(value, decimalSeparator);
  return (
    <View style={styles.display} accessible accessibilityRole="text" accessibilityLabel={`${label}: ${text} ${currency}`} accessibilityLiveRegion="polite">
      <AppText variant="title" tone="muted">
        {kind === 'expense' ? '−' : '+'}
      </AppText>
      <AppText
        variant="display"
        tabular
        numberOfLines={1}
        adjustsFontSizeToFit
        testID="amount-display"
        style={[styles.amount, { color: kind === 'income' ? colors.income : colors.text }]}
      >
        {text}
      </AppText>
      <AppText variant="title" tone="muted">
        {CURRENCIES[currency].symbol}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  key: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  display: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  amount: { fontSize: 44, lineHeight: 52, flexShrink: 1 },
});
