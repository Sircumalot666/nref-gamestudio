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

// @req REQ-ZIEL-01 — Zwei Routen anlegen und wechseln; die Buehne folgt exakt.
test('create and switch between two stellar routes', async ({ page }) => {
  await bootFunded(page);

  await createMission(page, 'Erste Mission', 'Kalibrieren, Kurs setzen');
  await createMission(page, 'Nebel-Kampagne', 'Nebel kartieren, Protokoll schreiben');

  await expect(page.getByRole('heading', { name: 'Nebel-Kampagne' })).toBeVisible();
  await expect(page.getByTestId('route-switcher')).toContainText('Erste Mission');

  // Rueckschlag: exakter Zustand der ersten Mission kehrt zurueck.
  await page
    .locator('[data-testid^="route-chip-"]', { hasText: 'Erste Mission' })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Erste Mission' })).toBeVisible();
  await expect(page.getByTestId('route-switcher')).toContainText('Nebel-Kampagne');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/full-routes.png` });
});

// @req REQ-ERF-03 — Chronik-Deck verzeichnet Schritt + Upgrade zeitlos.
test('chronicle deck lists milestones', async ({ page }) => {
  await bootFunded(page);

  await createMission(page, 'Chronik-Mission', 'Spezifikation gefasst');
  await page.locator('button', { hasText: 'Schritt abschließen' }).first().click();
  await page.waitForTimeout(400);

  await openDeck(page, 'base');
  await page.getByTestId('obs-buy-telescope').click();
  await page.waitForTimeout(400);

  await openDeck(page, 'chronicle');
  await expect(
    page.getByTestId('chronicle-entry').filter({ hasText: 'Spezifikation gefasst' }),
  ).toHaveCount(1);
  await expect(
    page.getByTestId('chronicle-entry').filter({ hasText: 'Fernrohr Stufe 1' }),
  ).toHaveCount(1);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/full-chronicle.png` });
});

// @req REQ-ERF-03 — Export als Download; Import uebernimmt valide Saves, weist Muell ab.
test('backup export and validated import', async ({ page }) => {
  await bootFunded(page);
  await openDeck(page, 'chronicle');

  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('save-export').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('nref-spielstand.json');

  await page.setInputFiles(
    'input[type="file"]',
    { name: 'nref-spielstand.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ schema: 'nref.save.v1', state: { points: 999 } })) },
  );
  await expect(page.getByTestId('chronicle-status')).toContainText('uebernommen');
  await expect(page.getByTestId('points-badge')).toHaveText(/999/);

  await page.setInputFiles(
    'input[type="file"]',
    { name: 'muell.json', mimeType: 'application/json', buffer: Buffer.from('{{{kaputt') },
  );
  await expect(page.getByTestId('chronicle-status')).toContainText('beschaedigtes JSON');
});
