import { expect, test } from '@playwright/test';
import { onboardEmpty, typeAmount } from './helpers';

/** One pass through the main flow as a user would: add, edit, delete, switch language. Saves screenshots. */
for (const view of [
  { name: 'phone', width: 390, height: 844 },
  { name: 'desktop', width: 1366, height: 800 },
]) {
  test(`walkthrough on ${view.name}`, async ({ page }) => {
    await page.setViewportSize({ width: view.width, height: view.height });
    await onboardEmpty(page);
    const shot = (name: string) => page.screenshot({ path: `test-results/shots/walk-${view.name}-${name}.png` });

    // Add an expense.
    await page.getByTestId('fab-add').click();
    await typeAmount(page, '240');
    await page.getByRole('radio', { name: 'Groceries' }).click();
    await page.getByTestId('note-input').fill('Weekly shop');
    await shot('1-add');
    await page.getByTestId('save-transaction').click();
    await expect(page.getByTestId('total-balance')).toHaveText(/760\.00/);

    // Edit it.
    await page.getByTestId('tab-activity').click();
    const row = page.getByRole('button', { name: /Weekly shop, -₴240\.00/ });
    await row.waitFor();
    await page.waitForTimeout(5000);
    const diag = await row.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const chain: string[] = [];
      for (let n: Element | null = top; n && chain.length < 8; n = n.parentElement) chain.push(`${n.tagName}.${(n.getAttribute('class') ?? '').slice(0, 60)} ${JSON.stringify(n.getBoundingClientRect())} pe=${getComputedStyle(n).pointerEvents}`);
      return chain.join('\n');
    });
    console.log('DIAG\n' + diag);
    await row.click({ timeout: 5000 });
    await page.getByTestId('note-input').fill('Weekly shop and fruit');
    await page.getByTestId('save-transaction').click();
    await expect(page.getByRole('button', { name: /Weekly shop and fruit, -₴240\.00/ })).toBeVisible();
    await shot('2-activity');

    // Delete it (the web build asks with window.confirm).
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: /Weekly shop and fruit/ }).click();
    await page.getByTestId('delete-transaction').click();
    await expect(page.getByRole('button', { name: /Weekly shop and fruit/ })).toHaveCount(0);
    await page.getByTestId('tab-home').click();
    await expect(page.getByTestId('total-balance')).toHaveText(/1,000\.00/);

    // Switch the language to Ukrainian.
    await page.getByTestId('tab-settings').click();
    await page.getByRole('radio', { name: 'Українська' }).click();
    await expect(page.getByTestId('tab-settings')).toContainText('Налаштування');
    await shot('3-settings-uk');
  });
}
