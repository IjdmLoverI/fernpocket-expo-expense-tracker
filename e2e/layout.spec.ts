import { expect, test, type Page } from '@playwright/test';
import { onboardWithDemo } from './helpers';

/**
 * Layout check at every window size: no sideways scroll, nothing wider than the window, and the
 * page content is not squeezed into a small scrolling box. Runs on every main screen, in a tall
 * and a short (700 px) window, in English and Ukrainian.
 */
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
      // Text cut off by its own box.
      if (el.children.length === 0 && (el.textContent ?? '').trim() && style.overflow === 'hidden' && style.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2 && style.whiteSpace === 'nowrap') {
        problems.push(`text cut off: ${describe(el)}`);
      }
    }
    return problems;
  });
}

for (const lang of ['en-US', 'uk-UA'] as const) {
  test.describe(lang, () => {
    test.use({ locale: lang });
    test('no broken layout at any window size', async ({ page }) => {
    test.setTimeout(10 * 60_000);
    await page.setViewportSize({ width: 390, height: 900 });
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
          for (const problem of problems) failures.push(`${width}x${height} ${route}: ${problem}`);
        }
      }
    }
    expect(failures).toEqual([]);
    });
  });
}
