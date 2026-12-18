// venture-phase4b.spec.ts — PFLICHT-ABNAHME PHASE 4B des VentureQIDLE-Neubaus
// (Funken-Speicher / Zerlege-Werkbank / Leitstern / Rueckblick). Laeuft gegen
// einen mit VITE_APP_MODE=full gebauten Dist auf EIGENEM Port (Temp-Config
// tmp_ph4b.config.ts, Port 4199) — playwright.full.config.ts bleibt unberuehrt.
//
// Szenarien:
// a) Funken: 1-Zeilen-Park (+10 XP Park-Bonus GENAU einmal; zweiter Park
//    zahlt still keinen Bonus) + die vier Phasen-Filter funke/reifung/
//    aktiv/verabschiedet inkl. freier Reversibilitaet.
// b) Zerlege-Werkbank: grosser Brocken (3 Leitfragen + 2 Ergaenzungen) ->
//    5er-Kette; Heute-Tab zeigt GENAU 3 sichtbare Schritte (2 ruhen);
//    Nachruecken nach jedem Haeken; Automatik-Abschluss zahlt Ketten-Bonus
//    (+5 Sternenstaub, +1 Material) GENAU einmal.
// c) Leitstern: Anlage mit 4 Etappen, Etappe 1 + Kisten-Loot (+120 Teile,
//    +3 Staub, +1 Material), Pause in den Hangar (Fortschritt 1/4 eingefroren),
//    Wiederaufnahme, Vollendung aller Etappen -> Abschluss-Banner + append-only
//    Chronik-Eintrag (erst NACH der letzten Etappe).
//
// Konsole/PageErrors: je Test Sink-Assert 0/0; kumulativ ueber alle Runs in
// tests/e2e/_ph4b-tally.json (wird je Kampagne resettet).

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve(process.cwd(), 'tests', 'e2e', 'screenshots');
const TALLY_PATH = path.resolve(process.cwd(), 'tests', 'e2e', '_ph4b-tally.json');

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

/** Hausstil (Phase-1/2/3): offenen Drawer zuerst per Escape schliessen —
 *  sonst stapeln sich zwei Dialoge und getByTestId('venture-drawer')
 *  verstoesst gegen den Strict-Mode. */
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

  await gotoFresh(page);
  const start = await readResources(page);
  expect(start.xp).toBe(0);

  await openTasksDrawer(page);
  await page.getByTestId('nav-tab-ideen').click();

  // Erster Park des Tages: +10 XP Park-Bonus GENAU einmal.
  await page.getByTestId('spark-input').fill('Funke Alpha');
  await page.getByTestId('spark-input').press('Enter');
  await expect(page.getByTestId('spark-park-note')).toContainText('+10 XP');
  const afterFirst = await readResources(page);
  expect(afterFirst.xp).toBe(start.xp + 10);

  // Zweiter Park: zahlt STILL keinen zusaelich Bonus (Tages-Idempotenz).
  await page.getByTestId('spark-input').fill('Funke Beta');
  await page.getByTestId('spark-input').press('Enter');
  const afterSecond = await readResources(page);
  expect(afterSecond.xp).toBe(afterFirst.xp);
  await expect(page.getByTestId('spark-park-note')).not.toContainText('+');

  // Zwei Funken-Karten liegen im Phasen-Regal (beide 'funke').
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
/* b) Zerlege-Werkbank                                                       */
/* ------------------------------------------------------------------------- */

test('Ph4B Zerlege-Werkbank: 5er-Kette, genau 3 sichtbar, Nachruecken, Abschluss-Bonus +5 Staub +1 Material genau 1x', async ({ page }) => {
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

  await gotoFresh(page);
  const start = await readResources(page);
  expect(start.stardust).toBe(0);

  // Grosser Brocken im Heute-Fokus anlegen.
  await openTasksDrawer(page);
  await page.getByTestId('planner-new-task').click();
  await expect(page.getByTestId('planner-form')).toBeVisible();
  await page.getByTestId('planner-form-title').fill('Galaxie-Atlas zeichnen');
  await page.getByTestId('planner-form-weight-big').click();
  await page.getByTestId('planner-form-save').click();
  await expect(page.getByTestId('planner-form')).toHaveCount(0);
  const brocken = page.locator('[data-testid="planner-card"][data-title="Galaxie-Atlas zeichnen"]');
  await expect(brocken).toBeVisible();

  // Zerlege-Einstieg am Heute-Brocken.
  await brocken.locator('[data-testid^="breakdown-open-"]').click();
  const dialog = page.getByTestId('dialog-breakdown');
  await expect(dialog).toBeVisible();

  // Drei Leitfragen + zwei Ergaenzungen => 5 Mini-Schritte.
  await page.getByTestId('bd-q-done').fill('Atlas haengt gezeichnet an der Wand');
  await page.getByTestId('bd-q-first').fill('Ordner fuer Skizzen anlegen');
  await page.getByTestId('bd-q-next').fill('Skizze Seite 1\nSkizze Seite 2');
  await page.getByTestId('bd-extra-input').fill('Farbabstimmung Blau');
  await page.getByTestId('bd-extra-add').click();
  await page.getByTestId('bd-extra-input').fill('Titelseite entwerfen');
  await page.getByTestId('bd-extra-add').click();
  await page.getByTestId('bd-confirm').click();
  await expect(dialog).toHaveCount(0);

  // Heute-Tab: GENAU 3 chain-step-Elemente sichtbar, 2 ruhen, 0 von 5.
  const anchorCard = page.locator('[data-testid="chain-anchor-card"][data-title="Galaxie-Atlas zeichnen"]');
  await expect(anchorCard).toBeVisible();
  const steps = page.locator('[data-testid^="chain-step-"]');
  await expect(steps).toHaveCount(3);
  await expect(anchorCard).toContainText('0 von 5');
  await expect(anchorCard).toContainText('2 ruhen');

  await shoot(page, 'ph4b-breakdown.png');

  // Abhaken bis Schritt 4 nachrueckt: Fenster rutscht {0,1,2} -> {1,2,3}.
  await page.getByTestId('chain-step-0').click();
  await expect(page.getByTestId('chain-step-3')).toBeVisible();
  await expect(steps).toHaveCount(3);
  await expect(anchorCard).toContainText('1 von 5');

  // Weiter bis Schritt 5 sichtbar wird ...
  await page.getByTestId('chain-step-1').click();
  await expect(page.getByTestId('chain-step-4')).toBeVisible();
  await expect(anchorCard).toContainText('2 von 5');

  // ... und die letzten drei Schritte ziehen die Kette durch.
  await page.getByTestId('chain-step-2').click();
  await expect(anchorCard).toContainText('3 von 5');
  await page.getByTestId('chain-step-3').click();
  await expect(anchorCard).toContainText('4 von 5');
  await page.getByTestId('chain-step-4').click();

  // Automatik-Abschluss: Anker-Karte verlaesst den Heute-Tab vollstaendig.
  await expect(page.locator('[data-testid="chain-anchor-card"]')).toHaveCount(0);

  // Ketten-Bonus GENAU 1x: +5 Sternenstaub exakt (kein Doppel-Pfad).
  const done = await readResources(page);
  expect(done.stardust).toBe(start.stardust + 5);
  expect(done.parts).toBeGreaterThan(start.parts);

  // +1 Material aus dem Etappen-Pool: genau eine Pool-Id springt auf 1.
  await openForgeDrawer(page);
  const copper = await paletteStock(page, 'kupferspule');
  const brass = await paletteStock(page, 'messingRitzel');
  const quartz = await paletteStock(page, 'quarzKern');
  expect(copper + brass + quartz).toBe(1);
  expect(Math.min(copper, brass, quartz)).toBe(0);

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

  await gotoFresh(page);
  const start = await readResources(page);
  expect(start.parts).toBe(0);
  expect(start.stardust).toBe(0);

  await openTasksDrawer(page);
  await page.getByTestId('nav-tab-leitstern').click();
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
  await openTasksDrawer(page);
  await page.getByTestId('nav-tab-leitstern').click();
  await expect(page.getByTestId('goal-active-head')).toContainText('1/4');

  // Rueckblick ZWISCHENDRIN: Chronik bleibt leer, solange Etappen offen sind.
  await page.getByTestId('nav-tab-rueckblick').click();
  await expect(page.getByTestId('recap-stat-goals')).toContainText('0');
  await expect(page.getByTestId('chronik-entry')).toHaveCount(0);

  // goal-pause: Hangar, Fortschritt 1/4 eingefroren (nichts veraendert sich).
  await page.getByTestId('nav-tab-leitstern').click();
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
  await page.getByTestId('nav-tab-rueckblick').click();
  await expect(page.getByTestId('chronik-entry')).toHaveCount(0);
  await page.getByTestId('nav-tab-leitstern').click();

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
  await page.getByTestId('nav-tab-rueckblick').click();
  const chronik = page.getByTestId('chronik-entry');
  await expect(chronik).toHaveCount(1);
  await expect(chronik.first()).toContainText('Sternkarte Nordhimmel');
  await expect(page.getByTestId('recap-stat-goals')).toContainText('1');
  await expect(page.getByTestId('recap-stat-stages')).toContainText('4');

  bumpTally(cErr, pErr);
  expect(sink, sink.join(' | ')).toHaveLength(0);
});
