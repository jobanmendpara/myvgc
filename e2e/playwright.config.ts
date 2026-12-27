import { defineConfig, devices } from '@playwright/test'

// Runs against an app that is already running, normally the built image started with
// Compose (see .github/workflows/smoke.yml). Set BASE_URL to point somewhere else; the Deploy UAT
// workflow points it at UAT (MYVGC-899).
export default defineConfig({
  testDir: './tests',
  // Signs up the Admin first, so on a fresh install it is the first account.
  globalSetup: './tests/global-setup.ts',
  // Where every test shares one client address (see tests/client.ts), a test's sign-up or log-in
  // may wait out the app's rate limit behind the others' first.
  timeout: process.env.SMOKE_SHARED_CLIENT_ADDRESS === 'true' ? 120_000 : 60_000,
  // And an assertion after a sign-up or log-in outlasts that wait: the window is 10 seconds.
  expect: { timeout: process.env.SMOKE_SHARED_CLIENT_ADDRESS === 'true' ? 30_000 : 5_000 },
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['./progress-reporter.ts'],
    ...(process.env.CI ? [['html', { open: 'never' }] as const] : []),
  ],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'phone',
      // Phone first: the smoke test runs at 375 px wide in Chromium.
      use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 800 } },
    },
    {
      name: 'desktop',
      // The same smoke test at a laptop width, where the wide layout applies.
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
})
