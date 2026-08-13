import { defineConfig, devices } from '@playwright/test';

// .env is optional — every value in config.ts has a sensible default already.
try {
  process.loadEnvFile('.env');
} catch {
  // no .env file — defaults from config.ts apply
}

export default defineConfig({
  testDir: './tests',
  globalSetup: './global-setup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:5099',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  // No webServer block — deliberately. This repo does not spawn school-portal-ui;
  // it targets an already-running instance. See README "Prerequisites".
});
