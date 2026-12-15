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

async function readEnergy(page: Page): Promise<number> {
  const txt = ((await page.getByTestId('points-badge').textContent()) ?? '0').trim();
  return parseFloat(txt.replace(/\./g, '').replace(',', '.').replace(/[^\d.,-]/g, ''));
}

// @req REQ-BEL-04 — Upgrade-Flow auf dem Basis-Deck: Kostenabzug + sichtbare Stufenaenderung.
test('base grid upgrade drains energy and raises level', async ({ page }) => {
  await bootFunded(page, 500);
  await openDeck(page, 'base');

  const levelSegs = page.getByTestId('obs-level-telescope').locator('span');
  await expect(levelSegs.nth(0)).not.toHaveClass(/bg-\[#38BDF8\]/);
  await page.screenshot({ path: `${SHOTS}/full-base-grid.png` });

  // Upgrade 1: 500 -> 460 (Kosten 40), Segment 1 gefuellt.
  await page.getByTestId('obs-buy-telescope').click();
  await expect(levelSegs.nth(0)).toHaveClass(/bg-\[#38BDF8\]/);
  await expect(page.getByTestId('points-badge')).toContainText('460');
  await page.waitForTimeout(450);

  // Upgrade 2: 460 -> 396 (ceil(40*1.6)=64), Segment 2 gefuellt.
  await page.getByTestId('obs-buy-telescope').click();
  await expect(levelSegs.nth(1)).toHaveClass(/bg-\[#38BDF8\]/);
  await expect(page.getByTestId('points-badge')).toContainText('396');

  // Upgrade 3: Cap erreicht — 396 - 103 = 293; Kachel zeigt Ausbau-Endzustand.
  await page.getByTestId('obs-buy-telescope').click();
  await expect(levelSegs.nth(2)).toHaveClass(/bg-\[#38BDF8\]/);
  await expect(page.getByTestId('points-badge')).toContainText('293');
  await expect(page.getByTestId('obs-buy-telescope')).toHaveCount(0);
  await expect(page.getByTestId('obs-card-telescope')).toContainText('Voll ausgebaut');
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${SHOTS}/full-upgraded.png` });
});

// @req REQ-BEL-04 — Zu wenig Energie: weder Stufe noch Guthaben veraendert.
test('insufficient energy refuses upgrade', async ({ page }) => {
  await bootFunded(page, 10);
  await openDeck(page, 'base');
  const before = await readEnergy(page);
  await expect(page.getByTestId('obs-buy-telescope')).toContainText('Zu wenig Energie');
  await expect(page.getByTestId('obs-buy-telescope')).toBeDisabled();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/full-low-energy.png` });
  expect(await readEnergy(page)).toBe(before);
});

// @req REQ-BEL-04 — Bau-Grafik veraendert sich sichtbar pro Stufe.
test('structure art enriches visibly with level', async ({ page }) => {
  await bootFunded(page, 500);
  await openDeck(page, 'base');
  await expect(page.getByTestId('structure-art-biosphere')).toBeVisible();
  await page.getByTestId('obs-buy-biosphere').click();
  await expect(
    page.getByTestId('obs-level-biosphere').locator('span').nth(0),
  ).toHaveClass(/bg-\[#38BDF8\]/);
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${SHOTS}/full-scene-enriched.png` });
});

// @req REQ-REI-01 — Welt-Szene hinter dem HUD folgt der Reiz-Stufe.
test('world scene reacts to sensory modes', async ({ page }) => {
  await bootFunded(page, 500);
  await openDeck(page, 'base');
  await expect(page.getByTestId('obs-scene')).toBeVisible();

  // Standard-Boot ist balanced: ruhige Szene, kein Funkeln.
  await page.screenshot({ path: `${SHOTS}/full-world-balanced.png` });

  // vivid: Sterne funkeln, Nebel zieht, Kuppel-Optik pulsiert.
  await page.locator('button[title="Vivid"]').click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/full-world-vivid.png` });
});

// @req REQ-SOZ-02 / REQ-BEL-04 — Ausgebaute Welt + kartierte Sternbilder am Himmel.
test('upgraded world with constellations', async ({ page }) => {
  await bootFunded(page, 500);
  await openDeck(page, 'base');

  // Fernrohr 3x (40 + 64 + 103 = 207) und Astrolabium 3x (207): Summe 414 <= 500.
  for (let i = 0; i < 3; i += 1) {
    await page.getByTestId('obs-buy-telescope').click();
  }
  for (let i = 0; i < 3; i += 1) {
    await page.getByTestId('obs-buy-astrolabe').click();
  }
  await expect(page.getByTestId('obs-card-telescope')).toContainText('Voll ausgebaut');
  await expect(page.getByTestId('obs-card-astrolabe')).toContainText('Voll ausgebaut');

  // Freigeschaltete Sektoren auf der Sternenkarte kartieren.
  await openDeck(page, 'starmap');
  await page.getByTestId('atlas-cartograph-orion_nebula').click();
  await expect(page.getByTestId('atlas-tag-orion_nebula')).toHaveText('Verzeichnet');
  await page.getByTestId('atlas-cartograph-lyra_veil').click();
  await expect(page.getByTestId('atlas-tag-lyra_veil')).toHaveText('Verzeichnet');

  // vivid fuer volle Sternbild-Salienz, dann die ausgebaute Welt festhalten.
  await page.locator('button[title="Vivid"]').click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${SHOTS}/full-world-upgraded.png` });
});

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

function boxesIntersect(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

// @req REQ-REI-01 — Bruecke: Erfassungs-Dock im Layout-Fluss, ohne Verdeckung.
test('bottom dock never overlaps bridge controls', async ({ page }) => {
  await bootFunded(page, 500);

  const dock = page.getByTestId('capture-dock');
  await expect(dock).toBeVisible();

  // Normale Fluss-Position, kein fixed mehr.
  const position = await dock.evaluate((el) => window.getComputedStyle(el).position);
  expect(position).not.toBe('fixed');

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(400);

  const dockBox = await dock.boundingBox();
  if (!dockBox) throw new Error('capture-dock ohne Bounding-Box');

  const targets: [string, import('@playwright/test').Locator][] = [
    ['button "Fokus-Modus"', page.locator('button', { hasText: 'Fokus-Modus' })],
    ['session-start-shield', page.getByTestId('session-start-shield')],
    ['route-new', page.getByTestId('route-new')],
  ];

  for (const [name, target] of targets) {
    const box = await target.boundingBox();
    if (!box) continue;
    expect(boxesIntersect(dockBox, box), `${name} ueberschneidet das HUD-Dock`).toBe(false);
  }
});
