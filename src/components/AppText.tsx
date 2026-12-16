import { Text, type TextProps, type TextStyle } from 'react-native';
import { typography, type TypographyVariant } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  tone?: 'default' | 'muted' | 'primary' | 'danger' | 'warning' | 'income' | 'onPrimary';
  weight?: TextStyle['fontWeight'];
  align?: TextStyle['textAlign'];
  /** Numbers line up in columns and do not jump while typing. */
  tabular?: boolean;
}

/**
 * All app text goes through here so Dynamic Type / font scaling stays on everywhere.
 * Big display numbers cap the multiplier to keep balances on one line at the largest sizes.
 */
export function AppText({ variant = 'body', tone = 'default', weight, align, tabular, style, maxFontSizeMultiplier, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  const color = {
    default: colors.text,
    muted: colors.textMuted,
    primary: colors.primary,
    danger: colors.danger,
    warning: colors.warning,
    income: colors.income,
    onPrimary: colors.onPrimary,
  }[tone];

  return (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? (variant === 'display' ? 1.4 : 2)}
      style={[
        typography[variant],
        { color },
        weight ? { fontWeight: weight } : null,
        align ? { textAlign: align } : null,
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
      {...rest}
    />
  );
}
