import { useEffect, useEffectEvent, useRef } from 'react';
import { AppState } from 'react-native';
import { todayLocal } from '@/domain/date';
import { useLedgerMutation } from '@/state/queries';
import { useServices } from '@/state/services';
import { useSettings } from '@/state/settings';

/** Bootstrap adds due payments at launch; this does it when the app comes back on a later day. */
export function useRecurringCatchUp() {
  const { repos, now } = useServices();
  const { mutate } = useLedgerMutation((today: string) => repos.recurring.materializeDue(today));
  const lastRun = useRef(todayLocal(now()));

  const onAppState = useEffectEvent((state: string) => {
    const today = todayLocal(now());
    const previous = lastRun.current;
    if (state !== 'active' || today === previous || !useSettings.getState().onboarded) return;
    lastRun.current = today;
    mutate(today, { onError: () => { lastRun.current = previous; } });
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', onAppState);
    return () => subscription.remove();
  }, []);
}
