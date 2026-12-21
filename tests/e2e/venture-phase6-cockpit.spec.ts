// venture-phase6-cockpit.spec.ts — PFLICHT-ABNAHME PHASE 6 des VentureQIDLE-
// Neubaus (Cockpit-Aera II: Vollflaechigkeit / Wochen-Spalten / Start-Bruecke
// mit Rueckkehr-Chip). Laeuft gegen einen mit VITE_APP_MODE=full gebauten
// Dist auf EIGENEM Port (Temp-Config tmp_ph6.config.ts, Port 4207) —
// playwright.full.config.ts bleibt unberuehrt.
//
// Szenarien:
// S1 'Cockpit startet vollflaechig': Desktop 1440x900 — cockpit-panel-tag
//    sichtbar, RightRail (cockpit-new-quest, cockpit-spark-input) sichtbar,
//    GEOMETRIE: Saeule liegt SPALTENFREMDT rechts neben dem Hauptfeld
//    (rightRail.x >= sectionMain.x + sectionMain.width). Mobil 390x844 —
//    gestapelt: rightRail.y ragt unter die untere Haelfte des Hauptfelds.
//    // @req REQ-GJ-108, REQ-GJ-109, REQ-GJ-111
// S2 'Woche 7 Spalten + Verschieben': 7 echte Spalten (wkcol-*, x-aufstei-
//    gend), HTML5-Dual-Channel-Drag des Segments auf Mittwoch, dann Klick-Weg
//    ueber wkseg-menu-btn-*/wkmove-*-btn auf Donnerstag; Reload haelt den
//    Stand im Save fest. // @req REQ-GJ-110b, REQ-GJ-79, REQ-GJ-97
// S3 'Starten-Bruecke + Rueckkehr': Rail-Startknopf brueckt in die Werkstatt
//    (cockpit-panel-tag ABWESENT, mission-bar sichtbar, Buehne >= 75 % frei),
//    Rueckkehr ueber venture-dock-tasks zeigt den violetten Run-Chip
//    (jump-run-active, #A78BFA). // @req REQ-GJ-110a, REQ-GJ-107, REQ-GJ-103
// S4a 'Bauposten-Sprungpunkt': Seed mit pendingConstruction (Shape laut
//    ventureTypes.ts:531, Validator ventureSave.ts:853 — alle fuenf Felder),
//    readyAtDate = HEUTE (todayKeyOf = UTC-ISO, tempo.ts:49) — Chip
//    jump-construction-ready (HeaderHub.tsx:156), Klick brueckt auf die
//    Buehne, construction-claim (JamRoot.tsx:461) wartet, Drawer zu.
//    // @req REQ-GJ-105, REQ-GJ-106, REQ-GJ-109
// S4b 'Kisten-Sprungpunkt': ECHTER 20-s-Flug (Sektor s1, jamParameters.ts:194
//    — dockLevel 0, 1 Zelle, 20 s), StartKnopf sector-start-s1
//    (SectorCard.tsx:137), Warten auf venture-dock-crate-dot
//    (BottomDock.tsx:117, globaler Indikator), Rueckkehr, Chip
//    jump-crate-ready (HeaderHub.tsx:148) oeffnet Expeditions-Drawer
//    (Container venture-drawer, DrawerShell.tsx:122; Kistenkarte
//    expedition-crate-card, ExpeditionenDrawer.tsx:116).
//    // @req REQ-GJ-65, REQ-GJ-109
// S5 'Geschuetzter Neustart': jungfraeulicher Kontext liest Baseline
//    (resources.parts; Fabrik-Startwert 0 Bauteile, ventureTypes.ts:573ff —
//    fehlender Key liest als 0), Re-Seed +500, cockpit-reset
//    (HeaderHub.tsx:276) oeffnet cockpit-reset-dialog (ResetDialog.tsx:78),
//    cockpit-reset-confirm (:113) schreibt Fabrikblob atomar
//    (resetVentureSave, ventureSave.ts:1414) — Teile wieder Baseline,
//    reloadfest. // @req REQ-GJ-113
// S6 'Okafor auf freiem Boden': Werkstatt-Buehne mit Canvas und Actor-Layer
//    okafor-actor (OkaforActor.tsx:163); der GEOMETRIE-Beweis (Korridor
//    cx .41-.46 gegen OKAFOR_FORBIDDEN_RECTS) liegt im Unit
//    venturePhase6OkaforFloor.test.ts — dieses E2E liefert den visuellen
//    Nachweis. // @req REQ-GJ-114
//
// QUELLGETREUE ADAPTIONEN (verifiziert gegen die Quelldateien, keine Abschwaechung):
// 1. clearDayEntrance folgt dem phase4a-Muster EXAKT: Esc + 150 ms (die im
//    Deputat genoemnten 400 ms sind in keiner Quelle belegt).
// 2. Segment-Menue: OEFFNER ist wkseg-menu-btn-<taskId>; wkseg-menu-<taskId>
//    ist der geoeffnete Menuecontainer (darin wkmove-<iso>-btn je Ziel-Tag).
// 3. Drag-MIME: WeekColumns setzt/liest 'text/plain' (= Task-Id, WeekGrid-
//    Idiom); 'application/x-quest' existiert in keiner Quelle. Der interne
//    Fallback-Kanal (dragTaskId-State) bleibt unberuehrt mitfahren.
// 4. Seed-Status: TaskStatus ist focus|backlog|done (ventureTypes.ts) —
//    'todo' existiert nicht; der Seed verwendet 'focus'.
// 5. Run-Start: verschachtelt im Rail-Block geklickt (tl-block-<id> ->
//    run-start-<id>, Strict-Mode-Idiom aus venture-phase5b).
// 6. Run-Chip-Farbe: berechnet aus der Klassenehre text-[#A78BFA] via
//    computed color 'rgb(167, 139, 250)' (Border haette Alphas — Textfarbe
//    ist der deterministische Beweis).
// 7. injectSave traegt den EINMAL-GUARD (sessionStorage-Marker, Muster
//    venture-phase4a) — Reloads kappen den Seed nicht, ueberschreiben aber
//    auch keinen produktgeschriebenen Stand.
// 8. Virgin-Baseline: jungfraeuliche Boots persistieren NICHT proaktiv
//    (Erstschreib nur bei initDirty/Offline-Gewinn, useVentureSnapshot.ts:993)
//    — daher liest S5 die Baseline tolerant: vorhandener Key -> resources.
//    parts, fehlender Key -> Fabrikwert 0 (Quelldruck ventureTypes.ts:573ff).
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
  await expect(page.getByTestId('cockpit-header-hub')).toBeVisible({ timeout: 10000 });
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
/* S1a — Desktop: Vollflaechigkeit, 70/30 nebeneinander                */
/* ------------------------------------------------------------------ */

test('Ph6 S1 Desktop: Cockpit startet vollflaechig, RightRail spaltenfremdt rechts neben dem Hauptfeld', async ({ page }) => {
  test.setTimeout(150000);

  await ensureCockpit(page);

  // Hauptfeld: Tag-Panel des Cockpits (Boot-Reiter). // @req REQ-GJ-108
  const sectionMain = page.getByTestId('cockpit-panel-tag');
  await expect(sectionMain).toBeVisible({ timeout: 10000 });

  // Rechte Saeule: prominente Wege lebendig. // @req REQ-GJ-111
  const rightRail = page.getByTestId('cockpit-right-rail');
  await expect(rightRail).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('cockpit-new-quest')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('cockpit-spark-input')).toBeVisible({ timeout: 10000 });

  // GEOMETRIE: Saeule liegt RECHTS neben dem Hauptfeld (kein Ueberlapp,
  // kein Klemmen — FIX-1a-Nachfolger, festes 7fr/3fr-fr-Grid).
  const mainBox = await sectionMain.boundingBox();
  const railBox = await rightRail.boundingBox();
  expect(mainBox, 'Hauptfeld ohne Bounding-Box').not.toBeNull();
  expect(railBox, 'Seitensaeule ohne Bounding-Box').not.toBeNull();
  if (mainBox === null || railBox === null) return; // Type-Garde fuer TS
  expect(railBox.x).toBeGreaterThan(mainBox.x); // @req REQ-GJ-108 — rechts davon
  expect(railBox.x).toBeGreaterThanOrEqual(mainBox.x + mainBox.width); // @req REQ-GJ-108 — spaltenfremdt

  await shoot(page, 'ph6-desktop.png');

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------ */
/* S1b — Mobil 390x844: ruhige Stapelung unter dem Hauptfeld           */
/* ------------------------------------------------------------------ */

test.describe('Ph6 S1 Mobil (eigener Viewport)', () => {
  test.use({ viewport: { width: 390, height: 844 } }); // @req REQ-GJ-108 — Stapel-Bruch

  test('Ph6 S1 Mobil: RightRail stapelt sich unter das Hauptfeld (untere Haelfte begonnen)', async ({ page }) => {
    test.setTimeout(150000);

    await ensureCockpit(page);

    const sectionMain = page.getByTestId('cockpit-panel-tag');
    await expect(sectionMain).toBeVisible({ timeout: 10000 });
    const rightRail = page.getByTestId('cockpit-right-rail');
    await expect(rightRail).toBeVisible({ timeout: 10000 });

    // STAPELTHEIT: die Saeule beginnt sicher unterhalb der Mitte des
    // Hauptfelds (unter stackBelowPx = 960 einspaltige Stapelung).
    const mainBox = await sectionMain.boundingBox();
    const railBox = await rightRail.boundingBox();
    expect(mainBox, 'Hauptfeld ohne Bounding-Box').not.toBeNull();
    expect(railBox, 'Seitensaeule ohne Bounding-Box').not.toBeNull();
    if (mainBox === null || railBox === null) return; // Type-Garde fuer TS
    const viewportHeight = page.viewportSize()?.height ?? 844;
    expect(viewportHeight).toBeLessThan(960); // Selbstcheck: wir fahren unterm Bruch
    expect(railBox.y).toBeGreaterThan(mainBox.y + mainBox.height * 0.5); // @req REQ-GJ-108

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

  await page.getByTestId('cockpit-tab-woche').click();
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
  await page.getByTestId('cockpit-tab-woche').click();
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
  await page.getByTestId('cockpit-tab-tag').click();
  const rail = page.getByTestId('timeline-cockpit-tag');
  await expect(rail).toBeVisible({ timeout: 10000 });
  const block = rail.getByTestId('tl-block-q-probe');
  await expect(block).toBeVisible({ timeout: 8000 });
  const startBtn = block.getByTestId('run-start-q-probe');
  await expect(startBtn).toBeVisible();
  await expect(startBtn).toBeEnabled();
  await startBtn.click();

  // Bruecke: Werkstatt-Buehne aktiv, Cockpit-Panel ABWESENT, Missions-
  // Leiste uebernimmt am Buehnenrand. // @req REQ-GJ-110a, REQ-GJ-107
  await expect(page.getByTestId('cockpit-panel-tag')).toHaveCount(0, { timeout: 8000 });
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

  // Rueckkehr ueber den Dock-Eintrag Cockpit: Overview lebt wieder, der
  // violette Run-Chip (jump-run-active) meldet den laufenden Lauf.
  // // @req REQ-GJ-108, REQ-GJ-110c, REQ-GJ-103
  await page.getByTestId('venture-dock-tasks').click();
  await expect(page.getByTestId('cockpit-panel-tag')).toBeVisible({ timeout: 8000 });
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
  const todayIso = isoOf(nowMs); // UTC-ISO wie todayKeyOf (tempo.ts:49)
  const base = buildQuietSave({ now: nowMs, todayIso, tasks: [] });
  await injectSave(page, {
    ...base,
    // Shape exakt nach ventureTypes.ts:531 / Validator ventureSave.ts:853 —
    // ALLE fuenf Felder; readyAtDate = heute => hasClaimableComposition wahr.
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

  // Bruecke: Buehne aktiv, Cockpit-Panel ABWESENT, Abhol-Anker unten rechts,
  // KEIN Drawer offen (Expeditionen/Stationen teilen den venture-drawer-Con-
  // tainer — Count 0 deckt beide ab). // @req REQ-GJ-109, REQ-GJ-105
  await expect(page.getByTestId('venture-stage')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('cockpit-panel-tag')).toHaveCount(0, { timeout: 8000 });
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

  // Sektor 1: ohne Vorbedingung, 1 Zelle, 20 s (jamParameters.ts:194) —
  // Jungfrauenkontext (3 Zellen, Dock 0) startet frei. // @req REQ-GJ-65
  const startBtn = page.getByTestId('sector-start-s1');
  await expect(startBtn).toBeVisible({ timeout: 8000 });
  await expect(startBtn).toBeEnabled();
  await startBtn.click();
  await expect(page.getByTestId('expedition-live-card')).toBeVisible({ timeout: 8000 });

  // Echter Flug: der globale Bernstein-Punkt am Dock-Tab meldet die lan-
  //dende Kiste (BottomDock.tsx:117) — expect.poll bis er auftaucht. Die
  // 20-s-Flugzeit bekommt 15 s Aufschlag (Tick-Kadenz + Render).
  // // @req REQ-GJ-65
  const crateDot = page.getByTestId('venture-dock-crate-dot');
  await expect
    .poll(async () => crateDot.isVisible(), { timeout: 35000, intervals: [1000, 2000, 5000] })
    .toBe(true);
  // Produktpathos-Gesetz (JamRoot.tsx:286-288): springt crateReady WAEHREND
  // des offenen Drawers, schliesst die Schublade selbst — die gelandete
  // Kiste tritt am Pad auf (crate-on-pad, CrateOnPad.tsx:42). // @req REQ-GJ-65
  await expect(page.getByTestId('crate-on-pad')).toBeVisible({ timeout: 8000 });

  // Rueckweg ins Cockpit, dort wartet der Kisten-Sprungpunkt. // @req REQ-GJ-109
  await page.getByTestId('venture-dock-tasks').click();
  await expect(page.getByTestId('cockpit-panel-tag')).toBeVisible({ timeout: 8000 });
  const jump = page.getByTestId('jump-crate-ready');
  await expect(jump).toBeVisible({ timeout: 8000 });
  await jump.click();

  // Der Chip brueckt WEG+FACH: Expeditions-Drawer offen (Container
  // venture-drawer, DrawerShell.tsx:122) mit seiner Kistenkarte.
  // // @req REQ-GJ-65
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
  // gilt als Fabrikwert 0 (Adaption Nr. 8 — ventureTypes.ts:573ff).
  // // @req REQ-GJ-113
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

  // Fabrikblob atomar geschrieben (ventureSave.ts:1414): Teile = Baseline.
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
/* S6 — Okafor auf freiem Boden (visueller Nachweis)                   */
/* ------------------------------------------------------------------ */

test('Ph6 S6 Okafor auf freiem Boden: Buehne mit Canvas und Actor-Layer sichtbar', async ({ page }) => {
  test.setTimeout(150000);

  await ensureCockpit(page);

  // Primaerer Weg zur Werkstatt. // @req REQ-GJ-109
  await page.getByTestId('go-workshop').click();
  const stage = page.getByTestId('venture-stage');
  await expect(stage).toBeVisible({ timeout: 8000 });

  // Buehnen-Canvas zeichnet (Szene lebt), Okafor-Actor-Layer vorhanden
  // (stabiler Anker, OkaforActor.tsx:163).
  await expect(stage.locator('canvas').first()).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('okafor-actor')).toBeVisible({ timeout: 10000 });

  // GEOMETRIE-Beweis: der Korridor-Nachweis (cx .41-.46 gegen OKAFOR_
  // FORBIDDEN_RECTS aus layoutConstants.ts) liegt im Unit-Test
  // venturePhase6OkaforFloor.test.ts — dieses E2E liefert den VISUELLEN
  // Nachweis derselben Aussage. // @req REQ-GJ-114
  await shoot(page, 'ph6-okafloor.png');

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
});
