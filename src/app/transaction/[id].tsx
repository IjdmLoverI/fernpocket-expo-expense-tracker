import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { confirmAction } from '@/components/confirm';
import { pickReceiptImage } from '@/features/receipts/pickImage';
import { TransactionForm } from '@/features/transactions/TransactionForm';
import { useTransactionSave } from '@/features/transactions/useTransactionSave';
import { useCategories, useDeleteTransaction, useRestoreTransaction, useToday, useTransaction, useWallets } from '@/state/queries';
import { showToast } from '@/state/toast';

export default function EditTransactionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const today = useToday();
  const transaction = useTransaction(id);
  const wallets = useWallets(true);
  const categories = useCategories();
  const { mutation, leave } = useTransactionSave();
  const remove = useDeleteTransaction();
  const restore = useRestoreTransaction();

  if (!transaction.data || !wallets.data || !categories.data) return null;

  return (
    <TransactionForm
      title={t('transaction.editTitle')}
      wallets={wallets.data}
      categories={categories.data}
      today={today}
      initial={transaction.data}
      saving={mutation.isPending}
      onSubmit={(input) => mutation.mutate({ id, input }, { onSuccess: leave })}
      onPickPhoto={async () => (await pickReceiptImage('library'))?.uri ?? null}
      onDelete={async () => {
        if (!(await confirmAction(t('common.delete'), t('transaction.deleteConfirm'), t('common.delete'), t('common.cancel')))) return;
        remove.mutate(id, {
          onSuccess: () => {
            showToast({ message: t('activity.deleted'), action: { label: t('common.undo'), onPress: () => restore.mutate(id) } });
            leave();
          },
        });
      }}
    />
  );
}
