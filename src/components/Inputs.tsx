import { Pressable, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';
import { radius, spacing, touchTarget, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import type { IconName } from './Button';
import { Icon } from './Icon';

interface ChipProps {
  label: string;
  selected?: boolean;
  /** "radio" for one choice out of a group (the default); "button" for chips that open a picker. */
  role?: 'radio' | 'button';
  onPress: () => void;
  icon?: IconName;
  color?: string;
  accessibilityLabel?: string;
}

export function Chip({ label, selected = false, role = 'radio', onPress, icon, color, accessibilityLabel }: ChipProps) {
  const { colors } = useTheme();
  const accent = color ?? colors.primary;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? label}
      aria-checked={role === 'radio' ? selected : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? `${accent}26` : colors.surface,
          borderColor: selected ? accent : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={18} color={selected ? accent : colors.textMuted} /> : null}
      <AppText variant="callout" weight={selected ? '600' : '500'} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}

export function SegmentedControl<T extends string>({ value, options, onChange, label }: SegmentedProps<T>) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segmented, { backgroundColor: colors.surfaceAlt }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <AppText variant="callout" weight={selected ? '700' : '500'} tone={selected ? 'default' : 'muted'} numberOfLines={1}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

interface FieldProps extends TextInputProps {
  label: string;
  error?: string;
  hint?: string;
}

export function TextField({ label, error, hint, style, ...rest }: FieldProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <AppText variant="caption" weight="600" tone="muted">
        {label}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        placeholderTextColor={colors.textMuted}
        style={[
          styles.input,
          { color: colors.text, backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
          style,
        ]}
        {...rest}
      />
      {error ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite" role="alert">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" tone="muted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

export function SwitchRow({ label, value, onValueChange, hint, disabled }: { label: string; value: boolean; onValueChange: (value: boolean) => void; hint?: string; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.switchRow}>
      <View style={styles.switchText}>
        <AppText>{label}</AppText>
        {hint ? (
          <AppText variant="caption" tone="muted">
            {hint}
          </AppText>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ true: colors.primary, false: colors.track }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

export function FieldLabel({ children }: { children: string }) {
  return (
    <AppText variant="caption" weight="600" tone="muted" style={styles.fieldLabel}>
      {children}
    </AppText>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },
  segment: {
    flex: 1,
    minHeight: touchTarget.min - 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md - 2,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: spacing.sm,
  },
  field: { gap: 6 },
  input: {
    ...typography.body,
    minHeight: touchTarget.comfortable,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  switchRow: {
    minHeight: touchTarget.comfortable,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  switchText: { flex: 1, gap: 2 },
  fieldLabel: { marginBottom: 6 },
});
