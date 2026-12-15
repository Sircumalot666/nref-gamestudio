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
  await page.getByTestId('route-switcher').waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
}

// @req REQ-ZIEL-01 — Zwei Routen anlegen und wechseln; Buehne folgt exakt.
test('create and switch between two stellar routes', async ({ page }) => {
  await bootFunded(page);
  // Panel ist im balanced-Modus bereits expanded; nur nachhelfen, falls eingeklappt.
  if ((await page.getByTestId('route-new').count()) === 0) {
    await page.getByTestId('route-toggle').click();
  }
  await page.getByTestId('route-new').click();
  await page.getByTestId('route-name-input').fill('Nebel-Kampagne');
  await page.getByTestId('route-steps-input').fill('Nebel kartieren, Protokoll schreiben');
  await page.getByTestId('route-submit').click();

  await expect(page.getByRole('heading', { name: 'Nebel-Kampagne' })).toBeVisible();
  await expect(page.getByTestId('route-switcher')).toContainText('Sprint 1');

  await page
    .locator('[data-testid^="route-chip-"]', { hasText: 'Sprint 1' })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: 'Sprint 1 — Fundament & Core-Interface' })).toBeVisible();
  await expect(page.getByTestId('route-switcher')).toContainText('Nebel-Kampagne');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/full-routes.png` });
});

// @req REQ-ERF-03 — Chronik verzeichnet Schritt + Upgrade zeitlos.
test('chronicle lists milestones', async ({ page }) => {
  await bootFunded(page);
  await page.locator('button', { hasText: 'Schritt abschließen' }).first().click();
  await page.waitForTimeout(400);
  await page.getByTestId('obs-buy-telescope').click();
  await page.waitForTimeout(400);

  await page.getByTestId('chronicle-open').click();
  const drawer = page.getByTestId('chronicle-drawer');
  await drawer.waitFor({ timeout: 15000 });
  await expect(
    page.getByTestId('chronicle-entry').filter({ hasText: 'Spezifikation gefasst' }),
  ).toHaveCount(1);
  await expect(page.getByTestId('chronicle-entry').filter({ hasText: 'Fernrohr Stufe 1' })).toHaveCount(1);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SHOTS}/full-chronicle.png` });
});

// @req REQ-ERF-03 — Export laeuft als Download; Import uebernimmt valide Saves, weist Muell ab.
test('backup export and validated import', async ({ page }) => {
  await bootFunded(page);
  await page.getByTestId('chronicle-open').click();
  await page.getByTestId('chronicle-drawer').waitFor({ timeout: 15000 });

  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('save-export').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('nref-spielstand.json');

  await page.setInputFiles(
    'input[type="file"]',
    { name: 'nref-spielstand.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ schema: 'nref.save.v1', state: { points: 999 } })) },
  );
  await expect(page.getByTestId('chronicle-status')).toContainText('übernommen');
  await expect(page.getByTestId('points-badge')).toHaveText(/999/);

  await page.setInputFiles(
    'input[type="file"]',
    { name: 'muell.json', mimeType: 'application/json', buffer: Buffer.from('{{{kaputt') },
  );
  await expect(page.getByTestId('chronicle-status')).toContainText('beschädigtes JSON');
});
