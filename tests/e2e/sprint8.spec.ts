import { test, expect } from '@playwright/test';

const SHOTS = 'tests/e2e/screenshots';
const STORE_KEY = 'nref.task-engine.v1';

type Page = import('@playwright/test').Page;

const DECKS = ['bridge', 'base', 'starmap', 'chronicle'] as const;
type DeckId = (typeof DECKS)[number];

async function boot(page: Page, seed: Record<string, unknown> = {}) {
  await page.addInitScript(
    ([key, val]) => window.localStorage.setItem(String(key), String(val)),
    [STORE_KEY, JSON.stringify({ points: 500, ...seed })],
  );
  await page.goto('/');
  await page.getByTestId('game-hud-bar').waitFor({ timeout: 30000 });
  await page.getByTestId('deck-tab-bridge').waitFor({ timeout: 30000 });
  await page.waitForTimeout(400);
}

async function openDeck(page: Page, id: DeckId) {
  await page.getByTestId(`deck-tab-${id}`).click();
  await page.getByTestId(`deck-${id}`).waitFor({ timeout: 15000 });
  await page.waitForTimeout(350);
}

async function readEnergy(page: Page): Promise<number> {
  const txt = ((await page.getByTestId('points-badge').textContent()) ?? '0').trim();
  return parseFloat(txt.replace(/\./g, '').replace(',', '.').replace(/[^\d.,-]/g, ''));
}

async function parseGermanNumber(text: string): Promise<number> {
  return parseFloat(text.trim().replace(/\./g, '').replace(',', '.'));
}

async function createMission(page: Page, name: string, steps: string) {
  await page.getByTestId('route-new').click();
  await page.getByTestId('route-name-input').fill(name);
  await page.getByTestId('route-steps-input').fill(steps);
  await page.getByTestId('route-submit').click();
  await page.getByRole('heading', { name }).waitFor({ timeout: 15000 });
}

// ---------------------------------------------------------------------------
// Game-Shell & Decks
// ---------------------------------------------------------------------------

// @req REQ-REI-01 — AK-SHELL-01/02: vier Decks, immer exakt einer aktiv.
test('deck switcher swaps exactly one deck at a time', async ({ page }) => {
  await boot(page);
  await createMission(page, 'Bruecken-Testfahrt', 'Erstes Etappenziel');

  // Bruecke ist aktiv: Konsole sichtbar, Basis nicht.
  await expect(page.getByTestId('deck-bridge')).toBeVisible();
  await expect(page.getByTestId('base-grid')).toHaveCount(0);

  await openDeck(page, 'base');
  await expect(page.getByTestId('base-grid')).toBeVisible();
  await expect(page.getByTestId('deck-bridge')).toHaveCount(0);

  await openDeck(page, 'starmap');
  await expect(page.getByTestId('atlas-panel')).toBeVisible();
  await expect(page.getByTestId('base-grid')).toHaveCount(0);

  await openDeck(page, 'chronicle');
  await expect(page.getByTestId('chronicle-deck')).toBeVisible();
  await expect(page.getByTestId('atlas-panel')).toHaveCount(0);

  await openDeck(page, 'bridge');
  await expect(page.getByTestId('mission-deck')).toBeVisible();
  await expect(page.getByTestId('chronicle-deck')).toHaveCount(0);
});

// @req REQ-REI-01 — AK-SHELL-05: keine Akademiker-Spezifikationstexte im Spiel-UI.
test('full mode speaks game language, not spec language', async ({ page }) => {
  await boot(page);
  await createMission(page, 'Sprach-Testfahrt', 'Etappenziel Alpha');

  for (const deck of DECKS) {
    await openDeck(page, deck);
    const text = (await page.locator('body').innerText()).toLowerCase();
    for (const marker of [
      'genau ein schritt sichtbar',
      'reibungsfrei',
      'pflichtfelder',
      'zeitfenster-protokoll',
    ]) {
      expect(text.includes(marker), `${deck} enthaelt "${marker}"`).toBe(false);
    }
  }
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

// @req REQ-REI-01 — AK-SHELL-03: Ueberlappungsfreiheit aller Bedienelemente je Deck.
test('no interactive element overlaps another on any deck', async ({ page }) => {
  await boot(page);
  await createMission(page, 'Ueberlappungs-Testfahrt', 'Etappenziel Beta');
  await page.getByTestId('brain-dump-input').fill('Orbit-Signal Charlie');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('debris-item')).toHaveCount(1);

  for (const deck of DECKS) {
    await openDeck(page, deck);
    const handles = await page.locator('button:visible, input:visible').elementHandles();
    const boxes: { name: string; box: Box }[] = [];
    for (let i = 0; i < handles.length; i += 1) {
      const box = await handles[i].boundingBox();
      if (box && box.width > 4 && box.height > 4) {
        boxes.push({ name: `element-${deck}-${i}`, box });
      }
    }
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        expect(
          boxesIntersect(boxes[i].box, boxes[j].box),
          `${boxes[i].name} ueberlappt ${boxes[j].name} auf Deck ${deck}`,
        ).toBe(false);
      }
    }
  }
});

// ---------------------------------------------------------------------------
// Passiver Basis-Ertrag (REQ-BEL-05)
// ---------------------------------------------------------------------------

// @req REQ-BEL-05 — AK-YIELD-05: Sammeln schreibt exakt den angezeigten Betrag gut.
test('passive yield accrues and collects additively', async ({ page }) => {
  const tick = Date.now() - 40 * 60_000; // 40 Minuten Abwesenheit
  await boot(page, {
    points: 100,
    observatoryLevels: { telescope: 2, astrolabe: 0, relay: 0, biosphere: 0 },
    baseYieldAccrued: 0,
    baseYieldLastTickAt: tick,
  });

  // @req REQ-ERF-05 — Willkommens-Bericht erscheint; straffrei weglegen
  // aendert am angelaufenen Ertrag nichts.
  await expect(page.getByTestId('welcome-modal')).toBeVisible();
  await page.getByTestId('welcome-later').click();
  await expect(page.getByTestId('welcome-modal')).toHaveCount(0);

  await openDeck(page, 'base');

  // Rate 2 * 0.5 = 1.0/min -> nach 40 Minuten ~40 Energie angelaufen.
  const shown = await parseGermanNumber(
    (await page.getByTestId('collect-amount').textContent()) ?? '0',
  );
  expect(shown).toBeGreaterThan(35);
  expect(shown).toBeLessThan(45);

  const before = await readEnergy(page);
  await page.getByTestId('collect-button').click();
  await page.waitForTimeout(400);

  const after = await readEnergy(page);
  expect(after - before).toBeGreaterThanOrEqual(shown - 1);
  expect(after - before).toBeLessThanOrEqual(shown + 1);

  // Kern resettet; Caption zeigt den Leerzustand.
  const rest = await parseGermanNumber(
    (await page.getByTestId('collect-amount').textContent()) ?? '1',
  );
  expect(rest).toBeLessThan(1);
  await expect(page.getByTestId('collect-caption')).toContainText('Speicher leer');
  await expect(page.getByTestId('floating-feedback-layer')).toBeAttached();
  await page.waitForTimeout(500);
});

// @req REQ-BEL-05 — AK-YIELD-02: Ohne Ausbau bleibt Sammeln ein harmloser No-Op.
test('collect without built modules is a calm no-op', async ({ page }) => {
  await boot(page);
  await openDeck(page, 'base');
  await expect(page.getByTestId('hud-yield-rate')).toContainText('+0/min');
  await expect(page.getByTestId('collect-button')).toBeDisabled();
  const before = await readEnergy(page);
  await page.waitForTimeout(300);
  expect(await readEnergy(page)).toBe(before);
});

// ---------------------------------------------------------------------------
// Space Debris (REQ-ERF-04)
// ---------------------------------------------------------------------------

// @req REQ-ERF-04 — AK-DEB-01/02/03: Orbit-Feld, Uebernehmen und Verwerten.
test('space debris can be adopted into the mission or salvaged', async ({ page }) => {
  await boot(page);
  await createMission(page, 'Debris-Testfahrt', 'Basis-Etappe');

  // Funkspruch -> Fragment im Orbit.
  await page.getByTestId('brain-dump-input').fill('Signal Kappa');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('debris-item')).toHaveCount(1);
  await expect(page.getByTestId('debris-text')).toContainText('Signal Kappa');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/full-bridge.png` });

  // Verwerten: Fragment weg, Token additiv.
  const before = await readEnergy(page);
  await page.getByTestId('debris-salvage').click();
  await expect(page.getByTestId('debris-item')).toHaveCount(0);
  await expect(page.getByTestId('debris-empty')).toBeVisible();
  expect(await readEnergy(page)).toBeGreaterThan(before);

  // Uebernehmen: Fragment wird offenes Etappenziel der aktiven Mission.
  await page.getByTestId('brain-dump-input').fill('Signal Tau');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('debris-item')).toHaveCount(1);
  await page.getByTestId('debris-adopt').click();
  await expect(page.getByTestId('debris-item')).toHaveCount(0);
  await expect(page.getByText('Signal Tau').first()).toBeVisible();
});

// ---------------------------------------------------------------------------
// Audio & Game-Juice (REQ-REI-02)
// ---------------------------------------------------------------------------

// @req REQ-REI-02 — AK-JUICE-02: Audio Standard AUS; calm erzwungen stumm.
test('audio toggle defaults off and calm forces silence', async ({ page }) => {
  await boot(page);
  await expect(page.getByTestId('audio-toggle')).toContainText('Audio aus');

  await page.getByTestId('audio-toggle').click();
  await expect(page.getByTestId('audio-toggle')).toContainText('Audio an');

  // calm schaltet die Anzeige zwangsweise auf stumm zurueck.
  await page.locator('button[title="Calm"]').click();
  await page.waitForTimeout(300);
  await expect(page.getByTestId('audio-toggle')).toContainText('Audio aus');

  // Zurueck in balanced bleibt die Einstellung aktiv (kein Stillstand-Verlust).
  await page.locator('button[title="Balanced"]').click();
  await page.waitForTimeout(300);
  await expect(page.getByTestId('audio-toggle')).toContainText('Audio an');
});

// @req REQ-REI-02 — AK-JUICE-01: calm kennt keine Burst-Partikel.
test('calm mode renders no reward bursts', async ({ page }) => {
  await boot(page);
  await createMission(page, 'Calm-Testfahrt', 'Ruhige Etappe');
  await page.locator('button[title="Calm"]').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${SHOTS}/full-world-calm.png` });

  await page.locator('button', { hasText: 'Schritt abschließen' }).first().click();
  await page.waitForTimeout(600);
  await expect(page.getByTestId('step-burst')).toHaveCount(0);
});

// ---------------------------------------------------------------------------
// Sternenkarten-Screenshot mit kartiertem Sektor
// ---------------------------------------------------------------------------

// @req REQ-SOZ-02 — Atmosphaeren-Screenshot der Sternenkarte mit Verzeichnung.
test('star map screenshot with charted sector', async ({ page }) => {
  await boot(page, {
    observatoryLevels: { telescope: 3, astrolabe: 0, relay: 0, biosphere: 0 },
    discoveredSectors: ['orion_nebula'],
  });
  await openDeck(page, 'starmap');
  await expect(page.getByTestId('atlas-tag-orion_nebula')).toHaveText('Verzeichnet');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/full-star-map.png` });
});
