import { test, expect } from '@playwright/test';

const SHOTS = 'tests/e2e/screenshots';
const STORE_KEY = 'nref.task-engine.v1';

async function bootFunded(page: import('@playwright/test').Page, energy = 500) {
  await page.addInitScript(
    ([key, val]) => window.localStorage.setItem(String(key), String(val)),
    [STORE_KEY, JSON.stringify({ points: energy })],
  );
  await page.goto('/');
  await page.getByText('Fokus-Anker').waitFor({ timeout: 30000 });
  await page.getByTestId('observatory-deck').waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
}

async function readEnergy(page: import('@playwright/test').Page): Promise<number> {
  const txt = ((await page.getByTestId('obs-energy').textContent()) ?? '0').trim();
  return parseFloat(txt.replace(/\./g, '').replace(',', '.'));
}

// @req REQ-BEL-04 — Upgrade-Flow: Kostenabzug + sichtbare Stufenaenderung.
test('observatory upgrade drains energy and raises level', async ({ page }) => {
  await bootFunded(page, 500);

  const levelSegs = page.getByTestId('obs-level-telescope').locator('span');
  await expect(levelSegs.nth(0)).not.toHaveClass(/bg-\[#38BDF8\]/);
  await page.screenshot({ path: `${SHOTS}/full-observatory.png` });

  // Upgrade 1: 500 -> 460 (Kosten 40), Segment 1 gefuellt.
  await page.getByTestId('obs-buy-telescope').click();
  await expect(levelSegs.nth(0)).toHaveClass(/bg-\[#38BDF8\]/);
  await expect(page.getByTestId('obs-energy')).toHaveText(/460/);
  await page.waitForTimeout(450);

  // Upgrade 2: 460 -> 396 (ceil(40*1.6)=64), Segment 2 gefuellt.
  await page.getByTestId('obs-buy-telescope').click();
  await expect(levelSegs.nth(1)).toHaveClass(/bg-\[#38BDF8\]/);
  await expect(page.getByTestId('obs-energy')).toHaveText(/396/);

  // Upgrade 3: Cap erreicht — 396 - 103 = 293; Karte zeigt Ausbau-Endzustand.
  await page.getByTestId('obs-buy-telescope').click();
  await expect(levelSegs.nth(2)).toHaveClass(/bg-\[#38BDF8\]/);
  await expect(page.getByTestId('obs-energy')).toHaveText(/293/);
  await expect(page.getByTestId('obs-buy-telescope')).toHaveCount(0);
  await expect(page.getByTestId('obs-card-telescope')).toContainText('Völlig ausgebaut');
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${SHOTS}/full-upgraded.png` });
});

// @req REQ-BEL-04 — Zu wenig Energie: weder Stufe noch Guthaben veraendert.
test('insufficient energy refuses upgrade', async ({ page }) => {
  await bootFunded(page, 10);
  const before = await readEnergy(page);
  await expect(page.getByTestId('obs-buy-telescope')).toContainText('Zu wenig Energie');
  await expect(page.getByTestId('obs-buy-telescope')).toBeDisabled();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/full-low-energy.png` });
  expect(await readEnergy(page)).toBe(before);
});

// @req REQ-BEL-04 — Szene reagiert stufig (mehr sichtbare Konstrukte nach Ausbau).
test('scene enriches visibly with level', async ({ page }) => {
  await bootFunded(page, 500);
  await page.getByTestId('obs-buy-biosphere').click();
  await expect(page.getByTestId('obs-level-biosphere').locator('span').nth(0)).toHaveClass(/bg-\[#38BDF8\]/);
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${SHOTS}/full-scene-enriched.png` });
});
