import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Finishes onboarding without demo data and with a 1 000 UAH wallet, so every assertion starts from a known ledger. */
export async function onboardEmpty(page: Page) {
  await page.goto('/');
  await page.getByTestId('onboarding-skip').click();
  await page.getByRole('switch', { name: 'Fill with demo data' }).click();
  await page.getByTestId('onboarding-wallet').fill('Main card');
  await page.getByTestId('onboarding-balance').fill('1000');
  await page.getByTestId('onboarding-start').click();
  await expect(page.getByTestId('total-balance')).toHaveText(/1,000\.00/);
}

export async function onboardWithDemo(page: Page) {
  await page.goto('/');
  await page.getByTestId('onboarding-skip').click();
  await page.getByTestId('onboarding-start').click();
  await expect(page.getByTestId('total-balance')).toBeVisible();
}

/** Fails on serious or critical axe violations, the bar set for this project. */
export async function expectNoSeriousA11yIssues(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const blocking = results.violations.filter((violation) => violation.impact === 'serious' || violation.impact === 'critical');
  const summary = blocking.flatMap((violation) =>
    violation.nodes.map((node) => `${violation.id} (${violation.impact}): ${node.html.slice(0, 160)} — ${node.failureSummary?.replace(/\s+/g, ' ').slice(0, 200)}`),
  );
  expect(summary, `axe on ${label}`).toEqual([]);
}

export async function typeAmount(page: Page, digits: string) {
  for (const key of digits) {
    await page.getByTestId(`key-${key}`).click();
  }
}
