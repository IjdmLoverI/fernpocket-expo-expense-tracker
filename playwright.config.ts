import { defineConfig } from '@playwright/test';

const port = Number(process.env.WEB_PORT ?? 8083);

/** E2E runs against the static web export (npm run build:web) at a phone-sized viewport. */
export default defineConfig({
  testDir: './e2e',
  testMatch: /.*\.spec\.ts/,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    channel: process.env.PW_CHANNEL ?? 'chrome',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'en-US',
    timezoneId: 'Europe/Kyiv',
    colorScheme: 'light',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: `node scripts/serve-web.mjs dist`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    env: { PORT: String(port) },
    timeout: 30_000,
  },
});
