import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { CategoryInput } from '@/db/repositories/categories';
import { CategoryForm } from '@/features/categories/CategoryForm';
import { useLedgerMutation } from '@/state/queries';
import { useServices } from '@/state/services';

export default function NewCategoryScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { repos } = useServices();
  const create = useLedgerMutation((input: CategoryInput) => repos.categories.create(input));
  return <CategoryForm title={t('categories.newTitle')} saving={create.isPending} onSubmit={(input) => create.mutate(input, { onSuccess: () => router.back() })} />;
}
