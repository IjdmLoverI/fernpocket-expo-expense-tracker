import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { confirmAction } from '@/components/confirm';
import type { CategoryInput } from '@/db/repositories/categories';
import { CategoryForm } from '@/features/categories/CategoryForm';
import { useLedgerMutation } from '@/state/queries';
import { useServices } from '@/state/services';

export default function EditCategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { repos } = useServices();
  const category = useQuery({ queryKey: ['ledger', 'category', id], queryFn: () => repos.categories.get(id) });
  const save = useLedgerMutation((input: CategoryInput) => repos.categories.update(id, input));
  const remove = useLedgerMutation(() => repos.categories.remove(id));

  if (!category.data) return null;
  return (
    <CategoryForm
      title={t('categories.editTitle')}
      initial={category.data}
      saving={save.isPending}
      onSubmit={(input) => save.mutate(input, { onSuccess: () => router.back() })}
      onDelete={async () => {
        if (await confirmAction(t('common.delete'), t('categories.deleteConfirm'), t('common.delete'), t('common.cancel'))) {
          remove.mutate(undefined, { onSuccess: () => router.back() });
        }
      }}
    />
  );
}
