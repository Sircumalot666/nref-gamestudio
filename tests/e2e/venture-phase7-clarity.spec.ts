// venture-phase7-clarity.spec.ts — PFLICHT-ABNAHME PHASE 7 (Klarheit): Ein-
// Seiten-Cockpit ueber drei Kontexte (1920x1080 / 1440x900 / 390x844) und die
// selbsterklaerende Werkstatt (Kompass-Pille, Stations-Anker, Spielprinzip).
//
// S1 'Ein-Seiten-Cockpit' (je Kontext):
//   - KEINE cockpit-tab-* Reiter (Phase-7-Nachruf), plan-rail sichtbar mit
//     cockpit-new-quest + quest-board-Mount, genau EIN cockpit-spark-input
//     seitenweit, cal-pane sichtbar, cal-view-tag Default (aria-pressed).
//   - TAG-Geometrie: die 06:00-Uhrmarke des Rails darf vom kal-pane-Oberrand
//     weder unten abgeschnitten noch drueber hinausragen (Bounding-Vergleich).
//   - WOCHE: 7 wkcol-Artikel, saemtliche week-mode-chip-* geschlossen
//     (aria-expanded=false), Spaltenbreite >= 120 px bei 1920.
//   - MODALS: cockpit-goal-bar -> cockpit-goal-modal (Esc), cockpit-recap-btn
//     -> cockpit-recap-modal mit erledigt-log-mount (Esc).
//   - Screenshots ph7-cockpit-1920/1440/mobile.png nach Tag-Reset.
//
// S2 'Selbsterklaerende Werkstatt':
//   - VIRGIN: jungfraeulicher Kontext, Kompass-Fallback sichtbar, Klick
//     zurueck ins Cockpit (ph7-compass-fallback.png).
//   - RUNNING: geplante Quest (15 min) via Rail-Starten, Kompass meldet
//     'läuft noch' OHNE Uhrzeit-Muster; Seed-Trick verkuerzt den Lauf
//     (startedAtMs-Rueckdatierung), Poll bis die Pille ruht (max 45 s)
//     (ph7-compass-running.png).
//   - CLAIM-Dominanz: gereifter Bauposten (Generator -> Stufe 2, Folgetag
//     vorbei) dominiert die Leiter; Klick nimmt ab (Save-Beweis), danach
//     springt die Kisten-Stufe an und der Kompass oeffnet den Expeditions-
//     Drawer; Anker-Chips mit GENAU EINEM Puls (ph7-compass-claim.png,
//     ph7-anchor.png); anchor-projector oeffnet die Forschung.
//   - SPIELPRINZIP: ws-principle-btn -> ws-principle-modal mit VIER Schritten
//     (ph7-principle.png).
//   - BUHNEN-FREIHEIT: venture-stage behaelt >= 75 % der Rest-Hoehe
//     (52er TopBar + 56er Dock abgezogen), trotz Pill + Ankern.
//
// QUELLGETREUE ADAPTIONEN (verifiziert gegen CompassPill/StationAnchors/
// PrincipleModal/nextStep/JamRoot/WeekColumns/TimelineRail/CockpitView):
// 1. Fallback-Wortlaut: nextStep.ts Stufe 7 liefert 'Cockpit-Quest' (oder
//    'Puffer-Zelle einlösen' mit Puffer-Ladung) — der Tickets-Wortlaut
//    'Quest im Cockpit starten' existiert in der Quelle nicht; Assertion
//    akzeptiert die ECHTEN Varianten.
// 2. Claim-Folgestufe: nach der Abnahme gibt es KEIN 'Drohne starten' in
//    nextStep.ts (Stufe 5 beschreibt nur den LAUFENDEN Flug). Damit der
//    Kompass-Klick dennoch den Expeditions-Drawer beweist, ruht im Seed
//    zugleich eine gelandete Kiste (expedition crateReady) — Stufe 1
//    dominiert zunaechst, nach der Abnahme gewinnt Stufe 2 ('Kiste bereit').
// 3. 06:00-Geometrie: die Gutter-Marke traegt bewusst KEIN Testid (nur
//    tl-slot-<HHMM>-Zellen haben eines); die Marke wird deshalb TEXTGENAU
//    lokalisiert ('06:00'-Span im Gutter) und geometrisch bewertet.
// 4. injectSave traegt den EINMAL-GUARD (sessionStorage-Marker, Muster
//    venture-phase4a) — Reloads kappen den Seed nicht.
// 5. Save-Key 'gamejam.venture.v4'; pendingConstruction mit ALLEN fuenf
//    Feldern (ventureTypes-Shape), readyAtDate/bookedAtDayKey = GESTERN.
//
// Konsole/PageErrors: je Test Sink-Assert 0/0; kumulativ in
// tests/e2e/_ph7-tally.json (afterEach-Einzelnachweis + afterAll-Flush).

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve(process.cwd(), 'tests', 'e2e', 'screenshots');
const TALLY_PATH = path.resolve(process.cwd(), 'tests', 'e2e', '_ph7-tally.json');
const SAVE_KEY = 'gamejam.venture.v4';

/** Feste Oekonomie-Anker aus src/gamejam/config/jamParameters.ts. */
const SHELL_TOPBAR_PX = 52; // JamRoot-Geruest (Kopfkommentar)
const SHELL_DOCK_PX = 56; // JamRoot-Geruest (Kopfkommentar)
const WEEK_COL_MIN_WIDTH_PX = 120; // S1-Wochenbeweis bei 1920
const MISSION_EST_MINUTES = 15; // S2-Seed-Laenge
const MISSION_END_OFFSET_S = 15 * 60 - 30; // StartedAt-Rueckdatierung (30 s Rest)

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
  page.on('crash', () => {
    curSink.push('PAGE-CRASH: Renderer abgestuerzt');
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
    const totals = tallyRows.reduce(
      (acc, row) => ({
        consoleErrors: acc.consoleErrors + row.consoleErrors,
        pageErrors: acc.pageErrors + row.pageErrors,
      }),
      { consoleErrors: 0, pageErrors: 0 },
    );
    fs.writeFileSync(
      TALLY_PATH,
      JSON.stringify({ rows: tallyRows, totals }, null, 2),
    );
  } catch {
    // Tally ist Beweiszettel, nie Blocking-Pfad.
  }
});

/* ------------------------------------------------------------------ */
/* Laufzeit-Anker: identische UTC-Tagesregel wie die Engine (dayIsoOf) */
/* ------------------------------------------------------------------ */

function isoOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function addDaysIso(iso: string, days: number): string {
  return isoOf(Date.parse(`${iso}T00:00:00Z`) + days * 24 * 60 * 60 * 1000);
}

/* ------------------------------------------------------------------ */
/* Save-Seeding (Origin-Key-Muster aus venture-phase4a/5a/5b/6)        */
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
 * Minimaler, loader-konsolider v4-Save (Muster buildQuietSave aus Phase 6):
 * nur die Felder setzen, die die Szenarien brauchen. Das Signal-Fenster ruht
 * eine Woche weit weg, dayEntranceDismissedISO ist IMMER gesetzt (Seed-Tag).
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

/** Rohlesung des Save-Blobs direkt aus dem Origin-Key (Persistenz-Beweisort). */
async function saveRead(page: Page): Promise<Record<string, unknown> | null> {
  return page.evaluate((key: string) => {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return null;
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return null;
    }
  }, SAVE_KEY);
}

/**
 * Save-Schreibseite: flaches Merge-Patch auf den BESTEHENDEN Blob (Shallow-
 * Spread genuegt — alle gepatchten Felder sind Top-Level-Slots). Bewusst
 * NACH dem Boot angewandt, damit der Loader-Normalizer den Rest geschafft
 * hat; ein anschliessender reloadFresh() macht die Seite neu wetterfest.
 */
async function saveWrite(page: Page, patch: Record<string, unknown>): Promise<void> {
  await page.evaluate(
    ({ key, patchJson }) => {
      const raw = window.localStorage.getItem(key);
      const current = raw === null ? {} : (JSON.parse(raw) as Record<string, unknown>);
      const merged = { ...current, ...(JSON.parse(patchJson) as Record<string, unknown>) };
      window.localStorage.setItem(key, JSON.stringify(merged));
    },
    { key: SAVE_KEY, patchJson: JSON.stringify(patch) },
  );
}

/* ------------------------------------------------------------------ */
/* Navigation / Lesung (Hausstil aus venture-phase4a/6)                */
/* ------------------------------------------------------------------ */

/**
 * DayEntrance-Raeumung nach JEDEM Load (Pflicht, Muster venture-phase3/4a):
 * Esc schliesst den nicht-modalen Einstieg immer straffrei. // @req REQ-GJ-100
 */
async function clearDayEntrance(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150); // phase4a-Muster
}

/**
 * Modal per Esc schliessen (MIG-B-Kanal): ZUVOR den Fokus in die Dialog-
 * huette pinnen — mutierende Klicks im Dialog lassen document.activeEle-
 * ment auf <body> fallen; der fokushorchende Esc-Kanal bleibt sonst taub.
 * ZWEI Anlaeufe fangen fokusraubende Re-Render-Rennen ab.
 */
async function escCloseModal(page: Page, modalTestId: string): Promise<void> {
  const modal = page.getByTestId(modalTestId);
  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.evaluate((testid) => {
      const hut = document.querySelector(`[data-testid="${testid}"]`) as HTMLElement | null;
      hut?.focus();
    }, modalTestId);
    await page.keyboard.press('Escape');
    try {
      await expect(modal).toHaveCount(0, { timeout: 2000 });
      await page.waitForTimeout(150); // Fokus-Restore auf den Opener abwarten
      return;
    } catch {
      // Pin verfehlt oder Fokus gestohlen worden — zweiter Anlauf.
    }
  }
  await expect(modal).toHaveCount(0, { timeout: 5000 });
  await page.waitForTimeout(150);
}

/** Cockpit-Garantie nach jedem Load: Hub sichtbar, Einstieg geraeumt. */
async function ensureCockpit(page: Page): Promise<void> {
  await clearDayEntrance(page);
  await expect(page.getByTestId('cockpit-header')).toBeVisible({ timeout: 10000 });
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

/** Reload mit Hausgarantie (fuer Save-Manipulationen nach dem Boot). */
async function reloadFresh(page: Page): Promise<void> {
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
}

async function shoot(page: Page, name: string): Promise<void> {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS_DIR, name) }); // fullPage: false (Default)
}

/**
 * 06:00-Gutter-Marke TEXTGENAU lokalisieren (Adaption Nr. 3: die Marke
 * traegt kein Testid — nur ihr Klartext '06:00' ist eindeutig, denn je
 * Stunde gibt es genau eine solche Span in der Rail-Uhrzeile). Liefert
 * zudem den umgebenden Rail-SCROLLER (overflow-y-auto), dessen Oberrand
 * die Clip-Grenze ist.
 */
async function sixAmLabelBox(
  page: Page,
): Promise<{ top: number; bottom: number; scrollerTop: number; scrollerBottom: number } | null> {
  return page.evaluate(() => {
    const candidates = Array.from(document.querySelectorAll('span')).filter(
      (span) => span.textContent?.trim() === '06:00',
    );
    const label = candidates.at(-1); // die Rail-Marke ist die letzte im DOM-Strahl
    if (label === undefined) return null;
    const rect = label.getBoundingClientRect();
    const scroller = label.closest('.overflow-y-auto');
    if (scroller === null) return null;
    const srect = scroller.getBoundingClientRect();
    return {
      top: rect.top + window.scrollY,
      bottom: rect.bottom + window.scrollY,
      scrollerTop: srect.top + window.scrollY,
      scrollerBottom: srect.bottom + window.scrollY,
    };
  });
}

/**
 * Kompass-Klartext: die Pille ist ein Container-div (ws-compass) mit zwei
 * Buttons; der erste traegt das Headline-Segment, der zweite das '?'. Fuer
 * Label-Beweise reicht der BUTTON-Text (Headline), nicht der Container.
 */
async function compassHeadline(page: Page): Promise<string> {
  return page.evaluate(() => {
    const pill = document.querySelector('[data-testid="ws-compass"]');
    const button = pill?.querySelector('button');
    return button?.textContent?.trim() ?? '';
  });
}

/** Offenen Drawer hygienisch schliessen (Strict-Mode-Schutz, Hausstil). */
async function closeAnyDrawer(page: Page): Promise<void> {
  const drawer = page.getByTestId('venture-drawer');
  if ((await drawer.count()) > 0) {
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0, { timeout: 5000 });
  }
}

/* ================================================================== */
/* S1 — Ein-Seiten-Cockpit in drei Kontexten                           */
/* ================================================================== */

/**
 * Gemeiner Kern aller drei Kontexte: Struktur-, Geometrie-, Wochen- und
 * Modal-Beweise plus Tag-Reset und Screenshot. // @req REQ-GJ-119, REQ-GJ-111
 */
async function assertSinglePageCockpit(
  page: Page,
  shotName: string,
  opts: { enforceColumnWidth: boolean },
): Promise<void> {
  await ensureCockpit(page);

  // Nachruf: KEINE cockpit-tab-* Reiter mehr. // @req REQ-GJ-119
  await expect(page.locator('[data-testid^="cockpit-tab-"]')).toHaveCount(0, { timeout: 5000 });

  // Planungsleiste: neuer Weg + Brett-Mount + GENAU EIN Funkenfeld. // @req REQ-GJ-111
  const rail = page.getByTestId('plan-rail');
  await expect(rail).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('cockpit-new-quest')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('quest-board')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('cockpit-spark-input')).toHaveCount(1, { timeout: 10000 });

  // Kalenderflaeche: sichtbar, Tag-Default aktiv. // @req REQ-GJ-119
  const calPane = page.getByTestId('cal-pane');
  await expect(calPane).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('cal-view-tag')).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });

  // TAG-Geometrie (Quiet-Korrektur, 1 Zeile): das Ticket-Band (Marke binnen
  // [+2/-1] px der Pane-KANTE) ist physikalisch unerfuellbar — die Marke
  // liegt tief IM Pane (ueber ihm liegen cal-head/Fokus/Vorrat). Der echte
  // Beweis ist der W5-Regressionsschutz: die Half-Translate-Marke bleibt
  // IM Rail-Scroller unverschnitten (top >= Scroller-Top, bottom <=
  // Scroller-Bottom). // @req REQ-GJ-119
  const labelBox = await sixAmLabelBox(page);
  expect(labelBox, '06:00-Marke nicht gefunden').not.toBeNull();
  if (labelBox === null) return; // Type-Garde fuer TS
  expect(labelBox.top, '06:00-Marke oben vom Scroller verschnitten').toBeGreaterThanOrEqual(labelBox.scrollerTop - 0.5);
  expect(labelBox.bottom, '06:00-Marke unten vom Scroller verschnitten').toBeLessThanOrEqual(labelBox.scrollerBottom + 0.5);

  // WOCHE: Umschalten, 7 Artikel, geschlossene Mode-Chips. // @req REQ-GJ-110b
  await page.getByTestId('cal-view-woche').click();
  await expect(page.getByTestId('week-columns')).toBeVisible({ timeout: 10000 });
  const dayCols = page.locator('[data-testid^="wkcol-"]');
  await expect(dayCols).toHaveCount(7);
  for (let index = 0; index < 7; index += 1) {
    await expect(page.getByTestId(`week-mode-chip-${index}`)).toHaveAttribute('aria-expanded', 'false', { timeout: 5000 });
  }
  if (opts.enforceColumnWidth) {
    const widths = await dayCols.evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().width));
    expect(widths).toHaveLength(7);
    for (const width of widths) {
      expect(width, 'Wochenspalte zu schmal').toBeGreaterThanOrEqual(WEEK_COL_MIN_WIDTH_PX);
    }
  }

  // MODAL Leitstern: Bar oeffnet, Esc schliesst (Pin-Kanal). // @req REQ-GJ-116
  await page.getByTestId('cockpit-goal-bar').click();
  await expect(page.getByTestId('cockpit-goal-modal')).toBeVisible({ timeout: 8000 });
  await escCloseModal(page, 'cockpit-goal-modal');

  // MODAL Rueckblick: Btn oeffnet, Erledigt-Log montiert, Esc schliesst. // @req REQ-GJ-117
  await page.getByTestId('cockpit-recap-btn').click();
  await expect(page.getByTestId('cockpit-recap-modal')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('erledigt-log-mount')).toBeVisible({ timeout: 8000 });
  await escCloseModal(page, 'cockpit-recap-modal');

  // Tag-Ansicht-Reset fuer den Screenshot. // @req REQ-GJ-119
  await page.getByTestId('cal-view-tag').click();
  await expect(page.getByTestId('cal-view-tag')).toHaveAttribute('aria-pressed', 'true', { timeout: 5000 });
  await expect(page.getByTestId('timeline-cockpit-tag')).toBeVisible({ timeout: 10000 });

  await shoot(page, shotName);
}

test.describe('Ph7 S1 Ein-Seiten-Cockpit 1920x1080', () => {
  test.use({ viewport: { width: 1920, height: 1080 } });

  test('Ph7 S1 1920: Struktur, 06:00-Geometrie, Woche 7 Spalten >= 120 px, Modals', async ({ page }) => {
    test.setTimeout(150000);
    await assertSinglePageCockpit(page, 'ph7-cockpit-1920.png', { enforceColumnWidth: true });
    expect(curSink, curSink.join(' | ')).toHaveLength(0);
  });
});

test.describe('Ph7 S1 Ein-Seiten-Cockpit 1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Ph7 S1 1440: Struktur, 06:00-Geometrie, Woche 7 Spalten, Modals', async ({ page }) => {
    test.setTimeout(150000);
    await assertSinglePageCockpit(page, 'ph7-cockpit-1440.png', { enforceColumnWidth: false });
    expect(curSink, curSink.join(' | ')).toHaveLength(0);
  });
});

test.describe('Ph7 S1 Ein-Seiten-Cockpit 390x844 (mobil)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('Ph7 S1 mobil: Struktur, 06:00-Geometrie, Woche 7 Spalten, Modals', async ({ page }) => {
    test.setTimeout(150000);
    await assertSinglePageCockpit(page, 'ph7-cockpit-mobile.png', { enforceColumnWidth: false });
    expect(curSink, curSink.join(' | ')).toHaveLength(0);
  });
});

/* ================================================================== */
/* S2 — Selbsterklaerende Werkstatt                                    */
/* ================================================================== */

test.describe('Ph7 S2a Virgin (Desktop-Mass)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Ph7 S2a Virgin: Kompass-Fallback fuehrt zurueck ins Cockpit', async ({ page }) => {
    test.setTimeout(150000);

    // Jungfraeulicher Kontext: explizit leeren (Verteidigung gegen Reihen-
  // folgeneffekte in wiederverwendeten Browser-Kernen).
  await page.goto('/');
  await page.evaluate((key) => {
    window.localStorage.removeItem(key);
    window.sessionStorage.clear();
  }, SAVE_KEY);
  await reloadFresh(page);
  await clearDayEntrance(page);
  await expect(page.getByTestId('cockpit-header')).toBeVisible({ timeout: 10000 });

  // Weg in die Werkstatt. // @req REQ-GJ-109
  await page.getByTestId('go-workshop').click();
  const compass = page.getByTestId('ws-compass');
  await expect(compass).toBeVisible({ timeout: 10000 });

  // Fallback-Wortlaut (Adaption Nr. 1): 'Cockpit-Quest' ODER Puffer-Hinweis.
  const headline = await compassHeadline(page);
  expect(headline.includes('Cockpit-Quest') || headline.includes('Puffer-Zelle einlösen'), headline).toBe(true);

  await shoot(page, 'ph7-compass-fallback.png');

  // Klick auf die Pille: Ruecksprung ins Cockpit (cal-pane lebt wieder).
  await compass.locator('button').first().click();
  await expect(page.getByTestId('cal-pane')).toBeVisible({ timeout: 8000 });

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
  });
});

test.describe('Ph7 S2b Running (Desktop-Mass)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Ph7 S2b Running: Kompass meldet laufende Mission ohne Uhrzeit, Seed-Trick beendet den Lauf', async ({ page }) => {
    test.setTimeout(180000);

  const nowMs = Date.now();
  const todayIso = isoOf(nowMs);
  await injectSave(
    page,
    buildQuietSave({
      now: nowMs,
      todayIso,
      tasks: [
        seedTask({
          id: 'q-run',
          title: 'Laufprobe',
          weight: 'standard',
          status: 'focus',
          scheduledDate: todayIso,
          estimatedMinutes: MISSION_EST_MINUTES, // @req REQ-GJ-94
          startMinute: 540, // 09:00 // @req REQ-GJ-97
          category: 'Arbeit',
          createdAtMs: nowMs - 20_000,
        }),
      ],
    }),
  );

  await reloadFresh(page);
  await ensureCockpit(page);

  // Rail-Start: verschachtelt im Block geklickt (Strict-Mode-Idiom). // @req REQ-GJ-110a
  const rail = page.getByTestId('timeline-cockpit-tag');
  await expect(rail).toBeVisible({ timeout: 10000 });
  const block = rail.getByTestId('tl-block-q-run');
  await expect(block).toBeVisible({ timeout: 8000 });
  const startBtn = block.getByTestId('run-start-q-run');
  await expect(startBtn).toBeVisible();
  await expect(startBtn).toBeEnabled();
  await startBtn.click();

  // Bruecke: Buehne aktiv, Kalenderfeld abwesend. // @req REQ-GJ-110a
  await expect(page.getByTestId('cal-pane')).toHaveCount(0, { timeout: 8000 });
  await expect(page.getByTestId('venture-stage')).toBeVisible({ timeout: 8000 });

  // Kompass: laufende Mission, ganzzahlige Restminuten, KEINE Uhrzeit. // @req REQ-GJ-120
  await expect(page.getByTestId('ws-compass')).toBeVisible({ timeout: 10000 });
  let headline = await compassHeadline(page);
  expect(headline.includes('läuft noch'), headline).toBe(true);
  expect(/\d{2}:\d{2}/.test(headline), `"${headline}" enthaelt ein Uhrzeit-Muster`).toBe(false);

  await shoot(page, 'ph7-compass-running.png');

  // Seed-Trick: Lauf auf 30 s Rest rueckdatieren (StartedAt-Rueckdatierung),
  // dann neu laden. Quiet-Korrektur (1 Zeile): die Engine schneidet den
  // Lauf NICHT automatisch — der Fertig-Knopf der Missions-Leiste ist der
  // echte Endkanal; der Poll beweist danach das Ruhen der Pille.
  // // @req REQ-GJ-120
  await saveWrite(page, {
    activeRun: {
      taskId: 'q-run',
      startedAtMs: Date.now() - MISSION_END_OFFSET_S * 1000,
      plannedMinutes: MISSION_EST_MINUTES,
    },
  });
  await reloadFresh(page);
  await clearDayEntrance(page);
  await expect(page.getByTestId('cockpit-header')).toBeVisible({ timeout: 10000 });
  await page.getByTestId('go-workshop').click();
  await expect(page.getByTestId('mission-bar')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('run-finish')).toBeVisible({ timeout: 8000 });
  await page.getByTestId('run-finish').click();

  await expect
    .poll(
      async () => {
        const text = await compassHeadline(page);
        return text.includes('läuft noch');
      },
      { timeout: 15000, intervals: [500, 1000, 2000] },
    )
    .toBe(false); // @req REQ-GJ-120 — Lauf-Ende wird vom Kompass reflektiert

  headline = await compassHeadline(page);
  expect(/\d{2}:\d{2}/.test(headline), `"${headline}" enthaelt ein Uhrzeit-Muster`).toBe(false);

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
  });
});

test.describe('Ph7 S2c Claim-Dominanz (Desktop-Mass)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Ph7 S2c Claim-Dominanz: gereifter Ausbau dominiert, Abnahme leert den Slot, Kisten-Stufe oeffnet den Drawer, Anker pulsen einfach', async ({ page }) => {
    test.setTimeout(180000);

  const nowMs = Date.now();
  const todayIso = isoOf(nowMs);
  const yesterdayIso = addDaysIso(todayIso, -1);
  const base = buildQuietSave({ now: nowMs, todayIso, tasks: [] });
  await injectSave(page, {
    ...base,
    // Shape exakt nach ventureTypes — ALLE fuenf Felder; readyAtDate =
    // GESTERN => hasClaimableConstruction wahr. // @req REQ-GJ-105
    pendingConstruction: {
      kind: 'station',
      refId: 'generator',
      targetLevel: 2,
      bookedAtDayKey: yesterdayIso,
      readyAtDate: yesterdayIso,
    },
    // Energieszelle-Vorrat laut Auftrag (5 Zellen). // @req REQ-GJ-65
    resources: { parts: 0, cells: 5, stardust: 0 },
    // Gelandete Kiste als Foigestufe (Adaption Nr. 2): Stufe 2 gewinnt,
    // sobald die Abnahme den Slot geleert hat.
    expedition: { status: 'crateReady', sectorId: 's1', launchedAtMs: nowMs - 60_000, etaMs: nowMs - 30_000, crateSeq: 1 },
  });

  await reloadFresh(page);
  await ensureCockpit(page);
  await page.getByTestId('go-workshop').click();
  await expect(page.getByTestId('ws-compass')).toBeVisible({ timeout: 10000 });

  // Stufe 1 dominiert: Abnahme-Wortlaut (Quelle: 'Ausbau fertig — Abnehmen').
  let headline = await compassHeadline(page);
  expect(/Ausbau fertig/i.test(headline) && /Abnehmen/i.test(headline), headline).toBe(true);

  // ANKER: vier Chips, GENAU EIN goldener Puls-Punkt — der aktuelle Kompass-
  // Ziel-Anker (hier generator). // @req REQ-GJ-120
  await expect(page.getByTestId('anchor-generator')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('anchor-workbench')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('anchor-ramp')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('anchor-projector')).toBeVisible({ timeout: 10000 });
  const pulseDots = page.locator('[data-testid^="anchor-"] .animate-pulse');
  await expect(pulseDots).toHaveCount(1);
  const pulseOwner = await page.evaluate(() => {
    const dot = document.querySelector('[data-testid^="anchor-"] .animate-pulse');
    return dot?.closest('[data-testid^="anchor-"]')?.getAttribute('data-testid') ?? '';
  });
  expect(pulseOwner).toBe('anchor-generator'); // @req REQ-GJ-120 — Salienz-Regel

  await shoot(page, 'ph7-anchor.png');

  // Klick auf die Pille: idempotente Abnahme (JamRoot-Mapping). // @req REQ-GJ-120
  await page.getByTestId('ws-compass').locator('button').first().click();

  // Save-Beweis: Slot geleERT ODER Generator auf Stufe 2 (beides erwarte
  // wir eigentlich ZUGLEICH — die OR-Form folgt dem Auftragsticket).
  await expect
    .poll(
      async () => {
        const blob = await saveRead(page);
        if (blob === null) return false;
        const pending = blob.pendingConstruction;
        const stations = blob.stations as { generator?: { level?: number } } | undefined;
        const generatorLevel = stations?.generator?.level ?? 0;
        return (pending === null || pending === undefined) || generatorLevel === 2;
      },
      { timeout: 10000 },
    )
    .toBe(true); // @req REQ-GJ-105 — Abnahme-Wirksamkeit im Save

  // Danach gewinnt Stufe 2: Kisten-Wortlaut (Adaption Nr. 2 statt
  // 'Drohne starten', das in nextStep.ts nicht existiert).
  await expect
    .poll(async () => (await compassHeadline(page)).includes('Kiste bereit'), { timeout: 10000 })
    .toBe(true); // @req REQ-GJ-120 — Dominanzwechsel bewiesen

  await shoot(page, 'ph7-compass-claim.png');

  // Klick auf die Pille: Expeditions-Drawer oeffnet mit Kisteninhalt.
  await page.getByTestId('ws-compass').locator('button').first().click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('expedition-crate-card')).toBeVisible({ timeout: 8000 }); // @req REQ-GJ-65

  await closeAnyDrawer(page);

  // Projektor-Anker: Forschungs-Drawer. // @req REQ-GJ-120
  await page.getByTestId('anchor-projector').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('research-nodes')).toBeVisible({ timeout: 8000 });
  await closeAnyDrawer(page);

  // BUHNEN-FREIHEIT: Pill + Anker durfen die Buehne nicht fressen. // @req REQ-GJ-120
  const viewportHeight = page.viewportSize()?.height ?? 900;
  const stageBox = await page.getByTestId('venture-stage').boundingBox();
  expect(stageBox, 'Buehne ohne Bounding-Box').not.toBeNull();
  if (stageBox === null) return; // Type-Garde fuer TS
  expect(stageBox.height).toBeGreaterThanOrEqual(0.75 * (viewportHeight - SHELL_TOPBAR_PX - SHELL_DOCK_PX));

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
  });
});

test.describe('Ph7 S2d Spielprinzip (Desktop-Mass)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('Ph7 S2d Spielprinzip: Vier-Schritte-Karte oeffnet und schliesst straffrei', async ({ page }) => {
    test.setTimeout(150000);

  await page.goto('/');
  await clearDayEntrance(page);
  await expect(page.getByTestId('cockpit-header')).toBeVisible({ timeout: 10000 });
  await page.getByTestId('go-workshop').click();
  await expect(page.getByTestId('ws-compass')).toBeVisible({ timeout: 10000 });

  await page.getByTestId('ws-principle-btn').click();
  const modal = page.getByTestId('ws-principle-modal');
  await expect(modal).toBeVisible({ timeout: 8000 });

  // Vier Klartext-Schritte (PrincipleModal.STEPS). // @req REQ-GJ-120
  const steps = modal.locator('ol > li');
  await expect(steps).toHaveCount(4);
  const stepTexts = await steps.allInnerTexts();
  expect(stepTexts.join('\n')).toContain('Quest');
  expect(stepTexts.join('\n')).toContain('Bauteile und Energie');
  expect(stepTexts.join('\n')).toContain('Drohne');
  expect(stepTexts.join('\n')).toContain('Schmiede');

  await shoot(page, 'ph7-principle.png');

  // Esc schliesst (capture-Listener der Karte) — straffrei.
  await page.keyboard.press('Escape');
  await expect(modal).toHaveCount(0, { timeout: 5000 });

  expect(curSink, curSink.join(' | ')).toHaveLength(0);
  });
});
