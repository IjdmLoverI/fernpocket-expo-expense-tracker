import { expect, test } from '@playwright/test';
import { expectNoSeriousA11yIssues, onboardEmpty } from './helpers';

test('scan a demo receipt and save it as an expense', async ({ page }) => {
  await onboardEmpty(page);
  await page.getByTestId('quick-scan').click();
  await expect(page.getByText(/Demo mode/)).toBeVisible();
  await expectNoSeriousA11yIssues(page, 'receipt scan');

  await page.getByTestId('sample-greenhill-market').click();
  await expect(page.getByTestId('receipt-total')).toHaveText(/352\.28/);
  await expect(page.getByTestId('receipt-confidence')).toHaveText('100 %');
  await expect(page.getByText('Зелений Пагорб Маркет')).toBeVisible();
  await expectNoSeriousA11yIssues(page, 'receipt result');

  await page.getByTestId('use-receipt').click();
  await expect(page.getByTestId('amount-display')).toHaveText('352.28');
  await expect(page.getByRole('radio', { name: 'Groceries', exact: true })).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('save-transaction').click();
  // Wait for the save to finish (1 000.00 - 352.28) before leaving the screen.
  await expect(page.getByTestId('total-balance')).toHaveText(/647\.72/);

  await page.getByTestId('tab-activity').click();
  await expect(page.getByRole('button', { name: /Зелений Пагорб Маркет, -₴352\.28/ })).toBeVisible();
});
