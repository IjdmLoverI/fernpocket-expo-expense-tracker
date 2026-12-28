import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { useSettings } from '@/state/settings';
import { useToasts } from '@/state/toast';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { authenticate } from './biometrics';
import { Icon } from '@/components/Icon';

/** Re-locks after this long in the background, so a quick switch to the camera does not ask again. */
const GRACE_MS = 30_000;

/**
 * Covers the app with a lock screen on start and after time in the background when the
 * biometric lock is on. The web build has no biometric API, so the gate is skipped there.
 */
export function LockGate() {
  const enabled = useSettings((state) => state.appLock) && Platform.OS !== 'web';
  // Only a launch with the lock already on starts locked; switching it on in Settings does not lock the open session.
  const [launchLocked, setLaunchLocked] = useState(enabled);
  return enabled ? <Lock lockedAtStart={launchLocked} onStarted={() => setLaunchLocked(false)} /> : null;
}

function Lock({ lockedAtStart, onStarted }: { lockedAtStart: boolean; onStarted: () => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [locked, setLocked] = useState(lockedAtStart);
  const [failed, setFailed] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const prompting = useRef(false);

  const unlock = async () => {
    if (prompting.current) return;
    prompting.current = true;
    setFailed(false);
    try {
      const ok = await authenticate(t('lock.prompt'), t('common.cancel'));
      if (ok) setLocked(false);
      else setFailed(true);
    } finally {
      prompting.current = false;
    }
  };
  const onAppState = useEffectEvent((state: string) => {
    if (state === 'background') backgroundedAt.current = Date.now();
    if (state === 'active' && backgroundedAt.current !== null) {
      if (Date.now() - backgroundedAt.current > GRACE_MS) {
        setLocked(true);
        // On iOS toasts are drawn above this screen and may show amounts.
        useToasts.setState({ toasts: [] });
        void unlock();
      }
      backgroundedAt.current = null;
    }
  });
  const onMount = useEffectEvent(() => {
    if (lockedAtStart) void unlock();
    onStarted();
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', onAppState);
    onMount();
    return () => subscription.remove();
  }, []);

  if (!locked) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: colors.background }]} accessibilityViewIsModal>
      <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
        <Icon name="lock-outline" size={36} color={colors.primary} />
      </View>
      <AppText variant="title" accessibilityRole="header">
        {t('lock.title')}
      </AppText>
      <AppText tone="muted" align="center">
        {failed ? t('lock.failed') : t('lock.body')}
      </AppText>
      <Button label={t('lock.unlock')} icon="fingerprint" onPress={unlock} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl },
  icon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
});
