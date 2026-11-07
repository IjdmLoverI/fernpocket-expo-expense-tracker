import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import type { Category, WalletWithBalance } from '@/domain/types';
import { renderWithProviders } from '@/test-utils/render';
import { TransactionForm } from '../TransactionForm';

// The form sets its header title through expo-router; there is no navigator in these tests.
jest.mock('expo-router', () => ({ Stack: { Screen: () => null } }));

const wallets: WalletWithBalance[] = [
  { id: 'w-uah', name: 'Main card', currency: 'UAH', icon: 'credit-card-outline', color: '#2B8A3E', openingBalanceMinor: 0, archived: false, sortOrder: 0, balanceMinor: 0 },
  { id: 'w-eur', name: 'EUR savings', currency: 'EUR', icon: 'piggy-bank-outline', color: '#1971C2', openingBalanceMinor: 0, archived: false, sortOrder: 1, balanceMinor: 0 },
];

const categories: Category[] = [
  { id: 'cat-groceries', name: 'Groceries', kind: 'expense', icon: 'cart-outline', color: '#2F9E44', sortOrder: 0 },
  { id: 'cat-transport', name: 'Transport', kind: 'expense', icon: 'bus', color: '#1971C2', sortOrder: 1 },
  { id: 'cat-salary', name: 'Salary', kind: 'income', icon: 'briefcase-outline', color: '#2B8A3E', sortOrder: 0 },
];

async function setup(props: Partial<Parameters<typeof TransactionForm>[0]> = {}) {
  const onSubmit = jest.fn();
  await renderWithProviders(
    <TransactionForm title="New expense" wallets={wallets} categories={categories} today="2026-11-07" onSubmit={onSubmit} {...props} />,
  );
  return { onSubmit };
}

describe('TransactionForm', () => {
  it('blocks saving until amount and category are filled in', async () => {
    const { onSubmit } = await setup();
    await fireEvent.press(screen.getByTestId('save-transaction'));
    expect(await screen.findByText('Enter an amount above zero')).toBeOnTheScreen();
    expect(screen.getByText('Choose a category')).toBeOnTheScreen();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits integer minor units in the wallet currency', async () => {
    const { onSubmit } = await setup();
    for (const key of ['4', '2', '.', '5']) await fireEvent.press(screen.getByTestId(`key-${key}`));
    await fireEvent.press(screen.getByRole('radio', { name: 'Groceries' }));
    await fireEvent.changeText(screen.getByTestId('note-input'), 'Bread');
    await fireEvent.press(screen.getByTestId('save-transaction'));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toEqual({
      kind: 'expense',
      amountMinor: 4_250,
      walletId: 'w-uah',
      categoryId: 'cat-groceries',
      occurredOn: '2026-11-07',
      note: 'Bread',
      merchant: null,
      photoUri: null,
      recurringRuleId: null,
    });
  });

  it('shows only the categories of the chosen kind', async () => {
    await setup();
    expect(screen.queryByRole('radio', { name: 'Salary' })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Income' }));
    expect(screen.getByRole('radio', { name: 'Salary' })).toBeOnTheScreen();
    expect(screen.queryByRole('radio', { name: 'Groceries' })).toBeNull();
  });

  it('prefills from a scanned receipt and picks a wallet in the receipt currency', async () => {
    const { onSubmit } = await setup({
      receipt: {
        image: { uri: 'file:///receipt.png', mimeType: 'image/png', sampleId: 'northline-fuel' },
        draft: {
          merchant: 'Northline Fuel',
          occurredOn: '2026-10-28',
          totalMinor: 6_025,
          currency: 'EUR',
          items: [{ name: 'Diesel', amountMinor: 5_375 }, { name: 'Car wash', amountMinor: 650 }],
          categoryHint: 'transport',
          confidence: 1,
          source: 'demo',
        },
      },
    });
    expect(screen.getByText('Filled in from a receipt. Check the details before saving.')).toBeOnTheScreen();
    expect(screen.getByTestId('amount-display')).toHaveTextContent('60.25');

    await fireEvent.press(screen.getByTestId('save-transaction'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      amountMinor: 6_025,
      walletId: 'w-eur',
      categoryId: 'cat-transport',
      occurredOn: '2026-10-28',
      merchant: 'Northline Fuel',
      note: 'Diesel, Car wash',
      photoUri: 'file:///receipt.png',
    });
  });
});
