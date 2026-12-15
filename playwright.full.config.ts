import { defineConfig, devices } from '@playwright/test';

// Eigener Config-Lauf fuer den `full`-Build (Port 4174, frischer Preview-Server).
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /sprint(5-full|6|7|8)\.spec\.ts$/,
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4174',
    viewport: { width: 1440, height: 900 },
    trace: 'off',
    screenshot: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run preview -- --port 4174 --strictPort',
    url: 'http://localhost:4174',
    timeout: 120000,
    reuseExistingServer: false,
  },
});
