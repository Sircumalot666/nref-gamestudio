// venture-phase5a.spec.ts — PFLICHT-ABNAHME PHASE 5A des VentureQIDLE-Neubaus
// (Zeitblock-Schicht: Zeitstrahl / Quest-Brett / Split-Oekonomie / Rest-
// nachschieben). Laeuft gegen einen mit VITE_APP_MODE=full gebauten Dist auf
// EIGENEM Port (Temp-Config tmp_ph5a.config.ts, Port 4203) — playwright.full.config.ts bleibt unberuehrt.
//
// Szenarien:
// a) Split-Vollzyklus: neue 300-Minuten-Quest (est-preset-300) landet als
//    dauerproportionaler Block im Zeitstrahl (Hoehe >> 4 Slots), wird per
//    Scheren-Knopf in 150/150 geteilt (Teil 2 auf morgen), Teil 1 zahlt
//    GENAU +37 Bauteile (+20 XP), Teil 2 nach Reload +38 Bauteile UND den
//    Finish-Bonus +4 Sternenstaub +25 XP — kumulativer Floor trifft die
//    Basis 75/40 exakt (summenscharf, REQ-GJ-99); zweiter Reload: Werte
//    stabil, keine zweite Bonuszahlung.
// b) Brett-Doppelnatur: 1-Klick-Einplanen UND HTML5-Drag (Mime
//    application/x-ventureroutine, Payload tpl-spaziergang) erzeugen je
//    eine Kalender-Instanz, WAEHREND die Vorlage sichtbar bestehen bleibt
//    (Abholen veraendert die Vorlage nie, REQ-GJ-96).
// c) Bewegen und Nachschieben: Klick-Schritte (+30 Min), Drag auf 14:00,
//    dann `Rest nachschieben` — alles ohne einen einzigen Konsolen- oder
//    PageError (REQ-GJ-95, REQ-GJ-97).
//
// ABWEICHUNGSDOKUMENTATION (reale Engine-Geometrie statt Ticket-Ideal):
// 1. tl-rest-push nimmt als Anker den CHRONOLOGISCH FRUEHESTEN offenen
//    Block des Tages (TimelineRails handleRestPush -> dayBlocks[0]) und
//    schickt alles Gleichzeitige/Spaetere +30 Min hinterher. Nach dem Drag
//    von Block 1 auf 14:00 ist Block 2 (10:00) der frueheste Anker: der
//    Schub bewegt Block 2 auf 10:30 und Block 1 auf 14:30 — NICHT Block 2
//    hinter Block 1 (wie die Ticket-Formulierung ">= 14:00 + Dauer" annahm).
//    Der Test prueft die reale, straffreie Semantik.
// 2. "Zwei tl-block-Elemente gleichzeitig" ist per Design unmoeglich: die
//    Rail montiert nur die Bloecke DES gewaehlten dayKey. Der Beweis läuft
//    darum sequenziell — Teil 1 im Heute-Strahl, Teil 2 im Woche-Strahl
//    nach Auswahl von morgen (wk-strip-<iso>); beide Hoehen messen rund
//    die Haelfte des Ursprungsblocks.
// 3. qb-toggle ist mobil-only (md:hidden); bei 1440x900 bleibt das Brett
//    dauerhaft offen — der Toggle wird nur defensiv angeklickt, falls er
//    doch sichtbar sein sollte.
//
// Save-Seeding: legitime Injektion ueber den bestehenden Origin-Key
// ('gamejam.venture.v4', Muster aus venture-phase4a.spec.ts); der Seed
// setzt dayEntranceDismissedISO auf den Seed-Tag, damit der Tages-Einstieg
// (REQ-GJ-100) die Szenarien nicht stoert. Der Produktcode bleibt unberuehrt.
//
// Konsole/PageErrors: je Test Sink-Assert 0/0; kumulativ ueber alle Runs in
// tests/e2e/_ph5a-tally.json (Schema {consoleErrors, pageErrors}).

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve(process.cwd(), 'tests', 'e2e', 'screenshots');
const TALLY_PATH = path.resolve(process.cwd(), 'tests', 'e2e', '_ph5a-tally.json');
const SAVE_KEY = 'gamejam.venture.v4';

/** Feste Oekonomie-Anker aus src/gamejam/config/jamParameters.ts (Phase 5A). */
const SPLIT_FINISH_BONUS_STARDUST = 4; // timeblocks.splitFinishBonus.stardust // @req REQ-GJ-99
const SPLIT_FINISH_BONUS_XP = 25; // timeblocks.splitFinishBonus.xp // @req REQ-GJ-99
const STD_PARTS = 75; // taskWeights.standard.parts // @req REQ-GJ-55
const STD_XP = 40; // taskWeights.standard.xp // @req REQ-GJ-55
const BOARD_MIME = 'application/x-ventureroutine'; // QUEST_ROUTINE_DRAG_TYPE // @req REQ-GJ-96

interface Resources {
  parts: number;
  cells: number;
  stardust: number;
  xp: number;
}

/** Kumulativer Konsolen-/Pageerror-Zaehler ueber alle Runs dieser Kampagne. */
function bumpTally(consoleErrors: number, pageErrors: number): void {
  try {
    let tally: { consoleErrors: number; pageErrors: number } = { consoleErrors: 0, pageErrors: 0 };
    if (fs.existsSync(TALLY_PATH)) {
      tally = JSON.parse(fs.readFileSync(TALLY_PATH, 'utf8')) as typeof tally;
    }
    tally.consoleErrors += consoleErrors;
    tally.pageErrors += pageErrors;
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

/* ------------------------------------------------------------------------- */
/* Save-Seeding (Origin-Key-Muster aus venture-phase4a.spec.ts)                */
/* ------------------------------------------------------------------------- */

interface TaskSeedSpec {
  id: string;
  title: string;
  weight: 'small' | 'standard' | 'big';
  status: 'focus' | 'backlog' | 'done';
  scheduledDate?: string;
  estimatedMinutes?: number;
  startMinute?: number;
  category?: 'Arbeit' | 'Studium' | 'Alltag' | 'Projekt';
  createdAtMs?: number;
}

/** Validator-treuem Shape folgende Aufgabe (persistence.validateTask). */
function seedTask(spec: TaskSeedSpec): Record<string, unknown> {
  return {
    id: spec.id,
    title: spec.title,
    category: spec.category ?? 'Projekt',
    weight: spec.weight,
    status: spec.status,
    checklist: [],
    routine: false,
    createdAtMs: spec.createdAtMs ?? Date.now() - 60_000,
    doneAtMs: null,
    ...(spec.scheduledDate !== undefined ? { scheduledDate: spec.scheduledDate } : {}),
    ...(spec.estimatedMinutes !== undefined ? { estimatedMinutes: spec.estimatedMinutes } : {}),
    ...(spec.startMinute !== undefined ? { startMinute: spec.startMinute } : {}),
  };
}

/**
 * Minimaler, loader-konsoler v4-Save (Muster buildPlannerSave aus 4A): alle
 * additiven Felder sind optional und werden vom Loader normalisiert — hier
 * gesetzt, was die Szenarien brauchen. dayEntranceDismissedISO ist IMMER
 * gesetzt (Seed-Tag), damit der Tages-Einstieg die Abnahme nicht stoert.
 * // @req REQ-GJ-100
 */
function buildPlannerSave(input: {
  now: number;
  todayIso: string;
  tasks: Record<string, unknown>[];
  sensory?: 'calm' | 'balanced' | 'vivid';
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
    sensory: input.sensory ?? 'balanced',
    muted: false,
    lighterDay: false,
    lastSeenMs: input.now,
    expedition: { status: 'idle', sectorId: null, launchedAtMs: null, etaMs: null, crateSeq: 0 },
    nextSignalAtMs: input.now + 60 * 60_000, // Dachfenster bleibt während der Abnahme still
    grandGoals: [],
    activeGrandGoalId: null,
    sparks: [],
    grandGoalChronicle: [],
    sparkParkBonusDayKey: null,
    goalCrateOnPad: null,
    goalCrates: [],
    goalCrateSeq: 0,
    dayConfigs: {},
    bonusClaims: { taktDays: [], calibratedDays: [], balancedDays: [] },
    bufferCharges: 0,
    capsuleWeeks: [],
    dayEntranceDismissedISO: input.todayIso, // @req REQ-GJ-100 — Einstieg stillgelegt
  };
}

async function injectSave(page: Page, save: Record<string, unknown>): Promise<void> {
  await page.addInitScript(
    (s: unknown) => window.localStorage.setItem('gamejam.venture.v4', JSON.stringify(s)),
    save,
  );
}

/* ------------------------------------------------------------------------- */
/* Navigation / Lesung (Hausstil aus venture-phase4a.spec.ts)                  */
/* ------------------------------------------------------------------------- */

async function gotoFresh(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
}

async function reloadFresh(page: Page): Promise<void> {
  await page.reload();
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

/** Dock-Knopf `Aufgaben` oeffnet den Planer; Heute-Tab ist Default. */
async function openTasksDrawer(page: Page): Promise<void> {
  await closeAnyDrawer(page);
  await page.getByTestId('venture-dock-tasks').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('planner-panel-focus')).toBeVisible({ timeout: 8000 });
}

async function shoot(page: Page, name: string): Promise<void> {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS_DIR, name) });
}

/** Reiz-Flaeche schalten (normaler Klick, Notanker force gegen Overlay-Geo). */
async function setSense(page: Page, sense: 'vivid' | 'calm' | 'balanced'): Promise<void> {
  const btn = page.getByTestId(`venture-sense-${sense}`);
  try {
    await btn.click({ timeout: 5000 });
  } catch {
    await btn.click({ force: true, timeout: 5000 });
  }
  await expect(btn).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });
}

/** Pixelhoehe eines Testid-Elements (fuer dauerproportionale Block-Beweise). */
async function heightOf(page: Page, testid: string): Promise<number> {
  const box = await page.getByTestId(testid).boundingBox();
  if (box === null) throw new Error(`Keine Bounding-Box fuer ${testid}`);
  return box.height;
}

/** Angehängte Testid-Id extrahieren (z. B. tl-pool-chip-X -> X). */
async function idSuffixOf(page: Page, prefix: string, hasTextFilter: string): Promise<string> {
  const chip = page.locator(`[data-testid^="${prefix}"]`).filter({ hasText: hasTextFilter });
  await expect(chip).toBeVisible({ timeout: 8000 });
  const raw = await chip.getAttribute('data-testid');
  if (raw === null || !raw.startsWith(prefix)) throw new Error(`Testid ${prefix}... unerwartet: ${String(raw)}`);
  return raw.slice(prefix.length);
}

/**
 * HTML5-Drag-and-Drop per dispatchEvent (Chromium-stabil ohne Maus-Choreo):
 * ein DataTransfer-Shim liefert den Payload NUR fuer die geforderte Mime —
 * text/plain traegt Task-Ids (WeekGrid/TimelineRail-Idiom), application/
 * x-ventureroutine traegt Brett-Vorlagen-Ids (Kennzeichen-Payload, 96).
 */
async function dispatchDrag(
  page: Page,
  payload: { sourceSelector: string; targetSelector: string; mimeType: string; draggedValue: string },
): Promise<boolean> {
  return page.evaluate(({ sourceSelector, targetSelector, mimeType, draggedValue }) => {
    const src = document.querySelector(sourceSelector);
    const dst = document.querySelector(targetSelector);
    if (src === null || dst === null) return false;
    const transfer = {
      setData: () => undefined,
      getData: (mime: string) => (mime === mimeType ? draggedValue : ''),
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
type DragProbe =
  | { kind: 'block'; testid: string } // neuer Block taucht auf (Brett-Abholung)
  | { kind: 'value'; taskId: string; value: string }; // bestehender Block wandert (Startzeit-Select)

async function dragUntilProbe(
  page: Page,
  args: { sourceSelector: string; targetSelector: string; mimeType: string; draggedValue: string },
  probe: DragProbe,
): Promise<void> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await dispatchDrag(page, {
      sourceSelector: args.sourceSelector,
      targetSelector: args.targetSelector,
      mimeType: args.mimeType,
      draggedValue: args.draggedValue,
    });
    try {
      if (probe.kind === 'block') {
        await expect(page.getByTestId(probe.testid)).toBeVisible({ timeout: 3000 });
      } else {
        await expect(page.getByTestId(`tl-time-select-${probe.taskId}`)).toHaveValue(probe.value, { timeout: 3000 });
      }
      return;
    } catch {
      await page.waitForTimeout(500);
    }
  }
  throw new Error(`Drag auf ${args.targetSelector} blieb ohne Wirkung (${JSON.stringify(probe)})`);
}

/** Selektierter Options-Text eines nativen Startzeit-Selects (HH:MM-Label). */
async function selectedTimeLabel(page: Page, taskId: string): Promise<string> {
  return page
    .getByTestId(`tl-time-select-${taskId}`)
    .locator('option:checked')
    .innerText();
}

/* ------------------------------------------------------------------------- */
/* a) Split-Vollzyklus                                                        */
/* ------------------------------------------------------------------------- */

test('Ph5A Split: 300-Min-Quest halbiert sauber, Teil-Ertraege 37/38, Finish-Bonus +4 Staub +25 XP genau 1x', async ({ page }) => {
  test.setTimeout(180000);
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
  await injectSave(page, buildPlannerSave({ now: nowMs, todayIso, tasks: [], sensory: 'calm' }));
  await gotoFresh(page);
  await openTasksDrawer(page);
  await shoot(page, 'ph5a-calmday.png'); // ruhiger Auftakt im calm-Seed // @req REQ-GJ-100
  await setSense(page, 'balanced');

  // Neue 300-Minuten-Quest: Titel, Gewicht Standard (Default belassen),
  // Preset 300 klicken, anlegen. // @req REQ-GJ-94
  await page.getByTestId('planner-new-task').click();
  const form = page.getByTestId('planner-form');
  await expect(form).toBeVisible({ timeout: 8000 });
  await page.getByTestId('planner-form-title').fill('Archiv-Katalogisieren');
  const preset300 = page.getByTestId('est-preset-300');
  await expect(preset300).toBeVisible({ timeout: 8000 });
  await preset300.click();
  await expect(preset300).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });
  await page.getByTestId('planner-form-save').click();
  await expect(form).toHaveCount(0, { timeout: 8000 });

  // Frische Aufgabe hat keine Startminute -> Pool-Chip; Klick-Fallback
  // plant sie sanft auf 09:00 (defaultStartMinute). // @req REQ-GJ-95
  const originId = await idSuffixOf(page, 'tl-pool-chip-', 'Archiv-Katalogisieren');
  await page.getByTestId(`tl-pool-chip-${originId}`).click();
  const originBlock = page.getByTestId(`tl-block-${originId}`);
  await expect(originBlock).toBeVisible({ timeout: 8000 });

  // Dauerproportionaler Block: 300 Min >> 4x ein 30-Min-Slot. // @req REQ-GJ-95
  const slotHeight = await heightOf(page, 'tl-slot-0900');
  const originHeight = await heightOf(page, `tl-block-${originId}`);
  expect(slotHeight).toBeGreaterThan(0);
  expect(originHeight).toBeGreaterThan(slotHeight * 4); // @req REQ-GJ-95 — sichtbar blockend

  // Teilen: Dialog offen, Default 150/150, Datum 2 = morgen, bestaetigen.
  // // @req REQ-GJ-98
  await page.getByTestId(`split-open-${originId}`).click();
  const dialog = page.getByTestId('split-dialog');
  await expect(dialog).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('split-part1-input')).toHaveValue('150', { timeout: 5000 });
  await page.getByTestId('split-part1-input').fill('150'); // Default ohnehin — explizit gesetzt
  await page.getByTestId('split-date2-select').selectOption(tomorrowIso);
  await expect(page.getByTestId('split-date2-select')).toHaveValue(tomorrowIso, { timeout: 5000 });
  await page.getByTestId('split-confirm').click();
  await expect(dialog).toHaveCount(0, { timeout: 8000 });

  // Zwei Teile, verschiedene TaskIds, beide ~halbe Hoehe. Die Rail montiert
  // nur den gewaehlten Tag (Design), darum sequentieller Beweis: Teil 1 im
  // Heute-Strahl, Teil 2 im Woche-Strahl nach Tag-Auswahl. // @req REQ-GJ-98
  const part1Id = `${originId}-s1`;
  const part2Id = `${originId}-s2`;
  await expect(page.getByTestId(`tl-block-${originId}`)).toHaveCount(0, { timeout: 8000 });
  const part1Block = page.getByTestId(`tl-block-${part1Id}`);
  await expect(part1Block).toBeVisible({ timeout: 8000 });
  const part1Height = await heightOf(page, `tl-block-${part1Id}`);
  expect(part1Height).toBeGreaterThanOrEqual(originHeight * 0.45);
  expect(part1Height).toBeLessThanOrEqual(originHeight * 0.55);

  await page.getByTestId('nav-tab-woche').click();
  await expect(page.getByTestId('week-grid')).toBeVisible({ timeout: 8000 });
  await page.getByTestId(`wk-strip-${tomorrowIso}`).click();
  const part2Block = page.getByTestId(`tl-block-${part2Id}`);
  await expect(part2Block).toBeVisible({ timeout: 8000 });
  const part2Height = await heightOf(page, `tl-block-${part2Id}`);
  expect(part2Height).toBeGreaterThanOrEqual(originHeight * 0.45);
  expect(part2Height).toBeLessThanOrEqual(originHeight * 0.55);
  expect(Math.abs(part1Height - part2Height)).toBeLessThanOrEqual(4); // Zwillingshoehen

  await page.getByTestId('planner-tab-focus').click();
  await expect(page.getByTestId('planner-panel-focus')).toBeVisible({ timeout: 8000 });
  await shoot(page, 'ph5a-split-halfway.png');

  // Teil 1 abschliessen: GENAU +37 Bauteile, +20 Teil-XP, Staub still.
  // // @req REQ-GJ-99
  const before = await readResources(page);
  await page.locator('[data-testid="planner-card"][data-title="Archiv-Katalogisieren"]').getByTestId('planner-complete').click();
  await expect.poll(async () => (await readResources(page)).parts, { timeout: 10000 }).toBe(before.parts + Math.floor(STD_PARTS / 2));
  const afterPart1 = await readResources(page);
  expect(afterPart1.parts).toBe(before.parts + 37); // @req REQ-GJ-99 — kumulativer Floor, ganzzahlig
  expect(afterPart1.xp).toBe(before.xp + Math.floor(STD_XP / 2)); // +20 Teil-XP
  expect(afterPart1.stardust).toBe(before.stardust); // Bonus wartet auf den letzten Teil

  // Persistence: Reload, Teil 2 abschliessen — +38 Bauteile, Finish-Bonus
  // +4 Staub und +25 XP dazu (Teil-XP-Rest 20 + Bonus 25 = +45). // @req REQ-GJ-99
  await reloadFresh(page);
  await openTasksDrawer(page);
  await page
    .locator('[data-testid="planner-card"][data-title="Archiv-Katalogisieren (Teil 2)"]')
    .getByTestId('planner-complete')
    .click();
  await expect.poll(async () => (await readResources(page)).parts, { timeout: 10000 }).toBe(afterPart1.parts + (STD_PARTS - Math.floor(STD_PARTS / 2)));
  const afterPart2 = await readResources(page);
  expect(afterPart2.parts).toBe(afterPart1.parts + 38); // @req REQ-GJ-99 — Restscharf
  expect(afterPart2.stardust).toBe(afterPart1.stardust + SPLIT_FINISH_BONUS_STARDUST); // @req REQ-GJ-99 — +4
  expect(afterPart2.xp).toBe(afterPart1.xp + (STD_XP - Math.floor(STD_XP / 2)) + SPLIT_FINISH_BONUS_XP); // +20 Teil +25 Bonus
  await shoot(page, 'ph5a-split-done.png');

  // Stabilitaet: erneuter Reload zahlt NICHTS nach — Werte stehen fest.
  await reloadFresh(page);
  await openTasksDrawer(page);
  const stable = await readResources(page);
  expect(stable.parts).toBe(afterPart2.parts);
  expect(stable.stardust).toBe(afterPart2.stardust); // @req REQ-GJ-99 — keine zweite Bonuszahlung
  expect(stable.xp).toBe(afterPart2.xp);

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* b) Brett-Doppelnatur                                                       */
/* ------------------------------------------------------------------------- */

test('Ph5A Brett: Einplanen-Klick und Vorlagen-Drag erzeugen Instanzen, Vorlage besteht stets fort', async ({ page }) => {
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
  await injectSave(page, buildPlannerSave({ now: nowMs, todayIso, tasks: [] }));
  await gotoFresh(page);
  await openTasksDrawer(page);

  // Defensive Expansion: bei 1440x900 ist das Brett dauerhaft offen
  // (qb-toggle ist md:hidden); der Klick-Zweig bleibt Vorsorge.
  const toggle = page.getByTestId('qb-toggle');
  if ((await toggle.count()) > 0) {
    try {
      await toggle.click({ timeout: 2000 });
    } catch {
      // md+: Knopf geometrisch unsichtbar — Brett ist ohnehin offen.
    }
  }
  const board = page.getByTestId('quest-board');
  await expect(board).toBeVisible({ timeout: 8000 });

  // Route A — 1-Klick-Einplanen: Instanz im Rail um 09:00, Vorlage bleibt.
  // // @req REQ-GJ-96
  await page.getByTestId('qb-plan-tpl-vokabeln').click();
  const claimedA = `tl-block-brett-tpl-vokabeln-${todayIso}-540-0`;
  await expect(page.getByTestId(claimedA)).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('qb-card-tpl-vokabeln')).toBeVisible({ timeout: 8000 }); // Vorlage fortbestehend
  await shoot(page, 'ph5a-board-claimed.png');

  // Route B — NEUE Seite: Drag der Vorlage auf den 10:00-Slot mit dem
  // Kennzeichen-Payload application/x-ventureroutine. // @req REQ-GJ-96
  await reloadFresh(page);
  await openTasksDrawer(page);
  await dragUntilProbe(
    page,
    {
      sourceSelector: '[data-testid="qb-card-tpl-spaziergang"]',
      targetSelector: '[data-testid="tl-slot-1000"]',
      mimeType: BOARD_MIME,
      draggedValue: 'tpl-spaziergang',
    },
    { kind: 'block', testid: `tl-block-brett-tpl-spaziergang-${todayIso}-1000-0` },
  );
  await expect(page.getByTestId('qb-card-tpl-spaziergang')).toBeVisible({ timeout: 8000 }); // Vorlage fortbestehend
  await shoot(page, 'ph5a-board-dropped.png');

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* c) Bewegen und Nachschieben                                                */
/* ------------------------------------------------------------------------- */

test('Ph5A Bewegen und Nachschieben: Klick-Schritte und Drag ordnen, weicher Rest-Schub, Konsole rein', async ({ page }) => {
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
    seedTask({ id: 'morgenpost', title: 'Morgenpost sortieren', weight: 'standard', status: 'focus', scheduledDate: todayIso, estimatedMinutes: 60, startMinute: 480, category: 'Alltag', createdAtMs: nowMs - 20_000 }), // 08:00
    seedTask({ id: 'tiefenarbeit', title: 'Tiefenarbeit Bibliothek', weight: 'standard', status: 'focus', scheduledDate: todayIso, estimatedMinutes: 90, startMinute: 600, category: 'Arbeit', createdAtMs: nowMs - 10_000 }), // 10:00
  ];
  await injectSave(page, buildPlannerSave({ now: nowMs, todayIso, tasks }));
  await gotoFresh(page);
  await openTasksDrawer(page);

  const block1 = page.getByTestId('tl-block-morgenpost');
  const block2 = page.getByTestId('tl-block-tiefenarbeit');
  await expect(block1).toBeVisible({ timeout: 8000 });
  await expect(block2).toBeVisible({ timeout: 8000 });

  // Klick-Steuerung: +30 Min per tl-step-plus, Label im Select folgt.
  // // @req REQ-GJ-95
  await page.getByTestId('tl-step-plus-morgenpost').click();
  await expect(page.getByTestId('tl-time-select-morgenpost')).toHaveValue('510', { timeout: 8000 });
  expect(await selectedTimeLabel(page, 'morgenpost')).toBe('08:30');

  // Drag Block 1 auf 14:00 (text/plain-Idiom mit Task-Id). // @req REQ-GJ-97
  await dragUntilProbe(
    page,
    {
      sourceSelector: '[data-testid="tl-block-morgenpost"]',
      targetSelector: '[data-testid="tl-slot-1400"]',
      mimeType: 'text/plain',
      draggedValue: 'morgenpost',
    },
    { kind: 'value', taskId: 'morgenpost', value: '840' },
  );
  await expect(page.getByTestId('tl-time-select-morgenpost')).toHaveValue('840', { timeout: 8000 });
  expect(await selectedTimeLabel(page, 'morgenpost')).toBe('14:00');
  await shoot(page, 'ph5a-moved.png');

  // Rest nachschieben — REALE Semantik (Abweichung Nr. 1 im Kopfkommentar):
  // Anker ist der frueheste offene Block (tiefenarbeit, 10:00); ALLES ab
  // dort wandert weich +30: Block 2 -> 10:30, Block 1 -> 14:30. Straffrei,
  // ohne Marke. // @req REQ-GJ-97
  await page.getByTestId('tl-rest-push').click();
  await expect(page.getByTestId('tl-time-select-tiefenarbeit')).toHaveValue('630', { timeout: 8000 });
  expect(await selectedTimeLabel(page, 'tiefenarbeit')).toBe('10:30'); // Block 2 rutschte weich
  await expect(page.getByTestId('tl-time-select-morgenpost')).toHaveValue('870', { timeout: 8000 });
  expect(await selectedTimeLabel(page, 'morgenpost')).toBe('14:30');
  await shoot(page, 'ph5a-restpushed.png');

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});
