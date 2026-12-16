import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import type { CurrencyCode } from '@/domain/money';
import { renderWithProviders } from '@/test-utils/render';
import { AmountDisplay, AmountKeypad } from '../AmountKeypad';

function Harness({ currency }: { currency: CurrencyCode }) {
  const [value, setValue] = useState('');
  return (
    <>
      <AmountDisplay value={value} currency={currency} decimalSeparator="," kind="expense" label="Amount" />
      <AmountKeypad value={value} currency={currency} decimalSeparator="," onChange={setValue} />
    </>
  );
}

describe('AmountKeypad', () => {
  it('types an amount with the locale decimal separator', async () => {
    await renderWithProviders(<Harness currency="UAH" />);
    for (const key of ['1', '2', '.', '5', '0', '7']) await fireEvent.press(screen.getByTestId(`key-${key}`));
    expect(screen.getByTestId('amount-display')).toHaveTextContent('12,50');
    expect(screen.getByLabelText('Amount: 12,50 UAH')).toBeOnTheScreen();
  });

  it('deletes the last digit and labels the key for screen readers', async () => {
    await renderWithProviders(<Harness currency="UAH" />);
    await fireEvent.press(screen.getByTestId('key-4'));
    await fireEvent.press(screen.getByTestId('key-2'));
    await fireEvent.press(screen.getByRole('button', { name: 'Delete last digit' }));
    expect(screen.getByTestId('amount-display')).toHaveTextContent('4');
  });

  it('disables the separator for currencies without minor units', async () => {
    await renderWithProviders(<Harness currency="JPY" />);
    expect(screen.getByRole('button', { name: 'Decimal separator' })).toBeDisabled();
  });
});
