import { defineConfig, devices } from '@playwright/test';

const fixturePort = 4322;
const gaPort = 4323;
const htmlWidgetPort = 4324;
const fixtureURL = `http://127.0.0.1:${fixturePort}`;
const gaURL = `http://127.0.0.1:${gaPort}`;
const htmlWidgetURL = `http://127.0.0.1:${htmlWidgetPort}`;

export default defineConfig({
  testDir: './e2e/fixtures',
  outputDir: 'test-results/fixtures',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  globalTimeout: process.env.CI ? 15 * 60_000 : 0,
  reporter: [['list']],
  use: {
    baseURL: fixtureURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: `node scripts/preview.mjs --dist .local/fixtures/discovery/dist --port ${fixturePort}`,
      url: `${fixtureURL}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: `node scripts/preview.mjs --dist .local/fixtures/ga/dist --port ${gaPort}`,
      url: `${gaURL}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: `node scripts/preview.mjs --dist .local/fixtures/html-widget/dist --port ${htmlWidgetPort}`,
      url: `${htmlWidgetURL}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
  ],
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } },
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
    },
  ],
});
