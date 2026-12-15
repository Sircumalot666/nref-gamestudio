import { test, expect } from '@playwright/test';

const SHOTS = 'tests/e2e/screenshots';

async function boot(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByText('Fokus-Anker').waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
}

// @req REQ-REI-01 — Reiz-Modi calm / balanced / vivid
test('screenshot: calm', async ({ page }) => {
  await boot(page);
  await page.locator('button', { hasText: 'Calm' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/calm.png` });
});

test('screenshot: balanced', async ({ page }) => {
  await boot(page);
  await page.locator('button', { hasText: 'Balanced' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/balanced.png` });
});

test('screenshot: vivid', async ({ page }) => {
  await boot(page);
  await page.locator('button', { hasText: 'Vivid' }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/vivid.png` });
});

// @req REQ-NOT-01 — Notfallmodus-Overlay
test('screenshot: emergency', async ({ page }) => {
  await boot(page);
  await page.locator('button', { hasText: 'Notfall' }).click();
  await page.getByText('Notfallmodus').waitFor({ timeout: 30000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/emergency.png` });
});

test('sanity: core layout renders in balanced', async ({ page }) => {
  await boot(page);
  await expect(page.getByText('Aktives Hauptziel')).toBeVisible();
});
