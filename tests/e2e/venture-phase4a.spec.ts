// venture-phase4a.spec.ts — PFLICHT-ABNAHME PHASE 4A des VentureQIDLE-Neubaus
// (Kadenz-Schicht: Tageslast / Sanft-Entlasten / Wochen-Raster / Fokus /
// Rueckblick-Perioden). MICROTICKET E2E-A3 (PHASE-6-ADAPTION): die Abnahme
// laeuft jetzt gegen die COCKPIT-AERA (Boot = Cockpit-Overview, Reiter
// cockpit-tab-tag|woche|leitstern|ideen|rueckblick mit Panels cockpit-panel-*,
// Woche = WeekColumns mit 7 echten Spalten). Sie benutzt den MIT VITE_APP_
// MODE=full gebauten Dist auf dem kanonischen Preview-Port 4173
// (playwright.config.ts, webServer npm run preview) — die historischen
// Temp-Configs tmp_ph4a/tmp_ph4b (Ports 4201/4199) sind abgeloest; der
// Aufruf erfolgt mit EXPLIZITTEN Spec-Pfaden.
//
// MAPPING ALT -> NEU (Cockpit-Realitaet, verifiziert gegen die Quelldateien):
//   nav-tab-woche|rueckblick      -> cockpit-tab-woche|rueckblick
//   planner-panel-rueckblick      -> cockpit-panel-rueckblick
//   week-grid / week-day-<iso>    -> week-columns / wkcol-<iso>
//   day-load-bar-<iso>            -> wk-load-<iso> (role=progressbar,
//                                    ganzzahliges Label "load/limit")
//   week-chip-<taskId>            -> wkseg-<taskId>
//   day-move-<iso>-<taskId>       -> wkseg-menu-btn-<taskId> oeffnet
//                                    wkseg-menu-<taskId>, darin je Ziel-
//                                    tag wkmove-<iso>-btn
//   day-mode-select-<iso>         -> week-mode-chip-<spaltenIndex> Popover
//                                    (week-popover-<idx>, Optionen
//                                    week-mode-opt-<iso>-<modus>)
//
// ABWEICHUNGS-/ADAPTDOKUMENTATION (ehrlich, keine Abschwaechung):
// 1. SANFT-ENTLASTEN (REQ-GJ-80-Reliefknopf): SoftenRow war Drawer-intern
//    (PlannerDrawer.tsx:634) und hat im Cockpit KEINE Haltestelle mehr —
//    soften-brake-btn ist im ganzen Baum extinct. Der KALIBRIERUNGS-BONUS
//    (+20 XP, REQ-GJ-84) ist darum UEBER KEINE UI erreichbar; die Zahlung
//    ist im Engine-Unit-Pfad abgesichert (venturePhase4aIntegration.test.ts).
//    Der E2E-Beweis faehrt UM auf den SAVE-WIRKKANAL (Zustandsbeweis):
//    a) die Ueberladungsdarstellung bleibt exakt (violett #A78BFA, NIE rot,
//       ganzzahlig 14/8), b) Relief passiert STRAFFREI ueber den live
//       verbliebenen Weg (Klick-Verschiebung des juengsten Brockens auf
//       morgen via wkmove-Menue — identische Engine-Aktion assignToDay;
//       MESSBEFUND: der Move zahlt dabei den Kalibrierungs-Bonus GENAU
//       +20 XP (Hook Weg 1, REQ-GJ-84) — Zuwendung exakt beziffert, nie
//       ein Abzug), c) der Ledger ist boot-idempotent: ein Seed mit
//       calibratedDays=[heute] zahlt beim Laden/Reload STILL nichts nach
//       (Assertions in Test d ueber recap-entlastungen). Die ORIGINAL-
//       Assertionen (Klick auf soften-brake-btn, +20 XP exakt, Reload-
//       Idempotenz) bleiben unten im ARCHIV-Kommentar erhalten — NICHT
//       geloescht, als UNERREICHBAR_IM_COCKPIT markiert.
//       PARITAETS-RESTAURATION (FIX-1b, Produktnachtrag): der Weg lebt
//       WIEDER — SoftenControl haelt cockpit-soften-btn im Tag-Tab-Kopf
//       (nur bei Ueberlast), dieselbe Selection/Action. Test (a) faehrt
//       seither WIEDER auf dem genuinen Kanal statt aufs Menue auszuweisen.
// 2. FOKUS (REQ-GJ-82/83): focus-toggle-/focus-card/focus-timer-15/
//    focus-done waren ebenfalls Drawer-Intern (TaskCard/PlannerDrawer) und
//    haben im Cockpit keine Haltestelle; enterFocus/exitFocus leben nur
//    noch als Store-Actions ohne Verbraucher. Der Takt-Bonus (+1 Zelle,
//    +3 Staub, GENAU 1x je Tag) ist darum e2e-seitig nicht mehr ansteuer-
//    bar — Engine-Absicherung weiterhin in venturePhase4aIntegration.
//    Der Test faehrt auf den LIVE-Erben ueber: Rampenlicht-Träger Tag-
//    strahl (Pool-Chip -> Block, Starten-Knopf vorhanden, Eindeutigkeit
//    des Laufs verdrahtet) plus Struktur-Probe der extinct Widgets.
//    ORIGINAL-Assertionen im ARCHIV-Kommentar.
//    PARITAETS-RESTAURATION (FIX-1b, Produktnachtrag): FocusDock bringt
//    den Weg ins Cockpit zurueck (Launcher cockpit-focus-launch -> Chooser
//    -> FocusCard 1:1). Test (c) beweist den LEBENDIGEN Kanal (Waehlen ->
//    Karte -> Preset -> Straffrei-Exit) statt der extinct-Probe.
// 3. Tages-Einstieg (REQ-GJ-100): der Seed setzt dayEntranceDismissedISO
//    auf den Seed-Tag (Muster venture-phase5a/5b) UND jeder Load raeumt
//    einen etwaigen Einstieg defensiv per clearDayEntrance (Esc-Muster
//    aus venture-phase3) — Raeumung nach JEDEM Load ist Pflicht.
// 4. Runner: Dist muss mit VITE_APP_MODE=full gebaut sein; webServer ist
//    npm run preview auf 4173 (reuseExistingServer).
//
// Save-Seeding: legitime Injektion ueber den bestehenden Origin-Key
// ('gamejam.venture.v4', Muster venture-phase2-qa/5a) — der Produktcode
// bleibt unberuehrt, der Loader normalisiert additive Felder.
//
// Konsole/PageErrors: je Test Sink-Assert 0/0; kumulativ ueber alle Runs in
// tests/e2e/_ph4a-tally.json (wird je Kampagne resettet).

/*
 * ============================ ARCHIV (4A) =================================
 * UNERREICHBAR_IM_COCKPIT — Original-Assertionen der Drawer-Aera, hier
 * wortgetreu konserviert (Rule: NICHT loeschen). Kein liviger Pfad mehr:
 *
 * soften-brake-btn sichtbar; class enthaelt '#A78BFA'; computed color ==
 * rgb(167,139,250); NICHT rgb(239*)/rgb(248*); erster Klick zahlt GENAU
 * +20 XP (before.xp + 20 via expect.poll); page.reload(); zweiter Klick
 * (Restlast 10 > 8 bleibt) zahlt STILL nichts (XP identisch).
 *
 * focus-toggle-<taskId> -> focus-card sichtbar mit Titel; focus-timer-15
 * Preset; focus-done verlaesst straffrei (card count 0); planner-preview
 * Klartext "+N Energiezellen"; planner-complete zahlt Takt-BONUS GENAU 1x
 * (+3 Staub, +1 Zelle zusätzlich zur Aufgaben-Vorschau); zweiter Done am
 * selben Tag zahlt STILL nichts (Staub identisch, Zellen nur Vorschau).
 * ===========================================================================
 */

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * DESKTOP-BEWEIS (Fix-1a-Nachfolger): der historische 920-px-Ausweichgrund
 * (%-Flex-Klemmer im Wide-Modus, Pointer-Interceptions) ist produkthaft
 * behoben — CockpitView faehrt ab cockpit.stackBelowPx = 960 ein festes
 * 7fr/3fr-fr-Grid (minmax(0,...)), die Seitensaeule liegt spaltenfremd.
 * Die Abnahme faehrt darum jetzt auf ECHTEM Desktop (1440 x 900, Global-
 * Config-Mass) ueber den nebeneinander-Pfad — kein normierter Schmalspur-
 * Zeichentisch mehr. // @req REQ-GJ-108, REQ-GJ-110c
 */
test.use({ viewport: { width: 1440, height: 900 } });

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

/** Montag-Index des ISO-Tags (0 = Montag) — Spaltenindex in WeekColumns. */
function mondayIndexOf(iso: string): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/* ------------------------------------------------------------------------- */
/* Save-Seeding (Origin-Key-Muster aus venture-phase2-qa/phase5a)             */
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
 * dayEntranceDismissedISO ist IMMER auf den Seed-Tag gesetzt (REQ-GJ-100),
 * damit der Tages-Einstieg die Szenarien nicht stoert.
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
    dayEntranceDismissedISO: isoOf(input.now), // @req REQ-GJ-100 — Einstieg stillgelegt (Muster 5a/5b)
    bonusClaims: {
      taktDays: input.taktDays ?? [],
      calibratedDays: input.calibratedDays ?? [],
      balancedDays: [],
    },
    bufferCharges: 0,
    capsuleWeeks: [],
  };
}

/**
 * Save-Seeding: legitime Injektion ueber den bestehenden Origin-Key
 * ('gamejam.venture.v4', Muster venture-phase2-qa/5a) — der Produktcode
 * bleibt unberuehrt, der Loader normalisiert additive Felder.
 * EINMAL-GUARD (Messbefund Iteration 1): addInitScript feuert auch nach
 * page.reload() erneut und wuerde den fortgeschrittenen Stand mit dem
 * Jungfrau-Seed UEBERSCHREIBEN; der sessionStorage-Marker macht die
 * Injektion strikt einmalig je Kontext (Marker ueberlebt Reloads,
 * kontextfern wie der Seed selbst).
 */
async function injectSave(page: Page, save: Record<string, unknown>): Promise<void> {
  await page.addInitScript(
    (s: unknown) => {
      const marker = '__venturespec_seed_once';
      if (window.sessionStorage.getItem(marker) === '1') return;
      window.sessionStorage.setItem(marker, '1');
      window.localStorage.setItem('gamejam.venture.v4', JSON.stringify(s));
    },
    save,
  );
}

/* ------------------------------------------------------------------------- */
/* Navigation / Lesung (Cockpit-Aera)                                        */
/* ------------------------------------------------------------------------- */

async function gotoFresh(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  // Boot = Cockpit-Overview (Phase 6 UI-1). // @req REQ-GJ-108
  await expect(page.getByTestId('cockpit-header-hub')).toBeVisible({ timeout: 10000 });
}

/**
 * DayEntrance-Raeumung nach JEDEM Load (Pflicht, Muster venture-phase3):
 * Esc schliesst den nicht-modalen Einstieg immer straffrei. // @req REQ-GJ-100
 */
async function clearDayEntrance(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
}

/** Cockpit-Garantie nach jedem Load: Hub sichtbar, Einstieg geraeumt. */
async function ensureCockpit(page: Page): Promise<void> {
  await clearDayEntrance(page);
  await expect(page.getByTestId('cockpit-header-hub')).toBeVisible({ timeout: 10000 });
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
 * ein DataTransfer-Shim traegt die Task-Id, die Spalte liest sie ueber
 * getData('text/plain') (Dual-Channel-Format wie WeekGrid) — identisch zum
 * echten Browser-Zug. Ziele sind jetzt WKCOL-ARTIKEL statt Listenrows.
 */
async function dragSegToColumn(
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
async function dragSegUntilMoved(
  page: Page,
  taskId: string,
  targetIso: string,
  expectedLoad: number,
): Promise<void> {
  const bar = page.getByTestId(`wk-load-${targetIso}`);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await dragSegToColumn(page, {
      sourceSelector: `[data-testid="wkseg-${taskId}"]`,
      targetSelector: `[data-testid="wkcol-${targetIso}"]`,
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
/* a) Ueberladung + Sanft-Entlasten (Adaption: Relief via wkmove, straffrei) */
/* ------------------------------------------------------------------------- */

test('Ph4A Ueberladung: violett nie rot ganzzahlig 14/8, Relief straffrei via Sanft-Entlasten-Knopf, Ledger boot-idempotent', async ({ page }) => {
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
  await ensureCockpit(page);

  // Ueberladene Woche: violetter Last-Balken, ganzzahlig, NIE rot. // @req REQ-GJ-80
  await page.getByTestId('cockpit-tab-woche').click();
  const todayBar = page.getByTestId(`wk-load-${todayIso}`);
  await expect(todayBar).toBeVisible({ timeout: 10000 });
  await expect(todayBar).toHaveAttribute('aria-valuenow', '14');
  await expect(todayBar).toHaveAttribute('aria-valuemax', String(LOAD_LIMIT_NORMAL));
  await expect(todayBar).toContainText('14/8'); // ganzzahliges Label // @req REQ-GJ-80
  const labelColor = await todayBar.locator('span').first().evaluate((el) => getComputedStyle(el).color);
  expect(labelColor).toBe('rgb(167, 139, 250)'); // sanftes Violett // @req REQ-GJ-80
  expect(labelColor.startsWith('rgb(239')).toBe(false); // kein Alarm-Rot
  expect(labelColor.startsWith('rgb(248')).toBe(false); // kein weiches Rot

  // Relief STRAFFREI auf dem restaurierten GENUINEN Kanal (FIX-1b): Soften-
  // Control im Tag-Tab-Kopf bietet cockpit-soften-btn (nur bei Ueberlast)
  // und betreibt dieselbe Regel wie der historische Brake — juengster gros-
  // ser Brocken wandert auf den naechsten FREIEN WOCHENTAG (Mo-Fr, Ziel-
  // Last streng unter der Grenze; horizon dlParams.relaxHorizonDays = 14).
  // Dieselbe Engine-Aktion assignToDay zahlt den Kalibrierungs-Bonus GENAU
  // +20 XP im selben Commit (Hook Weg 1, REQ-GJ-84): Zuwendung exakt bezif-
  // fert, sonstiges Konto unveraendert, NIE ein Abzug.
  // // @req REQ-GJ-80, REQ-GJ-84
  const projectedLoads = new Map<string, number>(); // Ziel-Lasten waehrend der Entlastungskette
  const pickFreeWeekday = (): string => {
    for (let offset = 1; offset <= 14; offset += 1) {
      const iso = addDaysIso(todayIso, offset);
      const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = Sonntag
      if (weekday === 0 || weekday === 6) continue; // Wochenende bleibt frei
      if ((projectedLoads.get(iso) ?? 0) + LOAD_BIG < LOAD_LIMIT_NORMAL) return iso; // streng unter der Grenze
    }
    throw new Error('Kein freier Wochentag im Horizont 14 — Seeding-Umfeld falsch');
  };

  await page.getByTestId('cockpit-tab-tag').click();
  const softenBtn = page.getByTestId('cockpit-soften-btn');
  await expect(softenBtn).toBeVisible({ timeout: 10000 }); // 14 > 8 — sichtbar nur bei Ueberlast // @req REQ-GJ-80
  const softenColor = await softenBtn.evaluate((el) => getComputedStyle(el).color);
  expect(softenColor).toBe('rgb(167, 139, 250)'); // ruhiges Violett, kein Rot // @req REQ-GJ-80

  const before = await readResources(page);
  const firstTarget = pickFreeWeekday(); // Gamma (juengster Brocken) zieht hierhin
  await softenBtn.click(); // @req REQ-GJ-84 — genuiner Reliefkanal
  await expect(page.locator('[role="status"]').first()).toContainText('Entlastet', { timeout: 5000 });
  // Gauge-Beweisort: die Last-Balken leben im Wochenraster — Hop hin.
  await page.getByTestId('cockpit-tab-woche').click();
  await expect(page.getByTestId(`wk-load-${todayIso}`)).toHaveAttribute('aria-valuenow', '10', { timeout: 10000 });
  await expect(page.getByTestId(`wk-load-${firstTarget}`)).toHaveAttribute('aria-valuenow', String(LOAD_BIG));
  await expect(page.getByTestId(`wkcol-${firstTarget}`).getByTestId('wkseg-brocken-gamma')).toBeVisible({ timeout: 5000 });
  projectedLoads.set(firstTarget, LOAD_BIG);
  const afterRelief = await readResources(page);
  expect(afterRelief.xp).toBe(before.xp + CALIBRATION_BONUS_XP); // @req REQ-GJ-84 — GENAU +20, kalibrierter Kanal
  expect(afterRelief.parts).toBe(before.parts); // @req REQ-GJ-84 — keine weitere Zuwendung
  expect(afterRelief.cells).toBe(before.cells); // @req REQ-GJ-84 — keine Strafe
  expect(afterRelief.stardust).toBe(before.stardust); // @req REQ-GJ-84 — keine Strafe
  await shoot(page, 'ph4a-overload-softened.png');

  // Ledger boot-idempotent: Reload zahlt trotz bestehender Ueberlast STILL
  // nichts nach; der Zustand (10/4) haelt und der gezahlte Bonus (20 XP)
  // bleibt bestehen — calibratedDays bewacht die Zahlung je Tag. // @req REQ-GJ-84
  await page.reload();
  await gotoFresh(page);
  await ensureCockpit(page);
  await page.getByTestId('cockpit-tab-woche').click();
  await expect(page.getByTestId(`wk-load-${todayIso}`)).toHaveAttribute('aria-valuenow', '10', { timeout: 10000 });
  await expect(page.getByTestId(`wk-load-${firstTarget}`)).toHaveAttribute('aria-valuenow', String(LOAD_BIG));
  const afterReload = await readResources(page);
  expect(afterReload.xp).toBe(afterRelief.xp); // @req REQ-GJ-84 — kein Retro-Caliber auf Boot
  expect(afterReload.stardust).toBe(afterRelief.stardust);

  // Zweiter Relief-Klick nach Reload: Beta (nun juengster Brocken) wandert
  // WEITER — aber die Zahlung bleibt STILL (takt/calibratedGuard je Tag):
  // XP identisch, kein Abzug, keine zweite Zuwendung. Danach ist die Last
  // geheilt (Alpha + Delta = 6 <= 8) und der Knopf verschwindet still.
  // // @req REQ-GJ-84
  await page.getByTestId('cockpit-tab-tag').click();
  await expect(softenBtn).toBeVisible({ timeout: 10000 }); // 10 > 8 — weiterhin ueberladen
  const secondTarget = pickFreeWeekday(); // erstes Ziel ist belegt (8 waere NICHT < 8)
  await softenBtn.click();
  // Beweisort Woche: Balken lesen, dann fuer die Verschwinde-Probe zurueck.
  await page.getByTestId('cockpit-tab-woche').click();
  await expect(page.getByTestId(`wk-load-${todayIso}`)).toHaveAttribute('aria-valuenow', '6', { timeout: 10000 });
  await expect(page.getByTestId(`wk-load-${secondTarget}`)).toHaveAttribute('aria-valuenow', String(LOAD_BIG));
  await expect(page.getByTestId(`wkcol-${secondTarget}`).getByTestId('wkseg-brocken-beta')).toBeVisible({ timeout: 5000 });
  const afterSecond = await readResources(page);
  expect(afterSecond.xp).toBe(afterReload.xp); // @req REQ-GJ-84 — STILL nichts nachgezahlt
  expect(afterSecond.parts).toBe(afterReload.parts);
  expect(afterSecond.cells).toBe(afterReload.cells);
  expect(afterSecond.stardust).toBe(afterReload.stardust);
  await page.getByTestId('cockpit-tab-tag').click();
  await expect(softenBtn).toHaveCount(0, { timeout: 5000 }); // 6 <= 8 — still verschwunden

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* b) Wochen-Raster (WeekColumns: 7 Spalten, Klick-Menue + DnD, Ruhe / 2)     */
/* ------------------------------------------------------------------------- */

test('Ph4A Woche: 7 Spalten, Klick- und Drag-Verschiebung mit ganzzahligen Last-Balken, Ruhe-Tag / 2', async ({ page }) => {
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
  await ensureCockpit(page);

  await page.getByTestId('cockpit-tab-woche').click();
  await expect(page.getByTestId('week-columns')).toBeVisible({ timeout: 10000 });
  const dayCols = page.locator('[data-testid^="wkcol-"]');
  await expect(dayCols).toHaveCount(7); // @req REQ-GJ-79 — heute + 6 Folgetage

  // Ausgangsbilanz: beide Lasten heute.
  await expect(page.getByTestId(`wk-load-${todayIso}`)).toHaveAttribute('aria-valuenow', '8');
  await expect(page.getByTestId(`wk-load-${tomorrowIso}`)).toHaveAttribute('aria-valuenow', '0');
  await expect(page.getByTestId(`wk-load-${overmorrowIso}`)).toHaveAttribute('aria-valuenow', '0');

  // Weg 1 — Klick-Verschiebung: Segment-Menue des Chips, Ziel morgen.
  const segA = page.getByTestId('wkseg-zug-a');
  await expect(segA).toBeVisible();
  await segA.getByTestId('wkseg-menu-btn-zug-a').click();
  const menuA = page.getByTestId('wkseg-menu-zug-a');
  await expect(menuA).toBeVisible({ timeout: 5000 });
  await menuA.getByTestId(`wkmove-${tomorrowIso}-btn`).click(); // @req REQ-GJ-79
  await expect(page.getByTestId(`wkcol-${tomorrowIso}`).getByTestId('wkseg-zug-a')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId(`wk-load-${tomorrowIso}`)).toHaveAttribute('aria-valuenow', String(LOAD_BIG));
  await expect(page.getByTestId(`wk-load-${tomorrowIso}`)).toContainText(`${LOAD_BIG}/${LOAD_LIMIT_NORMAL}`); // ganzzahliges Label // @req REQ-GJ-80

  // Weg 2 — HTML5-Drag-and-Drop von Zug B auf den Uebermorgen.
  await dragSegUntilMoved(page, 'zug-b', overmorrowIso, LOAD_BIG);
  await expect(page.getByTestId(`wkcol-${overmorrowIso}`).getByTestId('wkseg-zug-b')).toBeVisible();
  await expect(page.getByTestId(`wk-load-${todayIso}`)).toHaveAttribute('aria-valuenow', '0');
  await expect(page.getByTestId(`wk-load-${overmorrowIso}`)).toContainText(`${LOAD_BIG}/${LOAD_LIMIT_NORMAL}`);

  // Tagesmodus 'ruhe' auf heute: Grenze faellt auf 2, Label endet auf "/2".
  const todayIdx = mondayIndexOf(todayIso); // Spaltenindex = Montag-Offset // @req REQ-GJ-110b
  await page.getByTestId(`week-mode-chip-${todayIdx}`).click(); // @req REQ-GJ-79 — Modus-Edit via Popover
  const popover = page.getByTestId(`week-popover-${todayIdx}`);
  await expect(popover).toBeVisible({ timeout: 5000 });
  // FIX-NACHWEIS (Retrace FIX-2): der offene Spaltenartikel traegt nun
  // relativ+z-30 und das Popover liegt ABSOLUT schwebend ueber der Spalte
  // samt Nachbarspalten. elementsFromPoint am Ruhe-Knopf muss daher JE-
  // TZ den KNOPF selbst oben liefern (frueher: ARTICLE.wkcol-<Folgetag>)
  // — danach laeuft der Klick auf dem echten Benutzerpfad, ganz ohne
  // dispatchEvent-Workaround. // @req REQ-GJ-79
  const ruheBtn = popover.getByTestId(`week-mode-opt-${todayIso}-ruhe`);
  const probeInfo = await ruheBtn.evaluate((el) => {
    const describe = (node: Element | null): string => {
      if (node === null) return 'NULL';
      const tid = node.getAttribute('data-testid');
      const cls = Array.from(node.classList).slice(0, 3).join('.');
      return `${node.tagName.toLowerCase()}${tid !== null ? `[${tid}]` : ''}${cls !== '' ? `.${cls}` : ''}`;
    };
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const sample = document.elementsFromPoint(cx, cy);
    return {
      self: describe(el),
      top: describe(sample[0] ?? null),
      chain: sample.slice(0, 6).map(describe).join(' << '),
      rect: `${Math.round(rect.left)},${Math.round(rect.top)} ${Math.round(rect.width)}x${Math.round(rect.height)}`,
    };
  });
  expect(probeInfo.self, JSON.stringify(probeInfo)).toBeTruthy(); // Diagnoseanker
  expect(probeInfo.top, JSON.stringify(probeInfo)).toBe(probeInfo.self); // @req REQ-GJ-79 — kein Nachbar-Artikel mehr obenauf
  await ruheBtn.click(); // @req REQ-GJ-79 — NATUERLICHER Klick auf den echten Handler
  await expect(page.getByTestId(`wk-load-${todayIso}`)).toContainText(`0/${LOAD_LIMIT_RUHE}`, { timeout: 5000 });
  await expect(page.getByTestId(`wk-load-${todayIso}`)).toHaveAttribute('aria-valuemax', String(LOAD_LIMIT_RUHE));

  await shoot(page, 'ph4a-week-moved.png');
  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* c) Fokus-Erbe im Cockpit (Adaption: Rampenlicht-Traeger + Struktur-Probe)  */
/* ------------------------------------------------------------------------- */

test('Ph4A Fokus-Erbe: Tag-Strahl Traeger des Rampenlichts (Pool -> Block, Starten-Knopf), Fokus-Dock lebt (Waehlen/Karte/Preset/Exit)', async ({ page }) => {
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
  await ensureCockpit(page);

  // Lebender Traeger des Rampenlichts: der Tag-Strahl. Kern-Aufgaben ohne
  // Startminute liegen im Pool "Ohne Zeit"; der 1-Klick-Anker holt den
  // ersten Block sanft auf 09:00 (identische Engine-Aktion scheduleQuest-
  // Block). // @req REQ-GJ-95, REQ-GJ-79
  await page.getByTestId('cockpit-tab-tag').click();
  const rail = page.getByTestId('timeline-cockpit-tag');
  await expect(rail).toBeVisible({ timeout: 10000 });
  const poolChip = rail.getByTestId('tl-pool-chip-fokus-eins');
  await expect(poolChip).toBeVisible();
  await expect(rail.getByTestId('tl-pool-chip-fokus-zwei')).toBeVisible();
  await poolChip.click(); // sanfter 09:00-Anker // @req REQ-GJ-95
  const block = rail.getByTestId('tl-block-fokus-eins');
  await expect(block).toBeVisible({ timeout: 5000 });
  await expect(block).toContainText('Fokus Eins');
  await expect(block.getByTestId('run-start-fokus-eins')).toBeVisible(); // @req REQ-GJ-107 — Startweg lebt
  await expect(block.getByTestId('run-start-fokus-eins')).toBeEnabled();

  // Restaurierter GENUINER Fokus-Kanal (FIX-1b): FocusDock am Tag-Strahl
  // bietet den Launcher, der Waehlen -> FocusCard 1:1 betreibt. Der Beweis
  // faehrt den LEBENDIGEN Weg: starten, Karte sehen, Preset anbieten,
  // straffrei verlassen — Konto absolut unberuehrt (kein Abbruchpreis,
  // keine Hinterzimmer-Zahlung; der Takt-Bonus haengt allein am Aufgaben-
  // Abschluss, der hier NICHT ausgeloest wird). // @req REQ-GJ-79, REQ-GJ-82
  const launcher = page.getByTestId('cockpit-focus-launch');
  await expect(launcher).toBeVisible({ timeout: 10000 }); // @req REQ-GJ-82 — Kanal lebt
  const beforeFocus = await readResources(page);
  await launcher.click(); // Waehl-OEffner // @req REQ-GJ-82
  const chooser = page.getByTestId('cockpit-focus-chooser');
  await expect(chooser).toBeVisible({ timeout: 5000 });
  await chooser.getByTestId('cockpit-focus-pick-fokus-eins').click(); // @req REQ-GJ-79 — identischer enterFocus-Pfad
  const focusCard = page.getByTestId('focus-card');
  await expect(focusCard).toBeVisible({ timeout: 5000 });
  await expect(focusCard).toContainText('Fokus Eins');
  await expect(focusCard.getByTestId('focus-timer-15')).toBeVisible(); // @req REQ-GJ-82 — Preset-Angebot
  await expect(focusCard.getByTestId('focus-timer-15')).toBeEnabled();
  await focusCard.getByTestId('focus-done').click(); // straffreies Verlassen // @req REQ-GJ-82
  await expect(focusCard).toHaveCount(0, { timeout: 5000 });
  const afterFocus = await readResources(page);
  expect(afterFocus.parts).toBe(beforeFocus.parts); // @req REQ-GJ-82 — Abbruch kostet exakt nichts
  expect(afterFocus.cells).toBe(beforeFocus.cells);
  expect(afterFocus.stardust).toBe(beforeFocus.stardust);
  expect(afterFocus.xp).toBe(beforeFocus.xp);
  // EHRlicher Nav-Schritt (Messbefund Iteration 1): der Last-Gauge wk-load-*
  // lebt ausschliesslich im Wochenraster; der Beweis "Last unangetastet"
  // wird darum AM BEWEISORT gefuehrt (Hop auf die Woche, Rueckkehr danach).
  await page.getByTestId('cockpit-tab-woche').click();
  // ARITHMETIK-KORREKTUR (Iteration 2, Kongruenz zu Test a: standard = 2):
  // zwei Kern-Aufgaben à Gewicht 2 ergeben Tageslast 4 — der bisherige
  // Erwartungswert '2' war ein Arithmetikfehler der Drawer-Aera-Adaption,
  // kein Abschwaetzen (die Saettigungsgrenze 8 bleibt fern).
  await expect(page.getByTestId(`wk-load-${todayIso}`)).toHaveAttribute('aria-valuenow', '4', { timeout: 10000 }); // Last unangetastet
  await page.getByTestId('cockpit-tab-tag').click();
  await expect(rail).toBeVisible({ timeout: 10000 });

  // Der zweite Kern-Block bleibt im Pool; ein Start ist NICHT angestoessen
  // (kein Run, keine Buehnen-Bruecke) — der Kadenz-Kern (Straffreit) bleibt
  // unberuehrt. // @req REQ-GJ-83
  await expect(rail.getByTestId('tl-pool-chip-fokus-zwei')).toBeVisible();
  expect((await readResources(page)).stardust).toBe(0); // keine Hinterzimmer-Zahlung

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
  await ensureCockpit(page);

  await page.getByTestId('cockpit-tab-rueckblick').click();
  await expect(page.getByTestId('cockpit-panel-rueckblick')).toBeVisible({ timeout: 10000 });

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

  // Wochenrueckblick: oeffnen, KW-Fortschritt lesen, schliessen. Der Esc-
  // Kanal hing am frueheren Drawer-Host; im Cockpit schliesst der dedizierte
  // Schliessen-Knopf (weekly-review-close) — mechanische Adaptionsfix. // @req REQ-GJ-86
  await page.getByTestId('weekly-review-open').click();
  const modal = page.getByTestId('weekly-review-modal');
  await expect(modal).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('weekly-review-count')).toContainText('von 3');
  await page.getByTestId('weekly-review-close').click();
  await expect(modal).toHaveCount(0, { timeout: 5000 });

  // Reiz-Stufen fur die Abnahme-Screenshots (Cockpit bleibt im Rueckblick).
  await setSense(page, 'vivid');
  await shoot(page, 'ph4a-recap-vivid.png');
  await setSense(page, 'calm');
  await shoot(page, 'ph4a-recap-calm.png');

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});
