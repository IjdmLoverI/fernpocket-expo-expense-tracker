import { expect, test, type Page } from '@playwright/test';
import { onboardWithDemo } from './helpers';

/**
 * Layout check at every window size: no sideways scroll, nothing wider than the window, and the
 * page content is not squeezed into a small scrolling box. Runs on every main screen, in a tall
 * and a short (700 px) window, in English and Ukrainian.
 */
test.use({ actionTimeout: 15_000 });

const WIDTHS = [320, 390, 600, 768, 900, 962, 1024, 1100, 1366, 1920];
const HEIGHTS = [900, 700];

const ROUTES = [
  '/',
  '/activity',
  '/budgets',
  '/insights',
  '/settings',
  '/transaction/new',
  '/budget/new',
  '/wallets',
  '/wallets/new',
  '/categories',
  '/recurring',
  '/receipt/scan',
];

/** Returns human-readable problems found on the current page. */
async function findLayoutProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problems: string[] = [];
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const root = document.scrollingElement as HTMLElement;
    if (root.scrollWidth > vw + 1) problems.push(`page scrolls sideways (${root.scrollWidth} > ${vw})`);
    const describe = (el: Element) => `${el.tagName.toLowerCase()}[${(el.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? (el.textContent ?? '').trim().slice(0, 24)).replace(/\s+/g, ' ')}]`;
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // Text or controls poking out of the window on the right or the left.
      const clipped = (anc: Element | null) => {
        for (let p = anc; p && p !== document.body; p = p.parentElement) {
          const s = getComputedStyle(p);
          if (/(auto|scroll|hidden)/.test(s.overflowX)) return true;
        }
        return false;
      };
      if ((rect.right > vw + 1 || rect.left < -1) && !clipped(el.parentElement)) {
        problems.push(`outside window: ${describe(el)} (${Math.round(rect.left)}..${Math.round(rect.right)} of ${vw})`);
      }
      // A vertical scroll box that is small compared to the window, while there is room.
      if (/(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 2 && rect.top < vh) {
        const horizontalOnly = el.scrollWidth > el.clientWidth && el.clientHeight < 140;
        if (!horizontalOnly && rect.height < vh * 0.5 && rect.width < vw * 0.9 && vw > 500) {
          problems.push(`small scroll box: ${describe(el)} (${Math.round(rect.width)}x${Math.round(rect.height)})`);
        }
        if (!horizontalOnly && rect.height < vh * 0.4 && vw <= 500 && rect.width >= vw * 0.5) {
          problems.push(`small scroll box: ${describe(el)} (${Math.round(rect.width)}x${Math.round(rect.height)})`);
        }
      }
      // A tab bar label shortened with "…".
      if (el.closest('[role="tab"]') && el.children.length === 0 && (el.textContent ?? '').trim() && el.scrollWidth > el.clientWidth + 1) {
        problems.push(`tab label cut off: ${describe(el)}`);
      }
      // Text cut off by its own box.
      if (el.children.length === 0 && (el.textContent ?? '').trim() && style.overflow === 'hidden' && style.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2 && style.whiteSpace === 'nowrap') {
        problems.push(`text cut off: ${describe(el)}`);
      }
    }
    return problems.slice(0, 3);
  });
}

/** On wide windows the tab bar buttons and the add button must sit under the centred 640 px column. */
async function findAlignmentProblems(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    if (vw < 700) return [];
    const left = (vw - 640) / 2 - 2;
    const right = (vw + 640) / 2 + 2;
    const problems: string[] = [];
    for (const id of ['tab-home', 'tab-settings', 'fab-add']) {
      const el = document.querySelector(`[data-testid="${id}"]`);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.left < left || rect.right > right) problems.push(`${id} is outside the content column (${Math.round(rect.left)}..${Math.round(rect.right)} of ${vw})`);
    }
    return problems;
  });
}

/** Screens in states other than the plain demo data: errors, long text, open dialogs. */
test('no broken layout in error, long-name and dialog states', async ({ page }) => {
  test.setTimeout(10 * 60_000);
  const long = 'Wholesale-Supermarket-'.repeat(8);
  await page.setViewportSize({ width: 1366, height: 700 });
  await onboardWithDemo(page);
  const failures: string[] = [];
  const check = async (label: string, width: number) => {
    await page.waitForTimeout(300);
    for (const problem of await findLayoutProblems(page)) failures.push(`${width}px ${label}: ${problem}`);
  };
  for (const width of [320, 390, 768, 1920]) {
    await page.setViewportSize({ width, height: 700 });
    // Error state: saving an empty expense.
    await page.goto('/transaction/new');
    await page.getByTestId('save-transaction').click();
    await expect(page.getByText('Enter an amount above zero')).toBeVisible();
    await check('empty expense errors', width);
    // Long note without spaces, and the date dialog open.
    await page.getByTestId('note-input').fill(long);
    await check('long note', width);
    await page.getByRole('button', { name: /^Pick a date/ }).click();
    await check('date dialog', width);
    await page.keyboard.press('Escape');
    // Long wallet name on the wallet list and the dashboard.
    await page.goto('/wallets/new');
    await page.getByTestId('wallet-name').fill(long);
    await page.getByTestId('save-wallet').click();
    await page.goto('/wallets');
    await check('long wallet name (wallets)', width);
    await page.goto('/');
    await check('long wallet name (home)', width);
  }
  expect(failures.length, `${failures.length} layout problems, first ones:\n${failures.slice(0, 25).join('\n')}`).toBe(0);
});

for (const lang of ['en-US', 'uk-UA'] as const) {
  test.describe(lang, () => {
    test.use({ locale: lang });
    test('no broken layout at any window size', async ({ page }) => {
    test.setTimeout(10 * 60_000);
    await page.setViewportSize({ width: 1366, height: 900 });
    await onboardWithDemo(page);
    const failures: string[] = [];
    for (const height of HEIGHTS) {
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height });
        for (const route of ROUTES) {
          await page.goto(route);
          await page.waitForTimeout(350);
          // The ledger must still be there after a reload, otherwise the check would only see onboarding.
          await expect(page.getByTestId('onboarding-skip')).toHaveCount(0);
          if (height === 900 && [600, 962, 1920].includes(width) && ['/', '/budgets', '/transaction/new'].includes(route)) {
            await page.screenshot({ path: `test-results/shots/${lang}-${width}-${route.replace(/\W+/g, '_')}.png` });
          }
          const problems = await findLayoutProblems(page);
          if (route === '/') problems.push(...(await findAlignmentProblems(page)));
          for (const problem of problems) failures.push(`${width}x${height} ${route}: ${problem}`);
        }
      }
    }
    expect(failures.length, `${failures.length} layout problems, first ones:\n${failures.slice(0, 25).join('\n')}`).toBe(0);
    });
  });
}
