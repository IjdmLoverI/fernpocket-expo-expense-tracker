import { expect, test } from '@playwright/test';
import { onboardEmpty } from './helpers';

/**
 * Saves a scanned receipt and leaves the screen at once, many times (CI runs it with --repeat-each).
 * The sample receipt is dated 3 Nov 2026, so it is looked up under "All time", which does not depend
 * on today's month.
 */
test('a saved receipt is never lost when the user leaves the screen right away', async ({ page }) => {
  await onboardEmpty(page);
  await page.getByTestId('quick-scan').click();
  await page.getByTestId('sample-greenhill-market').click();
  await page.getByTestId('use-receipt').click();
  await expect(page.getByTestId('amount-display')).toHaveText('352.28');
  await page.getByTestId('save-transaction').click();
  await page.getByTestId('tab-activity').click(); // no wait for the save
  const defaultCount = await page.getByTestId('result-count').textContent();
  await page.getByRole('button', { name: 'All time' }).click();
  await expect(page.getByRole('button', { name: /Зелений Пагорб Маркет, -₴352\.28/ })).toBeVisible();
  test.info().annotations.push({ type: 'default-month-count', description: String(defaultCount) });
  console.log(`default month view: ${defaultCount}`);
});
