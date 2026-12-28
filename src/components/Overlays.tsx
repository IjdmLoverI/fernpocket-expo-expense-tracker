import { useEffect, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';
import { useTranslation } from 'react-i18next';
import { useToasts, type Toast } from '@/state/toast';
import { radius, spacing, touchTarget } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { AppText } from './AppText';
import { IconButton, usePressScale, type IconName } from './Button';
import { Icon } from './Icon';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Fab({ label, onPress, icon = 'plus', testID }: { label: string; onPress: () => void; icon?: IconName; testID?: string }) {
  const { colors } = useTheme();
  const press = usePressScale(0.92);
  const { width } = useWindowDimensions();
  // Stay inside the centred 640 px content column on wide windows.
  const right = Math.max(spacing.lg, (width - 640) / 2);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={testID}
      onPress={onPress}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
      style={[styles.fab, { right, backgroundColor: colors.primary, shadowColor: '#000' }, press.style]}
    >
      <Icon name={icon} size={28} color={colors.onPrimary} />
    </AnimatedPressable>
  );
}

function ToastItem({ toast }: { toast: Toast }) {
  const { colors } = useTheme();
  const dismiss = useToasts((state) => state.dismiss);

  useEffect(() => {
    const timer = setTimeout(() => dismiss(toast.id), toast.durationMs);
    return () => clearTimeout(timer);
  }, [dismiss, toast.durationMs, toast.id]);

  const icon: IconName = { info: 'information-outline', success: 'check-circle-outline', warning: 'alert-outline', danger: 'alert-octagon-outline' }[toast.tone] as IconName;
  const tint = { info: colors.primary, success: colors.success, warning: colors.warning, danger: colors.danger }[toast.tone];

  return (
    <Animated.View
      entering={FadeInDown.springify().damping(18)}
      exiting={FadeOutDown.duration(180)}
      accessibilityLiveRegion="polite"
      role="status"
      style={[styles.toast, { backgroundColor: colors.text }]}
    >
      <Icon name={icon} size={20} color={tint === colors.primary ? colors.background : tint} />
      <AppText style={[styles.toastText, { color: colors.background }]}>{toast.message}</AppText>
      {toast.action ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            toast.action?.onPress();
            dismiss(toast.id);
          }}
          style={styles.toastAction}
        >
          <AppText weight="700" style={{ color: colors.background }}>
            {toast.action.label}
          </AppText>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

/** Snackbars for confirmations, undo and in-app budget alerts (the web has no system notifications here). */
export function ToastHost() {
  const toasts = useToasts((state) => state.toasts);
  const insets = useSafeAreaInsets();
  const host = (
    <View pointerEvents="box-none" style={[styles.toastHost, { bottom: insets.bottom + 84 + 72 }]}>
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </View>
  );
  // iOS draws native modal screens above the root view, so a toast there needs its own window.
  return Platform.OS === 'ios' && toasts.length > 0 ? <FullWindowOverlay>{host}</FullWindowOverlay> : host;
}

interface SheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

export function Sheet({ visible, title, onClose, children }: SheetProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.sheetRoot}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={onClose} />
        <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.surface, paddingBottom: insets.bottom + spacing.md }]}>
          <View style={styles.sheetHeader}>
            <AppText variant="headline" accessibilityRole="header">
              {title}
            </AppText>
            <IconButton icon="close" label={t('common.close')} onPress={onClose} />
          </View>
          <ScrollView contentContainerStyle={styles.sheetContent}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export function OptionRow({ label, selected, onPress, left }: { label: string; selected: boolean; onPress: () => void; left?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      aria-checked={selected}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && { backgroundColor: colors.surfaceAlt }]}
    >
      {left}
      <AppText style={styles.optionText}>{label}</AppText>
      <Icon name={selected ? 'check-circle' : 'checkbox-blank-circle-outline'} size={22} color={selected ? colors.primary : colors.border} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  toastHost: { position: 'absolute', left: spacing.lg, right: spacing.lg, gap: spacing.sm, alignItems: 'center' },
  toast: {
    width: '100%',
    maxWidth: 560,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    minHeight: touchTarget.comfortable,
  },
  toastText: { flex: 1, paddingVertical: spacing.sm },
  toastAction: { minHeight: touchTarget.min, minWidth: touchTarget.min, justifyContent: 'center', paddingHorizontal: spacing.md },
  sheetRoot: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, maxHeight: '80%', width: '100%', maxWidth: 640, alignSelf: 'center' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: spacing.lg, paddingRight: spacing.sm, paddingTop: spacing.sm },
  sheetContent: { paddingBottom: spacing.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: touchTarget.comfortable, paddingHorizontal: spacing.lg },
  optionText: { flex: 1 },
});
