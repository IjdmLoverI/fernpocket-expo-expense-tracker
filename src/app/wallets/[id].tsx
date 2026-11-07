import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { WalletForm } from '@/features/wallets/WalletForm';
import { useLedgerMutation, useWallet } from '@/state/queries';
import { useServices } from '@/state/services';
import type { WalletInput } from '@/db/repositories/wallets';

export default function EditWalletScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { repos } = useServices();
  const wallet = useWallet(id);
  const used = useQuery({
    queryKey: ['ledger', 'walletUsed', id],
    queryFn: async () => (await repos.transactions.list({ walletId: id, limit: 1 })).length > 0,
  });
  const save = useLedgerMutation((input: WalletInput) => repos.wallets.update(id, input));
  const archive = useLedgerMutation((archived: boolean) => repos.wallets.setArchived(id, archived));

  if (!wallet.data || used.data === undefined) return null;
  return (
    <WalletForm
      title={t('wallets.editTitle')}
      initial={wallet.data}
      currencyLocked={used.data}
      saving={save.isPending}
      error={save.error ? t('common.somethingWrong') : null}
      onSubmit={(input) => save.mutate(input, { onSuccess: () => router.back() })}
      onArchive={() => archive.mutate(!wallet.data?.archived, { onSuccess: () => router.back() })}
    />
  );
}
