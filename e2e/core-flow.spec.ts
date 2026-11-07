import { expect, test } from '@playwright/test';
import { expectNoSeriousA11yIssues, onboardEmpty, typeAmount } from './helpers';

test('add an expense: it appears in the list and the budget bar moves', async ({ page }) => {
  await onboardEmpty(page);

  // A 500 UAH overall budget, still empty.
  await page.getByTestId('tab-budgets').click();
  await page.getByTestId('add-budget').click();
  await page.getByTestId('budget-limit').fill('500');
  await page.getByTestId('save-budget').click();
  const bar = page.getByTestId('budget-bar-overall');
  await expect(bar).toHaveAttribute('aria-valuenow', '0');

  // 125 UAH of groceries through the keypad.
  await page.getByTestId('tab-home').click();
  await page.getByTestId('fab-add').click();
  await typeAmount(page, '125');
  await expect(page.getByTestId('amount-display')).toHaveText('125');
  await page.getByRole('radio', { name: 'Groceries' }).click();
  await page.getByTestId('note-input').fill('Bread and milk');
  await page.getByTestId('save-transaction').click();

  // The dashboard and the activity list show it.
  await expect(page.getByTestId('total-balance')).toHaveText(/875\.00/);
  await page.getByTestId('tab-activity').click();
  await expect(page.getByRole('button', { name: /Bread and milk, -₴125\.00/ })).toBeVisible();

  // Search narrows the list.
  await page.getByTestId('search-input').fill('bread');
  await expect(page.getByTestId('result-count')).toHaveText('1 transactions');
  await page.getByTestId('search-input').fill('nothing like this');
  await expect(page.getByTestId('result-count')).toHaveText('0 transactions');

  // The overall budget is now at 25 %.
  await page.getByTestId('tab-budgets').click();
  await expect(page.getByTestId('budget-bar-overall')).toHaveAttribute('aria-valuenow', '25');
  await expect(page.getByTestId('budget-percent-overall')).toHaveText('25 %');
});

test('validation stops an empty expense', async ({ page }) => {
  await onboardEmpty(page);
  await page.getByTestId('fab-add').click();
  await page.getByTestId('save-transaction').click();
  await expect(page.getByText('Enter an amount above zero')).toBeVisible();
  await expect(page.getByText('Choose a category')).toBeVisible();
});

test('main screens have no serious accessibility violations', async ({ page }) => {
  await onboardEmpty(page);
  await expectNoSeriousA11yIssues(page, 'dashboard');
  for (const tab of ['activity', 'budgets', 'insights', 'settings'] as const) {
    await page.getByTestId(`tab-${tab}`).click();
    await page.waitForTimeout(400);
    await expectNoSeriousA11yIssues(page, tab);
  }
  await page.getByTestId('tab-home').click();
  await page.getByTestId('fab-add').click();
  await expect(page.getByTestId('save-transaction')).toBeVisible();
  await expectNoSeriousA11yIssues(page, 'add expense');
});
