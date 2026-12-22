// venture-phase6-cockpit.spec.ts — PFLICHT-ABNAHME PHASE 6 des VentureQIDLE-
// Neubaus (Cockpit-Aera III: Vollflaechigkeit / Wochen-Spalten / Start-Bruecke
// mit Rueckkehr-Chip). Phase-7-Migration: die fuenf cockpit-tab-* Reiter sind
// ENTFALLEN — der permanente Tisch trennt Tag|Woche im cal-head (cal-view-*),
// die Planungsleiste (Brett/Ideen) lebt LINKS (plan-rail), der Kalender
// RECHTS (cal-pane, 26/74-fr-Raster). Leitstern/Rueckblick sind Modals
// (cockpit-goal-bar/-modal, cockpit-recap-btn/-modal), der Hub ist cockpit-
// header. Laeuft gegen einen mit VITE_APP_MODE=full gebauten Dist auf Port
// 4173 (playwright.config.ts).
//
// Szenarien:
// S1 'Cockpit startet vollflaechig': Desktop 1440x900 — plan-rail LINKS,
//    cal-pane RECHTS, cockpit-new-quest/cockpit-spark-input in der Leiste;
//    GEOMETRIE: Kalender liegt SPALTENFREMD rechts neben der Leiste
//    (calPane.x >= rail.x + rail.width) und das Fractions-Verhaeltnis ist
//    26/74 (railBreite/Gesamt = 0.26 +/- 0.03 — fr-Tracks machen das
//    Verhaeltnis gap-unabhaengig exakt). NEGATIV+SINNGEMASS: keine
//    cockpit-tab-* mehr UND der cal-Toggle (cal-view-tag/cal-view-woche)
//    ist vorhanden. Mobil 390x844 — gestapelt: der Kalender beginnt unter
//    der unteren Haelfte der Planungsleiste (Leiste OBEN, Kalender darunter,
//    Stapelfluss W5).
//    // @req REQ-GJ-108, REQ-GJ-109, REQ-GJ-111, REQ-GJ-119
// S2 'Woche 7 Spalten + Verschieben': 7 echte Spalten (wkcol-*, x-aufstei-
//    gend), HTML5-Dual-Channel-Drag des Segments auf Mittwoch, dann Klick-Weg
//    ueber wkseg-menu-btn-*/wkmove-*-btn auf Donnerstag; Reload haelt den
//    Stand im Save fest. // @req REQ-GJ-110b, REQ-GJ-79, REQ-GJ-97
// S3 'Starten-Bruecke + Rueckkehr': Rail-Startknopf brueckt in die Werkstatt
//    (cal-pane ABWESENT, mission-bar sichtbar, Buehne >= 75 % frei),
//    Rueckkehr ueber view-switch-cockpit zeigt den violetten Run-Chip
//    (jump-run-active, #A78BFA). // @req REQ-GJ-110a, REQ-GJ-107, REQ-GJ-103
// S4a 'Bauposten-Sprungpunkt': Seed mit pendingConstruction (alle fuenf Fel-
//    der, readyAtDate = HEUTE) — Chip jump-construction-ready, Klick brueckt
//    auf die Buehne, construction-claim wartet, Drawer zu.
//    // @req REQ-GJ-105, REQ-GJ-106, REQ-GJ-109
// S4b 'Kisten-Sprungpunkt': ECHTER 20-s-Flug (Sektor s1 — dockLevel 0,
//    1 Zelle, 20 s), Warten auf venture-dock-crate-dot, Rueckkehr, Chip
//    jump-crate-ready oeffnet Expeditions-Drawer mit Kistenkarte.
//    // @req REQ-GJ-65, REQ-GJ-109
// S5 'Geschuetzter Neustart': jungfraeulicher Kontext liest Baseline
//    (resources.parts; fehlender Key liest als 0), Re-Seed +500, cockpit-
//    reset oeffnet cockpit-reset-dialog, cockpit-reset-confirm schreibt
//    Fabrikblob atomar — Teile wieder Baseline, reloadfest. // @req REQ-GJ-113
// S6 'Okafor auf freiem Boden': Werkstatt-Buehne mit Canvas und Actor-Layer
//    okafor-actor; Phase-7-W6-Kompass sichtbar (ws-compass, ws-principle-btn)
//    und die vier Stations-Anker-Chips (anchor-generator/workbench/ramp/
//    projector). Der GEOMETRIE-Beweis (Korridor cx .41-.46 gegen
//    OKAFOR_FORBIDDEN_RECTS) liegt im Unit venturePhase6OkaforFloor.test.ts
//    — dieses E2E liefert den visuellen Nachweis. // @req REQ-GJ-114, REQ-GJ-120
//
// QUELLGETREUE ADAPTIONEN (verifiziert gegen CockpitView/HeaderHub/PlanRail/
// WeekColumns/JamRoot, keine Abschwaechung):
// 1. clearDayEntrance folgt dem phase4a-Muster EXAKT: Esc + 150 ms.
// 2. Segment-Menue: OEFFNER ist wkseg-menu-btn-<taskId>; wkseg-menu-<taskId>
//    ist der geoeffnete Menuecontainer (darin wkmove-<iso>-btn je Ziel-Tag).
// 3. Drag-MIME: WeekColumns setzt/liest 'text/plain' (= Task-Id, WeekGrid-
//    Idiom); der interne Fallback-Kanal (dragTaskId-State) bleibt unberuehrt
//    mitfahren.
// 4. Seed-Status: TaskStatus ist focus|backlog|done — der Seed verwendet
//    'focus'.
// 5. Run-Start: verschachtelt im Rail-Block geklickt (tl-block-<id> ->
//    run-start-<id>, Strict-Mode-Idiom aus venture-phase5b).
// 6. Run-Chip-Farbe: berechnet aus der Klassenehre text-[#A78BFA] via
//    computed color 'rgb(167, 139, 250)' (Border haette Alphas — Textfarbe
//    ist der deterministische Beweis).
// 7. injectSave traegt den EINMAL-GUARD (sessionStorage-Marker, Muster
//    venture-phase4a) — Reloads kappen den Seed nicht, ueberschreiben aber
//    auch keinen produktgeschriebenen Stand.
// 8. Virgin-Baseline: jungfraeuliche Boots persistieren NICHT proaktiv —
//    daher liest S5 die Baseline tolerant: vorhandener Key -> resources.
//    parts, fehlender Key -> Fabrikwert 0.
// 9. Dokumenten-Geometrie: boundingBox ist viewport-relativ; die Beweise
//    rechnen auf DOKUMENTKOORDINATEN um (rect + scrollX/Y), damit Stapel-
//    fluessigkeit die Relation nicht verfaelscht.
//
// Save-Seeding: legitime Injektion ueber den bestehenden Origin-Key
// ('gamejam.venture.v4', Muster venture-phase4a/5a/5b); der Produktcode
// bleibt unberuehrt, der Loader normalisiert additive Felder.
//
// Konsole/PageErrors: je Test Sink-Assert 0/0; kumulativ je Kampagne in
// tests/e2e/_ph6-tally.json (afterEach-Einzelnachweis + afterAll-Flush).

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve(process.cwd(), 'tests', 'e2e', 'screenshots');
const TALLY_PATH = path.resolve(process.cwd(), 'tests', 'e2e', '_ph6-tally.json');
const SAVE_KEY = 'gamejam.venture.v4';

/** Feste Oekonomie-Anker aus src/gamejam/config/jamParameters.ts. */
const SHELL_TOPBAR_PX = 52; // JamRoot-Geruest (Kopfkommentar)
const SHELL_DOCK_PX = 56; // JamRoot-Geruest (Kopfkommentar)
const RAIL_FRACTION = 0.26; // CockpitView deskStyle: 26fr/74fr // @req REQ-GJ-108
const RATIO_TOLERANCE = 0.03; // Rundungs-Spielraum der Pixelmesse

/* ------------------------------------------------------------------ */
/* Tally: Einzelnachweis je Test, Flush nach der Kampagne              */
/* ------------------------------------------------------------------ */

interface TallyRow {
  test: string;
  consoleErrors: number;
  pageErrors: number;
}

const tallyRows: TallyRow[] = [];
let curCErr = 0;
let curPErr = 0;
let curSink: string[] = [];

/** Sammler anschliessen (Konsole-Typ error + Pageerrors) und Zaehler nullen. */
function wireCleanliness(page: Page): void {
  curCErr = 0;
  curPErr = 0;
  curSink = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      curCErr += 1;
      curSink.push(`console: ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    curPErr += 1;
    curSink.push(`pageerror: ${err.message}`);
  });
}

test.afterEach(({}, testInfo) => {
  tallyRows.push({
    test: testInfo.title,
    consoleErrors: curCErr,
    pageErrors: curPErr,
  });
});

test.afterAll(() => {
  try {
    fs.writeFileSync(TALLY_PATH, JSON.stringify({ rows: tallyRows }, null, 2));
  } catch {
    // Tally ist Beweiszettel, nie Blocking-Pfad.
  }
});

/* ------------------------------------------------------------------ */
/* Laufzeit-Anker: identische UTC-Tagesregel wie die Engine            */
/* ------------------------------------------------------------------ */

function isoOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function addDaysIso(iso: string, days: number): string {
  return isoOf(Date.parse(`${iso}T00:00:00Z`) + days * 24 * 60 * 60 * 1000);
}

/**
 * Montag-ISO der Woche, die `anyIso` enthaelt (Abschrift weekColumnsModel.
 * buildWeekColumns: (getUTCDay()+6)%7 ist der Montag-Offset, UTC-verankert).
 * // @req REQ-GJ-110b
 */
function mondayIsoOf(anyIso: string): string {
  const anchor = Date.parse(`${anyIso}T00:00:00Z`);
  const offsetDays = (new Date(anchor).getUTCDay() + 6) % 7;
  return isoOf(anchor - offsetDays * 24 * 60 * 60 * 1000);
}

/* ------------------------------------------------------------------ */
/* Save-Seeding (Origin-Key-Muster aus venture-phase4a/5a/5b)          */
/* ------------------------------------------------------------------ */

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
 * Minimaler, loader-konsolidier v4-Save (Muster buildPlannerSave aus
 * 4A/5A/5B): nur die Felder setzen, die die Szenarien brauchen. Das Signal-
 * Fenster ruht eine Woche weit weg, dayEntranceDismissedISO ist IMMER
 * gesetzt (Seed-Tag), damit der Tages-Einstieg die Abnahme nicht stoert.
 * // @req REQ-GJ-100
 */
function buildQuietSave(input: {
  now: number;
  todayIso: string;
  tasks: Record<string, unknown>[];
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
    nextSignalAtMs: input.now + 7 * 24 * 60 * 60_000, // Dachfenster ruht eine Woche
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

/**
 * Save-Seeding mit EINMAL-GUARD (Muster venture-phase4a): addInitScript
 * feuert auch nach page.reload() erneut und wuerde den fortgeschrittenen
 * Stand mit dem Jungfrau-Seed UEBERSCHREIBEN; der sessionStorage-Marker
 * macht die Injektion strikt einmalig je Kontext (Marker ueberlebt Reloads,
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

/* ------------------------------------------------------------------ */
/* Navigation / Lesung (Hausstil aus venture-phase4a.spec.ts)          */
/* ------------------------------------------------------------------ */

/**
 * DayEntrance-Raeumung nach JEDEM Load (Pflicht, Muster venture-phase3/4a):
 * Esc schliesst den nicht-modalen Einstieg immer straffrei. // @req REQ-GJ-100
 */
async function clearDayEntrance(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150); // phase4a-Muster (Adaption Nr. 1)
}

/**
 * beforeEach (Protokoll): baseURL laden, Einstieg raeumen, Sauberkeits-
 * Draht anschliessen — jeder Test startet ruhig im Cockpit-Overview.
 */
test.beforeEach(async ({ page }) => {
  wireCleanliness(page);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  await clearDayEntrance(page);
});

/** Cockpit-Garantie nach jedem Load: Hub sichtbar, Einstieg geraeumt. */
async function ensureCockpit(page: Page): Promise<void> {
  await clearDayEntrance(page);
  await expect(page.getByTestId('cockpit-header')).toBeVisible({ timeout: 10000 });
}

/** Reload mit Hausgarantie (fuer Save-Injektionen NACH dem beforeEach-Boot). */
async function reloadFresh(page: Page): Promise<void> {
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
}

async function shoot(page: Page, name: string): Promise<void> {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS_DIR, name) }); // fullPage: false (Default)
}

/** Dokumentkoordinaten eines Testid-Elements (Adaption Nr. 9). */
interface DocBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function docBoxOf(page: Page, testid: string): Promise<DocBox | null> {
  return page.evaluate((tid: string) => {
    const el = document.querySelector(`[data-testid="${tid}"]`);
    if (el === null) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + window.scrollX,
      y: rect.top + window.scrollY,
      width: rect.width,
      height: rect.height,
    };
  }, testid);
}

/** Save-Rohlesung direkt aus dem Origin-Key (Persistenz-Beweisort). */
async function readSavedScheduledDate(page: Page, taskId: string): Promise<string | null> {
  return page.evaluate(
    (args: { key: string; taskId: string }) => {
      const raw = window.localStorage.getItem(args.key);
      if (raw === null) return null;
      try {
        const parsed = JSON.parse(raw) as { tasks?: { id?: string; scheduledDate?: string }[] };
        const hit = (parsed.tasks ?? []).find((task) => task.id === args.taskId);
        return hit?.scheduledDate ?? null;
      } catch {
        return null;
      }
    },
    { key: SAVE_KEY, taskId },
  );
}

/**
 * HTML5-Dual-Channel-Drag per dispatchEvent (Muster venture-phase4a/5a):
 * der Shim liefert den Payload fuer 'text/plain' (WeekColumns-Idiom); der
 * interne Fallback-Kanal (dragTaskId-State) fuellt der echte dragstart-
 * Handler der Quelle selbst. // @req REQ-GJ-110b, Adaption Nr. 3
 */
async function dispatchDrag(
  page: Page,
  payload: { sourceSelector: string; targetSelector: string; draggedValue: string },
): Promise<boolean> {
  return page.evaluate(({ sourceSelector, targetSelector, draggedValue }) => {
    const src = document.querySelector(sourceSelector);
    const dst = document.querySelector(targetSelector);
    if (src === null || dst === null) return false;
    const transfer = {
      setData: () => undefined,
      getData: (mime: string) => (mime === 'text/plain' ? draggedValue : ''),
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

/* ================================================================== */
/* Grund-Viewport: Desktop 1440x900 (Global-Mass, Muster phase4a)      */
/* ================================================================== */

test.use({ viewport: { width: 1440, height: 900 } });

/* ------------------------------------------------------------------ */
/* S1a — Desktop: Vollflaechigkeit, 26/74 nebeneinander                */
/* ------------------------------------------------------------------ */

test('Ph6 S1 Desktop: Cockpit startet vollflaechig, Kalender spaltenfremdt rechts neben der Planungsleiste (26/74)', async ({ page }) => {
  test.setTimeout(150000);

  await ensureCockpit(page);

  // Linke Planungsleiste: prominente Wege lebendig. // @req REQ-GJ-111
  const rail = page.getByTestId('plan-rail');
  await expect(rail).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('cockpit-new-quest')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('cockpit-spark-input')).toBeVisible({ timeout: 10000 });

  // Rechter Kalender: Tag-Ansicht ist Boot-Default. // @req REQ-GJ-119
  const calPane = page.getByTestId('cal-pane');
  await expect(calPane).toBeVisible({ timeout: 10000 });

  // SINNGEMASSEN Tab-Nachruf: KEINE cockpit-tab-* mehr, DER cal-Toggle da.
  // // @req REQ-GJ-119
  await expect(page.locator('[data-testid^="cockpit-tab-"]')).toHaveCount(0, { timeout: 5000 });
  const viewTag = page.getByTestId('cal-view-tag');
  const viewWoche = page.getByTestId('cal-view-woche');
  await expect(viewTag).toBeVisible({ timeout: 5000 });
  await expect(viewWoche).toBeVisible({ timeout: 5000 });
  await expect(viewTag).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });
  await expect(viewWoche).toHaveAttribute('aria-pressed', 'false', { timeout: 5000 });

  // GEOMETRIE: Kalender liegt RECHTS neben der Leiste (kein Ueberlapp) und
  // das Fraction-Verhaeltnis ist 26/74 (gap-unabhaengig exakt, Toleration
  // fuer Pixelrundung). // @req REQ-GJ-108
  const railBox = await docBoxOf(page, 'plan-rail');
  const calBox = await docBoxOf(page, 'cal-pane');
  expect(railBox, 'Planungsleiste ohne Bounding-Box').not.toBeNull();
  expect(calBox, 'Kalender ohne Bounding-Box').not.toBeNull();
  if (railBox === null || calBox === null) return; // Type-Garde fuer TS
  expect(calBox.x).toBeGreaterThanOrEqual(railBox.x + railBox.width - 0.5); // @req REQ-GJ-108 — spaltenfremdt
  const fraction = railBox.width / (railBox.width + calBox.width);
  expect(Math.abs(fraction - RAIL_FRACTION)).toBeLessThanOrEqual(RATIO_TOLERANCE); // @req REQ-GJ-108 — 26/74

  await shoot(page, 'ph6-desktop.png');

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------ */
/* S1b — Mobil 390x844: ruhige Stapelung (Leiste oben, Kalender unten) */
/* ------------------------------------------------------------------ */

test.describe('Ph6 S1 Mobil (eigener Viewport)', () => {
  test.use({ viewport: { width: 390, height: 844 } }); // @req REQ-GJ-108 — Stapel-Bruch

  test('Ph6 S1 Mobil: Kalender stapelt sich unter die untere Haelfte der Planungsleiste', async ({ page }) => {
    test.setTimeout(150000);

    await ensureCockpit(page);

    const rail = page.getByTestId('plan-rail');
    await expect(rail).toBeVisible({ timeout: 10000 });
    const calPane = page.getByTestId('cal-pane');
    await expect(calPane).toBeVisible({ timeout: 10000 });

    // STAPELTHEIT: der Kalender beginnt sicher unterhalb der Mitte der
    // Leiste (unter cockpit.stackBelowPx einspaltige Stapelung, Leiste OBEN).
    const railBox = await docBoxOf(page, 'plan-rail');
    const calBox = await docBoxOf(page, 'cal-pane');
    expect(railBox, 'Planungsleiste ohne Bounding-Box').not.toBeNull();
    expect(calBox, 'Kalender ohne Bounding-Box').not.toBeNull();
    if (railBox === null || calBox === null) return; // Type-Garde fuer TS
    const viewportHeight = page.viewportSize()?.height ?? 844;
    expect(viewportHeight).toBeLessThan(960); // Selbstcheck: wir fahren unterm Bruch
    expect(calBox.y).toBeGreaterThan(railBox.y + railBox.height * 0.5); // @req REQ-GJ-108

    await shoot(page, 'ph6-mobile.png');

    expect(curSink, curSink.join(' | ')).toHaveLength(0);
  });
});

/* ------------------------------------------------------------------ */
/* S2 — Woche: 7 Spalten, Drag- UND Klick-Verschiebung, Reload-fest    */
/* ------------------------------------------------------------------ */

test('Ph6 S2 Woche: 7 Spalten x-aufsteigend, Dual-Channel-Drag auf Mittwoch, Klick-Weg auf Donnerstag, Save haelt', async ({ page }) => {
  test.setTimeout(150000);

  const nowMs = Date.now();
  const todayIso = isoOf(nowMs);
  const mondayIso = mondayIsoOf(todayIso); // @req REQ-GJ-110b — Montag-Anker wie buildWeekColumns
  const wednesdayIso = addDaysIso(mondayIso, 2);
  const thursdayIso = addDaysIso(mondayIso, 3);

  await injectSave(
    page,
    buildQuietSave({
      now: nowMs,
      todayIso,
      tasks: [
        seedTask({
          id: 'probe',
          title: 'Probe',
          weight: 'standard',
          status: 'focus', // Adaption Nr. 4 — TaskStatus kennt kein 'todo'
          scheduledDate: mondayIso,
          estimatedMinutes: 60, // @req REQ-GJ-94
          startMinute: 540, // 09:00 // @req REQ-GJ-97
          createdAtMs: nowMs - 20_000,
        }),
      ],
    }),
  );

  await reloadFresh(page);
  await ensureCockpit(page);

  await page.getByTestId('cal-view-woche').click();
  await expect(page.getByTestId('week-columns')).toBeVisible({ timeout: 10000 });

  // Genau 7 echte Spalten. // @req REQ-GJ-110b
  const dayCols = page.locator('[data-testid^="wkcol-"]');
  await expect(dayCols).toHaveCount(7);

  // Sortierung: x-Positionen aufsteigend (Raster, keine Verdrehung).
  const boxes = await dayCols.evaluateAll((elements) =>
    elements.map((element) => {
      const rect = element.getBoundingClientRect();
      return { x: rect.left, testid: element.getAttribute('data-testid') ?? '' };
    }),
  );
  expect(boxes).toHaveLength(7);
  for (let index = 1; index < boxes.length; index += 1) {
    const prev = boxes[index - 1];
    const curr = boxes[index];
    expect(curr.x, `Spalte ${curr.testid} nach ${prev.testid}`).toBeGreaterThan(prev.x); // @req REQ-GJ-110b
  }

  // Ausgangslage: Segment sitzt im Montags-Spaltartikel.
  await expect(page.getByTestId(`wkcol-${mondayIso}`).getByTestId('wkseg-probe')).toBeVisible({ timeout: 5000 });

  // Weg 1 — Dual-Channel-Drag auf Mittwoch (Adaption Nr. 3: 'text/plain').
  // // @req REQ-GJ-110b, REQ-GJ-79
  let dragged = false;
  for (let attempt = 0; attempt < 3 && dragged === false; attempt += 1) {
    await dispatchDrag(page, {
      sourceSelector: '[data-testid="wkseg-probe"]',
      targetSelector: `[data-testid="wkcol-${wednesdayIso}"]`,
      draggedValue: 'probe',
    });
    try {
      await expect(page.getByTestId(`wkcol-${wednesdayIso}`).getByTestId('wkseg-probe')).toBeVisible({ timeout: 3000 });
      dragged = true;
    } catch {
      await page.waitForTimeout(500);
    }
  }
  expect(dragged, 'Drag auf Mittwoch blieb ohne Wirkung').toBe(true);
  await expect(page.getByTestId(`wkcol-${mondayIso}`).getByTestId('wkseg-probe')).toHaveCount(0, { timeout: 5000 });

  // Weg 2 — Klick-Verschiebung: OEFFNER wkseg-menu-btn-<id> (Adaption
  // Nr. 2), Menue wkseg-menu-<id>, Ziel-Knopf wkmove-<donnerstag>-btn.
  // // @req REQ-GJ-110b
  await page.getByTestId('wkseg-menu-btn-probe').click();
  const menu = page.getByTestId('wkseg-menu-probe');
  await expect(menu).toBeVisible({ timeout: 5000 });
  await menu.getByTestId(`wkmove-${thursdayIso}-btn`).click();
  await expect(page.getByTestId(`wkcol-${thursdayIso}`).getByTestId('wkseg-probe')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId(`wkcol-${wednesdayIso}`).getByTestId('wkseg-probe')).toHaveCount(0, { timeout: 5000 });

  await shoot(page, 'ph6-week-columns.png');

  // Persistenz: Reload — der Save traegt den Donnerstagstermin.
  // // @req REQ-GJ-110b
  await reloadFresh(page);
  await ensureCockpit(page);
  await page.getByTestId('cal-view-woche').click();
  await expect(page.getByTestId(`wkcol-${thursdayIso}`).getByTestId('wkseg-probe')).toBeVisible({ timeout: 10000 });
  const savedDate = await readSavedScheduledDate(page, 'probe');
  expect(savedDate).toBe(thursdayIso); // @req REQ-GJ-110b — Save-Wirksamkeit

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------ */
/* S3 — Starten-Bruecke in die Werkstatt + Rueckkehr-Chip              */
/* ------------------------------------------------------------------ */

test('Ph6 S3 Starten-Bruecke: Rail-Start brueckt auf die Buehne (>= 75 % frei), Rueckkehr zeigt violetten Run-Chip', async ({ page }) => {
  test.setTimeout(150000);

  const nowMs = Date.now();
  const todayIso = isoOf(nowMs);
  await injectSave(
    page,
    buildQuietSave({
      now: nowMs,
      todayIso,
      tasks: [
        seedTask({
          id: 'q-probe',
          title: 'Brueckenprobe',
          weight: 'standard',
          status: 'focus',
          scheduledDate: todayIso,
          estimatedMinutes: 60,
          startMinute: 540, // 09:00 // @req REQ-GJ-95
          category: 'Arbeit',
          createdAtMs: nowMs - 20_000,
        }),
      ],
    }),
  );

  await reloadFresh(page);
  await ensureCockpit(page);

  // Rail-Start: verschachtelt im Block geklickt (Adaption Nr. 5,
  // Strict-Mode-Idiom aus venture-phase5b). // @req REQ-GJ-110a
  const rail = page.getByTestId('timeline-cockpit-tag');
  await expect(rail).toBeVisible({ timeout: 10000 });
  const block = rail.getByTestId('tl-block-q-probe');
  await expect(block).toBeVisible({ timeout: 8000 });
  const startBtn = block.getByTestId('run-start-q-probe');
  await expect(startBtn).toBeVisible();
  await expect(startBtn).toBeEnabled();
  await startBtn.click();

  // Bruecke: Werkstatt-Buehne aktiv, Cockpit-Kalenderfeld ABWESENT,
  // Missions-Leiste uebernimmt am Buehnenrand. // @req REQ-GJ-110a, REQ-GJ-107
  await expect(page.getByTestId('cal-pane')).toHaveCount(0, { timeout: 8000 });
  await expect(page.getByTestId('venture-stage')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('mission-bar')).toBeVisible({ timeout: 8000 });

  // Freiheits-Beweis: Buehne behaelt >= 75 % der Rest-Hoehe (52er TopBar +
  // 56er Dock abziehen; die Missions-Leiste zaehlt bewusst NICHT als
  // Blocker). // @req REQ-GJ-107
  const viewportHeight = page.viewportSize()?.height ?? 900;
  const stageBox = await page.getByTestId('venture-stage').boundingBox();
  expect(stageBox, 'Buehne ohne Bounding-Box').not.toBeNull();
  if (stageBox === null) return; // Type-Garde fuer TS
  expect(stageBox.height).toBeGreaterThanOrEqual(0.75 * (viewportHeight - SHELL_TOPBAR_PX - SHELL_DOCK_PX));

  await shoot(page, 'ph6-run-active.png');

  // Rueckkehr ueber den View-Wechsler: Overview lebt wieder, der violette
  // Run-Chip (jump-run-active) meldet den laufenden Lauf.
  // // @req REQ-GJ-108, REQ-GJ-110c, REQ-GJ-103
  await page.getByTestId('view-switch-cockpit').click();
  await expect(page.getByTestId('cal-pane')).toBeVisible({ timeout: 8000 });
  const runChip = page.getByTestId('jump-run-active');
  await expect(runChip).toBeVisible({ timeout: 8000 });

  // Farbe: ruhiges Violett #A78BFA (computed color aus text-[#A78BFA],
  // Adaption Nr. 6). // @req REQ-GJ-103
  const chipColor = await runChip.evaluate((el) => getComputedStyle(el).color);
  expect(chipColor).toBe('rgb(167, 139, 250)');

  await shoot(page, 'ph6-run-chip.png');

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------ */
/* S4a — Bauposten-Sprungpunkt: Chip brueckt auf die Buehne            */
/* ------------------------------------------------------------------ */

/** Rohlesung der Bauteile direkt aus dem Origin-Key (Persistenz-Beweisort). */
async function readSavedParts(page: Page): Promise<number | null> {
  return page.evaluate((key: string) => {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    try {
      const parsed = JSON.parse(raw) as { resources?: { parts?: number } };
      return typeof parsed.resources?.parts === 'number' ? parsed.resources.parts : null;
    } catch {
      return null;
    }
  }, SAVE_KEY);
}

test('Ph6 S4a Sprungpunkt Bauposten: reifer Ausbau wartet hinter dem Chip, Abhol-Anker auf der Buehne, Drawer zu', async ({ page }) => {
  test.setTimeout(150000);

  const nowMs = Date.now();
  const todayIso = isoOf(nowMs); // UTC-ISO wie todayKeyOf (tempo.ts)
  const base = buildQuietSave({ now: nowMs, todayIso, tasks: [] });
  await injectSave(page, {
    ...base,
    // Shape exakt nach ventureTypes/Validator — ALLE fuenf Felder;
    // readyAtDate = heute => hasClaimableComposition wahr.
    pendingConstruction: {
      kind: 'station',
      refId: 'generator',
      targetLevel: 2,
      bookedAtDayKey: todayIso,
      readyAtDate: todayIso,
    },
  });

  await reloadFresh(page);
  await ensureCockpit(page);

  // Der reife Bauposten meldet sich als Sprungpunkt im Hub. // @req REQ-GJ-105
  const jump = page.getByTestId('jump-construction-ready');
  await expect(jump).toBeVisible({ timeout: 10000 });
  await jump.click();

  // Bruecke: Buehne aktiv, Cockpit-Kalenderfeld ABWESENT, Abhol-Anker unten
  // rechts, KEIN Drawer offen (Expeditionen/Stationen teilen den venture-
  // drawer-Container — Count 0 deckt beide ab). // @req REQ-GJ-109, REQ-GJ-105
  await expect(page.getByTestId('venture-stage')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('cal-pane')).toHaveCount(0, { timeout: 8000 });
  await expect(page.getByTestId('construction-claim')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0, { timeout: 8000 });

  await shoot(page, 'ph6-jump-construction.png');

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------ */
/* S4b — Kisten-Sprungpunkt: echter 20-s-Flug, Rueckweg ueber den Chip */
/* ------------------------------------------------------------------ */

test('Ph6 S4b Sprungpunkt Kiste: echter Sektor-1-Flug landet, Rueckkehr-Chip brueckt in den offenen Expeditions-Drawer', async ({ page }) => {
  test.setTimeout(150000);

  await ensureCockpit(page);

  // Werkstatt + Expeditions-Drawer. // @req REQ-GJ-109, REQ-GJ-65
  await page.getByTestId('go-workshop').click();
  await expect(page.getByTestId('venture-stage')).toBeVisible({ timeout: 8000 });
  await page.getByTestId('venture-dock-expeditions').click();
  const drawer = page.getByTestId('venture-drawer');
  await expect(drawer).toBeVisible({ timeout: 8000 });

  // Sektor 1: ohne Vorbedingung, 1 Zelle, 20 s — Jungfrauenkontext
  // (3 Zellen, Dock 0) startet frei. // @req REQ-GJ-65
  const startBtn = page.getByTestId('sector-start-s1');
  await expect(startBtn).toBeVisible({ timeout: 8000 });
  await expect(startBtn).toBeEnabled();
  await startBtn.click();
  await expect(page.getByTestId('expedition-live-card')).toBeVisible({ timeout: 8000 });

  // Echter Flug: der globale Bernstein-Punkt am Dock-Tab meldet die lan-
  // dende Kiste — expect.poll bis er auftaucht. Die 20-s-Flugzeit bekommt
  // 15 s Aufschlag (Tick-Kadenz + Render). // @req REQ-GJ-65
  const crateDot = page.getByTestId('venture-dock-crate-dot');
  await expect
    .poll(async () => crateDot.isVisible(), { timeout: 35000, intervals: [1000, 2000, 5000] })
    .toBe(true);
  // Produktpathos-Gesetz: springt crateReady WAEHREND des offenen Drawers,
  // schliesst die Schublade selbst — die gelandete Kiste tritt am Pad auf
  // (crate-on-pad). // @req REQ-GJ-65
  await expect(page.getByTestId('crate-on-pad')).toBeVisible({ timeout: 8000 });

  // Rueckweg ins Cockpit, dort wartet der Kisten-Sprungpunkt. // @req REQ-GJ-109
  await page.getByTestId('view-switch-cockpit').click();
  await expect(page.getByTestId('cal-pane')).toBeVisible({ timeout: 8000 });
  const jump = page.getByTestId('jump-crate-ready');
  await expect(jump).toBeVisible({ timeout: 8000 });
  await jump.click();

  // Der Chip brueckt WEG+FACH: Expeditions-Drawer offen mit seiner
  // Kistenkarte. // @req REQ-GJ-65
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('expedition-crate-card')).toBeVisible({ timeout: 8000 });

  await shoot(page, 'ph6-jump-crate.png');

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------ */
/* S5 — Geschuetzter Neustart: Fabrikblob, reloadfest                  */
/* ------------------------------------------------------------------ */

test('Ph6 S5 Neustart: Dialog bewacht den Reset, Fabrikteile kehren zur Baseline zurueck und halten den Reload', async ({ page }) => {
  test.setTimeout(150000);

  // Jungfraeulicher Kontext (KEIN Seed): Baseline lesen. Fehlender Key
  // gilt als Fabrikwert 0 (Adaption Nr. 8). // @req REQ-GJ-113
  const baseline = (await readSavedParts(page)) ?? 0;

  // Seite neu seeden: Baseline + 500 Bauteile (gleicher Origin-Key).
  const nowMs = Date.now();
  const todayIso = isoOf(nowMs);
  const seeded = buildQuietSave({ now: nowMs, todayIso, tasks: [] });
  await injectSave(page, {
    ...seeded,
    resources: { parts: baseline + 500, cells: 3, stardust: 0 },
  });
  await reloadFresh(page);
  await ensureCockpit(page);
  await expect
    .poll(async () => readSavedParts(page), { timeout: 10000 })
    .toBe(baseline + 500); // Seed-Wirksamkeit im Save bewiesen

  // Geschuetzter Neustart: Knopf oeffnet den Bestaetigungsdialog.
  // // @req REQ-GJ-113
  await page.getByTestId('cockpit-reset').click();
  await expect(page.getByTestId('cockpit-reset-dialog')).toBeVisible({ timeout: 8000 });
  await page.getByTestId('cockpit-reset-confirm').click();

  // Fabrikblob atomar geschrieben: Teile = Baseline.
  await expect
    .poll(async () => readSavedParts(page), { timeout: 10000 })
    .toBe(baseline); // @req REQ-GJ-113 — Reset-Wirksamkeit

  // Reloadfest: nach dem Neuladen bleibt der Fabrikstand bestehen.
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  await ensureCockpit(page);
  await expect
    .poll(async () => readSavedParts(page), { timeout: 10000 })
    .toBe(baseline); // @req REQ-GJ-113 — Reload haelt

  await clearDayEntrance(page); // frischer Boot zeigt den Einstieg erneut
  await shoot(page, 'ph6-reset.png');

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------ */
/* S6 — Okafor auf freiem Boden (visueller Nachweis) + W6-Anker        */
/* ------------------------------------------------------------------ */

test('Ph6 S6 Okafor auf freiem Boden: Buehne mit Canvas, Actor-Layer, Kompass und Stations-Ankern sichtbar', async ({ page }) => {
  test.setTimeout(150000);

  await ensureCockpit(page);

  // Primaerer Weg zur Werkstatt. // @req REQ-GJ-109
  await page.getByTestId('go-workshop').click();
  const stage = page.getByTestId('venture-stage');
  await expect(stage).toBeVisible({ timeout: 8000 });

  // Buehnen-Canvas zeichnet (Szene lebt), Okafor-Actor-Layer vorhanden
  // (stabiler Anker).
  await expect(stage.locator('canvas').first()).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('okafor-actor')).toBeVisible({ timeout: 10000 });

  // Phase-7-W6: Werkstatt-Kompass + Prinzip-Zugang + die VIER Stations-
  // Anker-Chips sind ruhige Overlays derselben Buehne. // @req REQ-GJ-120
  await expect(page.getByTestId('ws-compass')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('ws-principle-btn')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('anchor-generator')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('anchor-workbench')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('anchor-ramp')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('anchor-projector')).toBeVisible({ timeout: 10000 });

  // GEOMETRIE-Beweis: der Korridor-Nachweis (cx .41-.46 gegen OKAFOR_
  // FORBIDDEN_RECTS aus layoutConstants.ts) liegt im Unit-Test
  // venturePhase6OkaforFloor.test.ts — dieses E2E liefert den VISUELLEN
  // Nachweis derselben Aussage. // @req REQ-GJ-114
  await shoot(page, 'ph6-okafloor.png');

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
});
