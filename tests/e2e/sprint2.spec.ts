import { test, expect } from '@playwright/test';

const SHOTS = 'tests/e2e/screenshots';

async function boot(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByText('Fokus-Anker').waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
}

async function exhaustSteps(page: import('@playwright/test').Page, max = 8) {
  for (let i = 0; i < max; i += 1) {
    const btn = page.locator('button', { hasText: 'Schritt abschließen' });
    if ((await btn.count()) === 0) break;
    await btn.first().click();
    // Auf den Remount der Schritt-Karte warten (AnimatePresence exit), dann setzen.
    try {
      await page.getByTestId('reward-feedback').waitFor({ timeout: 8000 });
    } catch {
      /* Feedback kann fehlen, wenn kein Schritt mehr offen ist. */
    }
    await page.waitForTimeout(350);
  }
}

// @req REQ-BEL-01 — Abschluss belohnt additiv; Punktestand steigt.
test('screenshot: reward feedback (balanced)', async ({ page }) => {
  await boot(page);
  const badge = page.getByTestId('points-badge');
  const toNum = (s: string) => parseFloat(s.replace(/\./g, '').replace(',', '.'));
  const before = toNum(((await badge.textContent()) ?? '0').trim());
  await page.locator('button', { hasText: 'Schritt abschließen' }).first().click();
  await page.getByTestId('reward-feedback').waitFor({ timeout: 15000 });
  const after = toNum(((await badge.textContent()) ?? '0').trim());
  expect(after).toBeGreaterThan(before);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/reward-balanced.png` });
});

// @req REQ-BEL-01 / REQ-REI-01 — vivid: Salienz-Feedback.
test('screenshot: reward feedback (vivid)', async ({ page }) => {
  await boot(page);
  await page.locator('button', { hasText: 'Vivid' }).click();
  await page.waitForTimeout(400);
  await page.locator('button', { hasText: 'Schritt abschließen' }).first().click();
  await page.getByTestId('reward-feedback').waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/reward-vivid.png` });
});

// @req REQ-BEL-01 / REQ-REI-01 — calm: rein textlich, ohne Animation.
test('screenshot: reward feedback (calm)', async ({ page }) => {
  await boot(page);
  await page.locator('button', { hasText: 'Calm' }).click();
  await page.waitForTimeout(300);
  await page.locator('button', { hasText: 'Schritt abschließen' }).first().click();
  await page.getByTestId('reward-feedback').waitFor({ timeout: 15000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/reward-calm.png` });
});

// @req REQ-BEL-03 / REQ-BEL-02 — Degressive Abflachung im Transparenz-Drawer.
test('degressive flattening shown in transparency drawer', async ({ page }) => {
  await boot(page);
  await exhaustSteps(page);
  await page.getByTestId('transparency-open').click();
  const drawer = page.getByTestId('transparency-drawer');
  await drawer.waitFor({ timeout: 15000 });

  const stage = await page.getByTestId('tp-stage').textContent();
  expect(stage).toContain('ab 4');
  const mult = (await page.getByTestId('tp-mult').textContent()) ?? '';
  expect(mult.startsWith('× 1')).toBeFalsy();
  const floorVal = parseFloat(((await page.getByTestId('tp-floor').textContent()) ?? '0').replace(',', '.'));
  const multVal = parseFloat(mult.replace('×', '').replace(',', '.'));
  expect(multVal).toBeGreaterThanOrEqual(floorVal);
  expect(multVal).toBeGreaterThan(0);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/transparency.png` });
});

// @req REQ-BEL-02 — Drawer jederzeit einsehbar und schliessbar.
test('transparency drawer opens and closes', async ({ page }) => {
  await boot(page);
  await page.getByTestId('transparency-open').click();
  await expect(page.getByTestId('tp-base')).toHaveText(/^[1-9]\d*,?\d*$/);
  await expect(page.getByTestId('tp-prob')).toHaveText(/%$/);
  await page.getByTestId('transparency-close').click();
  await expect(page.getByTestId('transparency-drawer')).toHaveCount(0);
});
