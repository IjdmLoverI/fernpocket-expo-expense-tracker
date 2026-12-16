import { expect, test, type Page } from '@playwright/test';
import { onboardWithDemo, typeAmount } from './helpers';

const dir = 'docs/screenshots';

async function shot(page: Page, name: string) {
  // Let entering animations and chart tweens settle.
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${dir}/${name}.png` });
}

test.describe.configure({ mode: 'serial' });

test('light theme screens', async ({ page }) => {
  await page.goto('/');
  await shot(page, 'onboarding');
  await onboardWithDemo(page);
  await shot(page, 'dashboard');

  await page.getByTestId('tab-activity').click();
  await expect(page.getByTestId('result-count')).toBeVisible();
  await shot(page, 'activity');

  await page.getByTestId('tab-budgets').click();
  await expect(page.getByTestId('budget-bar-overall')).toBeVisible();
  await shot(page, 'budgets');

  await page.getByTestId('tab-insights').click();
  await expect(page.getByTestId('category-chart')).toBeVisible();
  await shot(page, 'insights');

  await page.getByTestId('tab-home').click();
  await page.getByTestId('fab-add').click();
  await typeAmount(page, '245');
  await page.getByRole('radio', { name: 'Cafés & dining' }).click();
  await page.getByTestId('amount-display').scrollIntoViewIfNeeded();
  await shot(page, 'add-expense');
  await page.goBack();

  await page.getByTestId('quick-scan').click();
  await expect(page.getByTestId('sample-brightbean-coffee')).toBeVisible();
  await shot(page, 'receipt-scan');
  await page.getByTestId('sample-greenhill-market').click();
  await expect(page.getByTestId('receipt-total')).toBeVisible();
  await shot(page, 'receipt-result');
});

test.describe('dark', () => {
  test.use({ colorScheme: 'dark' });

  test('dark theme screens', async ({ page }) => {
    await onboardWithDemo(page);
    await shot(page, 'dark-dashboard');
    await page.getByTestId('tab-budgets').click();
    await shot(page, 'dark-budgets');
    await page.getByTestId('tab-insights').click();
    await shot(page, 'dark-insights');
  });
});
