import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TransactionKind } from '@/domain/types';
import { pickReceiptImage } from '@/features/receipts/pickImage';
import { TransactionForm, type ReceiptPrefill } from '@/features/transactions/TransactionForm';
import { useTransactionSave } from '@/features/transactions/useTransactionSave';
import { useCategories, useToday, useWallets } from '@/state/queries';
import { useScan } from '@/state/scan';
import { showToast } from '@/state/toast';

export default function NewTransactionScreen() {
  const { kind, fromReceipt } = useLocalSearchParams<{ kind?: TransactionKind; fromReceipt?: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const today = useToday();
  const wallets = useWallets();
  const categories = useCategories();
  const { mutation, leave } = useTransactionSave();

  // Read the scan hand-off once; clearing it keeps a later "new expense" from inheriting it.
  const [receipt] = useState<ReceiptPrefill | null>(() => {
    const { image, draft } = useScan.getState();
    return fromReceipt && image ? { image, draft } : null;
  });
  useEffect(() => () => useScan.getState().clear(), []);

  if (!wallets.data || !categories.data) return null;
  const defaultKind = kind === 'income' ? 'income' : 'expense';

  return (
    <TransactionForm
      title={defaultKind === 'income' ? t('transaction.newIncome') : t('transaction.newExpense')}
      wallets={wallets.data}
      categories={categories.data}
      today={today}
      defaultKind={defaultKind}
      receipt={receipt}
      saving={mutation.isPending}
      onSubmit={(input) =>
        mutation.mutate(
          { input },
          {
            onSuccess: () => {
              showToast({ message: t('transaction.saved'), tone: 'success', durationMs: 2000 });
              leave();
            },
          },
        )
      }
      onPickPhoto={async () => (await pickReceiptImage('library'))?.uri ?? null}
      onScan={() => router.replace('/receipt/scan')}
    />
  );
}
