// venture-phase2-cratedelivery.spec.ts — PFLICHT-ABNAHME REPARATUR REP-1
// (Nutzerbug „Kiste liess sich nicht oeffnen“, REQ-GJ-65/66), gebauter Dist:
//
// Ursachenbild: Der ganzflaechige Scrim des offenen Expeditionen-Drawers
// (venture-drawer-backdrop) lag UEBER der gelandeten Kiste — jeder Klick auf
// crate-open-button traf den Scrim statt den Knopf. Nebenbefund: Bei
// Portrait 390x844 cropt die Cover-Tafel den Kistenanker aus dem Viewport.
//
// Deckung der Suite (je Szenario frischer Kontext, Konsole/Pageerror 0/0):
// - (i)  Ganzer Lieferpfad (Desktop): Drawer offen -> Expedition s1 starten
//   -> Drawer bleibt INITIAL offen (Live-Karte) -> bei crateReady schliesst
//   der Drawer SELBST (Auto-Close) -> Rohklick auf die vormals scrimgedeckte
//   Stelle erreicht crate-open-button -> Zeremonie oeffnet -> Ertrag GENAU
//   EINMAL gebucht (Delta zweifach stabil + Save-nach-Reload identisch,
//   cratesOpened 0->1, Pad frei).
// - (ii) Portrait 390x844, deviceScaleFactor 1.5: Kisten-Box voll sichtbar,
//   beiderseits >= 12 px Rand, Klickzone klickbar -> Zeremonie.
// - (iii) Remount-Sicherheit: v4-Save mit bereits wartender Kiste ->
//   Drawer MANUELL geoeffnet bleibt DAUERHAFT offen (kein Zwangs-Close,
//   kein Loop), Esc schliesst ruehrig.
//
// NAV-ADAPTION PHASE 6 (Boot=Cockpit, REQ-GJ-108): der Start landet in der
// Cockpit-Overview; der Dock-Fachweg expeditions schaltet SELBST auf die
// Werkstatt-Buehne und legt den Drawer darauf. Vor dem ersten Dock-Kontakt
// wird der nicht-blockierende Tages-Einstieg (REQ-GJ-100) per Esc geraeumt
// (clearDayEntrance) — rein navigative Haushaelte, keine fachliche
// Behauptung ist veraendert oder entschaerft.

import { test, expect, type Page } from '@playwright/test';

const SAVE_KEY = 'gamejam.venture.v4';
const MATERIAL_IDS = ['kupferspule', 'messingRitzel', 'quarzKern', 'sternenglas', 'aetherLinse'];

/** Konsole- (Typ error) und Pageerror-Sammler; Assert am Testende: 0/0. */
function attachCleanliness(page: Page, sink: string[]): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') sink.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => sink.push(`pageerror: ${err.message}`));
}

/** Bauteile-Zahl der TopBar (gleiches Extraktionsmuster wie Ph2-Suite). */
async function readParts(page: Page): Promise<number> {
  const raw = await page.evaluate(() => {
    const host = document.querySelector('[data-testid="venture-parts"]');
    return host?.querySelector('span:not([data-testid])')?.textContent ?? '';
  });
  const value = Number.parseInt(raw.replace(/[^0-9-]/g, ''), 10);
  return Number.isNaN(value) ? -1 : value;
}

/** Stabil gelesene TopBar-Bauteile (retryt bis zwei identische Folgewerte). */
async function readPartsSettled(page: Page): Promise<number> {
  let last = -1;
  await expect(async () => {
    const nowValue = await readParts(page);
    if (nowValue === last) return;
    last = nowValue;
    throw new Error('TopBar noch unstabil');
  }).toPass({ intervals: [200, 400, 800], timeout: 8000 });
  return last;
}

/**
 * Boot landet im Cockpit (Phase 6 UI-1); der nicht-blockierende Tages-
 * Einstieg (REQ-GJ-100) schliesst auf Esc zuverlaessig. Ein einzelnes Esc
 * PLUS Exit-Fade-Wartezeit raeumt ihn weg, bevor Dock-/Buehnen-Ziele
 * erstmals getroffen werden — rein navigativ, ohne fachliche Wirkung.
 */
async function clearDayEntrance(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400); // Exit-Fade der Overlay-Schicht einschliessen
}

/**
 * Gueltiger v4-Save mit bereits wartender Fundkiste (Rep-1 Remount-Fall):
 * strikt nach validateVentureState gebaut — alle Pflichtfelder, plausible
 * Zeitstempel, KEINE Offline-Gutschrift (lastSeenMs = jetzt).
 */
function buildCrateReadySeed(nowMs: number): Record<string, unknown> {
  return {
    v: 4,
    tasks: [],
    stations: {
      generator: { level: 0 },
      droneDock: { level: 0 },
      workbench: { level: 0 },
      starProjector: { level: 0 },
    },
    resources: { parts: 0, cells: 3, stardust: 0 },
    rank: 1,
    xp: 0,
    partsAcc: 0,
    chapters: [1, 2, 3, 4, 5].map((chapter) => ({
      chapter,
      achieved: false,
      achievedAtMs: null,
    })),
    chapterEvidence: {
      expeditionsCompleted: 0,
      cratesOpened: 0,
      sectorsFlown: [],
      modulesForged: 0,
    },
    chapterGrants: [],
    inventory: Object.fromEntries(MATERIAL_IDS.map((id) => [id, 0])),
    modules: [],
    relics: [],
    research: Object.fromEntries(
      [1, 2, 3, 4, 5, 6].map((id) => [String(id), { unlocked: false }]),
    ),
    offlineReport: null,
    sensory: 'balanced',
    muted: false,
    lighterDay: false,
    lastSeenMs: nowMs,
    expedition: {
      status: 'crateReady',
      sectorId: 's1',
      launchedAtMs: nowMs - 30_000,
      etaMs: nowMs - 1_000,
      crateSeq: 1,
    },
    nextSignalAtMs: nowMs + 6 * 60_000,
  };
}

/** (i) GANZER LIEFERPFAD — Auto-Close, Scrim-freier Klick, Buchung exakt 1x. */
test('Kisten-Lieferpfad: Drawer-Auto-Close bei crateReady, Scrim-Stelle klickbar, Zeremonie, Ertrag genau einmal gebucht', async ({ page }) => {
  test.setTimeout(120_000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15_000 });
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBeNull();

  // Tages-Einstieg geraeumt, bevor der erste Dock-Fachweg bedient wird.
  await clearDayEntrance(page);

  const partsBefore = await readPartsSettled(page);
  expect(partsBefore).toBe(0);

  // Drawer offen + Scrim praesent (Ausgangslage des Bugs).
  await page.getByTestId('venture-dock-expeditions').click();
  const drawer = page.getByTestId('venture-drawer');
  await expect(drawer).toBeVisible({ timeout: 5_000 });
  await expect(page.getByTestId('venture-drawer-backdrop')).toBeVisible();

  // Start s1: Drawer bleibt INITIAL offen, Live-Karte erscheint.
  await page.getByTestId('sector-start-s1').click();
  await expect(drawer).toBeVisible();
  await expect(page.getByTestId('expedition-live-card')).toBeVisible({ timeout: 5_000 });
  const restzeit = await page.getByTestId('expedition-restzeit').textContent();
  expect(restzeit).not.toBeNull();
  expect(restzeit!.trim().length).toBeGreaterThan(0);

  // Landing (ETA 20 s + Tick-Slop): crateReady steigt -> Auto-Close zieht
  // den Drawer SAMT Scrim aus dem Weg (Exit-Fade 0,25 s eingeschlossen).
  await expect(drawer).toHaveCount(0, { timeout: 35_000 });
  await expect(page.getByTestId('venture-drawer-backdrop')).toHaveCount(0);
  await expect(page.getByTestId('crate-on-pad')).toBeVisible({ timeout: 5_000 });

  // ROHKLICK auf die vormals scrimgedeckte Stelle: Maus-Koordinaten treffen
  // den Knopf (hit-testing beweist Freiheit, kein elementHandle-Kurzschluss).
  const btn = page.getByTestId('crate-open-button');
  const bb = await btn.boundingBox();
  expect(bb).not.toBeNull();
  await page.mouse.click(bb!.x + bb!.width / 2, bb!.y + bb!.height / 2);

  // Zeremonie oeffnet; Kiste/Pfd geraeumt.
  await expect(page.getByTestId('crate-ceremony')).toBeVisible({ timeout: 5_000 });
  await expect(btn).toHaveCount(0);
  await expect(page.getByTestId('venture-dock-crate-dot')).toHaveCount(0);

  // Buchung GENAU EINMAL: Delta unmittelbar und nach 2 s identisch (> 0).
  const partsJust = await readPartsSettled(page);
  expect(partsJust).toBeGreaterThan(partsBefore);
  await page.waitForTimeout(2_000);
  expect(await readParts(page)).toBe(partsJust);

  // Save-Wahrheit nach Reload (pagehide-Flush): identischer Stand, EVIDENZ
  // genau +1, Pad frei (idle).
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15_000 });
  const saved = await page.evaluate((key) => {
    const rawJson = localStorage.getItem(key);
    return rawJson === null ? null : (JSON.parse(rawJson) as Record<string, unknown>);
  }, SAVE_KEY);
  expect(saved).not.toBeNull();
  const resources = saved!['resources'] as { parts: number };
  const expedition = saved!['expedition'] as { status: string };
  const evidence = saved!['chapterEvidence'] as { cratesOpened: number };
  expect(resources.parts).toBe(partsJust);
  expect(expedition.status).toBe('idle');
  expect(evidence.cratesOpened).toBe(1);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** (ii) PORTRAIT 390x844 dsf 1.5 — Clamp: voll sichtbar, >= 12 px Rand, klickbar. */
test.describe('Portrait-Klammer', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5 });

  test('Portrait 390x844 dsf 1.5: Kiste voll im Viewport (>= 12 px Rand), Klickzone erreicht Zeremonie', async ({ page }) => {
    test.setTimeout(120_000);
    const sink: string[] = [];
    attachCleanliness(page, sink);
    await page.goto('/');
    await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15_000 });

    // Tages-Einstieg geraeumt, bevor der Dock-Fachweg bedient wird.
    await clearDayEntrance(page);

    await page.getByTestId('venture-dock-expeditions').click();
    await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5_000 });
    await page.getByTestId('sector-start-s1').click();
    await expect(page.getByTestId('expedition-live-card')).toBeVisible({ timeout: 5_000 });

    // Auto-Close bei der Landung (identisches Verhalten im schmalen Layout).
    await expect(page.getByTestId('venture-drawer')).toHaveCount(0, { timeout: 35_000 });

    // GEOMETRIE: Kisten-Klickzone vollstaendig im Viewport, beiderseits
    // >= 12 px Rand (Epsilon 1 px schluckt DPR-Rundung bei dsf 1.5).
    const bb = await page.getByTestId('crate-open-button').boundingBox();
    const stage = await page.getByTestId('venture-stage').boundingBox();
    expect(bb).not.toBeNull();
    expect(stage).not.toBeNull();
    expect(bb!.x).toBeGreaterThanOrEqual(stage!.x + 12 - 1);
    expect(bb!.x + bb!.width).toBeLessThanOrEqual(stage!.x + stage!.width - 12 + 1);
    expect(bb!.y).toBeGreaterThanOrEqual(stage!.y);
    expect(bb!.y + bb!.height).toBeLessThanOrEqual(stage!.y + stage!.height);
    console.log(
      `[PORTRAIT] Kisten-Box: x=${bb!.x.toFixed(1)} recht=${(bb!.x + bb!.width).toFixed(1)} randLinks=${(bb!.x - stage!.x).toFixed(1)} randRechts=${(stage!.x + stage!.width - bb!.x - bb!.width).toFixed(1)}`,
    );

    // Klickbarkeit am echten Punkt -> Zeremonie.
    await page.mouse.click(bb!.x + bb!.width / 2, bb!.y + bb!.height / 2);
    await expect(page.getByTestId('crate-ceremony')).toBeVisible({ timeout: 5_000 });

    expect(sink, sink.join(' | ')).toHaveLength(0);
  });
});

/** (iii) REMOUNT-SICHERHEIT — bereits wahre Kiste beim Mount erzwingt NICHTS. */
test('Remount-Guard: Save mit wartender Kiste, Drawer manuell geoeffnet bleibt offen (kein Zwangs-Close, kein Loop)', async ({ page }) => {
  test.setTimeout(90_000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15_000 });

  // Seed setzen (erst nachdem der Ladenpfad einmal jungfraeulich lief) und
  // neu laden: crateReady ist ab dem ersten Render wahr.
  await page.evaluate(
    ({ key, payload }) => {
      localStorage.setItem(key, JSON.stringify(payload));
    },
    { key: SAVE_KEY, payload: buildCrateReadySeed(Date.now()) },
  );
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15_000 });

  // Tages-Einstieg geraeumt (der Seed enthaelt kein dayEntranceDismissedISO),
  // bevor Dock-Dot und Fachweg bedient werden.
  await clearDayEntrance(page);

  await expect(page.getByTestId('venture-dock-crate-dot')).toBeVisible({ timeout: 5_000 });

  // Manuelles Oeffnen BEI bereits wahrer Kiste: der Drawer MUSS dranbleiben.
  await page.getByTestId('venture-dock-expeditions').click();
  const drawer = page.getByTestId('venture-drawer');
  await expect(drawer).toBeVisible({ timeout: 5_000 });
  await expect(page.getByTestId('expedition-crate-card')).toBeVisible();
  for (let i = 0; i < 3; i += 1) {
    await page.waitForTimeout(800);
    await expect(drawer).toBeVisible();
  }
  await expect(drawer).toBeVisible();

  // Ruehriges manuelles Schliessen bleibt unbehindert.
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});
