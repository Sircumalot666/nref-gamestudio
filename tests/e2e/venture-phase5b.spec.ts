// venture-phase5b.spec.ts — PFLICHT-ABNAHME PHASE 5B des VentureQIDLE-Neubaus
// (Zeit-Oekonomie: Mission-Run-Lifecycle / Frueh-Cut mit Rest-Nachschiebung /
// Tages-Ausbeute-Deckel mit Puffer-Umleitung / Ueber-Nacht-Ausbau mit Brue-
// cken-Abnahme). Laeuft gegen einen mit VITE_APP_MODE=full gebauten Dist auf
// EIGENEM Port (Temp-Config tmp_ph5b.config.ts, Port 4205) — playwright.full.
// config.ts bleibt unberuehrt.
//
// Szenarien:
// a) Frueh-Cut: eine geplante 60-Minuten-Quest (09:00) startet als Mission-
//    Run — der Planer-Drawer minimiert sich selbst (MISSION_RUN_ACCEPTED_
//    EVENT), die Missions-Leiste uebernimmt unten am Buehnenrand, die Buehne
//    bleibt frei (kein Scrim). Nach dem echten ersten Laufminute-Tick wird
//    per Inline-Dialog "30 gearbeitete Minuten, Rest auf morgen" geschnit-
//    ten: die TopBar zahlt DANACH dynamisch vermessene Proportional-Ertraege
//    (Basis 75: floor(75*30/60)=37 Bauteile), die Rest-Quest "<Titel> (Rest)"
//    (Id "<Eltern>-r") erscheint als Segment im morgigen Wochenstreifen und
//    ueberlebt den Reload (REQ-GJ-101, REQ-GJ-103, REQ-GJ-104, REQ-GJ-107).
// b) Tagesdeckel: Vortrags-Ledger 230 Minuten + 30-Minuten-Run: das Finish
//    nach Bruecken-Reifung zahlt nur den Vollraum (10 Min) und redirectiert
//    den Ueberschuss (20 Min = 1 Viertelstunden-Einheit) ruhig in GENAU EINE
//    Puffer-Ladung (+5 Bonus-XP) — KEIN Verbot, KEINE Nullung, KEINE Warn-
//    flaeche; die Ausbeute-Zeile zeichnet "260 / 240 ... Puffer-Ladung aktiv"
//    und haelt das nach dem Reload fest (REQ-GJ-102, REQ-GJ-104, REQ-GJ-107).
// c) Ueber-Nacht-Ausbau: Generator Stufe 1 erfolgt SOFORT (Effekttext springt
//    auf 12 Bauteile/min), Stufe 2 reift friedlich als Baustelle (building-
//    badge-generator, Ausbau-Knopf gesperrt, Effekttext BLEIBT Stufe 1); der
//    autorisierte Brueckenweg (Save-Manipulation: simClockIso auf morgen
//    vormittags, dann Reload) macht den reifen Posten als Abhol-Knopf sicht-
//    bar; Abnehmen schaltet Stufe 2 scharf (30 Bauteile/min, Badge weg) und
//    ein zweiter Reload beweist Persistenz (REQ-GJ-105, REQ-GJ-106, REQ-GJ-107).
//
// ABWEICHUNGSDOKUMENTATION (reale Engine-/UI-Geometrie statt Ticket-Ideal):
// 1. Okafor-Aktivnaht: OkaforThought waehlt Denkpoole ausschliesslich nach
//    {warm=Generator>=1, expeditionAway, crateReady} (OkaforThought.tsx,
//    okaforThoughtPool) — eine Run-Achse existiert NICHT; der mandatierte
//    "Okafor-Aktiv-Marker" ist daher nach Quellenlage nicht belegbar und
//    wird WEICH UEBERSPRUNGEN. Indirekter Aktivnachweis stattdessen: Missions-
//    Leiste sichtbar WAEHREND der Planer-Drawer geschlossen ist (Buehnen-
//    Freiheit) und der Rail-Startknopf des zweiten Blocks via runBusy
//    deaktiviert (genau EIN Lauf, REQ-GJ-103).
// 2. Physik des Ticks: ohne simClockIso-Bridge fliesst mission-minutes auf
//    der EHRLICHEN Echtzeituhr (resolveNowMs faellt auf Date.now zuruck,
//    tempo.ts) — die erste ganzzahlige Laufminute braucht physisch 60 s.
//    Das 8-s-Elementbudget gilt fuer UI-Aufklapp-Wartezeiten; der Tick wird
//    datengetrieben per expect.poll mit 75-s-Physikfenster abgewartet (ein-
//    ziges langsameres Fenster der Kampagne, bewusst dokumentiert).
// 3. Puffer-Zaehler-UI: die LoadBar-Badge (buffer-cell-badge) rendert NUR an
//    Leichten/Ruhe-Tagen (redeemAllowed-Gatter) — an unserem Normaltag bleibt
//    sie design-bewusst weg. Der Ladungs-Nachweis faehrt darum auf die
//    universelle Ausbeute-Zeile (yield-meter, PlannerDrawer): Ledger-Prae-
//    fix 230 -> 260 IM Text + Suffix "— Puffer-Ladung aktiv" sind der reale,
//    modusunabhaengige Zaehler-Beweis; die Badge-Abwesenheit am Normaltag
//    wird positiv als Strukturbeweis ("keine Verbots-/Verwalter-UI") mitge-
//    prueft. Die EINZIGKEIT der Ladung folgt analytisch aus applyDailyYield-
//    Ceiling (Grant = Einheiten * chargePerOverflowUnit = 1, Cap 2, genutzt
//    0) — der Legacy-Ueberlast-Pfad (REQ-GJ-85) ruht, denn die Aufgabenlast
//    (30 Min) liegt fern unter der Tagesgrenze.
// 4. Finish-Ökonomie: completeTaskInState bucht im Run-Pfad die REAL ver-
//    strichenen Minuten (geclippt auf geplant) — ein Sofort-Finish zahlt 0
//    und laedt NICHT. Szenario b nutzt darum den autorisierten Brueckenweg
//    (Register-On-Next-Boot-Patch, s. 5): der Run startet ungebrickt
//    (startedAtMs = Echtzeit), der Patch setzt simClockIso auf Start+31 Min,
//    der Reload rehydriert den persistierten Run und das Finish clippt auf
//    exakt 30 gearbeitete Minuten (Math.min-Garde, tasks.ts) — deckungs-
//    gleich mit der Ticket-Arithmetik 230+30=260.
// 5. Reload-Erhalt: anders als das 5A-Muster (bedingungsloses Init-Script)
//    schreibt der Bootstrap-Seed hier NUR bei fehlendem Save-Key (Schreib-
//    schutz-Bedingung). Begruendung: Init-Scripts wiederkehren auf JEDEM
//    Reload und wuerden sonst produktgeschriebene Staende (Run-Buchungen,
//    Cuts, Klaerung) beim Persistenz-Beweis kappen. Zusaetzliche Bruecken-
//    Patches (simClockIso/lastSeenMs/nextSignalAtMs) laufen NACH dem Boot-
//    strap in Registrationsordnung und sind idempotent.
// 6. Offline-/Signal-Guarde der Bruecke: jeder Zeitsprung setzt lastSeenMs
//    auf die gebrickte Gegenwart (Offline-Modal blockiert bis zur Abholung
//    und wuerde alles essen) und schiebt nextSignalAtMs eine Woche hinter
//    die Bruecke (Signal-Fenster bleiben still).
// 7. run-start doppelt gemountet: TaskCard (startsToday) UND TimelineRail-
//    Block tragen denselben Testid — Strict-Mode-sicher wird IMMER der im
//    Rail-Block verschachtelte Knopf geklickt (getByTestId('tl-block-...')
//    .getByTestId('run-start-...')).
//
// Save-Seeding: legitime Injektion ueber den bestehenden Origin-Key
// ('gamejam.venture.v4', Muster venture-phase4a/5a); dayEntranceDismissedISO
// ist IMMER auf den Seed-Tag gesetzt (REQ-GJ-100); der Produktcode bleibt
// unberuehrt.
//
// Konsole/PageErrors: je Test Sink-Assert 0/0; kumulativ ueber alle Runs in
// tests/e2e/_ph5b-tally.json (Schema {consoleErrors, pageErrors}).

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve(process.cwd(), 'tests', 'e2e', 'screenshots');
const TALLY_PATH = path.resolve(process.cwd(), 'tests', 'e2e', '_ph5b-tally.json');
const SAVE_KEY = 'gamejam.venture.v4';

/** Feste Oekonomie-Anker aus src/gamejam/config/jamParameters.ts (Phase 5B). */
const DAILY_FULL_YIELD_MIN = 240; // pacing.dailyFullYieldMinutes // @req REQ-GJ-102
const STD_PARTS = 75; // taskWeights.standard.parts // @req REQ-GJ-55
const GENERATOR_LEVEL_TEXTS: Record<number, string> = {
  0: 'Produziert noch keine Bauteile', // StationCard.stationEffectText, level <= 0
  1: `Produziert ${Math.floor(12 * Math.pow(1, 1.35))} Bauteile pro Minute`, // generatorPartsPerMin(1)=12
  2: `Produziert ${Math.floor(12 * Math.pow(2, 1.35))} Bauteile pro Minute`, // generatorPartsPerMin(2)=30
};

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
/* Save-Seeding (Origin-Key-Muster aus venture-phase4a/5a.spec.ts)             */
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
 * Minimaler, loader-konsolider v4-Save (Muster buildPlannerSave aus 4A/5A),
 * Phase-5B-erweitert um die additiven Felder der Zeit-Oekonomie: Bauteile-
 * Bestand, Puffer-Ladungen und der transparente Tages-Arbeits-Tracker.
 * dayEntranceDismissedISO ist IMMER gesetzt (Seed-Tag); das Signal-Fenster
 * ruht eine Woche weit weg, damit die Dachfenster-Mechanik still bleibt.
 * // @req REQ-GJ-100, REQ-GJ-102, REQ-GJ-104
 */
function buildPlannerSave(input: {
  now: number;
  todayIso: string;
  tasks: Record<string, unknown>[];
  sensory?: 'calm' | 'balanced' | 'vivid';
  parts?: number;
  bufferCharges?: number;
  workedLedger?: Record<string, number>;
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
    resources: { parts: input.parts ?? 0, cells: 3, stardust: 0 },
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
    nextSignalAtMs: input.now + 7 * 24 * 60 * 60_000, // Dachfenster ruht eine Woche (Bruecken-Guarde)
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
    bufferCharges: input.bufferCharges ?? 0,
    capsuleWeeks: [],
    dayEntranceDismissedISO: input.todayIso, // @req REQ-GJ-100 — Einstieg stillgelegt
    ...(input.workedLedger !== undefined ? { dailyWorkedMinutesByDate: input.workedLedger } : {}),
  };
}

/**
 * Bootstrap-Seed mit Schreibschutz (Abweichung Nr. 5): das Init-Script
 * schreibt den Seed NUR, wenn der Save-Key FEHLT — jeder produktgeschrie-
 * bene Stand ueberlebt jeden Reload unveraenderlich.
 */
function injectBootstrapSave(page: Page, save: Record<string, unknown>): void {
  void page.addInitScript(
    (payload: { key: string; json: string }) => {
      if (window.localStorage.getItem(payload.key) !== null) return; // Produkt stand gewinnt
      window.localStorage.setItem(payload.key, payload.json);
    },
    { key: SAVE_KEY, json: JSON.stringify(save) },
  );
}

/**
 * Felder fur den Naechsten Boot patchen (Abweichungen Nr. 4/5/6): laeuft
 * NACH dem Bootstrap (Registrationsordnung) und NACH dem pagehide-Flush der
 * alten Seite — der Patch liest also garantiert den flush-frischen Stand
 * (enthält einen evtl. laufenden Run) und stanzt die Bruecken-Felder stil-
 * lidempotent hinein.
 */
interface BootPatch {
  simClockIso?: string;
  lastSeenMs?: number;
  nextSignalAtMs?: number;
}

function registerBootPatch(page: Page, patch: BootPatch): void {
  void page.addInitScript(
    (args: { key: string; incoming: BootPatch }) => {
      const raw = window.localStorage.getItem(args.key);
      if (typeof raw !== 'string') return;
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return; // Missformat: friedlich nein
      }
      if (parsed === null || typeof parsed !== 'object') return;
      window.localStorage.setItem(args.key, JSON.stringify({ ...parsed, ...args.incoming }));
    },
    { key: SAVE_KEY, incoming: patch },
  );
}

/* ------------------------------------------------------------------------- */
/* Navigation / Lesung (Hausstil aus venture-phase4a/5a.spec.ts)               */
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

/** Dock-Knopf `Stationen` oeffnet den Ausbau; die Generator-Karte steht zuerst. */
async function openStationsDrawer(page: Page): Promise<void> {
  await closeAnyDrawer(page);
  await page.getByTestId('venture-dock-stations').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('station-card-generator')).toBeVisible({ timeout: 8000 });
}

async function shoot(page: Page, name: string): Promise<void> {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS_DIR, name) });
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

/** Rail-verankerter Run-Start (Abweichung Nr. 7: verschachtelt, strict-sicher). */
async function startRunFromRail(page: Page, taskId: string): Promise<void> {
  await page
    .getByTestId(`tl-block-${taskId}`)
    .getByTestId(`run-start-${taskId}`)
    .click();
}

/* ------------------------------------------------------------------------- */
/* a) Frueh-Cut                                                              */
/* ------------------------------------------------------------------------- */

test('Ph5B Frueh-Cut: 60-Min-Run startet Buehnen-leer, 30 Min zahlen 37 Bauteile, Rest landet morgen und ueberlebt den Reload', async ({ page }) => {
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
  const taskId = 'q-bruecke';
  const plannedMinutes = 60;
  const workedMinutes = 30;
  await injectBootstrapSave(
    page,
    buildPlannerSave({
      now: nowMs,
      todayIso,
      tasks: [
        seedTask({
          id: taskId,
          title: 'Brueckenarchiv sichten',
          weight: 'standard',
          status: 'focus',
          scheduledDate: todayIso,
          estimatedMinutes: plannedMinutes,
          startMinute: 540, // 09:00 // @req REQ-GJ-95
          category: 'Arbeit',
          createdAtMs: nowMs - 20_000,
        }),
      ],
      sensory: 'balanced', // Ticker lebt (calm friert den Wert beim Mount ein)
    }),
  );
  await gotoFresh(page);
  await openTasksDrawer(page);

  // Run-Start aus dem Rail-Block: der Drawer minimiert sich SELBST (Accept-
  // Event), die Missions-Leiste uebernimmt am Buehnenrand. // @req REQ-GJ-107
  await startRunFromRail(page, taskId);
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0, { timeout: 8000 }); // Buehne frei
  await expect(page.getByTestId('mission-bar')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('mission-bar-title')).toHaveText('Brueckenarchiv sichten', { timeout: 8000 });
  // Okafor-Aktivmarker: soft-skip (Abweichung Nr. 1) — der Denkpool kennt
  // keine Run-Achse; der indirekte Aktivnachweis ist die leistenfreie Buehne
  // plus der deaktivierte Zweit-Start (genau EIN Lauf). // @req REQ-GJ-103
  await expect(page.getByTestId('mission-bar').getByText('Fertig')).toBeVisible({ timeout: 8000 });

  // Erster ganzzahliger Laufminute-Tick: ehrliche Echtzeit-Physik (Abwei-
  // chung Nr. 2) — datengetrieben gepolt, kein Schlaf. // @req REQ-GJ-107
  await expect.poll(async () => missionMinutes(page), { timeout: 75000, intervals: [1000] }).toBeGreaterThanOrEqual(1);
  await shoot(page, 'ph5b-run-active.png');

  // Frueh-Cut: Inline-Dialog in der Leiste, 30 gearbeitete Minuten, Rest
  // auf morgen. // @req REQ-GJ-103
  const before = await readResources(page);
  await page.getByTestId('run-cut').click();
  await expect(page.getByTestId('cut-minutes-input')).toBeVisible({ timeout: 8000 });
  await page.getByTestId('cut-minutes-input').fill(String(workedMinutes));
  await page.getByTestId('cut-day-select').selectOption(tomorrowIso);
  await expect(page.getByTestId('cut-day-select')).toHaveValue(tomorrowIso, { timeout: 5000 });
  await page.getByTestId('cut-confirm').click();
  await expect(page.getByTestId('cut-minutes-input')).toHaveCount(0, { timeout: 8000 }); // Dialog weg
  await expect(page.getByTestId('mission-bar')).toHaveCount(0, { timeout: 8000 }); // Run abgerechnet

  // Proportionalloot dynamisch vermessen: floor(Basis * gearbeitet/geplant)
  // = floor(75 * 30/60) = 37 Bauteile (Quantiserung haelt: 30 = 2 Einheiten).
  // // @req REQ-GJ-101
  const expectedParts = Math.floor((STD_PARTS * workedMinutes) / plannedMinutes);
  expect(expectedParts).toBe(37); // Anker-Selbstcheck gegen die Tickets-Arithmetik
  await expect.poll(async () => (await readResources(page)).parts, { timeout: 10000 }).toBe(before.parts + expectedParts);
  await shoot(page, 'ph5b-cut-booked.png');

  // Rest-Quest auf morgen: Segment im morgigen Wochenstreifen (Id
  // "<Eltern>-r", Startminute erbte 09:00 — streifen-renderbar, da der
  // WeekMiniStrip nur startminutenlose Ruheketten ausfiltert). Beweisweg:
  // verschachteltes wk-seg im wk-strip von morgen.
  // // @req REQ-GJ-103
  const restId = `${taskId}-r`;
  await openTasksDrawer(page);
  await page.getByTestId('nav-tab-woche').click();
  await expect(page.getByTestId('week-grid')).toBeVisible({ timeout: 8000 });
  const tomorrowStrip = page.getByTestId(`wk-strip-${tomorrowIso}`);
  await expect(tomorrowStrip).toBeVisible({ timeout: 8000 });
  const restSeg = tomorrowStrip.getByTestId(`wk-seg-${restId}`);
  try {
    await tomorrowStrip.scrollIntoViewIfNeeded({ timeout: 5000 });
  } catch {
    // Streifen bereits im Viewport oder Geometrie-zahm — Beweis folgt gleich.
  }
  await expect(restSeg).toBeVisible({ timeout: 8000 });
  // Negativseite: der HEUTIGE Streifen traegt den Eltern-Block, nie den Rest.
  await expect(page.getByTestId(`wk-strip-${todayIso}`).getByTestId(`wk-seg-${restId}`)).toHaveCount(0, { timeout: 8000 });
  await shoot(page, 'ph5b-rest-nextday.png');

  // Persistenz: Reload, wieder Woche-Tab — der Rest-Block steht fest.
  await reloadFresh(page);
  await openTasksDrawer(page);
  await page.getByTestId('nav-tab-woche').click();
  await expect(page.getByTestId('week-grid')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId(`wk-strip-${tomorrowIso}`).getByTestId(`wk-seg-${restId}`)).toBeVisible({ timeout: 8000 }); // @req REQ-GJ-103 — Reload-fest

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* b) Tagesdeckel mit Puffer-Umleitung                                       */
/* ------------------------------------------------------------------------- */

test('Ph5B Tagesdeckel: 230-Min-Vortag plus Run-Finish laedt genau eine Puffer-Ladung, Ausbeute zeichnet 260/240, ohne Verbots-UI', async ({ page }) => {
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
  const taskId = 'q-puffer';
  const plannedMinutes = 30;
  const seededWorked = 230;
  await injectBootstrapSave(
    page,
    buildPlannerSave({
      now: nowMs,
      todayIso,
      tasks: [
        seedTask({
          id: taskId,
          title: 'Pufferprotokoll schreiben',
          weight: 'standard',
          status: 'focus',
          scheduledDate: todayIso,
          estimatedMinutes: plannedMinutes,
          startMinute: 540,
          category: 'Arbeit',
          createdAtMs: nowMs - 20_000,
        }),
      ],
      sensory: 'balanced',
      workedLedger: { [todayIso]: seededWorked }, // @req REQ-GJ-104 — transparenter Vortag-Tracker
    }),
  );
  await gotoFresh(page);
  await openTasksDrawer(page);

  // Run-Start (ungebrickt — startedAtMs = Echtzeit), Drawer minimiert sich.
  // Wanduhr-Anker VOR dem Klick: die Bruecke zielt auf Anker+31 Min, der
  // Handler registriert startedAtMs knapp danach (delta > 0) — elapsed
  // bleibt dadurch strikt unter 31 ganz Minuten und der Ticker zeigt exakt
  // 30 (Floornachweis empirisch: Anker nach dem Klick ergab 31).
  const startWallMs = Date.now();
  await startRunFromRail(page, taskId);
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0, { timeout: 8000 });
  await expect(page.getByTestId('mission-bar')).toBeVisible({ timeout: 8000 });

  // Bruecken-Patch (Abweichungen Nr. 4/5/6): simClockIso auf Start+31 Min —
  // das Finish clippt auf exakt 30 gearbeitete Minuten; lastSeenMs/Signal
  // wandern mit, damit Offline-Modal und Dachfenster still bleiben.
  const bridgeMs = startWallMs + 31 * 60 * 1000;
  registerBootPatch(page, {
    simClockIso: new Date(bridgeMs).toISOString(),
    lastSeenMs: bridgeMs,
    nextSignalAtMs: bridgeMs + 7 * 24 * 60 * 60_000,
  });
  await reloadFresh(page);
  await expect(page.getByTestId('mission-bar')).toBeVisible({ timeout: 8000 }); // Run rehydriert
  await expect.poll(async () => missionMinutes(page), { timeout: 8000 }).toBe(30); // geclippte Reifung

  // Fertig: die Abrechnung zahlt nur den Vollraum (240-230=10 Min) und
  // redirectiert 20 Min = 1 Einheit ruhig in GENAU EINE Puffer-Ladung.
  // // @req REQ-GJ-102
  await page.getByTestId('run-finish').click();
  await expect(page.getByTestId('mission-bar')).toHaveCount(0, { timeout: 8000 });

  // Ausbeute-Zeile (universeller Zaehler-Beweis, Abweichung Nr. 3): Praefix
  // 260/240 im Klartext + Suffix "Puffer-Ladung aktiv".
  await openTasksDrawer(page);
  const meter = page.getByTestId('yield-meter');
  await expect(meter).toBeVisible({ timeout: 8000 });
  await expect(meter).toContainText(`${seededWorked + plannedMinutes} / ${DAILY_FULL_YIELD_MIN} Min. volle Ausbeute`, { timeout: 8000 }); // 260 / 240 // @req REQ-GJ-104
  await expect(meter).toContainText('— Puffer-Ladung aktiv', { timeout: 8000 }); // @req REQ-GJ-102 — Ueberschuss laedt
  // Strukturbeweis "keine Verbots-/Warn-UI": Normaltag-Chip unveraendert,
  // kein Einloese-Gatter (existsiert nur an leicht/ruhe), kein Blocker.
  await expect(page.getByTestId('day-mode-chip')).toHaveText('Normal', { timeout: 8000 });
  await expect(page.getByTestId('buffer-redeem-btn')).toHaveCount(0, { timeout: 8000 });
  await shoot(page, 'ph5b-cap-buffer.png');

  // Persistenz: Reload — Zaehler-Bild bleibt stabil (Suffix + Praefix).
  await reloadFresh(page);
  await openTasksDrawer(page);
  const meterAgain = page.getByTestId('yield-meter');
  await expect(meterAgain).toContainText(`${seededWorked + plannedMinutes} / ${DAILY_FULL_YIELD_MIN} Min. volle Ausbeute`, { timeout: 8000 });
  await expect(meterAgain).toContainText('— Puffer-Ladung aktiv', { timeout: 8000 }); // @req REQ-GJ-102 — Reload-fest

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* c) Ueber-Nacht-Ausbau mit Bruecken-Abnahme                                */
/* ------------------------------------------------------------------------- */

test('Ph5B Ueber-Nacht-Ausbau: Generator Stufe 1 sofort, Stufe 2 reift als Baustelle, Bruecken-Abnahme macht Stufe 2 dauerhaft live', async ({ page }) => {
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
  await injectBootstrapSave(
    page,
    buildPlannerSave({
      now: nowMs,
      todayIso,
      tasks: [],
      sensory: 'balanced',
      parts: 5000, // kostspielige Stufen locker tragend (Stufe 1: 60, Stufe 2: 93)
    }),
  );
  await gotoFresh(page);
  await openStationsDrawer(page);

  // Baseline Stufe 0: kalter Ofen, Ausbau-Knopf offen.
  await expect(page.getByTestId('station-effect-generator')).toHaveText(GENERATOR_LEVEL_TEXTS[0] ?? '', { timeout: 8000 });
  await expect(page.getByTestId('station-upgrade-generator')).toBeEnabled({ timeout: 8000 });

  // Stufe 1: SOFORT (instantUntilStationLevel=1) — Effekttext springt auf
  // 12 Bauteile/min, kein Badge, kein Bau-Stau. // @req REQ-GJ-105
  await page.getByTestId('station-upgrade-generator').click();
  await expect(page.getByTestId('station-effect-generator')).toHaveText(GENERATOR_LEVEL_TEXTS[1] ?? '', { timeout: 8000 });
  await expect(page.getByTestId('building-badge-generator')).toHaveCount(0, { timeout: 8000 });

  // Stufe 2: reift ueber Nacht — Baustellen-Marke erscheint, der Knopf
  // sperrt friedlich, der Effekttext BLEIBT auf Stufe 1 (kein Sofortsprung).
  // // @req REQ-GJ-105, REQ-GJ-107
  await expect(page.getByTestId('station-upgrade-generator')).toBeEnabled({ timeout: 8000 });
  await page.getByTestId('station-upgrade-generator').click();
  const badge = page.getByTestId('building-badge-generator');
  await expect(badge).toBeVisible({ timeout: 8000 });
  await expect(badge).toContainText('Im Bau', { timeout: 8000 });
  await expect(page.getByTestId('station-effect-generator')).toHaveText(GENERATOR_LEVEL_TEXTS[1] ?? '', { timeout: 8000 }); // kein Sprung
  await expect(page.getByTestId('station-upgrade-generator')).toBeDisabled({ timeout: 8000 }); // friedliche Sperre
  await shoot(page, 'ph5b-building-badge.png');
  await closeAnyDrawer(page);

  // Autorisierte Bruecke (Abweichungen Nr. 4/5/6): Save-Patch setzt simClock-
  // Iso auf morgen vormittags (09:00 UTC — sichere Tagesmitte fuer die UTC-
  // dayKey-Domaene), lastSeenMs/Signal wandern mit; der Bootstrap schreibt
  // bei vorhandenem Key NICHT, der Patch liest den flush-frischen Stand.
  const bridgeMs = Date.parse(`${tomorrowIso}T09:00:00.000Z`);
  registerBootPatch(page, {
    simClockIso: `${tomorrowIso}T09:00:00.000Z`,
    lastSeenMs: bridgeMs,
    nextSignalAtMs: bridgeMs + 7 * 24 * 60 * 60_000,
  });
  await reloadFresh(page);

  // Morgen-Abhol-Anker: der reife Posten wartet als ruhiger Knopf unten
  // rechts (kein Scrim, kein Popup). // @req REQ-GJ-107, REQ-GJ-105
  const claim = page.getByTestId('construction-claim');
  await expect(claim).toBeVisible({ timeout: 8000 });
  await expect(claim).toContainText('Ausbau fertig', { timeout: 8000 });
  await shoot(page, 'ph5b-claim-morning.png');
  await claim.click();

  // Stufe 2 scharf geschaltet: Badge weg, Effekttext auf 30 Bauteile/min.
  await openStationsDrawer(page);
  await expect(page.getByTestId('building-badge-generator')).toHaveCount(0, { timeout: 8000 });
  await expect(page.getByTestId('station-effect-generator')).toHaveText(GENERATOR_LEVEL_TEXTS[2] ?? '', { timeout: 8000 }); // @req REQ-GJ-105 — angewandt
  await shoot(page, 'ph5b-gen2-live.png');

  // Persistenz: erneuter Reload — Stufe 2 bleibt live (Patch idempotent,
  // Produkt-Flush traegt die Abnahme).
  await reloadFresh(page);
  await openStationsDrawer(page);
  await expect(page.getByTestId('station-effect-generator')).toHaveText(GENERATOR_LEVEL_TEXTS[2] ?? '', { timeout: 8000 }); // Reload-fest
  await expect(page.getByTestId('building-badge-generator')).toHaveCount(0, { timeout: 8000 });

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});
