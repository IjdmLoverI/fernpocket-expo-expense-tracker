import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { BudgetArt, ReceiptArt, WalletArt } from '@/components/Illustrations';
import { Chip, FieldLabel, SegmentedControl, SwitchRow, TextField } from '@/components/Inputs';
import { Screen } from '@/components/Screen';
import { Card } from '@/components/Surfaces';
import { CURRENCY_CODES, parseAmount, type CurrencyCode } from '@/domain/money';
import { completeOnboarding } from '@/features/onboarding/setup';
import { i18n, LANGUAGE_NAMES, LANGUAGES, type Language } from '@/i18n';
import { LEDGER, useToday } from '@/state/queries';
import { useServices } from '@/state/services';
import { useSettings } from '@/state/settings';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

const ART = [WalletArt, ReceiptArt, BudgetArt];

export default function OnboardingScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { colors } = useTheme();
  const { repos } = useServices();
  const queryClient = useQueryClient();
  const today = useToday();
  const settings = useSettings();

  const slides = t('onboarding.slides', { returnObjects: true }) as readonly { title: string; body: string }[];
  const [step, setStep] = useState(0);
  const [currency, setCurrency] = useState<CurrencyCode>(settings.mainCurrency);
  const [walletName, setWalletName] = useState('');
  const [balance, setBalance] = useState('');
  const [withDemo, setWithDemo] = useState(true);
  const [saving, setSaving] = useState(false);
  const [balanceError, setBalanceError] = useState(false);

  const setLanguage = (language: Language) => {
    settings.update({ language });
    void i18n.changeLanguage(language);
  };

  const finish = async () => {
    const openingBalanceMinor = balance.trim() ? parseAmount(balance, currency) : 0;
    if (openingBalanceMinor === null) {
      setBalanceError(true);
      return;
    }
    setSaving(true);
    try {
      await completeOnboarding(repos, {
        language: settings.language,
        currency,
        walletName: walletName || t('onboarding.walletNameDefault'),
        openingBalanceMinor,
        withDemo,
        today,
      });
      settings.update({ onboarded: true, mainCurrency: currency, demoData: withDemo });
      await queryClient.invalidateQueries({ queryKey: [LEDGER] });
      router.replace('/');
    } finally {
      setSaving(false);
    }
  };

  const total = slides.length + 1;
  const progress = (
    <View style={styles.dots} accessible accessibilityLabel={t('onboarding.step', { current: step + 1, total })}>
      {Array.from({ length: total }, (_, index) => (
        <View key={index} style={[styles.dot, { backgroundColor: index === step ? colors.primary : colors.track, width: index === step ? 24 : 8 }]} />
      ))}
    </View>
  );

  if (step < slides.length) {
    const Art = ART[step];
    const slide = slides[step];
    return (
      <Screen
        footer={
          <View style={styles.footer}>
            <Button label={t('onboarding.skip')} variant="ghost" onPress={() => setStep(slides.length)} testID="onboarding-skip" />
            <Button label={t('onboarding.next')} icon="arrow-right" onPress={() => setStep(step + 1)} style={styles.grow} testID="onboarding-next" />
          </View>
        }
      >
        {progress}
        <Animated.View key={step} entering={FadeIn.duration(260)} exiting={FadeOut.duration(120)} style={styles.slide}>
          <Art size={220} />
          <AppText variant="display" align="center" accessibilityRole="header">
            {slide.title}
          </AppText>
          <AppText tone="muted" align="center">
            {slide.body}
          </AppText>
        </Animated.View>
      </Screen>
    );
  }

  return (
    <Screen footer={<Button label={t('onboarding.start')} icon="check" onPress={finish} loading={saving} testID="onboarding-start" />}>
      {progress}
      <AppText variant="display" accessibilityRole="header">
        {t('onboarding.setupTitle')}
      </AppText>
      <AppText tone="muted" style={styles.subtitle}>
        {t('onboarding.setupBody')}
      </AppText>

      <View style={styles.section}>
        <FieldLabel>{t('onboarding.language')}</FieldLabel>
        <SegmentedControl label={t('onboarding.language')} value={settings.language} onChange={setLanguage} options={LANGUAGES.map((code) => ({ value: code, label: LANGUAGE_NAMES[code] }))} />
      </View>

      <View style={styles.section}>
        <FieldLabel>{t('onboarding.currency')}</FieldLabel>
        <View style={styles.wrap}>
          {CURRENCY_CODES.map((code) => (
            <Chip key={code} label={code} selected={code === currency} onPress={() => setCurrency(code)} />
          ))}
        </View>
      </View>

      <Card style={[styles.section, styles.demo, { borderColor: withDemo ? colors.warning : colors.border }]} padded={false}>
        <SwitchRow label={t('onboarding.demoToggle')} hint={t('onboarding.demoHint')} value={withDemo} onValueChange={setWithDemo} />
      </Card>

      {!withDemo ? (
        <Animated.View entering={FadeIn} style={styles.fields}>
          <TextField label={t('onboarding.walletName')} placeholder={t('onboarding.walletNameDefault')} value={walletName} onChangeText={setWalletName} maxLength={40} testID="onboarding-wallet" />
          <TextField
            label={`${t('onboarding.openingBalance')}, ${currency}`}
            placeholder="0"
            value={balance}
            onChangeText={(text) => {
              setBalance(text);
              setBalanceError(false);
            }}
            keyboardType="numbers-and-punctuation"
            inputMode="decimal"
            error={balanceError ? t('wallets.balanceError') : undefined}
            testID="onboarding-balance"
          />
        </Animated.View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 6, alignSelf: 'center', marginBottom: spacing.xl },
  dot: { height: 8, borderRadius: radius.pill },
  slide: { alignItems: 'center', gap: spacing.lg, paddingTop: spacing.lg },
  footer: { flexDirection: 'row', gap: spacing.md },
  grow: { flex: 1 },
  subtitle: { marginTop: spacing.xs },
  section: { marginTop: spacing.xl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  demo: { borderWidth: 1 },
  fields: { gap: spacing.lg, marginTop: spacing.xl },
});
