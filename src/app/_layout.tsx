import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AppText } from '@/components/AppText';
import { ToastHost } from '@/components/Overlays';
import { createAppServices } from '@/features/bootstrap';
import { LockGate } from '@/features/lock/LockGate';
import { useRecurringCatchUp } from '@/features/recurring/useRecurringCatchUp';
import { initI18n } from '@/i18n';
import { createQueryClient } from '@/state/queryClient';
import { ServicesProvider, type AppServices } from '@/state/services';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';

initI18n();
void SplashScreen.preventAutoHideAsync().catch(() => undefined);

const queryClient = createQueryClient();

function Navigator() {
  const { t } = useTranslation();
  const { colors, scheme } = useTheme();
  useRecurringCatchUp();
  const modal = { presentation: 'modal' as const, headerShown: true, title: '' };

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: t('common.appName') }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, title: t('common.appName') }} />
        <Stack.Screen name="transaction/new" options={{ ...modal, title: t('transaction.newExpense') }} />
        <Stack.Screen name="transaction/[id]" options={{ ...modal, title: t('transaction.editTitle') }} />
        <Stack.Screen name="receipt/scan" options={{ ...modal, title: t('receipt.title') }} />
        <Stack.Screen name="receipt/result" options={{ ...modal, title: t('receipt.resultTitle') }} />
        <Stack.Screen name="budget/new" options={{ ...modal, title: t('budgets.newTitle') }} />
        <Stack.Screen name="budget/[id]" options={{ ...modal, title: t('budgets.editTitle') }} />
        <Stack.Screen name="wallets/index" options={{ title: t('wallets.title') }} />
        <Stack.Screen name="wallets/new" options={{ ...modal, title: t('wallets.newTitle') }} />
        <Stack.Screen name="wallets/[id]" options={{ ...modal, title: t('wallets.editTitle') }} />
        <Stack.Screen name="categories/index" options={{ title: t('categories.title') }} />
        <Stack.Screen name="categories/new" options={{ ...modal, title: t('categories.newTitle') }} />
        <Stack.Screen name="categories/[id]" options={{ ...modal, title: t('categories.editTitle') }} />
        <Stack.Screen name="recurring/index" options={{ title: t('recurring.title') }} />
        <Stack.Screen name="recurring/new" options={{ ...modal, title: t('recurring.newTitle') }} />
        <Stack.Screen name="recurring/[id]" options={{ ...modal, title: t('recurring.editTitle') }} />
      </Stack>
      <ToastHost />
      <LockGate />
    </>
  );
}

function BootScreen({ error }: { error?: Error }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.boot, { backgroundColor: colors.background }]}>
      {error ? (
        <>
          <AppText variant="headline">Fernpocket could not open its database</AppText>
          <AppText tone="muted" align="center">
            {error.message}
          </AppText>
        </>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </View>
  );
}

export default function RootLayout() {
  const [services, setServices] = useState<AppServices | null>(null);
  const [error, setError] = useState<Error | undefined>();

  useEffect(() => {
    createAppServices()
      .then(setServices)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason : new Error(String(reason))))
      .finally(() => void SplashScreen.hideAsync().catch(() => undefined));
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          {services ? (
            <QueryClientProvider client={queryClient}>
              <ServicesProvider services={services}>
                <Navigator />
              </ServicesProvider>
            </QueryClientProvider>
          ) : (
            <BootScreen error={error} />
          )}
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
});
