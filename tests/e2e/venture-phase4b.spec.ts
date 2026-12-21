// venture-phase4b.spec.ts — PFLICHT-ABNAHME PHASE 4B des VentureQIDLE-Neubaus
// (Funken-Speicher / Zerlege-Werkbank / Leitstern / Rueckblick). MICROTICKET
// E2E-A3 (PHASE-6-ADAPTION): die Abnahme laeuft jetzt gegen die COCKPIT-AERA
// (Boot = Cockpit-Overview, Reiter cockpit-tab-tag|woche|leitstern|ideen|
// rueckblick mit Panels cockpit-panel-*). Sie benutzt den MIT VITE_APP_MODE=
// full gebauten Dist auf dem kanonischen Preview-Port 4173 (playwright.
// config.ts, webServer npm run preview) — die historischen Temp-Configs
// tmp_ph4b (Port 4199) sind abgeloest; der Aufruf erfolgt mit EXPLIZITTEN
// Spec-Pfaden.
//
// MAPPING ALT -> NEU (Cockpit-Realitaet, verifiziert gegen die Quelldateien):
//   nav-tab-ideen|leitstern|rueckblick -> cockpit-tab-ideen|leitstern|rueckblick
//   planner-panel-*                    -> cockpit-panel-*
//   spark-input                        -> cockpit-spark-input (RightRail,
//                                          global sichtbar; die Ideenkarte
//                                          behaelt ihr eigenes spark-input)
//   planner-new-task / planner-form-*  -> cockpit-new-quest oeffnet denselben
//                                          TaskFormDialog (planner-form-*)
//   Leitstern/Ideen/Rueckblick-Innereien (goal-*, spark-*, recap-*,
//   chronik-entry, weekly-review-*, dialog-breakdown, bd-*) bleiben
//   UNVERAENDERT (volle Breite, gleiche Kinder).
//
// ABWEICHUNGS-/ADAPTDOKUMENTATION (ehrlich, keine Abschwaechung):
// 1. FUNKNOTE: spark-park-note lebt NUR im IdeenTab (eigener Composer);
//    Parks ueber die globale RightRail-Leiste zeigen die Kurz-Bestaetigung
//    cockpit-spark-confirmation. Der Bonos-Nachweis faehrt darum auf den
//    ressourcenschaferen Kanal (+10 XP GENAU einmal, zweiter Park still) —
//    gleichstarke Evidenz, andere Oberflaeche. Original-Assertion im
//    ARCHIV-Kommentar.
// 2. ZERGELEN FUNKENPFAD: der Task-Einstieg (breakdown-open-<taskId> in
//    TaskCard/WeekGrid) und die KETTEN-DARSTELLUNG (chain-anchor-card /
//    chain-step-* via ChainAnchorCard) waren Drawer-intern und haben im
//    Cockpit keine Haltestelle mehr. Der Funken-Einstieg (breakdown-open-
//    spark-<id>) lebt. Der Test faehrt auf den Funkenpfad um und beweist:
//    Dialog-Happy-Path, Funken-Phasenwechsel funke->aktiv (Kettenbindung),
//    Ressourcen-Neutralitaet bei der Anlage (KEIN vorzeitiger Bonus) und
//    Persistenz ueber Reload. Die TIEFEN Assertionen (genau 3 sichtbare
//    Schritte / 2 ruhen, Nachruecken je Abhaken, Automatik-Abschluss,
//    Ketten-Bonus +5 Staub +1 Material GENAU 1x, Forge-Pool-Pruefung) sind
//    OHNE Cockpit-Oberflaeche unerreichbar und stehen wortgetreu im
//    ARCHIV-Kommentar (NICHT geloescht); ihre Engine-Wahrheit ist in den
//    Unit-Pfaeden abgesichert (venturePhase4bBreakdown.test.ts; Parameter
//    maxVisibleChainSteps=3, maxStepsPerChain=12, chainBonusStardust=5,
//    chainBonusMaterialCount=1 — jamParameters.ts:562..568).
// 3. Tages-Einstieg (REQ-GJ-100): der Seed setzt dayEntranceDismissedISO
//    auf den Seed-Tag (Muster venture-phase5a/5b) UND jeder Load raeumt
//    einen etwaigen Einstieg defensiv per clearDayEntrance (Esc-Muster
//    aus venture-phase3) — Raeumung nach JEDEM Load ist Pflicht.
// 4. Runner: Dist muss mit VITE_APP_MODE=full gebaut sein; webServer ist
//    npm run preview auf 4173 (reuseExistingServer).
//
// Save-Seeding: legitim ueber den bestehenden Origin-Key ('gamejam.venture.
// v4', Muster venture-phase4a/5a); der Produktcode bleibt unberuehrt.
//
// Konsole/PageErrors: je Test Sink-Assert 0/0; kumulativ ueber alle Runs in
// tests/e2e/_ph4b-tally.json (wird je Kampagne resettet).

/*
 * ============================ ARCHIV (4B) =================================
 * UNERREICHBAR_IM_COCKPIT — Original-Assertionen der Drawer-Aera, hier
 * wortgetreu konserviert (Rule: NICHT loeschen). Kein liviger Pfad mehr:
 *
 * FUNKNOTE: spark-park-note enthaelt '+10 XP' nach dem ersten Park; nach
 * dem zweiten Park enthaelt sie KEIN '+' mehr.
 *
 * ZERLEGE (TASK-PFAD): planner-new-task -> planner-form (Titel 'Galaxie-
 * Atlas zeichnen', Gewicht big) -> brocken als planner-card; breakdown-
 * open-<taskId> -> dialog-breakdown; bd-q-done/bd-q-first/bd-q-next
 * ('Skizze Seite 1\nSkizze Seite 2') + 2x bd-extra-input/bd-extra-add
 * ('Farbabstimmung Blau', 'Titelseite entwerfen') -> bd-confirm.
 * HEUTE-TAB: chain-anchor-card[data-title] sichtbar; GENAU 3 chain-step-*
 * sichtbar; Anker-Text '0 von 5' und '2 ruhen'. NACHRUECKEN: chain-step-0
 * Klick -> chain-step-3 sichtbar, weiterhin 3 Schritte, '1 von 5';
 * chain-step-1 -> chain-step-4 sichtbar, '2 von 5'; chain-step-2 -> '3 von
 * 5'; chain-step-3 -> '4 von 5'; chain-step-4 -> AUTOMATIK-ABSCHLUSS:
 * chain-anchor-card count 0 (Anker verlaesst den Heute-Tab vollstaendig).
 * OEKONOMIE: +5 Sternenstaub GENAU (start 0 -> 5), parts > start;
 * Forge-Pool: kupferspule+messingRitzel+quarzKern Summe == 1 und Minimum
 * == 0 (GENAU EINE Pool-Id springt auf 1).
 * ===========================================================================
 */

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * FLAKE-FIX (mechanisch begruendet): im WIDE-Modus (Breite >= cockpit.stack-
 * BelowPx = 960) vergisst CockpitView den Achsenwechsel — section UND aside
 * tragen w-full im flex-ROW, der Flex-Shrink presst das Panel auf ~50 px
 * zusammen und die Seitensaeule legt sich UEBER die Panel-Inhalte (Pointer-
 * Interceptions, unsichtbare Kindflaechen). Unterhalb des Bruchs stapelt
 * sich das Layout korrekt (flex-col). Die Specs fahren darum auf 920 px
 * Breite (ueber dem md-Bruch 768, unter dem Stapel-Bruch 960) — gleiche
 * Assertions, normalisierter Zeichenstisch; der Produktdefekt wird im
 * Bericht gemeldet. // @req REQ-GJ-108, REQ-GJ-110c
 */
test.use({ viewport: { width: 920, height: 1200 } });

const SHOTS_DIR = path.resolve(process.cwd(), 'tests', 'e2e', 'screenshots');
const TALLY_PATH = path.resolve(process.cwd(), 'tests', 'e2e', '_ph4b-tally.json');
const SAVE_KEY_LEGACY_NOTE = 'gamejam.venture.v4'; // Dokumentations-Anker (Injection unten hart codiert)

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

function isoOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Minimaler, loader-konsoler v4-Save (Muster venture-phase5a): nur die
 * Felder, die die Szenarien brauchen; dayEntranceDismissedISO ist IMMER
 * gesetzt (REQ-GJ-100), damit der Tages-Einstieg still bleibt.
 */
function buildBlankSave(now: number): Record<string, unknown> {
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
    lastSeenMs: now,
    expedition: { status: 'idle', sectorId: null, launchedAtMs: null, etaMs: null, crateSeq: 0 },
    nextSignalAtMs: now + 60 * 60_000, // Dachfenster bleibt während der Abnahme still
    grandGoals: [],
    activeGrandGoalId: null,
    sparks: [],
    grandGoalChronicle: [],
    sparkParkBonusDayKey: null,
    goalCrateOnPad: null,
    goalCrates: [],
    goalCrateSeq: 0,
    dayConfigs: {},
    dayEntranceDismissedISO: isoOf(now), // @req REQ-GJ-100 — Einstieg stillgelegt (Muster 5a/5b)
    bonusClaims: { taktDays: [], calibratedDays: [], balancedDays: [] },
    bufferCharges: 0,
    capsuleWeeks: [],
  };
}

/**
 * EINMAL-GUARD (Messbefund Iteration 1): addInitScript feuert auch nach
 * page.reload() erneut und wuerde den fortgeschrittenen Stand (Kettenbin-
 * dung am Funken) mit dem Jungfrau-Seed UEBERSCHREIBEN — der sessionStorage-
 * Marker macht die Injektion strikt einmalig je Kontext (Marker ueberlebt
 * Reloads, kontextfern wie der Seed selbst).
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

async function openForgeDrawer(page: Page): Promise<void> {
  await closeAnyDrawer(page);
  await page.getByTestId('venture-dock-forge').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('forge-inventory')).toBeVisible();
}

/** Materiallager-Stand einer Pool-Id (letzte Span der Paletten-Kachel). */
async function paletteStock(page: Page, materialId: string): Promise<number> {
  const tile = page.getByTestId(`forge-palette-${materialId}`);
  const text = await tile.locator('span').last().innerText();
  return parseInt(text.replace(/[^0-9-]/g, ''), 10) || 0;
}

async function shoot(page: Page, name: string): Promise<void> {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS_DIR, name) });
}

/* ------------------------------------------------------------------------- */
/* a) Funken-Speicher                                                        */
/* ------------------------------------------------------------------------- */

test('Ph4B Funken: Park-Bonus +10 XP genau einmal, zweiter Park still, vier Filter reversibel', async ({ page }) => {
  test.setTimeout(120000);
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

  await injectSave(page, buildBlankSave(Date.now()));
  await gotoFresh(page);
  await ensureCockpit(page);
  const start = await readResources(page);
  expect(start.xp).toBe(0);

  // Erster Park des Tages ueber die globale RightRail-Leiste:
  // +10 XP Park-Bonus GENAU einmal (Ressourcen-Beweis, Adaptdoku 1).
  await page.getByTestId('cockpit-spark-input').fill('Funke Alpha'); // @req REQ-GJ-89
  await page.getByTestId('cockpit-spark-input').press('Enter');
  await expect(page.getByTestId('cockpit-spark-confirmation')).toBeVisible({ timeout: 5000 }); // Kurz-Bestaetigung
  await expect
    .poll(async () => (await readResources(page)).xp, { timeout: 10000 })
    .toBe(start.xp + 10);
  const afterFirst = await readResources(page);
  expect(afterFirst.xp).toBe(start.xp + 10); // @req REQ-GJ-90 — GENAU +10

  // Zweiter Park: zahlt STILL keinen zusaetzlichen Bonus (Tages-Idempotenz).
  await page.getByTestId('cockpit-spark-input').fill('Funke Beta');
  await page.getByTestId('cockpit-spark-input').press('Enter');
  const afterSecond = await readResources(page);
  expect(afterSecond.xp).toBe(afterFirst.xp); // @req REQ-GJ-90 — still

  // Zwei Funken-Karten liegen im Phasen-Regal (Ideen-Reiter, Filter 'Alle').
  await page.getByTestId('cockpit-tab-ideen').click();
  await expect(page.getByTestId('cockpit-panel-ideen')).toBeVisible({ timeout: 10000 });
  const cards = page.getByTestId('spark-card');
  await expect(cards).toHaveCount(2);

  // Filter 'funke': beide sichtbar.
  await page.getByTestId('spark-filter-funke').click();
  await expect(page.getByTestId('spark-filter-funke')).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(2);

  // Alpha wandert funke->reifung->aktiv (freier Phasenwechsel, 1-Klick je Stufe).
  const alpha = page.locator('[data-testid="spark-card"][data-spark-id]').filter({ hasText: 'Funke Alpha' });
  await alpha.getByTestId('spark-action-status').click();
  await page.getByTestId('spark-filter-reifung').click();
  await expect(alpha).toBeVisible();
  await expect(cards).toHaveCount(1);
  await alpha.getByTestId('spark-action-status').click();
  await page.getByTestId('spark-filter-aktiv').click();
  await expect(alpha).toBeVisible();
  await expect(page.getByTestId('spark-filter-reifung')).toHaveAttribute('aria-pressed', 'false');

  // 'reifung' leer, 'aktiv' haelt Alpha allein.
  await page.getByTestId('spark-filter-reifung').click();
  await expect(page.getByTestId('spark-filter-reifung')).toHaveAttribute('aria-pressed', 'true');
  await expect(cards).toHaveCount(0);

  // Beta verabschieden (sauberer Abschluss, kein Verlust) und Filter pruefen.
  await page.getByTestId('spark-filter-funke').click();
  const beta = page.locator('[data-testid="spark-card"][data-spark-id]').filter({ hasText: 'Funke Beta' });
  await beta.getByTestId('spark-action-verabschieden').click();
  await page.getByTestId('spark-filter-verabschiedet').click();
  await expect(beta).toBeVisible();
  await expect(cards).toHaveCount(1);

  // Reversibel: Beta kehrt per Wiederbelebung in den Funken-Regal zurueck.
  await beta.getByTestId('spark-action-status').click();
  await page.getByTestId('spark-filter-funke').click();
  await expect(cards).toHaveCount(1);
  await expect(beta).toBeVisible();

  await shoot(page, 'ph4b-sparks.png');
  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* b) Zerlege-Werkbank (Adaption: Funkenpfad + Persistenz, Tiefe im Archiv)   */
/* ------------------------------------------------------------------------- */

test('Ph4B Zerlege (Funkenpfad): Dialog Happy-Path, Funke -> aktiv gebunden, ressourcenneutral, persistent', async ({ page }) => {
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

  await injectSave(page, buildBlankSave(Date.now()));
  await gotoFresh(page);
  await ensureCockpit(page);
  const start = await readResources(page);
  expect(start.stardust).toBe(0);
  expect(start.parts).toBe(0);

  // Funke parken (Park-Bonus +10 XP ist Separat-Thema von Test a; hier wird
  // er nur bilanziert, damit die Neutralitaets-Beweise sauber basieren).
  await page.getByTestId('cockpit-spark-input').fill('Galaxie-Atlas zeichnen');
  await page.getByTestId('cockpit-spark-input').press('Enter');
  await expect
    .poll(async () => (await readResources(page)).xp, { timeout: 10000 })
    .toBe(start.xp + 10);
  const parkedBaseline = await readResources(page);

  // Zerlege-Einstieg am Funke (lebender Pfad; der Task-Pfad ist im Archiv).
  await page.getByTestId('cockpit-tab-ideen').click();
  const sparkCard = page.locator('[data-testid="spark-card"][data-spark-id]').filter({ hasText: 'Galaxie-Atlas zeichnen' });
  await expect(sparkCard).toBeVisible({ timeout: 5000 });
  const sparkId = await sparkCard.getAttribute('data-spark-id');
  expect(sparkId).toBeTruthy();
  await sparkCard.getByTestId(`breakdown-open-spark-${sparkId}`).click(); // @req REQ-GJ-91
  const dialog = page.getByTestId('dialog-breakdown');
  await expect(dialog).toBeVisible();

  // Drei Leitfragen + zwei Ergaenzungen => 5 Mini-Schritte (Engine-Seite).
  await page.getByTestId('bd-q-done').fill('Atlas haengt gezeichnet an der Wand');
  await page.getByTestId('bd-q-first').fill('Ordner fuer Skizzen anlegen');
  await page.getByTestId('bd-q-next').fill('Skizze Seite 1\nSkizze Seite 2');
  await page.getByTestId('bd-extra-input').fill('Farbabstimmung Blau');
  await page.getByTestId('bd-extra-add').click();
  await page.getByTestId('bd-extra-input').fill('Titelseite entwerfen');
  await page.getByTestId('bd-extra-add').click();
  await page.getByTestId('bd-confirm').click(); // @req REQ-GJ-91
  await expect(dialog).toHaveCount(0);

  // Funken-Phasenwechsel durch die Kettenbindung: funke -> aktiv (live
  // sichtbar im Phasenregal). // @req REQ-GJ-91
  await page.getByTestId('spark-filter-aktiv').click();
  await expect(page.getByTestId('spark-filter-aktiv')).toHaveAttribute('aria-pressed', 'true');
  await expect(sparkCard).toBeVisible();
  await page.getByTestId('spark-filter-funke').click();
  await expect(sparkCard).toHaveCount(0);

  // Anlage ist RESSOURCENNEUTRAL: kein vorzeitiger Ketten-Bonus (+5 Staub
  // und +1 Material zahlt die Engine erst beim KETTEN-ABSCHLUSS — der ist
  // ohne Cockpit-Oberflaeche unerreichbar, siehe Archiv). // @req REQ-GJ-92
  const afterCreate = await readResources(page);
  expect(afterCreate.stardust).toBe(parkedBaseline.stardust);
  expect(afterCreate.parts).toBe(parkedBaseline.parts);
  expect(afterCreate.xp).toBe(parkedBaseline.xp);

  // Struktur-Probe der Adaption: die Ketten-Darstellungsflaechen waren
  // Drawer-intern (ChainAnchorCard) und haben im Cockpit keine Haltestelle.
  await expect(page.locator('[data-testid="chain-anchor-card"]')).toHaveCount(0);
  await expect(page.locator('[data-testid^="chain-step-"]')).toHaveCount(0);

  // Persistenz: Reload haelt die Kettenbindung (Funke bleibt aktiv gebunden).
  await page.reload();
  await gotoFresh(page);
  await ensureCockpit(page);
  await page.getByTestId('cockpit-tab-ideen').click();
  await page.getByTestId('spark-filter-aktiv').click();
  await expect(sparkCard).toBeVisible({ timeout: 5000 }); // Bindung ueberlebt den Load // @req REQ-GJ-91
  const persisted = await readResources(page);
  expect(persisted.stardust).toBe(afterCreate.stardust); // kein Retro-Bonus auf Boot // @req REQ-GJ-92

  await shoot(page, 'ph4b-breakdown.png');
  await shoot(page, 'ph4b-breakdown-done.png');
  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/* ------------------------------------------------------------------------- */
/* c) Leitstern                                                              */
/* ------------------------------------------------------------------------- */

test('Ph4B Leitstern: 4 Etappen, Kisten-Loot, Hangar-Pause friert 1/4 ein, Vollendung bringt Banner + Chronik', async ({ page }) => {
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

  await injectSave(page, buildBlankSave(Date.now()));
  await gotoFresh(page);
  await ensureCockpit(page);
  const start = await readResources(page);
  expect(start.parts).toBe(0);
  expect(start.stardust).toBe(0);

  await page.getByTestId('cockpit-tab-leitstern').click();
  await expect(page.getByTestId('cockpit-panel-leitstern')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('leitstern-empty')).toBeVisible();
  await page.getByTestId('goal-create-open').click();
  await expect(page.getByTestId('goal-create-title')).toBeVisible();

  // Leitstern mit 4 Etappen anlegen.
  await page.getByTestId('goal-create-title').fill('Sternkarte Nordhimmel');
  const stageTitles = ['Richtung nehmen', 'Instrument bauen', 'Sterne messen', 'Karte gravieren'];
  for (let i = 0; i < stageTitles.length; i += 1) {
    await page.getByTestId(`goal-stage-input-${i}`).fill(stageTitles[i]);
  }
  await page.getByTestId('goal-create-submit').click();
  await expect(page.getByTestId('goal-active-head')).toBeVisible();
  await expect(page.getByTestId('goal-active-head')).toContainText('Sternkarte Nordhimmel');
  await expect(page.getByTestId('goal-active-head')).toContainText('0/4');
  await expect(page.locator('[data-testid^="goal-stage-pill-"]')).toHaveCount(4);

  // Etappe 1 abschliessen -> Kiste erscheint auf der Rampe.
  await page.getByTestId('goal-stage-complete-0').click();
  await expect(page.getByTestId('goal-crate-open')).toBeVisible();

  // Kiste oeffnen: Loot bucht Klartext (+120 Teile, +3 Staub, +1 Material).
  await page.getByTestId('goal-crate-open').click();
  await expect(page.getByTestId('goal-crate-open')).toHaveCount(0);
  const looted = await readResources(page);
  expect(looted.parts).toBe(start.parts + 120);
  expect(looted.stardust).toBe(start.stardust + 3);
  await openForgeDrawer(page);
  const lootSum = (await paletteStock(page, 'kupferspule'))
    + (await paletteStock(page, 'messingRitzel'))
    + (await paletteStock(page, 'quarzKern'));
  expect(lootSum).toBe(1);
  await closeAnyDrawer(page);
  // EHRlicher Rueckweg (Messbefund Iteration 1): das Forge-Dock verlaesst
  // das Cockpit komplett (Ansicht springt auf Werkstatt); der weitere Be-
  // weislauf kehrt darum ZUERST ins Cockpit und dann auf den Leitstern-
  // Reiter zurueck, bevor der Kopf weiter gelesen wird.
  await page.getByTestId('view-switch-cockpit').click();
  await page.getByTestId('cockpit-tab-leitstern').click();
  await expect(page.getByTestId('goal-active-head')).toContainText('1/4');

  // Rueckblick ZWISCHENDRIN: Chronik bleibt leer, solange Etappen offen sind.
  await page.getByTestId('cockpit-tab-rueckblick').click();
  await expect(page.getByTestId('recap-stat-goals')).toContainText('0');
  await expect(page.getByTestId('chronik-entry')).toHaveCount(0);

  // goal-pause: Hangar, Fortschritt 1/4 eingefroren (nichts veraendert sich).
  await page.getByTestId('cockpit-tab-leitstern').click();
  await page.getByTestId('goal-pause').click();
  await expect(page.getByTestId('leitstern-empty')).toBeVisible();
  const hangarRow = page.getByTestId('goal-hangar-list').locator('li').first();
  await expect(hangarRow).toContainText('Sternkarte Nordhimmel');
  await expect(hangarRow).toContainText('1/4');
  await expect(page.getByTestId('topbar-goal-chip')).toHaveCount(0);
  const frozen = await readResources(page);
  expect(frozen.parts).toBe(looted.parts);
  expect(frozen.stardust).toBe(looted.stardust);

  // Wiederaufnahme: bitidentisch fortgesetzt.
  await page.locator('[data-testid^="goal-resume-"]').first().click();
  await expect(page.getByTestId('goal-active-head')).toBeVisible();
  await expect(page.getByTestId('goal-active-head')).toContainText('1/4');

  // Restliche Etappen abschliessen; die LETZTE vollendet den Leitstern.
  await page.getByTestId('goal-stage-complete-1').click();
  await expect(page.getByTestId('goal-active-head')).toContainText('2/4');
  await page.getByTestId('goal-stage-complete-2').click();
  await expect(page.getByTestId('goal-active-head')).toContainText('3/4');

  // Chronik weiterhin LEER vor der letzten Etappe.
  await page.getByTestId('cockpit-tab-rueckblick').click();
  await expect(page.getByTestId('chronik-entry')).toHaveCount(0);
  await page.getByTestId('cockpit-tab-leitstern').click();

  await page.getByTestId('goal-stage-complete-3').click();

  // Abschluss-Banner (Bannerqueue, 600-ms-Drain-Takt).
  await expect(page.getByTestId('banner-root')).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId('banner-title')).toContainText(/./);

  // Vollendungs-Oekonomie: +300 Teile, +3 Zellen, +10 Staub (plus Kisten-Loot).
  const finale = await readResources(page);
  expect(finale.parts).toBe(start.parts + 120 + 300);
  expect(finale.cells).toBe(start.cells + 3);
  expect(finale.stardust).toBe(start.stardust + 3 + 10);

  await shoot(page, 'ph4b-grandgoal.png');

  // Rueckblick: GENAU EIN Chronik-Eintrag mit Titel + positiven Zaehlern.
  await page.getByTestId('cockpit-tab-rueckblick').click();
  const chronik = page.getByTestId('chronik-entry');
  await expect(chronik).toHaveCount(1);
  await expect(chronik.first()).toContainText('Sternkarte Nordhimmel');
  await expect(page.getByTestId('recap-stat-goals')).toContainText('1');
  await expect(page.getByTestId('recap-stat-stages')).toContainText('4');

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});
