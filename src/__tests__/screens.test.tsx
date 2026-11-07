import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import ActivityScreen from '@/app/(tabs)/activity';
import BudgetsScreen from '@/app/(tabs)/budgets';
import HomeScreen from '@/app/(tabs)/index';
import { useSettings } from '@/state/settings';
import { createTestServices, renderWithProviders } from '@/test-utils/render';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}),
}));

beforeEach(() => {
  mockPush.mockClear();
  useSettings.setState({ mainCurrency: 'UAH', language: 'en', onboarded: true, demoData: false });
});

describe('Home dashboard', () => {
  it('shows balances, this month and recent activity from the database', async () => {
    const services = await createTestServices();
    await services.repos.transactions.create({ walletId: services.walletId, categoryId: 'cat-groceries', kind: 'expense', amountMinor: 12_500, occurredOn: '2026-11-05', note: 'Bread and milk' });
    await services.repos.transactions.create({ walletId: services.walletId, categoryId: 'cat-salary', kind: 'income', amountMinor: 50_000, occurredOn: '2026-11-01', note: 'Salary' });

    await renderWithProviders(<HomeScreen />, { services });

    expect(await screen.findByLabelText('Total balance: ₴1,375.00')).toBeOnTheScreen();
    expect(screen.getByTestId('total-balance')).toHaveTextContent('₴1,375.00');
    expect(screen.getByText('₴125.00')).toBeOnTheScreen();
    expect(screen.getByText('₴500.00')).toBeOnTheScreen();
    expect(await screen.findByText('Bread and milk')).toBeOnTheScreen();
    expect(screen.getByText('No budgets yet. Set a monthly limit to see your progress here.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('quick-scan'));
    expect(mockPush).toHaveBeenCalledWith('/receipt/scan');
  });
});

describe('Activity', () => {
  it('groups by day and filters by search and type', async () => {
    const services = await createTestServices();
    const { walletId, repos } = services;
    await repos.transactions.create({ walletId, categoryId: 'cat-dining', kind: 'expense', amountMinor: 8_500, occurredOn: '2026-11-06', note: 'Кава з друзями' });
    await repos.transactions.create({ walletId, categoryId: 'cat-transport', kind: 'expense', amountMinor: 1_250, occurredOn: '2026-11-06', note: 'Metro' });
    await repos.transactions.create({ walletId, categoryId: 'cat-salary', kind: 'income', amountMinor: 90_000, occurredOn: '2026-11-01', note: 'Salary' });

    await renderWithProviders(<ActivityScreen />, { services });
    expect(await screen.findByText('3 transactions')).toBeOnTheScreen();
    expect(screen.getByText('Friday, November 6')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByTestId('search-input'), 'кава');
    await waitFor(() => expect(screen.getByText('1 transactions')).toBeOnTheScreen());
    expect(screen.getByText('Кава з друзями')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByTestId('search-input'), '');
    await fireEvent.press(screen.getByRole('radio', { name: 'Income' }));
    await waitFor(() => expect(screen.getByText('1 transactions')).toBeOnTheScreen());
    expect(screen.getByText('Salary')).toBeOnTheScreen();
  });
});

describe('Budgets', () => {
  it('lists budgets with their progress for the month', async () => {
    const services = await createTestServices();
    const { walletId, repos } = services;
    await repos.budgets.create({ categoryId: 'cat-groceries', currency: 'UAH', limitMinor: 50_000, alertThreshold: 80 });
    await repos.transactions.create({ walletId, categoryId: 'cat-groceries', kind: 'expense', amountMinor: 45_000, occurredOn: '2026-11-03', note: '' });

    await renderWithProviders(<BudgetsScreen />, { services });
    expect(await screen.findByText('Groceries')).toBeOnTheScreen();
    expect(screen.getByText('Getting close')).toBeOnTheScreen();
    expect(screen.getByRole('progressbar')).toHaveAccessibilityValue({ now: 90 });
  });
});
