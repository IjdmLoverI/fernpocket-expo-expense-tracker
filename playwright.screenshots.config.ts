import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/** Same server and phone viewport as the e2e suite; only runs the screenshot script. */
export default defineConfig({
  ...base,
  testMatch: /screenshots\.shot\.ts/,
  retries: 0,
  reporter: 'list',
});
