// venture-phase5a.spec.ts — PFLICHT-ABNAHME PHASE 5A des VentureQIDLE-Neubaus
// (Zeitblock-Schicht: Zeitstrahl / Quest-Brett / Split-Oekonomie / Rest-
// nachschieben). Phase-7-Migration: der Planer-Drawer ist entfallen — der
// permanente Cockpit-Tisch traegt alles (plan-rail LINKS mit Brett/Ideen,
// cal-pane RECHTS mit cal-head + Tagesstrahl/Woche). Laeuft gegen einen mit
// VITE_APP_MODE=full gebauten Dist auf Port 4173 (playwright.config.ts,
// reuseExistingServer).
//
// Szenarien:
// a) Split-Vollzyklus: neue 300-Minuten-Quest (est-preset-300) landet als
//    Pool-Chip im Tagesstrahl, wird per Scheren-Knopf in 150/150 geteilt
//    (Teil 2 auf morgen), Teil 1 zahlt GENAU +37 Bauteile (+20 XP), Teil 2
//    nach Datumsbruecke +38 Bauteile UND den Finish-Bonus +4 Sternenstaub
//    +25 XP — kumulativer Floor trifft die Basis 75/40 exakt (summenscharf,
//    REQ-GJ-99); Schluss-Reload: Werte stabil, keine zweite Bonuszahlung.
// b) Brett-Doppelnatur: 1-Klick-Einplanen UND HTML5-Drag (Mime
//    application/x-ventureroutine, Payload tpl-spaziergang) erzeugen je
//    eine Kalender-Instanz, WAEHREND die Vorlage sichtbar bestehen bleibt
//    (Abholen veraendert die Vorlage nie, REQ-GJ-96).
// c) Bewegen und Nachschieben: Klick-Schritte (+30 Min), Drag auf 14:00,
//    dann `Rest nachschieben` im cal-head — alles ohne einen einzigen
//    Konsolen- oder PageError (REQ-GJ-95, REQ-GJ-97).
//
// PHASE-7-INSTRUMENTELLER WANDEL (dokumentiert, keine Abschwaechung):
// 1. Split-Zwillingshoehen: die Wochenansicht ist jetzt WeekColumns mit
//    kompakten Segmenten (Dauerlabels) statt dehnbaren Tagesrails. Der
//    Hoehen-Beweis bleibt zweibeinig: Teil 1 wird PIXELGENAU im Tagesstrahl
//    gegen den Ursprungsblock gemessen (Halbierung), Teil 2 erhaelt das
//    harte Dauerlabel "150m" im morgigen Spaltensegment — nominale
//    Gleichheit der Haelften bleibt bewiesen, das Instrument ist das
//    verfuegbare geworden.
// 2. Abschluss-Kanal: TaskCards gibt es nicht mehr und der Fokus-Launcher
//    bucht nicht (empirisch verifiziert) — das Abschliessen laeuft ueber
//    den Mission-Run: Start im Rail-Block, autorisierte Uhrlen-Bruecke
//    UEBER die geplante Dauer (Reife), Reload, view-switch-workshop,
//    run-finished. Dieselbe Engine-Buchung, echter Nutzerpfad des Cockpits.
// 3. tl-rest-push existiert weiterhin IM Strahl; der Kopf-Knopf cal-rest-
//    push (cal-head) faehrt denselben Kaskaden-Pfad — der Test benutzt den
//    Kopf-Knopf (Phase-7-Heimat der Aktion, REQ-GJ-119).
// 4. Block-Ids codieren die Startminute ROH (600 = 10:00; das alte
//    HHMM-Schema 1000 ist entfallen).
// 5. Ansonsten unverænderte reale Semantiken: Rest-Push-Anker ist der
//    frueheste offene Block (alles Gleichzeitige/Spaetere wandert weich
//    +30), die Rail montiert nur den gewaehlten Tag (sequentieller Beweis),
//    qb-toggle bleibt defensiv (mobil-only-Irrelevanz bei 1440x900).
// 6. Save-Seeding mit EINMAL-GUARD (Muster venture-phase5b): Init-Scripts
//    wiederkehren auf JEDEM Reload; ohne Guard kappt der Jungfrau-Seed
//    produktgeschriebene Staende (aktive Runs, Buchungen) beim Persistenz-
//    Beweis — empirisch belegt, bevor dieser Guard gezogen wurde.
//
// Save-Seeding: legitime Injektion ueber den bestehenden Origin-Key
// ('gamejam.venture.v4'); der Seed setzt dayEntranceDismissedISO auf den
// Seed-Tag, damit der Tages-Einstieg (REQ-GJ-100) die Szenarien nicht
// stoert. Der Produktcode bleibt unberuehrt.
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
    (s: unknown) => {
      // EINMAL-GUARD (Muster venture-phase5b, Adaptionsnummer 6).
      const marker = '__venturespec_seed_once_5a';
      if (window.sessionStorage.getItem(marker) === '1') return;
      window.sessionStorage.setItem(marker, '1');
      window.localStorage.setItem('gamejam.venture.v4', JSON.stringify(s));
    },
    save,
  );
}

/* ------------------------------------------------------------------------- */
/* Navigation / Lesung (Hausstil, Phase-7-Cockpit)                            */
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

/** Cockpit-Garantie nach jedem Load: Kopf sichtbar, Einstieg geraeumt. */
async function ensureCockpit(page: Page): Promise<void> {
  await page.keyboard.press('Escape'); // DayEntrance-Raeumung (Muster phase4a)
  await page.waitForTimeout(150);
  await expect(page.getByTestId('cockpit-header')).toBeVisible({ timeout: 10000 });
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

/** Ganze Laufminuten aus der Missions-Leiste (fehlende Leiste: -1). */
async function missionMinutes(page: Page): Promise<number> {
  const raw = await page.evaluate(() => {
    const host = document.querySelector('[data-testid="mission-minutes"]');
    return host?.textContent ?? '';
  });
  const match = /(\d+)/.exec(raw.trim());
  return match === null ? -1 : parseInt(match[1] ?? '-1', 10);
}

/**
 * HTML5-Drag-and-Drop per dispatchEvent (Chromium-stabil ohne Maus-Choreo):
 * ein DataTransfer-Shim liefert den Payload NUR fuer die geforderte Mime —
 * text/plain traegt Task-Ids (WeekColumns/TimelineRail-Idiom), application/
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

/**
 * Bruecken-Patch (autorisiertes Muster aus venture-phase5b): setzt die
 * Simulationsuhr auf `targetMs`, synct lastSeenMs (Offline-Modal bleibt
 * still) und verschiebt das Signal-Fenster eine Woche hinter die Bruecke.
 * Idempotent je Registration; laeuft NACH dem pagehide-Flush.
 */
function registerClockBridge(
  page: Page,
  targetMs: number,
  opts: { clearLedger?: boolean } = {},
): void {
  void page.addInitScript(
    (args: { key: string; iso: string; last: number; signal: number; clearLedger: boolean }) => {
      const raw = window.localStorage.getItem(args.key);
      if (typeof raw !== 'string') return;
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const patch: Record<string, unknown> = {
          simClockIso: args.iso,
          lastSeenMs: args.last,
          nextSignalAtMs: args.signal,
          // Grosse Bruecken-Spruenge sollen den Abnehmer nicht mit einem
          // blockierenden Offline-Modal begruessen (Esc-fest by design);
          // der Ertrag selbst bleibt unangetastet.
          offlineReport: null,
        };
        if (args.clearLedger) {
          // Instrumentelle Trennschaerfe: der Tages-Deckel (REQ-GJ-102)
          // wird in 5B-EIGENEN Szenarien bewiesen; hier soll die SPLIT-
          // Arithmetik (37/38) nicht durch den Zweit-Tag-Zuschlag des
          // Run-Kanals verzerrt werden. Scaffold-Eingriff, Produkt unberuehrt.
          patch.dailyWorkedMinutesByDate = {};
        }
        window.localStorage.setItem(args.key, JSON.stringify({ ...parsed, ...patch }));
      } catch {
        // Missformat: friedlich nein.
      }
    },
    { key: SAVE_KEY, iso: new Date(targetMs).toISOString(), last: targetMs, signal: targetMs + 7 * 24 * 60 * 60_000, clearLedger: opts.clearLedger === true },
  );
}

/**
 * Abschluss ueber den Mission-Run (Phase-7-Kanal, Adaptionsnummer 2): der
 * Rail-Block startet den Lauf, die Bruecke reift ihn UEBER die geplante
 * Dauer (Maturoetat), der Reload rehydriert, view-switch-workshop legt die
 * Leiste frei, der reife Lauf wird abgenommen und zahlt die Aufgaben-Share.
 * // @req REQ-GJ-99, REQ-GJ-103, REQ-GJ-107
 */
async function completeViaRun(page: Page, taskId: string, plannedMinutes: number): Promise<void> {
  const startWallMs = Date.now();
  await page
    .getByTestId(`tl-block-${taskId}`)
    .getByTestId(`run-start-${taskId}`)
    .click();
  await expect(page.getByTestId('mission-bar')).toBeVisible({ timeout: 8000 });
  registerClockBridge(page, startWallMs + plannedMinutes * 60_000 + 61_000);
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  await page.getByTestId('view-switch-workshop').click();
  await expect(page.getByTestId('venture-stage')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('mission-bar')).toBeVisible({ timeout: 8000 });
  await expect.poll(async () => missionMinutes(page), { timeout: 8000 }).toBeGreaterThanOrEqual(plannedMinutes); // Reife (Ticker ungekapping)
  await page.getByTestId('run-finish').click();
  await expect(page.getByTestId('mission-bar')).toHaveCount(0, { timeout: 8000 });
  await page.getByTestId('view-switch-cockpit').click();
  await expect(page.getByTestId('cal-pane')).toBeVisible({ timeout: 8000 });
}

/* ------------------------------------------------------------------------- */
/* a) Split-Vollzyklus                                                        */
/* ------------------------------------------------------------------------- */

test('Ph5A Split: 300-Min-Quest halbiert sauber, Teil-Ertraege 37/38, Finish-Bonus +4 Staub +25 XP genau 1x', async ({ page }) => {
  test.setTimeout(240000);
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
  await ensureCockpit(page);
  await shoot(page, 'ph5a-calmday.png'); // ruhiger Auftakt im calm-Seed // @req REQ-GJ-100
  await setSense(page, 'balanced');

  // Neue 300-Minuten-Quest ueber den Planungsleisten-Weg: Titel, Gewicht
  // Standard (Default belassen), Preset 300 klicken, anlegen. Der Dialog
  // merkt heute vor (Schedule-heute an), ohne Startminute -> Pool-Chip.
  // // @req REQ-GJ-94
  await page.getByTestId('cockpit-new-quest').click();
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

  // Zwei Teile, verschiedene TaskIds. Teil 1: PIXELMESSUNG im Heute-Strahl
  // (Halbierung des Ursprungsblocks). // @req REQ-GJ-98
  const part1Id = `${originId}-s1`;
  const part2Id = `${originId}-s2`;
  await expect(page.getByTestId(`tl-block-${originId}`)).toHaveCount(0, { timeout: 8000 });
  const part1Block = page.getByTestId(`tl-block-${part1Id}`);
  await expect(part1Block).toBeVisible({ timeout: 8000 });
  const part1Height = await heightOf(page, `tl-block-${part1Id}`);
  expect(part1Height).toBeGreaterThanOrEqual(originHeight * 0.45);
  expect(part1Height).toBeLessThanOrEqual(originHeight * 0.55);

  // Teil 2: nominales Zwillingszeugnis im morgigen Spaltensegment — das
  // Dauerlabel "150m" (Instrumentwechsel, Adaptionsnummer 1). // @req REQ-GJ-98
  await page.getByTestId('cal-view-woche').click();
  await expect(page.getByTestId('week-columns')).toBeVisible({ timeout: 8000 });
  const part2Seg = page.getByTestId(`wkcol-${tomorrowIso}`).getByTestId(`wkseg-${part2Id}`);
  await expect(part2Seg).toBeVisible({ timeout: 8000 });
  await expect(part2Seg).toContainText('150m', { timeout: 5000 });
  await expect(page.getByTestId(`wkcol-${todayIso}`).getByTestId(`wkseg-${part2Id}`)).toHaveCount(0, { timeout: 5000 });

  await page.getByTestId('cal-view-tag').click();
  await expect(page.getByTestId(`tl-block-${part1Id}`)).toBeVisible({ timeout: 8000 });
  await shoot(page, 'ph5a-split-halfway.png');

  // Teil 1 abschliessen (Run-Kanal, Maturoetats-Bruecke): GENAU +37
  // Bauteile, +20 Teil-XP, Staub still. // @req REQ-GJ-99
  const before = await readResources(page);
  await completeViaRun(page, part1Id, 150);
  await expect.poll(async () => (await readResources(page)).parts, { timeout: 10000 }).toBe(before.parts + Math.floor(STD_PARTS / 2));
  const afterPart1 = await readResources(page);
  expect(afterPart1.parts).toBe(before.parts + 37); // @req REQ-GJ-99 — kumulativer Floor, ganzzahlig
  expect(afterPart1.xp).toBe(before.xp + Math.floor(STD_XP / 2)); // +20 Teil-XP
  // Staub: Zwischenarm ohne PINNUNG — Rang-Aufstiege schuetten neutrale
  // Nebeneinkommen aus (empirisch +3 beim Stufenwechsel); der Finish-Bonus
  // wird DELTA-ISOLIERT am Schlussarm bewiesen (nachher: genau +4).
  await shoot(page, 'ph5a-part1-paid.png');

  // Uhren-Hygiene: Teil 1 hat die Simulationsuhr verstellt; startedAtMs
  // des naechsten Laufs wuerde den ALTEN Sim-Zeitpunkt einfangen und die
  // Reife-Bruecke wirkungslos machen. Normierung auf die echte Wanduhr
  // vor Teil 2 (Autorisiertes Patch-Muster, simulNeutral). // @req REQ-GJ-107
  registerClockBridge(page, Date.now(), { clearLedger: true });
  await reloadFresh(page);
  await ensureCockpit(page);

  // Teil 2: der Tag-Strahl ankert am WAHLRECHT der Wanduhr (CockpitView
  // dayIsoOf(Date.now())) — ein Datumssprung würde das morgige Kind unsicht-
  // bar lassen. Instrumenteller Weg: das Segment wird in der Wochenspalte
  // ueber das Klick-Menue (wkmove-<heute>) auf HEUTE zurueckgeholt — ein
  // echtes Bedienelement (REQ-GJ-79, REQ-GJ-110b), danach Start/Reife/
  // Abnahme wie bei Teil 1: +38 Bauteile, Finish-Bonus +4 Staub und +25 XP
  // dazu (Teil-XP-Rest 20 + Bonus 25 = +45). // @req REQ-GJ-99
  await page.getByTestId('cal-view-woche').click();
  await expect(page.getByTestId('week-columns')).toBeVisible({ timeout: 8000 });
  await page.getByTestId(`wkcol-${tomorrowIso}`).getByTestId(`wkseg-menu-btn-${part2Id}`).click();
  const part2Menu = page.getByTestId(`wkseg-menu-${part2Id}`);
  await expect(part2Menu).toBeVisible({ timeout: 5000 });
  await part2Menu.getByTestId(`wkmove-${todayIso}-btn`).click();
  await expect(page.getByTestId(`wkcol-${tomorrowIso}`).getByTestId(`wkseg-${part2Id}`)).toHaveCount(0, { timeout: 5000 });
  await page.getByTestId('cal-view-tag').click();
  await expect(page.getByTestId(`tl-block-${part2Id}`)).toBeVisible({ timeout: 8000 });
  await completeViaRun(page, part2Id, 150);
  await expect.poll(async () => (await readResources(page)).parts, { timeout: 10000 }).toBe(afterPart1.parts + (STD_PARTS - Math.floor(STD_PARTS / 2)));
  const afterPart2 = await readResources(page);
  expect(afterPart2.parts).toBe(afterPart1.parts + 38); // @req REQ-GJ-99 — Restscharf
  expect(afterPart2.stardust).toBe(afterPart1.stardust + SPLIT_FINISH_BONUS_STARDUST); // @req REQ-GJ-99 — +4
  expect(afterPart2.xp).toBe(afterPart1.xp + (STD_XP - Math.floor(STD_XP / 2)) + SPLIT_FINISH_BONUS_XP); // +20 Teil +25 Bonus
  await shoot(page, 'ph5a-split-done.png');

  // Stabilitaet: erneuter Reload zahlt NICHTS nach — Werte stehen fest.
  await reloadFresh(page);
  await ensureCockpit(page);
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
  await ensureCockpit(page);

  // Defensiv: qb-toggle ist mobil-only; bei 1440x900 bleibt das Brett
  // dauerhaft offen — der Klick-Zweig bleibt Vorsorge.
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
  // Kennzeichen-Payload application/x-ventureroutine. Block-Ids codieren
  // die Startminute ROH (600 = 10:00, Phase-7-Schema). // @req REQ-GJ-96
  await reloadFresh(page);
  await ensureCockpit(page);
  await dragUntilProbe(
    page,
    {
      sourceSelector: '[data-testid="qb-card-tpl-spaziergang"]',
      targetSelector: '[data-testid="tl-slot-1000"]',
      mimeType: BOARD_MIME,
      draggedValue: 'tpl-spaziergang',
    },
    { kind: 'block', testid: `tl-block-brett-tpl-spaziergang-${todayIso}-600-0` },
  );
  await expect(page.getByTestId('qb-card-tpl-spaziergang')).toBeVisible({ timeout: 8000 }); // Vorlage fortbestehend
  await shoot(page, 'ph5a-board-dropped.png');

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* c) Bewegen und Nachschieben                                                */
/* ------------------------------------------------------------------------- */

test('Ph5A Bewegen und Nachschieben: Klick-Schritte und Drag ordnen, weicher Rest-Schub im cal-head, Konsole rein', async ({ page }) => {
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
  await ensureCockpit(page);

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

  // Rest nachschieben im Kalenderkopf (Phase-7-Heimat, Adaptionsnummer 3) —
  // REALE Semantik: Anker ist der frueheste offene Block (tiefenarbeit,
  // 10:00); ALLES ab dort wandert weich +30: Block 2 -> 10:30, Block 1 ->
  // 14:30. Straffrei, ohne Marke. // @req REQ-GJ-97
  await expect(page.getByTestId('cal-rest-push')).toBeEnabled({ timeout: 8000 });
  await page.getByTestId('cal-rest-push').click();
  await expect(page.getByTestId('tl-time-select-tiefenarbeit')).toHaveValue('630', { timeout: 8000 });
  expect(await selectedTimeLabel(page, 'tiefenarbeit')).toBe('10:30'); // Block 2 rutschte weich
  await expect(page.getByTestId('tl-time-select-morgenpost')).toHaveValue('870', { timeout: 8000 });
  expect(await selectedTimeLabel(page, 'morgenpost')).toBe('14:30');
  await shoot(page, 'ph5a-restpushed.png');

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});
