// Eigene Config fuer die Full-Mode-Abnahme (NACHTWACHE): anderer Port, kein
// Server-Reuse, nur der Nightwatch-Spec. Vor dem Lauf MUSS der Dist mit
// VITE_APP_MODE=full gebaut worden sein (npm run preview serviert dist/).

import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: /nightwatch-full/,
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
