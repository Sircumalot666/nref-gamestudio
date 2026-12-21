// venture-phase4a.spec.ts — PFLICHT-ABNAHME PHASE 4A des VentureQIDLE-Neubaus
// (Kadenz-Schicht: Tageslast / Sanft-Entlasten / Wochen-Raster / Fokus /
// Rueckblick-Perioden). Laeuft gegen einen mit VITE_APP_MODE=full gebauten
// Dist auf EIGENEM Port (Temp-Config tmp_ph4a.config.ts, Port 4201) —
// playwright.full.config.ts bleibt unberuehrt.
//
// Szenarien:
// a) Ueberladung: 3 grosse Brocken + 1 Standard auf heute (Last 14 > 8) ->
//    «Sanft entlasten» sichtbar, violett (#A78BFA), NIE rot; Klick verschiebt
//    den juengsten Brocken und zahlt den Kalibrierungs-Bonus GENAU +20 XP
//    (REQ-GJ-84); page.reload() und zweiter Brake-Versuch: XP bleibt stand-
//    haft (Ledger bonusClaims.calibratedDays, idempotent je Kalendertag).
// b) Woche: week-grid mit 7 Tageszellen; Klick-Verschiebung ueber das Chip-
//    Menue (day-move-<iso>-<taskId>) und HTML5-Drag-and-Drop (dragstart/
//    dragover/drop per dispatchEvent) auf den Uebermorgen; die Last-Balken
//    fuehren ganzzahlige Labels (aria-valuenow + Klartext); Tagesmodus
//    'ruhe' senkt die Grenze auf 2 (Label endet auf "/ 2"). // @req REQ-GJ-79, REQ-GJ-80
// c) Fokus: Kern-Aufgabe im Rampenlicht (focus-toggle -> focus-card ->
//    focus-timer-15 -> focus-done), anschliessender Abschluss zahlt den
//    Takt-Bonus GENAU 1x (+1 Energiezelle, +3 Sternenstaub, REQ-GJ-83);
//    zweiter Fokus-Done am selben Tag zahlt STILL nichts (Staub identisch,
//    Zellen steigen ausschliesslich um die Aufgaben-Vorschau).
// d) Rueckblick: Perioden today/week/all trennen die Zaehler korrekt
//    (mind. ein differenter Wert, exakte Tripel), die 4B-Chronik bleibt
//    sichtbar, der Wochenrueckblick oeffnet per Knopf und schliesst per
//    Escape; Reiz-Umschalter vivid/calm liefern die Abnahme-Screenshots.
//
// Save-Seeding: legitime Injektion ueber den bestehenden Origin-Key
// ('gamejam.venture.v4', Muster aus venture-phase2-qa.spec.ts) — der
// Produktcode bleibt unberuehrt, der Loader normalisiert additive Felder.
//
// Konsole/PageErrors: je Test Sink-Assert 0/0; kumulativ ueber alle Runs in
// tests/e2e/_ph4a-tally.json (wird je Kampagne resettet).

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve(process.cwd(), 'tests', 'e2e', 'screenshots');
const TALLY_PATH = path.resolve(process.cwd(), 'tests', 'e2e', '_ph4a-tally.json');
const SAVE_KEY = 'gamejam.venture.v4';

/** Feste Oekonomie-Anker aus src/gamejam/config/jamParameters.ts (Kadenz). */
const CALIBRATION_BONUS_XP = 20; // cadence.calibrationBonusXp // @req REQ-GJ-84
const TAKT_BONUS_CELLS = 1; // cadence.taktBonus.cells // @req REQ-GJ-83
const TAKT_BONUS_STARDUST = 3; // cadence.taktBonus.stardust // @req REQ-GJ-83
const LOAD_LIMIT_NORMAL = 8; // dayLoad.limits.normal // @req REQ-GJ-79
const LOAD_LIMIT_RUHE = 2; // dayLoad.limits.ruhe // @req REQ-GJ-79
const LOAD_BIG = 4; // dayLoad.loadWeights.big // @req REQ-GJ-80

interface Resources {
  parts: number;
  cells: number;
  stardust: number;
  xp: number;
}

/** Kumulativer Konsolen-/Pageerror-Zaehler ueber alle Runs dieser Kampagne. */
function bumpTally(consoleErrors: number, pageErrors: number): void {
  try {
    let tally: { console: number; pageerror: number } = { console: 0, pageerror: 0 };
    if (fs.existsSync(TALLY_PATH)) {
      tally = JSON.parse(fs.readFileSync(TALLY_PATH, 'utf8')) as typeof tally;
    }
    tally.console += consoleErrors;
    tally.pageerror += pageErrors;
    fs.writeFileSync(TALLY_PATH, JSON.stringify(tally));
  } catch {
    // Tally ist Beweiszettel, nie Blocking-Pfad.
  }
}

/** Konsole- (Typ error) und Pageerror-Sammler; Assert am Testende: 0/0. */
function attachCleanliness(page: Page, sink: string[]): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') sink.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => sink.push(`pageerror: ${err.message}`));
}

/* ------------------------------------------------------------------------- */
/* Laufzeit-Anker: identische UTC-Tagesregel wie die Engine (dayIsoOf)        */
/* ------------------------------------------------------------------------- */

function isoOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function addDaysIso(iso: string, days: number): string {
  return isoOf(Date.parse(`${iso}T00:00:00Z`) + days * 24 * 60 * 60 * 1000);
}

/** Mittags-Zeitstempel eines ISO-Tags (sicher innerhalb der UTC-Day-Bounds). */
function noonTs(iso: string): number {
  return Date.parse(`${iso}T12:00:00Z`);
}

/** Montag-Index des ISO-Tags (0 = Montag) — Spiegel der Recap-KW-Fenster. */
function mondayIndexOf(iso: string): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/* ------------------------------------------------------------------------- */
/* Save-Seeding (Origin-Key-Muster aus venture-phase2-qa.spec.ts)              */
/* ------------------------------------------------------------------------- */

interface TaskSeedSpec {
  id: string;
  title: string;
  weight: 'small' | 'standard' | 'big';
  status: 'focus' | 'backlog' | 'done';
  scheduledDate?: string;
  layer?: 'start' | 'kern' | 'ausklang';
  checklistDone?: boolean[];
  doneAtMs?: number | null;
  createdAtMs?: number;
}

/** Validator-treuem Shape folgende Aufgabe (persistence.validateTask). */
function seedTask(spec: TaskSeedSpec): Record<string, unknown> {
  const flags = spec.checklistDone ?? [];
  return {
    id: spec.id,
    title: spec.title,
    category: 'Projekt',
    weight: spec.weight,
    status: spec.status,
    checklist: flags.map((done, i) => ({ id: `${spec.id}-chk-${i}`, label: `Unterpunkt ${i + 1}`, done })),
    routine: false,
    createdAtMs: spec.createdAtMs ?? Date.now() - 60_000,
    doneAtMs: spec.doneAtMs ?? null,
    ...(spec.scheduledDate !== undefined ? { scheduledDate: spec.scheduledDate } : {}),
    ...(spec.layer !== undefined ? { layer: spec.layer } : {}),
  };
}

/**
 * Minimaler, loader-konsoler v4-Save (Muster buildIdleWarmSave): alle
 * additiven Phase-4A/4B-Felder sind optional und werden vom Loader norma-
 * lisiert — hier bewusst NUR die Felder gesetzt, die die Szenarien brauchen.
 */
function buildPlannerSave(input: {
  now: number;
  tasks: Record<string, unknown>[];
  calibratedDays?: string[];
  taktDays?: string[];
  chronicle?: Record<string, unknown>[];
}): Record<string, unknown> {
  return {
    v: 4,
    tasks: input.tasks,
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
    chapters: [1, 2, 3, 4, 5].map((chapter) => ({ chapter, achieved: false, achievedAtMs: null })),
    chapterEvidence: { expeditionsCompleted: 0, cratesOpened: 0, sectorsFlown: [], modulesForged: 0 },
    chapterGrants: [],
    inventory: { kupferspule: 0, messingRitzel: 0, quarzKern: 0, sternenglas: 0, aetherLinse: 0 },
    modules: [{ index: 0, moduleId: null }],
    relics: [],
    research: {
      '1': { unlocked: false },
      '2': { unlocked: false },
      '3': { unlocked: false },
      '4': { unlocked: false },
      '5': { unlocked: false },
      '6': { unlocked: false },
    },
    offlineReport: null,
    sensory: 'balanced',
    muted: false,
    lighterDay: false,
    lastSeenMs: input.now,
    expedition: { status: 'idle', sectorId: null, launchedAtMs: null, etaMs: null, crateSeq: 0 },
    nextSignalAtMs: input.now + 60 * 60_000, // Dachfenster bleibt während der Abnahme still
    grandGoals: [],
    activeGrandGoalId: null,
    sparks: [],
    grandGoalChronicle: input.chronicle ?? [],
    sparkParkBonusDayKey: null,
    goalCrateOnPad: null,
    goalCrates: [],
    goalCrateSeq: 0,
    dayConfigs: {},
    bonusClaims: {
      taktDays: input.taktDays ?? [],
      calibratedDays: input.calibratedDays ?? [],
      balancedDays: [],
    },
    bufferCharges: 0,
    capsuleWeeks: [],
  };
}

async function injectSave(page: Page, save: Record<string, unknown>): Promise<void> {
  await page.addInitScript(
    (s: unknown) => window.localStorage.setItem('gamejam.venture.v4', JSON.stringify(s)),
    save,
  );
}

/* ------------------------------------------------------------------------- */
/* Navigation / Lesung (Hausstil aus venture-phase4b.spec.ts)                  */
/* ------------------------------------------------------------------------- */

async function gotoFresh(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
}

/** Roh-Resources aus der TopBar (Teile/Zellen/Staub/XP-Numerator). */
async function readResources(page: Page): Promise<Resources> {
  const raw = await page.evaluate(() => {
    const valueOf = (testid: string): string => {
      const host = document.querySelector(`[data-testid="${testid}"]`);
      return host?.querySelector('span:not([data-testid])')?.textContent ?? '';
    };
    return {
      parts: valueOf('venture-parts'),
      cells: valueOf('venture-cells'),
      stardust: valueOf('venture-stardust'),
      xp: document.querySelector('[data-testid="venture-xp"]')?.textContent ?? '',
    };
  });
  const num = (s: string): number => parseInt(s.replace(/[^0-9-]/g, ''), 10) || 0;
  return {
    parts: num(raw.parts),
    cells: num(raw.cells),
    stardust: num(raw.stardust),
    xp: num(raw.xp.split('/')[0]),
  };
}

/** Hausstil: offenen Drawer zuerst per Escape schliessen (Strict-Mode-Schutz). */
async function closeAnyDrawer(page: Page): Promise<void> {
  const drawer = page.getByTestId('venture-drawer');
  if ((await drawer.count()) > 0) {
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0, { timeout: 5000 });
  }
}

async function openTasksDrawer(page: Page): Promise<void> {
  await closeAnyDrawer(page);
  await page.getByTestId('venture-dock-tasks').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5000 });
}

async function shoot(page: Page, name: string): Promise<void> {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS_DIR, name) });
}

/** Reiz-Flaeche schalten (normaler Klick, Notanker force gegen Overlay-Geo). */
async function setSense(page: Page, sense: 'vivid' | 'calm'): Promise<void> {
  const btn = page.getByTestId(`venture-sense-${sense}`);
  try {
    await btn.click({ timeout: 5000 });
  } catch {
    await btn.click({ force: true, timeout: 5000 });
  }
  await expect(btn).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });
}

/** Ganzzahl aus einem Recap-DD lesen. */
async function recapNumber(page: Page, statId: string): Promise<number> {
  const text = await page.getByTestId(`recap-stat-${statId}`).locator('dd').innerText();
  return parseInt(text.replace(/[^0-9-]/g, ''), 10) || 0;
}

/**
 * HTML5-Drag-and-Drop per dispatchEvent (Chromium-stabil ohne Maus-Choreo):
 * ein DataTransfer-Shim traegt die Task-Id, das Drop-Fallrohr der UI liest
 * sie ueber getData('text/plain') — identisch zum echten Browser-Zug.
 */
async function dragChipToDay(
  page: Page,
  payload: { sourceSelector: string; targetSelector: string; draggedId: string },
): Promise<boolean> {
  return page.evaluate(({ sourceSelector, targetSelector, draggedId }) => {
    const src = document.querySelector(sourceSelector);
    const dst = document.querySelector(targetSelector);
    if (src === null || dst === null) return false;
    const transfer = {
      setData: () => undefined,
      getData: () => draggedId,
      effectAllowed: 'move',
      dropEffect: 'move',
    };
    const opts: EventInit = { bubbles: true, cancelable: true };
    const start = new Event('dragstart', opts);
    Object.defineProperty(start, 'dataTransfer', { value: transfer });
    src.dispatchEvent(start);
    const over = new Event('dragover', opts);
    Object.defineProperty(over, 'dataTransfer', { value: transfer });
    dst.dispatchEvent(over);
    const drop = new Event('drop', opts);
    Object.defineProperty(drop, 'dataTransfer', { value: transfer });
    dst.dispatchEvent(drop);
    return true;
  }, payload);
}

/** Drag mit Geduld: bis zu drei Anlaeufe, geprueft am Zielergebnis. */
async function dragChipUntilMoved(
  page: Page,
  taskId: string,
  targetIso: string,
  expectedLoad: number,
): Promise<void> {
  const bar = page.getByTestId(`day-load-bar-${targetIso}`);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await dragChipToDay(page, {
      sourceSelector: `[data-testid="week-chip-${taskId}"]`,
      targetSelector: `[data-testid="week-day-${targetIso}"]`,
      draggedId: taskId,
    });
    try {
      await expect(bar).toHaveAttribute('aria-valuenow', String(expectedLoad), { timeout: 3000 });
      return;
    } catch {
      await page.waitForTimeout(500);
    }
  }
  throw new Error(`Drag von ${taskId} nach ${targetIso} blieb ohne Wirkung (Last ${expectedLoad} erwartet)`);
}

/* ------------------------------------------------------------------------- */
/* a) Ueberladung + Sanft-Entlasten                                           */
/* ------------------------------------------------------------------------- */

test('Ph4A Ueberladung: Sanft-Entlasten violett nie rot, Kalibrierungs-Bonus +20 XP genau 1x je Tag', async ({ page }) => {
  test.setTimeout(150000);
  const sink: string[] = [];
  let cErr = 0;
  let pErr = 0;
  page.on('console', (m) => {
    if (m.type() === 'error') cErr += 1;
  });
  page.on('pageerror', () => {
    pErr += 1;
  });
  attachCleanliness(page, sink);

  const nowMs = Date.now();
  const todayIso = isoOf(nowMs);
  const tasks = [
    seedTask({ id: 'brocken-alpha', title: 'Brocken Alpha', weight: 'big', status: 'focus', scheduledDate: todayIso, createdAtMs: nowMs - 30_000 }),
    seedTask({ id: 'brocken-beta', title: 'Brocken Beta', weight: 'big', status: 'focus', scheduledDate: todayIso, createdAtMs: nowMs - 20_000 }),
    seedTask({ id: 'brocken-gamma', title: 'Brocken Gamma', weight: 'big', status: 'focus', scheduledDate: todayIso, createdAtMs: nowMs - 10_000 }),
    seedTask({ id: 'standard-delta', title: 'Standard Delta', weight: 'standard', status: 'focus', scheduledDate: todayIso, createdAtMs: nowMs - 5_000 }),
  ]; // Last 3*4 + 2 = 14 > 8 // @req REQ-GJ-80
  await injectSave(page, buildPlannerSave({ now: nowMs, tasks }));
  await gotoFresh(page);
  await openTasksDrawer(page);

  // Ueberladungs-Zeile: sichtbar, violett klassiert, niemals rot. // @req REQ-GJ-80
  const brakeBtn = page.getByTestId('soften-brake-btn');
  await expect(brakeBtn).toBeVisible({ timeout: 10000 });
  const brakeClass = await brakeBtn.getAttribute('class');
  expect(brakeClass ?? '').toContain('#A78BFA');
  const brakeColor = await brakeBtn.evaluate((el) => getComputedStyle(el).color);
  expect(brakeColor).toBe('rgb(167, 139, 250)'); // sanftes Violett // @req REQ-GJ-80
  expect(brakeColor.startsWith('rgb(239')).toBe(false); // kein Alarm-Rot
  expect(brakeColor.startsWith('rgb(248')).toBe(false); // kein weiches Rot

  // Erster Brake-Klick: juengster Brocken wandert, Kalibrierung zahlt GENAU +20 XP.
  const before = await readResources(page);
  await brakeBtn.click();
  await expect.poll(async () => (await readResources(page)).xp, { timeout: 10000 }).toBe(before.xp + CALIBRATION_BONUS_XP);
  const afterFirst = await readResources(page);
  expect(afterFirst.xp).toBe(before.xp + CALIBRATION_BONUS_XP); // @req REQ-GJ-84 — genau +20
  await shoot(page, 'ph4a-overload-softened.png');

  // Reload: Ledger persistiert, zweiter Versuch zahlt STILL nichts.
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  await openTasksDrawer(page);
  const brakeAgain = page.getByTestId('soften-brake-btn');
  await expect(brakeAgain).toBeVisible({ timeout: 10000 }); // Restlast 10 > 8 bleibt uebrig
  await brakeAgain.click();
  await page.waitForTimeout(1200);
  const afterSecond = await readResources(page);
  expect(afterSecond.xp).toBe(afterFirst.xp); // @req REQ-GJ-84 — idempotent je Kalendertag

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* b) Wochen-Raster                                                           */
/* ------------------------------------------------------------------------- */

test('Ph4A Woche: 7 Tageszellen, Klick- und Drag-Verschiebung mit ganzzahligen Last-Balken, Ruhe-Tag / 2', async ({ page }) => {
  test.setTimeout(150000);
  const sink: string[] = [];
  let cErr = 0;
  let pErr = 0;
  page.on('console', (m) => {
    if (m.type() === 'error') cErr += 1;
  });
  page.on('pageerror', () => {
    pErr += 1;
  });
  attachCleanliness(page, sink);

  const nowMs = Date.now();
  const todayIso = isoOf(nowMs);
  const tomorrowIso = addDaysIso(todayIso, 1);
  const overmorrowIso = addDaysIso(todayIso, 2);
  const tasks = [
    seedTask({ id: 'zug-a', title: 'Zuggut A', weight: 'big', status: 'focus', scheduledDate: todayIso, createdAtMs: nowMs - 20_000 }),
    seedTask({ id: 'zug-b', title: 'Zuggut B', weight: 'big', status: 'focus', scheduledDate: todayIso, createdAtMs: nowMs - 10_000 }),
  ]; // Heute: Last 8 / Limit 8 — knapp, nicht ueberladen
  await injectSave(page, buildPlannerSave({ now: nowMs, tasks }));
  await gotoFresh(page);
  await openTasksDrawer(page);

  await page.getByTestId('nav-tab-woche').click();
  await expect(page.getByTestId('week-grid')).toBeVisible({ timeout: 10000 });
  const dayCells = page.locator('[data-testid^="week-day-"]');
  await expect(dayCells).toHaveCount(7); // @req REQ-GJ-79 — heute + 6 Folgetage

  // Ausgangsbilanz: beide Lasten heute.
  await expect(page.getByTestId(`day-load-bar-${todayIso}`)).toHaveAttribute('aria-valuenow', '8');
  await expect(page.getByTestId(`day-load-bar-${tomorrowIso}`)).toHaveAttribute('aria-valuenow', '0');
  await expect(page.getByTestId(`day-load-bar-${overmorrowIso}`)).toHaveAttribute('aria-valuenow', '0');

  // Weg 1 — Klick-Verschiebung: Chip oeffnet das Tagewahl-Menue, Ziel morgen.
  const chipA = page.getByTestId('week-chip-zug-a');
  await expect(chipA).toBeVisible();
  await chipA.locator('button[aria-haspopup="menu"]').click();
  const moveTomorrow = page.getByTestId(`day-move-${tomorrowIso}-zug-a`);
  await expect(moveTomorrow).toBeVisible({ timeout: 5000 });
  await moveTomorrow.click();
  const tomorrowCell = page.getByTestId(`week-day-${tomorrowIso}`);
  await expect(tomorrowCell.getByTestId('week-chip-zug-a')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId(`day-load-bar-${tomorrowIso}`)).toHaveAttribute('aria-valuenow', String(LOAD_BIG));
  const tomorrowLabelText = await tomorrowCell.innerText();
  expect(tomorrowLabelText).toMatch(new RegExp(`${LOAD_BIG}\\s*/\\s*${LOAD_LIMIT_NORMAL}`)); // ganzzahliges Label // @req REQ-GJ-80

  // Weg 2 — HTML5-Drag-and-Drop von Zug B auf den Uebermorgen.
  await dragChipUntilMoved(page, 'zug-b', overmorrowIso, LOAD_BIG);
  const overmorrowCell = page.getByTestId(`week-day-${overmorrowIso}`);
  await expect(overmorrowCell.getByTestId('week-chip-zug-b')).toBeVisible();
  await expect(page.getByTestId(`day-load-bar-${todayIso}`)).toHaveAttribute('aria-valuenow', '0');
  const overmorrowLabelText = await overmorrowCell.innerText();
  expect(overmorrowLabelText).toMatch(new RegExp(`${LOAD_BIG}\\s*/\\s*${LOAD_LIMIT_NORMAL}`));

  // Tagesmodus 'ruhe' auf heute: Grenze faellt auf 2, Label endet auf "/ 2".
  await page.getByTestId(`day-mode-select-${todayIso}`).selectOption('ruhe'); // @req REQ-GJ-79
  const todayCell = page.getByTestId(`week-day-${todayIso}`);
  await expect(todayCell).toContainText(`0 / ${LOAD_LIMIT_RUHE}`, { timeout: 5000 });
  await expect(page.getByTestId(`day-load-bar-${todayIso}`)).toHaveAttribute('aria-valuemax', String(LOAD_LIMIT_RUHE));

  await shoot(page, 'ph4a-week-moved.png');
  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* c) Fokus + Takt-Bonus                                                      */
/* ------------------------------------------------------------------------- */

test('Ph4A Fokus: Rampenlicht mit 15-Minuten-Uhr, Takt-Bonus +1 Zelle +3 Staub genau 1x, zweiter Done still', async ({ page }) => {
  test.setTimeout(150000);
  const sink: string[] = [];
  let cErr = 0;
  let pErr = 0;
  page.on('console', (m) => {
    if (m.type() === 'error') cErr += 1;
  });
  page.on('pageerror', () => {
    pErr += 1;
  });
  attachCleanliness(page, sink);

  const nowMs = Date.now();
  const todayIso = isoOf(nowMs);
  const tasks = [
    seedTask({ id: 'fokus-eins', title: 'Fokus Eins', weight: 'standard', status: 'focus', scheduledDate: todayIso, layer: 'kern', createdAtMs: nowMs - 20_000 }),
    seedTask({ id: 'fokus-zwei', title: 'Fokus Zwei', weight: 'standard', status: 'focus', scheduledDate: todayIso, layer: 'kern', createdAtMs: nowMs - 10_000 }),
  ]; // Last 4 <= 8 — binnen der Tagesgrenze
  await injectSave(page, buildPlannerSave({ now: nowMs, tasks }));
  await gotoFresh(page);
  await openTasksDrawer(page);
  const base = await readResources(page);

  /** Eine komplette Fokus-Runde: Rampenlicht, 15-Minuten-Uhr, Fertig. */
  const runFocusCycle = async (taskId: string, title: string): Promise<void> => {
    await page.getByTestId(`focus-toggle-${taskId}`).click(); // @req REQ-GJ-79
    await page.getByTestId('focus-timer-15').click(); // @req REQ-GJ-82 — Preset-Angebot
    const card = page.getByTestId('focus-card');
    await expect(card).toBeVisible({ timeout: 5000 });
    await expect(card).toContainText(title);
    await page.getByTestId('focus-done').click();
    await expect(card).toHaveCount(0, { timeout: 5000 }); // straffreies Verlassen // @req REQ-GJ-82
  };

  /** Zellen-Zuwachs aus der Klartext-Vorschau der Karte (Rang-real). */
  const previewCellsOf = async (title: string): Promise<number> => {
    const card = page.locator(`[data-testid="planner-card"][data-title="${title}"]`);
    const text = await card.getByTestId('planner-preview').innerText();
    const match = /\+(\d+)\s+Energiezellen/.exec(text);
    if (match === null) throw new Error(`Vorschau ohne Zellen-Anteil: "${text}"`);
    return parseInt(match[1] ?? '0', 10);
  };

  // Kreis 1: Fokus-Done, dann Abschluss — Takt-Bonus zahlt GENAU 1x. // @req REQ-GJ-83
  await runFocusCycle('fokus-eins', 'Fokus Eins');
  const cellsOne = await previewCellsOf('Fokus Eins');
  await page.locator('[data-testid="planner-card"][data-title="Fokus Eins"]').getByTestId('planner-complete').click();
  await expect
    .poll(async () => (await readResources(page)).stardust, { timeout: 10000 })
    .toBe(base.stardust + TAKT_BONUS_STARDUST);
  const afterOne = await readResources(page);
  expect(afterOne.stardust).toBe(base.stardust + TAKT_BONUS_STARDUST); // @req REQ-GJ-83 — genau +3
  expect(afterOne.cells).toBe(base.cells + cellsOne + TAKT_BONUS_CELLS); // @req REQ-GJ-83 — Aufgaben-Ertrag + 1 Takt-Zelle

  // Kreis 2 am selben Tag: zweiter Fokus-Done zahlt STILL nichts.
  await runFocusCycle('fokus-zwei', 'Fokus Zwei');
  const cellsTwo = await previewCellsOf('Fokus Zwei');
  await page.locator('[data-testid="planner-card"][data-title="Fokus Zwei"]').getByTestId('planner-complete').click();
  await expect
    .poll(async () => (await readResources(page)).cells, { timeout: 10000 })
    .toBe(afterOne.cells + cellsTwo);
  const afterTwo = await readResources(page);
  expect(afterTwo.stardust).toBe(afterOne.stardust); // @req REQ-GJ-83 — keine zweite Staub-Gutschrift
  expect(afterTwo.cells).toBe(afterOne.cells + cellsTwo); // @req REQ-GJ-83 — Zellen NUR aus der Aufgaben-Vorschau

  await shoot(page, 'ph4a-focus-done.png');
  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* d) Rueckblick                                                             */
/* ------------------------------------------------------------------------- */

test('Ph4A Rueckblick: Perioden trennen exakt, Chronik bleibt, Wochenrueckblick per Esc zu, vivid/calm Shots', async ({ page }) => {
  test.setTimeout(150000);
  const sink: string[] = [];
  let cErr = 0;
  let pErr = 0;
  page.on('console', (m) => {
    if (m.type() === 'error') cErr += 1;
  });
  page.on('pageerror', () => {
    pErr += 1;
  });
  attachCleanliness(page, sink);

  const nowMs = Date.now();
  const todayIso = isoOf(nowMs);
  const yesterIso = addDaysIso(todayIso, -1);
  const oldIso = addDaysIso(todayIso, -14); // garantiert ausserhalb jeder KW-Fensteroption
  const tasks = [
    seedTask({ id: 'fertig-heute', title: 'Fertig Heute', weight: 'standard', status: 'done', scheduledDate: todayIso, checklistDone: [true], doneAtMs: noonTs(todayIso), createdAtMs: nowMs - 86_400_000 }),
    seedTask({ id: 'fertig-vortag', title: 'Fertig Vortag', weight: 'small', status: 'done', scheduledDate: yesterIso, checklistDone: [true, true], doneAtMs: noonTs(yesterIso), createdAtMs: nowMs - 2 * 86_400_000 }),
    seedTask({ id: 'fertig-altpost', title: 'Brocken Vorwoche', weight: 'big', status: 'done', scheduledDate: oldIso, doneAtMs: noonTs(oldIso), createdAtMs: nowMs - 15 * 86_400_000 }),
  ];
  const chronicle = [
    {
      goalId: 'gg-atlas',
      title: 'Atlas der stillen Stunden',
      stageTitles: ['Richtung nehmen', 'Sterne messen'],
      startedAtMs: noonTs(oldIso) - 86_400_000,
      completedAtMs: noonTs(oldIso),
    },
  ];
  await injectSave(
    page,
    buildPlannerSave({ now: nowMs, tasks, calibratedDays: [yesterIso], taktDays: [yesterIso], chronicle }),
  );
  await gotoFresh(page);
  await openTasksDrawer(page);

  await page.getByTestId('nav-tab-rueckblick').click();
  await expect(page.getByTestId('planner-panel-rueckblick')).toBeVisible({ timeout: 10000 });

  // Exakte Perioden-Tripel (KW = Montag..Sonntag im dayKey-Raum): // @req REQ-GJ-86
  const weekdayIndex = mondayIndexOf(todayIso); // 0 = Montag
  const expectedTasks = [1, weekdayIndex >= 1 ? 2 : 1, 3] as const;
  const expectedCalibs = [0, weekdayIndex >= 1 ? 1 : 0, 1] as const;
  const periods = ['today', 'week', 'all'] as const;
  for (const [i, period] of periods.entries()) {
    await page.getByTestId(`recap-period-${period}`).click();
    await expect(page.getByTestId(`recap-period-${period}`)).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });
    expect(await recapNumber(page, 'aufgaben')).toBe(expectedTasks[i]); // @req REQ-GJ-86
    expect(await recapNumber(page, 'entlastungen')).toBe(expectedCalibs[i]); // @req REQ-GJ-84, REQ-GJ-86
    expect(await recapNumber(page, 'brocken')).toBe(i < 2 ? 0 : 1); // @req REQ-GJ-86
  }
  // Mindestens ein differenter Wert zwischen den Perioden (all > today).
  expect(expectedTasks[2]).not.toBe(expectedTasks[0]);

  // 4B-Contract unangetastet: Chronik-Eintrag bleibt sichtbar. // @req REQ-GJ-93
  const chronik = page.getByTestId('chronik-entry');
  await expect(chronik).toHaveCount(1);
  await expect(chronik.first()).toContainText('Atlas der stillen Stunden');

  // Wochenrueckblick: oeffnen, KW-Fortschritt lesen, Escape schliesst. // @req REQ-GJ-86
  await page.getByTestId('weekly-review-open').click();
  const modal = page.getByTestId('weekly-review-modal');
  await expect(modal).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('weekly-review-count')).toContainText('von 3');
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0, { timeout: 5000 });

  // Reiz-Stufen fur die Abnahme-Screenshots (Drawer bleibt im Rueckblick offen).
  await setSense(page, 'vivid');
  await shoot(page, 'ph4a-recap-vivid.png');
  await setSense(page, 'calm');
  await shoot(page, 'ph4a-recap-calm.png');

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});
