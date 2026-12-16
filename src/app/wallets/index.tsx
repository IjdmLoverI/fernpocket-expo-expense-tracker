import { Stack, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button, type IconName } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Card, Divider, ListRow } from '@/components/Surfaces';
import { useFormat } from '@/hooks/useFormat';
import { useWallets } from '@/state/queries';
import { Icon } from '@/components/Icon';

export default function WalletsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const format = useFormat();
  const wallets = useWallets(true);

  return (
    <Screen inset={false} headerRight={null}>
      <Stack.Screen options={{ headerRight: () => <Button label={t('common.add')} icon="plus" compact onPress={() => router.push('/wallets/new')} /> }} />
      <Card padded={false}>
        {(wallets.data ?? []).map((wallet, index) => (
          <View key={wallet.id}>
            {index > 0 ? <Divider /> : null}
            <ListRow
              title={wallet.name}
              subtitle={[format.money(wallet.balanceMinor, wallet.currency), wallet.archived ? t('wallets.archived') : null].filter(Boolean).join(' · ')}
              right={<Icon name={wallet.icon as IconName} size={22} color={wallet.color} />}
              onPress={() => router.push(`/wallets/${wallet.id}`)}
            />
          </View>
        ))}
      </Card>
    </Screen>
  );
}

