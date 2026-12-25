import { defineConfig, devices } from '@playwright/test';

const PORT = process.env.E2E_PORT || '8788';
const baseURL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 30_000,
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // Build first so the server (scripts/e2e-server.mjs) serves the current frontend from dist/.
    command: 'npm run build && node scripts/e2e-server.mjs',
    url: `${baseURL}/api/products`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    // Made-up IDs, so the build asks for analytics consent; the tests never accept it.
    env: { VITE_GA_MEASUREMENT_ID: 'G-E2ETEST000', VITE_CLARITY_PROJECT_ID: 'e2etestproject' },
    stdout: 'pipe',
  },
});
