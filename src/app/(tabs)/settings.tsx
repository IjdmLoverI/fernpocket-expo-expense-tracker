import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { confirmAction } from '@/components/confirm';
import { Chip, SegmentedControl, SwitchRow } from '@/components/Inputs';
import { Screen } from '@/components/Screen';
import { Card, Divider, ListRow, SectionHeader } from '@/components/Surfaces';
import { config, hostOf } from '@/config';
import { CURRENCY_CODES } from '@/domain/money';
import { exportTransactionsCsv } from '@/features/export/exportCsv';
import { biometricsAvailable } from '@/features/lock/biometrics';
import { resetLedger } from '@/features/onboarding/setup';
import { LANGUAGE_NAMES, LANGUAGES, i18n } from '@/i18n';
import { useInvalidateLedger, useToday } from '@/state/queries';
import { useServices } from '@/state/services';
import { useSettings, type ThemePreference } from '@/state/settings';
import { showToast } from '@/state/toast';
import { spacing } from '@/theme/tokens';

const REMINDER_HOURS = [9, 13, 19, 20, 21] as const;

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const services = useServices();
  const settings = useSettings();
  const invalidate = useInvalidateLedger();
  const today = useToday();
  const [lockSupported, setLockSupported] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web') void biometricsAvailable().then(setLockSupported);
  }, []);

  const setLanguage = (language: (typeof LANGUAGES)[number]) => {
    settings.update({ language });
    void i18n.changeLanguage(language);
  };

  const toggleReminder = async (enabled: boolean) => {
    if (enabled && !(await services.notifier.requestPermission())) {
      showToast({ message: t('settings.notificationsDenied'), tone: 'warning' });
      return;
    }
    settings.update({ dailyReminder: enabled });
    await services.notifier.scheduleDailyReminder(enabled ? settings.reminderHour : null, {
      title: t('notifications.reminderTitle'),
      body: t('notifications.reminderBody'),
    });
  };

  const setReminderHour = async (hour: number) => {
    settings.update({ reminderHour: hour });
    if (settings.dailyReminder) {
      await services.notifier.scheduleDailyReminder(hour, { title: t('notifications.reminderTitle'), body: t('notifications.reminderBody') });
    }
  };

  const toggleBudgetAlerts = async (enabled: boolean) => {
    if (enabled) await services.notifier.requestPermission();
    settings.update({ budgetAlerts: enabled });
  };

  const exportAll = async () => {
    const rows = await services.repos.transactions.exportRows();
    if (rows.length === 0) {
      showToast({ message: t('activity.exportEmpty'), tone: 'warning' });
      return;
    }
    await exportTransactionsCsv(rows, 'all', t('settings.exportAll'));
    showToast({ message: t('activity.exported', { count: rows.length }), tone: 'success' });
  };

  const syncNow = async () => {
    setSyncing(true);
    try {
      const result = await services.sync.sync();
      await invalidate();
      showToast({ message: t('settings.syncDone', { pushed: result.pushed, pulled: result.pulled }), tone: 'success' });
    } catch (error) {
      showToast({ message: t('settings.syncFailed', { reason: error instanceof Error ? error.message : String(error) }), tone: 'danger' });
    } finally {
      setSyncing(false);
    }
  };

  const reset = async (withDemo: boolean) => {
    const ok = await confirmAction(
      withDemo ? t('settings.resetDemo') : t('settings.eraseAll'),
      withDemo ? t('settings.resetConfirm') : t('settings.eraseConfirm'),
      withDemo ? t('common.done') : t('common.delete'),
      t('common.cancel'),
    );
    if (!ok) return;
    await resetLedger(services.repos, { withDemo, language: settings.language, currency: settings.mainCurrency, today });
    await invalidate();
    if (withDemo) {
      settings.update({ demoData: true });
    } else {
      settings.update({ demoData: false, onboarded: false });
      router.replace('/onboarding');
    }
  };

  return (
    <Screen title={t('settings.title')}>
      <SectionHeader title={t('settings.appearance')} />
      <Card style={styles.card}>
        <SegmentedControl<ThemePreference>
          label={t('settings.theme')}
          value={settings.theme}
          onChange={(theme) => settings.update({ theme })}
          options={[
            { value: 'system', label: t('settings.themeSystem') },
            { value: 'light', label: t('settings.themeLight') },
            { value: 'dark', label: t('settings.themeDark') },
          ]}
        />
        <SegmentedControl
          label={t('settings.language')}
          value={settings.language}
          onChange={setLanguage}
          options={LANGUAGES.map((code) => ({ value: code, label: LANGUAGE_NAMES[code] }))}
        />
      </Card>

      <SectionHeader title={t('settings.money')} />
      <Card padded={false}>
        <View style={styles.inner}>
          <AppText variant="caption" weight="600" tone="muted">
            {t('settings.mainCurrency')}
          </AppText>
          <View style={styles.wrap}>
            {CURRENCY_CODES.map((code) => (
              <Chip key={code} label={code} selected={settings.mainCurrency === code} onPress={() => settings.update({ mainCurrency: code })} />
            ))}
          </View>
        </View>
        <Divider />
        <ListRow icon="wallet-outline" title={t('settings.wallets')} onPress={() => router.push('/wallets')} />
        <Divider />
        <ListRow icon="shape-outline" title={t('settings.categories')} onPress={() => router.push('/categories')} />
        <Divider />
        <ListRow icon="repeat" title={t('settings.recurring')} onPress={() => router.push('/recurring')} />
      </Card>

      <SectionHeader title={t('settings.security')} />
      <Card padded={false}>
        {Platform.OS === 'web' ? (
          <ListRow icon="fingerprint" title={t('settings.appLock')} subtitle={t('settings.appLockWeb')} />
        ) : (
          <SwitchRow
            label={t('settings.appLock')}
            value={settings.appLock}
            disabled={lockSupported === false}
            hint={lockSupported === false ? t('settings.appLockUnavailable') : undefined}
            onValueChange={(appLock) => settings.update({ appLock })}
          />
        )}
      </Card>

      <SectionHeader title={t('settings.notifications')} />
      <Card padded={false}>
        <SwitchRow label={t('settings.budgetAlerts')} value={settings.budgetAlerts} onValueChange={toggleBudgetAlerts} hint={Platform.OS === 'web' ? t('settings.notificationsWeb') : undefined} />
        <Divider />
        <SwitchRow label={t('settings.dailyReminder')} value={settings.dailyReminder} onValueChange={toggleReminder} disabled={Platform.OS === 'web'} />
        {settings.dailyReminder ? (
          <View style={styles.inner}>
            <AppText variant="caption" weight="600" tone="muted">
              {t('settings.reminderTime')}
            </AppText>
            <View style={styles.wrap}>
              {REMINDER_HOURS.map((hour) => (
                <Chip key={hour} label={`${String(hour).padStart(2, '0')}:00`} selected={settings.reminderHour === hour} onPress={() => setReminderHour(hour)} />
              ))}
            </View>
          </View>
        ) : null}
      </Card>

      <SectionHeader title={t('settings.receipts')} />
      <Card padded={false}>
        <ListRow
          icon={services.extractor.mode === 'demo' ? 'flask-outline' : 'cloud-outline'}
          title={services.extractor.mode === 'demo' ? t('settings.extractorDemo') : t('settings.extractorRest', { host: hostOf(config.receiptApiUrl) })}
        />
      </Card>

      <SectionHeader title={t('settings.data')} />
      <Card padded={false}>
        <ListRow icon="file-delimited-outline" title={t('settings.exportAll')} onPress={exportAll} />
        <Divider />
        <ListRow icon="cloud-sync-outline" title={t('settings.sync')} subtitle={services.sync.enabled ? hostOf(services.sync.label) : t('settings.syncOff')} />
        {services.sync.enabled ? (
          <View style={styles.inner}>
            <Button label={t('settings.syncNow')} icon="sync" variant="secondary" loading={syncing} onPress={syncNow} />
          </View>
        ) : null}
        <Divider />
        <ListRow icon="flask-outline" title={t('settings.resetDemo')} onPress={() => reset(true)} />
        <Divider />
        <ListRow icon="delete-forever-outline" title={t('settings.eraseAll')} onPress={() => reset(false)} />
      </Card>

      <SectionHeader title={t('settings.about')} />
      <Card style={styles.card}>
        <AppText weight="600">{t('common.appName')}</AppText>
        <AppText variant="caption" tone="muted">
          {t('settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}
        </AppText>
        <AppText variant="caption" tone="muted">
          {t('settings.aboutBody')}
        </AppText>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  inner: { padding: spacing.lg, gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
