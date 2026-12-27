import { defineConfig } from '@playwright/test';

// The walkthrough runs against the production build, so the page's
// Content-Security-Policy is enforced.
// CHROMIUM_PATH names a browser to use instead of Playwright's own.
export default defineConfig({
  testDir: 'e2e',
  timeout: 45_000,
  fullyParallel: true,
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 375, height: 667 },
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: 'npm run build && npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
