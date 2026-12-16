import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { BudgetStatus } from '@/domain/budget';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

interface ProgressBarProps {
  ratio: number;
  status: BudgetStatus;
  label: string;
  height?: number;
  /** Where the alert threshold sits, drawn as a tick on the track. */
  markerRatio?: number;
  testID?: string;
}

/** Budget bar that grows on the UI thread when spending changes. Overspend fills the bar and turns red. */
export function ProgressBar({ ratio, status, label, height = 10, markerRatio, testID }: ProgressBarProps) {
  const { colors } = useTheme();
  const target = Math.max(0, Math.min(1, ratio));
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.set(withTiming(target, { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, [progress, target]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  const color = { ok: colors.success, warning: colors.warning, over: colors.danger }[status];
  const percent = Math.round(ratio * 100);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(percent, 100)}
      aria-valuetext={`${percent} %`}
      testID={testID}
      style={[styles.track, { height, backgroundColor: colors.track }]}
    >
      <Animated.View testID={testID ? `${testID}-fill` : undefined} style={[styles.fill, { backgroundColor: color }, fill]} />
      {markerRatio !== undefined && markerRatio < 1 ? (
        <View style={[styles.marker, { left: `${markerRatio * 100}%`, backgroundColor: colors.surface }]} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
  marker: { position: 'absolute', top: 0, bottom: 0, width: 2, opacity: 0.9 },
});
