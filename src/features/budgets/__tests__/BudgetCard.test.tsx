import { screen } from '@testing-library/react-native';
import { computeBudgetProgress } from '@/domain/budget';
import type { BudgetWithProgress } from '@/db/repositories/budgets';
import { renderWithProviders } from '@/test-utils/render';
import { BudgetCard } from '../BudgetCard';

function budget(spentMinor: number, categoryName: string | null = 'Groceries'): BudgetWithProgress {
  const limit = { limitMinor: 800_000, alertThreshold: 80 };
  return {
    id: 'b1',
    categoryId: categoryName ? 'cat-groceries' : null,
    currency: 'UAH',
    ...limit,
    categoryName,
    categoryIcon: 'cart-outline',
    categoryColor: '#2F9E44',
    progress: computeBudgetProgress(limit, spentMinor, '2026-11', '2026-11-11'),
  };
}

describe('BudgetCard', () => {
  it('shows spent of limit, the remaining daily allowance and an accessible progress bar', async () => {
    await renderWithProviders(<BudgetCard budget={budget(200_000)} />);
    expect(screen.getByText('Groceries')).toBeOnTheScreen();
    expect(screen.getByText('₴2,000.00 of ₴8,000.00')).toBeOnTheScreen();
    expect(screen.getByText('On track')).toBeOnTheScreen();
    expect(screen.getByText('₴6,000.00 left · ₴300.00 per day')).toBeOnTheScreen();
    const bar = screen.getByRole('progressbar', { name: 'Groceries: 25 % used, On track' });
    expect(bar).toHaveAccessibilityValue({ min: 0, max: 100, now: 25 });
  });

  it('warns near the limit and reports overspending', async () => {
    const { rerender } = await renderWithProviders(<BudgetCard budget={budget(680_000)} />);
    expect(screen.getByText('Getting close')).toBeOnTheScreen();
    await rerender(<BudgetCard budget={budget(900_000)} />);
    expect(screen.getByText('Over budget')).toBeOnTheScreen();
    expect(screen.getByText('Over by ₴1,000.00')).toBeOnTheScreen();
    expect(screen.getByTestId('budget-percent-cat-groceries')).toHaveTextContent('112 %');
  });

  it('names the overall budget', async () => {
    await renderWithProviders(<BudgetCard budget={budget(0, null)} compact />);
    expect(screen.getByText('All spending')).toBeOnTheScreen();
  });
});
