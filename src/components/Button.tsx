import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type { IconName } from './Icon';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Shared press feedback: a small spring scale that runs on the UI thread. */
export function usePressScale(pressedScale = 0.96) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return {
    style,
    onPressIn: () => {
      scale.set(withSpring(pressedScale, { damping: 20, stiffness: 400 }));
    },
    onPressOut: () => {
      scale.set(withSpring(1, { damping: 14, stiffness: 300 }));
    },
  };
}

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: IconName;
  loading?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
}

export function Button({ label, variant = 'primary', icon, loading, fullWidth, style, disabled, compact, ...rest }: ButtonProps) {
  const { colors } = useTheme();
  const press = usePressScale();
  const palette = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    secondary: { bg: colors.surfaceAlt, fg: colors.text, border: colors.border },
    ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
    danger: { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerSoft },
  }[variant];
  const inactive = disabled || loading;

  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={Boolean(inactive)}
      aria-busy={Boolean(loading)}
      disabled={inactive}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[
        styles.button,
        compact && styles.compact,
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: inactive ? 0.55 : 1 },
        fullWidth && styles.fullWidth,
        press.style,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <View style={styles.content}>
          {icon ? <Icon name={icon} size={20} color={palette.fg} /> : null}
          <AppText variant="callout" weight="600" style={{ color: palette.fg }} numberOfLines={2} align="center">
            {label}
          </AppText>
        </View>
      )}
    </AnimatedPressable>
  );
}

interface IconButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  icon: IconName;
  label: string;
  size?: number;
  tone?: 'default' | 'primary' | 'danger' | 'onPrimary';
  filled?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Icon-only control; always carries an accessibility label and a 44 pt hit area. */
export function IconButton({ icon, label, size = 22, tone = 'default', filled, style, ...rest }: IconButtonProps) {
  const { colors } = useTheme();
  const press = usePressScale(0.9);
  const color = { default: colors.text, primary: colors.primary, danger: colors.danger, onPrimary: colors.onPrimary }[tone];
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.icon, filled && { backgroundColor: colors.surfaceAlt }, press.style, style]}
      {...rest}
    >
      <Icon name={icon} size={size} color={color} />
    </AnimatedPressable>
  );
}

export function ButtonRow({ children }: { children: ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

const styles = StyleSheet.create({
  button: {
    minHeight: touchTarget.comfortable,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: { minHeight: touchTarget.min, paddingHorizontal: spacing.md },
  fullWidth: { alignSelf: 'stretch' },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  icon: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap' },
});
