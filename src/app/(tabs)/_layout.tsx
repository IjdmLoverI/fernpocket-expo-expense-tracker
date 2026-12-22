import { useWindowDimensions } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { IconName } from '@/components/Button';
import { useSettings } from '@/state/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { Icon } from '@/components/Icon';

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['home-variant', 'home-variant-outline'],
  activity: ['format-list-bulleted-square', 'format-list-bulleted'],
  budgets: ['chart-donut', 'chart-donut'],
  insights: ['chart-box', 'chart-box-outline'],
  settings: ['cog', 'cog-outline'],
};

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const onboarded = useSettings((state) => state.onboarded);
  const { width } = useWindowDimensions();
  // On wide windows the tab buttons stay under the centred 640 px content column.
  const sidePadding = Math.max(0, (width - 640) / 2);

  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { backgroundColor: colors.tabBar, borderTopColor: colors.border, minHeight: 60, paddingHorizontal: sidePadding },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginHorizontal: 0 },
        tabBarItemStyle: { minHeight: 48, paddingHorizontal: 0 },
        tabBarIcon: ({ focused, color, size }) => {
          const [active, inactive] = ICONS[route.name] ?? ['circle', 'circle-outline'];
          return <Icon name={focused ? active : inactive} size={size} color={color as string} />;
        },
        sceneStyle: { backgroundColor: colors.background },
      })}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarButtonTestID: 'tab-home' }} />
      <Tabs.Screen name="activity" options={{ title: t('tabs.activity'), tabBarButtonTestID: 'tab-activity' }} />
      <Tabs.Screen name="budgets" options={{ title: t('tabs.budgets'), tabBarButtonTestID: 'tab-budgets' }} />
      <Tabs.Screen name="insights" options={{ title: t('tabs.insights'), tabBarButtonTestID: 'tab-insights' }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), tabBarButtonTestID: 'tab-settings' }} />
    </Tabs>
  );
}
