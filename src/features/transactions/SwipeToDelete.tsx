import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { AppText } from '@/components/AppText';
import { Icon } from '@/components/Icon';

interface SwipeToDeleteProps {
  label: string;
  onDelete: () => void;
  children: ReactNode;
}

function DeleteAction({ progress, label, onPress }: { progress: SharedValue<number>; label: string; onPress: () => void }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.6, 1], [0, 0.8, 1]),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [0.7, 1]) }],
  }));
  return (
    <View style={styles.action}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.actionButton}>
        <Animated.View style={[styles.actionContent, style]}>
          <Icon name="trash-can-outline" size={22} color="#FFFFFF" />
          <AppText variant="caption" weight="700" style={styles.actionText}>
            {label}
          </AppText>
        </Animated.View>
      </Pressable>
    </View>
  );
}

/**
 * Swipe left to reveal Delete (with Undo afterwards). Screen reader users get the same command
 * as an accessibility action, and the edit screen has a Delete button too.
 */
export function SwipeToDelete({ label, onDelete, children }: SwipeToDeleteProps) {
  return (
    <Swipeable
      friction={1.6}
      rightThreshold={56}
      overshootRight={false}
      renderRightActions={(progress, _translation, methods: SwipeableMethods) => (
        <DeleteAction
          progress={progress}
          label={label}
          onPress={() => {
            methods.close();
            onDelete();
          }}
        />
      )}
    >
      <View accessibilityActions={[{ name: 'delete', label }]} onAccessibilityAction={(event) => event.nativeEvent.actionName === 'delete' && onDelete()}>
        {children}
      </View>
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  // Fixed dark red in both themes so the white label keeps a 5:1 contrast.
  action: { width: 96, justifyContent: 'center', backgroundColor: '#C2362F' },
  actionText: { color: '#FFFFFF' },
  actionButton: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  actionContent: { alignItems: 'center', gap: 2 },
});
