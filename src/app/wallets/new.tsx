import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { WalletForm } from '@/features/wallets/WalletForm';
import { useLedgerMutation } from '@/state/queries';
import { useServices } from '@/state/services';
import type { WalletInput } from '@/db/repositories/wallets';

export default function NewWalletScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { repos } = useServices();
  const create = useLedgerMutation((input: WalletInput) => repos.wallets.create(input));

  return <WalletForm title={t('wallets.newTitle')} saving={create.isPending} onSubmit={(input) => create.mutate(input, { onSuccess: () => router.back() })} />;
}
