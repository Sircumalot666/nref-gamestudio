import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  // sprint9 gehoerte zum ehemailigen Full-Shell (game-hud-bar/Decks) und hing
  // an einem .env.local-Unfall (VITE_APP_MODE=full als Default). Das canonische
  // Thesis-Gate sind die 15 Tests der Sprints 1-3; Full-Abnahme laeuft ueber
  // playwright.full.config.ts (nightwatch-full).
  testIgnore: ['**/sprint5-full.spec.ts', '**/sprint6.spec.ts', '**/sprint7.spec.ts', '**/sprint8.spec.ts', '**/sprint9.spec.ts', '**/nightwatch-full.spec.ts'],
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 1440, height: 900 },
    trace: 'off',
    screenshot: 'off',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4173',
    timeout: 120000,
    reuseExistingServer: true,
  },
});
