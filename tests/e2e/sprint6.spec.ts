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
  await page.getByTestId('atlas-panel').waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
}

// @req REQ-SOZ-02 — Sektor entsperrt nach Modul-Upgrade, Kartierung per Klick, permanent.
test('sector unlocks after upgrade and is charted', async ({ page }) => {
  await bootFunded(page);

  const tile = page.getByTestId('atlas-tile-orion_nebula');
  await expect(tile).toContainText('Benötigt: Fernrohr Stufe 1');
  await expect(page.getByTestId('atlas-cartograph-orion_nebula')).toHaveCount(0);

  await page.getByTestId('obs-buy-telescope').click();
  await page.getByTestId('atlas-cartograph-orion_nebula').click();
  await expect(page.getByTestId('atlas-tag-orion_nebula')).toHaveText('Verzeichnet');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/full-atlas-discovery.png` });
});

// @req REQ-SOZ-02 — Schritte fuellen das Potential; Einzahlung treibt den gemeinsamen Balken.
test('expedition advances via voluntary deposit', async ({ page }) => {
  await bootFunded(page);

  const totalBefore = ((await page.getByTestId('expedition-total').textContent()) ?? '').trim();
  expect(totalBefore).toContain('320');

  for (let i = 0; i < 2; i += 1) {
    const btn = page.locator('button', { hasText: 'Schritt abschließen' });
    await btn.first().click();
    try {
      await page.getByTestId('reward-feedback').waitFor({ timeout: 8000 });
    } catch { /* letzter Schritt */ }
    await page.waitForTimeout(350);
  }

  await expect(page.getByTestId('expedition-pending')).toContainText(': 2');
  await page.getByTestId('expedition-deposit').click();
  await expect(page.getByTestId('expedition-pending')).toContainText(': 0');
  await expect(page.getByTestId('expedition-total')).not.toHaveText(totalBefore);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/full-atlas-expedition.png` });
});

// @req REQ-SOZ-02 — keine Einzel-Rankings/Namen in der Expeditionsleiste.
test('expedition bar stays anonymous', async ({ page }) => {
  await bootFunded(page);
  const box = page.getByTestId('expedition-box');
  await expect(box).toContainText('Keine Einzel-Rankings');
  await expect(box).not.toContainText('Rang');
});
