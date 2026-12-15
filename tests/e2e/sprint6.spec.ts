import { test, expect } from '@playwright/test';

const SHOTS = 'tests/e2e/screenshots';
const STORE_KEY = 'nref.task-engine.v1';

type Page = import('@playwright/test').Page;

async function bootFunded(page: Page, energy = 500) {
  await page.addInitScript(
    ([key, val]) => window.localStorage.setItem(String(key), String(val)),
    [STORE_KEY, JSON.stringify({ points: energy })],
  );
  await page.goto('/');
  await page.getByTestId('game-hud-bar').waitFor({ timeout: 30000 });
  await page.getByTestId('deck-tab-bridge').waitFor({ timeout: 30000 });
  await page.waitForTimeout(400);
}

async function openDeck(page: Page, id: 'bridge' | 'base' | 'starmap' | 'chronicle') {
  await page.getByTestId(`deck-tab-${id}`).click();
  await page.getByTestId(`deck-${id}`).waitFor({ timeout: 15000 });
  await page.waitForTimeout(350);
}

async function createMission(page: Page, name: string, steps: string) {
  await page.getByTestId('route-new').click();
  await page.getByTestId('route-name-input').fill(name);
  await page.getByTestId('route-steps-input').fill(steps);
  await page.getByTestId('route-submit').click();
  await page.getByRole('heading', { name }).waitFor({ timeout: 15000 });
}

// @req REQ-SOZ-02 — Sektor entsperrt nach Modul-Upgrade, Kartierung per Klick, permanent.
test('sector unlocks after upgrade and is charted', async ({ page }) => {
  await bootFunded(page);

  // Ohne Ausbau gesperrt (Sternenkarte).
  await openDeck(page, 'starmap');
  const tile = page.getByTestId('atlas-tile-orion_nebula');
  await expect(tile).toContainText('Benötigt: Fernrohr Stufe 1');
  await expect(page.getByTestId('atlas-cartograph-orion_nebula')).toHaveCount(0);

  // Fernrohr auf dem Basis-Deck ausbauen.
  await openDeck(page, 'base');
  await page.getByTestId('obs-buy-telescope').click();

  // Zurueck zur Karte: Kartierung moeglich und dauerhaft.
  await openDeck(page, 'starmap');
  await page.getByTestId('atlas-cartograph-orion_nebula').click();
  await expect(page.getByTestId('atlas-tag-orion_nebula')).toHaveText('Verzeichnet');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/full-atlas-discovery.png` });
});

// @req REQ-SOZ-02 — Schritte fuellen das Potential; Einzahlung treibt den Balken.
test('expedition advances via voluntary deposit', async ({ page }) => {
  await bootFunded(page);

  // Eigene Mission anlegen (keine Dummy-Daten im full-Modus).
  await createMission(page, 'Expeditionsfahrt', 'Sprung a, Sprung b');

  await openDeck(page, 'starmap');
  const totalBefore = ((await page.getByTestId('expedition-total').textContent()) ?? '').trim();
  expect(totalBefore).toContain('320');

  for (let i = 0; i < 2; i += 1) {
    await openDeck(page, 'bridge');
    await page.locator('button', { hasText: 'Schritt abschließen' }).first().click();
    await page.waitForTimeout(400);
  }

  await openDeck(page, 'starmap');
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
  await openDeck(page, 'starmap');
  const box = page.getByTestId('expedition-box');
  await expect(box).toContainText('Keine Einzel-Rankings');
  await expect(box).not.toContainText('Rang');
});
