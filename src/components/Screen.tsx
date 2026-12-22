import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';

interface ScreenProps extends Omit<ScrollViewProps, 'children'> {
  children: ReactNode;
  title?: string;
  headerRight?: ReactNode;
  /** Content pinned under the scroll area, such as a Save button. */
  footer?: ReactNode;
  scroll?: boolean;
  /** Screens shown inside a native stack header already get the top inset. */
  inset?: boolean;
}

/** Page frame: safe areas, background, a large title, and a centred column on wide web screens. */
export function Screen({ children, title, headerRight, footer, scroll = true, inset = true, contentContainerStyle, ...rest }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const header = title ? (
    <View style={styles.header}>
      <AppText variant="display" accessibilityRole="header" style={styles.title} numberOfLines={2}>
        {title}
      </AppText>
      {headerRight}
    </View>
  ) : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: inset ? insets.top : 0 }]}>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, { paddingBottom: (footer ? spacing.lg : spacing.xxl * 3) + insets.bottom }, contentContainerStyle]}
          {...rest}
        >
          <View style={styles.column}>
            {header}
            {children}
          </View>
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.fill]}>
          <View style={[styles.column, styles.fill]}>
            {header}
            {children}
          </View>
        </View>
      )}
      {footer ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md, borderTopColor: colors.border, backgroundColor: colors.background }]}>
          <View style={styles.column}>{footer}</View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  column: { width: '100%', minWidth: 700, maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, marginBottom: spacing.md },
  title: { flex: 1 },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
