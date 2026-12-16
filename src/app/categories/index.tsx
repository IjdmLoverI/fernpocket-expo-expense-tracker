import { Stack, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Card, CategoryIcon, Divider, ListRow, SectionHeader } from '@/components/Surfaces';
import type { TransactionKind } from '@/domain/types';
import { useCategories } from '@/state/queries';

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const categories = useCategories();

  const group = (kind: TransactionKind) => (categories.data ?? []).filter((category) => category.kind === kind);

  return (
    <Screen inset={false}>
      <Stack.Screen options={{ headerRight: () => <Button label={t('common.add')} icon="plus" compact onPress={() => router.push('/categories/new')} /> }} />
      {(['expense', 'income'] as const).map((kind) => (
        <View key={kind}>
          <SectionHeader title={kind === 'expense' ? t('activity.expenses') : t('activity.income')} />
          <Card padded={false}>
            {group(kind).map((category, index) => (
              <View key={category.id}>
                {index > 0 ? <Divider /> : null}
                <ListRow title={category.name} right={<CategoryIcon icon={category.icon} color={category.color} size={32} />} onPress={() => router.push(`/categories/${category.id}`)} />
              </View>
            ))}
          </Card>
        </View>
      ))}
    </Screen>
  );
}

