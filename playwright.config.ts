import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

// Optional: run against an installed browser (e.g. PW_CHANNEL=chrome) where Playwright's
// bundled Chromium is unavailable, such as macOS 13. CI uses the bundled browser.
const channel = process.env.PW_CHANNEL || undefined;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    channel,
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: {
    // Production build (including the prerender), served like Netlify serves it: real
    // files first, Pretty URLs, and the 404 rules from netlify.toml with status 404.
    command: `npm run build && node scripts/serve-dist.mjs --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
