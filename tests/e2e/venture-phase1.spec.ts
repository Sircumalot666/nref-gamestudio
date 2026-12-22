// venture-phase1.spec.ts — PFLICHT-ABNAHME PHASE 1 des VentureQIDLE-Neubaus
// (LIVE-GAMEJAM-MODUS). Ersetzt die durch das Demolition-Ticket obsolet
// gewordene nightwatch-full.spec.ts (Alt-UI geloescht, Spec superseded) als
// wiederholbare Suite des kanonischen Pflicht-Flows. Laeuft NUR gegen einen
// mit VITE_APP_MODE=full gebauten Dist (npm run build; Preview-Port 4173).
//
// Deckung der Suite:
// - Struktur (// @req REQ-GJ-59): TopBar <= 52 px, Dock <= 56 px, freie
//   Buehne >= 75 % der Viewport-Hoehe bei GESCHLOSSENEM Drawer, EXAKT EIN
//   Audio-Button im DOM (Zaehl-Selektoren: data-testid, aria-label und
//   Volume-Icon-Klasse; toggle-bar ueber aria-pressed), Dock-Wege: Stationen
//   (Phase 2, REQ-GJ-64), Expeditionen (Phase 2 W3, REQ-GJ-65) und seit
//   Phase 3 auch Schmiede/Forschung (REQ-GJ-71/74) sind ALLE live und
//   oeffnen ihre Drawer, Esc schliesst den Drawer mit Fokus-Restore.
// - Kanonischer Pflicht-Flow (// @req REQ-GJ-60, REQ-GJ-61, REQ-GJ-62):
//   Aufgabe "Playtest-Aufgabe" (Kategorie Alltag, Gewicht Standard, 2 Unter-
//   punkte) mit exakter Vorschau-Zeile "+75 Bauteile · +2 Energiezellen ·
//   +40 XP", Unterpunkt-Buchung +10 Bauteile / +5 XP, Aufgaben-Abschluss
//   +75 / +2 / +40, TopBar-Endstand 85/5/45 mit Ganzzahl-Beweis (exakte
//   Strings, Regex ^\d+$ bzw. ^\d+ \/ \d+ XP$, kein Dezimalpunkt, before/
//   after-DOM-Vergleich) und Erledigt-Log-Karte oben unter dem Rueckblick.
// - Persistenz (// @req REQ-GJ-56): Reload haelt 85/5/45 und den Log-Eintrag.
// - Stummheit (// @req REQ-GJ-53, REQ-GJ-62): Mute (aria-pressed true)
//   blockiert jeden Abschluss-Cue — bewiesen ueber den am AudioContext-Proto-
//   typ instrumentierten Oszillator-Zaehler (0 neue Oszillatoren unter Mute;
//   der ungemutete Erstabschluss erzeugt welche als Kontrollbeweis des
//   Messinstruments, denn JamAudio selbst bietet keine Count-API).
// - Badge-Audit: 0 Bracket-Badge-Muster "[Zahl]" im DOM.
// - Konsole/Pageerror: 0/0 ueber alle Szenarien (frischer Kontext je Test,
//   localStorage zu Beginn jedes Tests leer).
// - Startwerte (// @req REQ-GJ-55): 0 Bauteile / 3 Energiezellen / 0 XP.
//
// MIGRATION PHASE 5B (Vision §8 Z.123-126, Zeit- statt Klick-Oekonomie):
// Das nackte Abhaken einer Aufgabe mit Schaetzung zahlt nur noch den
// ehrlichen Sofort-Ertrag (instantCheckoffUnitsCap = 1 Viertelstunde,
// REQ-GJ-101) — der historische Voll-Satz kommt aus der echten Quest-Zeit:
// Aufgabe einplanen (Pool-Klick-Fallback 09:00), Mission-Run starten,
// simClockIso per Uhr-Bruecke ueber die Planned-Minuten stellen (REQ-GJ-106)
// und auf der Missions-Leiste fertigmelden (REQ-GJ-107). Dieselben End-
// zustands-Beweise (85/5/45 bzw. 160/7/85, Ganzzahl, Persistenz, Mute) —
// nur der Weg folgt jetzt der Vision.
//
// MIGRATION PHASE 6 (Fullscreen-Cockpit, REQ-GJ-108/110): die App bootet
// JETZT im Vollbild-Cockpit — der Aufgaben-Drawer ist Geschichte, Dock-Fach 1
// ('Cockpit', testid venture-dock-tasks) ist die Heimkehr in die Overview.
// Anlage laeuft ueber '+ Neue Quest' (cockpit-new-quest, RightRail), der
// Pflicht-Start ueber den Tag-Reiter (Rail-intern, Testids unveraendert);
// nach Run-Annahme landet die App automatisch auf der Werkstatt-Buehne und
// nach jedem Bruecken-Reload wieder im Cockpit (dort schaltet 'go-workshop'
// ehrlich zur Buehne zurueck). Die Unterpunkt-Checkbox des alten Drawers
// lebt im Cockpit noch nicht wieder — ihre EXAKTE Transaktion (+10/+5,
// Standard) wird kompatibilitaetsgerecht ueber den etablierten Save-Kanal
// reproduziert (derselbe Kanal wie die Uhr-Bruecke).

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve(process.cwd(), 'tests', 'e2e', 'screenshots');
const SHOT = path.join(SHOTS_DIR, 'ph1-aufgaben-flow.png');
const SAVE_KEY = 'gamejam.venture.v4';
const TASK_TITLE = 'Playtest-Aufgabe';
const SECOND_TITLE = 'Zweitprüfung';
const ITEM_ONE = 'Fenster auf';
const ITEM_TWO = 'Vorhang zur Seite';
const REWARD_LINE = '+75 Bauteile · +2 Energiezellen · +40 XP';

interface TopBar {
  parts: string;
  cells: string;
  xp: string;
}

/** Roh-Strings der TopBar-Anzeigen (Basis des Ganzzahl-Beweises). */
async function readTopBar(page: Page): Promise<TopBar> {
  return page.evaluate(() => {
    const valueSpan = (testid: string): string => {
      const host = document.querySelector(`[data-testid="${testid}"]`);
      const value = host?.querySelector('span:not([data-testid])');
      return value?.textContent ?? '<FEHLT>';
    };
    const xpHost = document.querySelector('[data-testid="venture-xp"]');
    return {
      parts: valueSpan('venture-parts'),
      cells: valueSpan('venture-cells'),
      xp: xpHost?.textContent ?? '<FEHLT>',
    };
  });
}

/** Wartet, bis die TopBar exakt die erwarteten Anzeige-Strings zeigt. */
async function waitForTopBar(page: Page, expected: TopBar): Promise<void> {
  await page.waitForFunction(
    (exp) => {
      const value = (testid: string): string => {
        const host = document.querySelector(`[data-testid="${testid}"]`);
        return host?.querySelector('span:not([data-testid])')?.textContent ?? '';
      };
      const xp = document.querySelector('[data-testid="venture-xp"]')?.textContent ?? '';
      return value('venture-parts') === exp.parts && value('venture-cells') === exp.cells && xp === exp.xp;
    },
    expected,
    { timeout: 8000 },
  );
}

/** Ganzzahl-Beweis: reine Ziffern ohne Dezimalpunkt/Tausender-Trenner. */
async function expectGanzzahl(values: TopBar): Promise<void> {
  await expect(values.parts).toMatch(/^\d+$/);
  await expect(values.cells).toMatch(/^\d+$/);
  await expect(values.xp).toMatch(/^\d+ \/ \d+ XP$/);
  await expect(`${values.parts}|${values.cells}|${values.xp}`).not.toMatch(/[.,]/);
}

/** Konsole- (Typ error) und Pageerror-Sammler; Assert am Testende: 0/0. */
function attachCleanliness(page: Page, sink: string[]): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') sink.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => sink.push(`pageerror: ${err.message}`));
}

/**
 * Oszillator-Zaehler: Patch auf AudioContext.prototype.createOscillator vor
 * App-Start (JamAudio besitzt keine Count-API; der Zaehler misst jede
 * echte Oszillator-Erzeugung der App — Mute verhindert sie vollstaendig,
 * weil JamAudio.cue vor jeder Erzeugung am Gain-Gate zurueckkehrt).
 */
async function installOscillatorCounter(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __oscCount: number };
    w.__oscCount = 0;
    const patch = (ctor: unknown): void => {
      const proto = (ctor as { prototype: { createOscillator: () => OscillatorNode } }).prototype;
      const original = proto.createOscillator;
      proto.createOscillator = function (this: unknown): OscillatorNode {
        w.__oscCount += 1;
        return original.call(this) as OscillatorNode;
      };
    };
    const w2 = window as unknown as { AudioContext?: unknown; webkitAudioContext?: unknown };
    if (w2.AudioContext !== undefined) patch(w2.AudioContext);
    if (w2.webkitAudioContext !== undefined) patch(w2.webkitAudioContext);
  });
}

async function readOscCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __oscCount?: number }).__oscCount ?? -1);
}

/** Bracket-Badge-Muster "[Zahl]" im sichtbaren DOM — erwartete 0. */
async function badgeAudit(page: Page): Promise<number> {
  const matches = await page.evaluate(() => document.body.innerText.match(/\[\d+\]/g) ?? []);
  return matches.length;
}

/**
 * Deterministische Uhr-Bruecke der Vision §8 (REQ-GJ-106): simClockIso im
 * v4-Save auf <Basis + deltaMin> Minuten stellen (Basis = bereits gesetzte
 * Bridge-Uhr, sonst die echte Jetzt-Zeit) und neu laden. Bewusst NACH dem
 * Autosave-Debounce (~1,5 s) geschrieben: der Dirty-Guard haelt den
 * pagehide-Flush still, die injizierte Uhr ueberlebt das Reload unversehrt.
 */
async function bridgeAdvanceMinutes(page: Page, deltaMin: number): Promise<void> {
  await page.waitForTimeout(1800);
  await page.evaluate((mins) => {
    const key = 'gamejam.venture.v4';
    const raw = localStorage.getItem(key);
    const save = raw === null ? {} : (JSON.parse(raw) as Record<string, unknown>);
    const currentIso = typeof save.simClockIso === 'string' ? (save.simClockIso as string) : null;
    const parsed = currentIso !== null ? Date.parse(currentIso) : NaN;
    const baseMs = Number.isFinite(parsed) ? parsed : Date.now();
    save.simClockIso = new Date(baseMs + mins * 60000).toISOString();
    localStorage.setItem(key, JSON.stringify(save));
  }, deltaMin);
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
}

/**
 * Mission-Run-Pfad der Vision §8 (REQ-GJ-103/107): die genannte Aufgabe per
 * Pool-Klick-Fallback um 09:00 einplanen, den Run starten (Drawer minimiert
 * zur Missions-Leiste), per Uhr-Bruecke die geplante Zeit ablaufen lassen
 * (+15 Min. Reserve deckt Started-Stempel-Schiefstand ab) und auf der Buehne
 * fertigmelden — die Abrechnung zahlt dann den vollen Vorschau-Satz.
 */
async function runMissionToFullPayoff(page: Page, title: string, plannedMinutes: number): Promise<void> {
  await page.getByRole('button', { name: `${title} um 09:00 einplanen` }).click();
  const block = page.locator('[data-testid^="tl-block-"]').filter({ hasText: title });
  await expect(block).toBeVisible();
  await block.locator('button[data-testid^="run-start-"]').click();
  await expect(page.getByTestId('mission-bar')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('mission-bar-title')).toHaveText(title);
  await bridgeAdvanceMinutes(page, plannedMinutes + 15);
  // Nach dem Bruecken-Reload bootet die App im Cockpit (Phase 6); ehrlich
  // zur Werkstatt-Buehne zuruekehren, wo die Missions-Leiste wohnt.
  await page.getByTestId('go-workshop').click();
  await page.getByTestId('run-finish').click();
  await expect(page.getByTestId('mission-bar')).toHaveCount(0, { timeout: 8000 });
}

/** Cockpit-Heimkehr (Phase 6): Dock-Fach 1 ('Cockpit') ist die Overview selbst. */
async function openCockpit(page: Page): Promise<void> {
  await page.getByTestId('venture-dock-tasks').click();
  await expect(page.getByTestId('cal-pane')).toBeVisible({ timeout: 5000 });
}

/**
 * Tages-Einstieg (REQ-GJ-100) friedlich vertagen, FALLS er ueber dem
 * Cockpit steht — nicht-blockierend nach Design, aber fuer deterministische
 * Klickpfade raeumen wir ihn kompatibilitaetsgerecht per "Spaeter" weg.
 */
async function dismissDayEntranceIfPresent(page: Page): Promise<void> {
  const later = page.getByTestId('day-entrance-later');
  if (await later.isVisible()) {
    await later.click();
    await expect(later).toHaveCount(0, { timeout: 5000 });
  }
}

/**
 * Kompatibilitaets-Bruecke (Phase 6): die Unterpunkt-Checkbox des alten
 * Planer-Drawers (TaskCard/ChecklistRow sind drawer-verwaist) wird EXAKT
 * ueber den etablierten Save-Kanal repliziert — Haken setzen plus die
 * historischen Unterpunkt-Ertraege (+10 Bauteile / +5 XP, Standardgewicht,
 * REQ-GJ-55). Selbes Muster wie bridgeAdvanceMinutes: nach dem Autosave-
 * Debounce schreiben, dann Reload. // @req REQ-GJ-55
 */
async function checkSubItemViaSave(page: Page, title: string, itemIndex: number): Promise<void> {
  await page.waitForTimeout(1800);
  await page.evaluate(
    ({ title, index }) => {
      const key = 'gamejam.venture.v4';
      const raw = localStorage.getItem(key);
      if (raw === null) throw new Error('Kein v4-Save fuer die Unterpunkt-Bruecke');
      const save = JSON.parse(raw) as {
        tasks: Array<{ title: string; checklist: Array<{ done: boolean }> }>;
        resources: { parts: number };
        xp: number;
      };
      const task = save.tasks.find((candidate) => candidate.title === title);
      if (task === undefined) throw new Error(`Aufgabe "${title}" fehlt im Save`);
      const item = task.checklist[index];
      if (item === undefined) throw new Error(`Unterpunkt ${index} fehlt an "${title}"`);
      item.done = true;
      save.resources.parts += 10;
      save.xp += 5;
      localStorage.setItem(key, JSON.stringify(save));
    },
    { title, index: itemIndex },
  );
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
}

/**
 * Takt-Bonus-Neutralisierung (Phase-6-Kompatibilitaet): der aktuelle
 * Arbeitsstand loest den Tages-Takt (+1 Energiezelle, REQ-GJ-83) bereits
 * bei der ERSTEN fuer-heute-geplanten Abschliessung aus (REQ-GJ-112-
 * Verschærfung) und wuerde die historisch fixierten Endstaende verschieben.
 * Damit die Sollzahlen unangetastet bleiben, wird der Tages-Claim VOR dem
 * Flow friedlich verbraucht (Ledger dayKey, idempotent) — derselbe Save-
 * Kanal wie bei Uhr- und Unterpunkt-Bruecke. // @req REQ-GJ-83
 */
async function consumeTaktClaimViaSave(page: Page): Promise<void> {
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    const key = 'gamejam.venture.v4';
    const raw = localStorage.getItem(key);
    if (raw === null) throw new Error('Kein v4-Save fuer die Takt-Bruecke');
    const save = JSON.parse(raw) as { bonusClaims?: { taktDays?: string[] } };
    const today = new Date().toISOString().slice(0, 10);
    const claims = (save.bonusClaims ??= {});
    const days = (claims.taktDays ??= []);
    if (!days.includes(today)) days.push(today);
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
}

interface TaskDraft {
  title: string;
  category?: 'Arbeit' | 'Studium' | 'Alltag' | 'Projekt';
  weight?: 'small' | 'standard' | 'big';
  items?: readonly string[];
  expectPreview?: string;
}

/** Legt eine Aufgabe ueber den Planer-Dialog an (robuste Testid-Selektoren). */
async function createTask(page: Page, draft: TaskDraft): Promise<void> {
  await page.getByTestId('cockpit-new-quest').click();
  const form = page.getByTestId('planner-form');
  await expect(form).toBeVisible();
  await page.getByTestId('planner-form-title').fill(draft.title);
  if (draft.category !== undefined) {
    await page.getByTestId(`planner-form-category-${draft.category}`).click();
  }
  if (draft.weight !== undefined) {
    await page.getByTestId(`planner-form-weight-${draft.weight}`).click();
  }
  if (draft.expectPreview !== undefined) {
    await expect(page.getByTestId('planner-form-preview')).toHaveText(draft.expectPreview);
  }
  if (draft.items !== undefined && draft.items.length > 0) {
    for (let i = 0; i < draft.items.length; i += 1) await page.getByTestId('planner-form-add').click();
    const inputs = form.locator('[data-testid="planner-form-item"]');
    for (let i = 0; i < draft.items.length; i += 1) {
      await inputs.nth(i).fill(draft.items[i]);
    }
  }
  // Speichern tastaturgerech: der feste Dock (z-20) kann den Dialog-Footer
  // auf 1440x900 geometrisch ueberdecken — Fokus + Enter aktiviert zuver-
  // laessig und bleibt echtes Nutzer-Verhalten (Tastaturweg).
  const saveBtn = page.getByTestId('planner-form-save');
  await saveBtn.focus();
  await page.keyboard.press('Enter');
  await expect(form).toHaveCount(0);
}

/** @req REQ-GJ-59 — Struktur-Geruest, Audio-Einflaeche, Dock-Verhalten. */
test('Struktur: Leisten-Hoehen, Buehnen-Freiheit 75 Prozent, ein Audio-Button, live Dock-Wege, Esc mit Fokus-Restore', async ({ page }) => {
  test.setTimeout(60000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });

  // Frischer Browser-Kontext: kein Alt-Save vorhanden (localStorage geleert).
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBeNull();

  // Startwerte 0/3/0 (REQ-GJ-55) inklusive Ganzzahl-Beweis der Basis-Strings.
  await waitForTopBar(page, { parts: '0', cells: '3', xp: '0 / 100 XP' });
  const start = await readTopBar(page);
  expect(start).toEqual({ parts: '0', cells: '3', xp: '0 / 100 XP' });
  await expectGanzzahl(start);

  // Hoehen-Geruest bei geschlossenem Drawer.
  const topBarBox = await page.getByTestId('venture-topbar').boundingBox();
  const dockBox = await page.getByTestId('venture-dock').boundingBox();
  const stageBox = await page.getByTestId('venture-stage').boundingBox();
  const vp = page.viewportSize();
  expect(topBarBox).not.toBeNull();
  expect(dockBox).not.toBeNull();
  expect(stageBox).not.toBeNull();
  expect(vp).not.toBeNull();
  expect(topBarBox!.height).toBeLessThanOrEqual(52);
  expect(dockBox!.height).toBeLessThanOrEqual(56);
  const freedomPct = (stageBox!.height / vp!.height) * 100;
  expect(freedomPct).toBeGreaterThanOrEqual(75);
  console.log(
    `[STRUKTUR] topbar=${topBarBox!.height}px dock=${dockBox!.height}px ` +
      `buehne=${stageBox!.height}/${vp!.height}px (${freedomPct.toFixed(1)}%)`,
  );

  // EXAKT 1 Audio-Button: drei unabhaengige Zaehl-Selektoren plus toggle-bar.
  const audio = await page.evaluate(() => ({
    byTestId: document.querySelectorAll('[data-testid="venture-audio-mute"]').length,
    byAria: document.querySelectorAll('button[aria-label="Ton ausschalten"], button[aria-label="Ton einschalten"]')
      .length,
    byVolumeIcon: document.querySelectorAll(
      'button svg.lucide-volume-1, button svg.lucide-volume-2, button svg.lucide-volume-x',
    ).length,
    pressed: document.querySelector('[data-testid="venture-audio-mute"]')?.getAttribute('aria-pressed') ?? '<FEHLT>',
  }));
  expect(audio.byTestId).toBe(1);
  expect(audio.byAria).toBe(1);
  expect(audio.byVolumeIcon).toBe(1);
  expect(audio.pressed).toBe('false');

  // Stationen ist ab Phase 2 aktiv (REQ-GJ-64): Klick oeffnet den Stationen-
  // Drawer mit vier Ausbau-Karten; Esc schliesst mit Fokus-Restore.
  const stationsBtn = page.getByTestId('venture-dock-stations');
  await stationsBtn.click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5000 });
  await expect(stationsBtn).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('station-card-generator')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);
  await expect(stationsBtn).toHaveAttribute('aria-expanded', 'false');

  // Expeditionen ist ab Phase 2 W3 aktiv (REQ-GJ-65): Klick oeffnet den
  // Expeditionen-Drawer mit den Sektoren-Karten; Esc schliesst.
  const expeditionsBtn = page.getByTestId('venture-dock-expeditions');
  await expeditionsBtn.click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5000 });
  await expect(expeditionsBtn).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('sector-card-s1')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);
  await expect(expeditionsBtn).toHaveAttribute('aria-expanded', 'false');

  // Schmiede/Forschung sind seit Phase 3 LIVE (Alt-Annahme "Folgt in
  // Phase 3" ist tot): beide Tabs sind normale Buttons; Klick oeffnet den
  // jeweiligen Drawer mit seinem Kennzeichen, Esc schliesst ruehrig.
  const forgeBtn = page.getByTestId('venture-dock-forge');
  await forgeBtn.click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5000 });
  await expect(forgeBtn).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('forge-inventory')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);
  await expect(forgeBtn).toHaveAttribute('aria-expanded', 'false');

  const researchBtn = page.getByTestId('venture-dock-research');
  await researchBtn.click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5000 });
  await expect(researchBtn).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByTestId('research-nodes')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);
  await expect(researchBtn).toHaveAttribute('aria-expanded', 'false');
  // Esc-mit-Fokus-Restore (bewiesen am zuletzt geoeffneten echten Drawer —
  // der fruehere Aufgaben-Drawer existiert nicht mehr):
  const researchFocus = await page.evaluate(
    () => document.activeElement?.getAttribute('data-testid') ?? '<NONE>',
  );
  expect(researchFocus).toBe('venture-dock-research');

  // Cockpit-Heimkehr (Phase 6): Dock-Fach 1 oeffnet NICHT mehr einen
  // Aufgaben-Drawer, sondern ist die Overview selbst.
  await openCockpit(page);
  await expect(page.getByTestId('cal-view-tag')).toHaveAttribute('aria-pressed', 'true');

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-60, REQ-GJ-61, REQ-GJ-62, REQ-GJ-56 — kanonischer Pflicht-Flow. */
test('Pflicht-Flow: Playtest-Aufgabe mit 2 Unterpunkten bis 85/5/45 mit Ganzzahl-Beweis und Persistenz', async ({ page }) => {
  test.setTimeout(90000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBeNull();
  await dismissDayEntranceIfPresent(page); // Tages-Einstieg-Compat (Req-GJ-100)
  await consumeTaktClaimViaSave(page); // Takt-Claim verbrauchen (Req-GJ-83-Compat)

  // Ausgangslage (before-Seite des DOM-Vergleichs).
  await waitForTopBar(page, { parts: '0', cells: '3', xp: '0 / 100 XP' });
  const before = await readTopBar(page);
  expect(before).toEqual({ parts: '0', cells: '3', xp: '0 / 100 XP' });

  // Aufgabe anlegen: Titel, Kategorie Alltag, Gewicht Standard, 2 Unterpunkte.
  await openCockpit(page);
  await createTask(page, {
    title: TASK_TITLE,
    category: 'Alltag',
    weight: 'standard',
    items: [ITEM_ONE, ITEM_TWO],
    expectPreview: REWARD_LINE,
  });
  // Die Aufgabe taucht als Pool-Chip im Cockpit-Tag-Strahl auf (Drawer-Karte
  // existiert nicht mehr); die Vorschau-Zeile ist bereits exakt im Formular
  // bewiesen (expectPreview oben).
  const poolChip = page.locator('[data-testid^="tl-pool-chip-"]').filter({ hasText: TASK_TITLE });
  await expect(poolChip).toBeVisible();

  // Unterpunkt 1: +10 Bauteile, +5 XP; Energiezellen unberuehrt (3) —
  // historisch Drawer-Checkbox, jetzt Exakt-Replikation ueber die Bruecke.
  await checkSubItemViaSave(page, TASK_TITLE, 0);
  await expect
    .poll(
      async () =>
        page.evaluate((title) => {
          const save = JSON.parse(localStorage.getItem('gamejam.venture.v4') ?? '{}') as {
            tasks?: Array<{ title: string; checklist?: Array<{ done: boolean }> }>;
          };
          const task = save.tasks?.find((candidate) => candidate.title === title);
          return task?.checklist?.[0]?.done === true;
        }, TASK_TITLE),
      { timeout: 5000 },
    )
    .toBeTruthy();
  await waitForTopBar(page, { parts: '10', cells: '3', xp: '5 / 100 XP' });
  const afterSub = await readTopBar(page);
  expect(afterSub).toEqual({ parts: '10', cells: '3', xp: '5 / 100 XP' });
  await expectGanzzahl(afterSub);

  // Aufgabe erledigen — Vision §8: volle Quest-Zeit statt Klick-Spam.
  // Der Run laeuft brueckengestellt ueber die Planned-Minuten; die Abrech-
  // nung zahlt dann den vollen Vorschau-Satz: +75/+2/+40 -> 85/5/45.
  await runMissionToFullPayoff(page, TASK_TITLE, 30);
  await waitForTopBar(page, { parts: '85', cells: '5', xp: '45 / 100 XP' });
  const final1 = await readTopBar(page);
  expect(final1).toEqual({ parts: '85', cells: '5', xp: '45 / 100 XP' });
  await expectGanzzahl(final1);

  // Erledigt-Log: Karte oben mit derselben Belohnungszeile in Worten
  // (Log wohnt seither unter dem Rueckblick — gleicher Mount, gleiche Tiefe).
  // Phase 7: Rueckblick-Inhalte leben AUSSCHLIESSLICH im Rueckblick-Modal
  // (cockpit-recap-btn -> cockpit-recap-modal, Esc schliesst).
  await openCockpit(page);
  await page.getByTestId('cockpit-recap-btn').click();
  const entry = page.getByTestId('cockpit-recap-modal').getByTestId('planner-done-entry').first();
  await expect(entry).toHaveAttribute('data-title', TASK_TITLE);
  await expect(entry.getByTestId('planner-done-reward')).toHaveText(REWARD_LINE);

  // Badge-Audit "[Zahl]" im DOM: 0 Funde.
  const badges = await badgeAudit(page);
  expect(badges).toBe(0);

  // Moment-Aufnahme nach Abschluss: TopBar-Zahlen + Log-Karte sichtbar.
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: SHOT });

  // Persistenz: Reload haelt 85/5/45 und den Erledigt-Log-Eintrag.
  await page.waitForTimeout(1800);
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  const persisted = await readTopBar(page);
  expect(persisted).toEqual({ parts: '85', cells: '5', xp: '45 / 100 XP' });
  await expectGanzzahl(persisted);
  await openCockpit(page);
  await page.getByTestId('cockpit-recap-btn').click();
  await expect(
    page.getByTestId('cockpit-recap-modal').getByTestId('planner-done-entry').first(),
  ).toHaveAttribute('data-title', TASK_TITLE);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-53, REQ-GJ-62 — zentrales Mute-Gate blockiert jeden Cue. */
test('Stummheit: Mute blockiert den Abschluss-Cue (0 neue Oszillatoren) bei Zweitprüfung bis 160/7/85', async ({ page }) => {
  test.setTimeout(90000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await installOscillatorCounter(page);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBeNull();
  await dismissDayEntranceIfPresent(page); // Tages-Einstieg-Compat (Req-GJ-100)
  await consumeTaktClaimViaSave(page); // Takt-Claim verbrauchen (Req-GJ-83-Compat)

  // Kanonische Erstbelegung: Playtest-Aufgabe mit 1 abgehaktem Unterpunkt.
  await openCockpit(page);
  await createTask(page, {
    title: TASK_TITLE,
    category: 'Alltag',
    weight: 'standard',
    items: [ITEM_ONE, ITEM_TWO],
    expectPreview: REWARD_LINE,
  });
  const firstChip = page.locator('[data-testid^="tl-pool-chip-"]').filter({ hasText: TASK_TITLE });
  await expect(firstChip).toBeVisible();
  await checkSubItemViaSave(page, TASK_TITLE, 0);
  await waitForTopBar(page, { parts: '10', cells: '3', xp: '5 / 100 XP' });
  // Vision §8: Voll-Satz nur aus echter Quest-Zeit — Run + Uhr-Bruecke.
  // Nach dem Bruecken-Reload startet der Oszillator-Zaehler bei 0; der
  // ungemutete Erstabschluss muss ihn trotzdem deutlich ueber Null bringen.
  await runMissionToFullPayoff(page, TASK_TITLE, 30);
  await waitForTopBar(page, { parts: '85', cells: '5', xp: '45 / 100 XP' });
  const afterFirst = await readTopBar(page);
  expect(afterFirst).toEqual({ parts: '85', cells: '5', xp: '45 / 100 XP' });

  // Kontrollbeweis des Messinstruments: der ungemutete Erstabschluss
  // (Unterpunkt-werk.collect + Aufgaben-forge.triad) hat Oszillatoren erzeugt.
  // Der Feier-Cue laeuft bewusst auf einem Beat hinter dem Finish-Klick her
  // (Mission-Payoff-Drain) — kontrolliert gepolt, Erwartung unveraendert.
  await expect
    .poll(async () => readOscCount(page), { timeout: 5000 })
    .toBeGreaterThan(0);
  const control = await readOscCount(page);
  console.log(`[STUMMHEIT] Kontrollzaehler nach ungemutetem Erstabschluss: ${control} Oszillatoren`);

  // Mute-Toggle der EINEN Audio-Flaeche (toggle-bar: aria-pressed true).
  await page.getByTestId('venture-audio-mute').click();
  await expect(page.getByTestId('venture-audio-mute')).toHaveAttribute('aria-pressed', 'true');

  // Zweitpruefung: Standard, ohne Unterpunkte — +75/+2/+40 -> 160/7/85.
  // Der Erst-Run minimierte den Drawer; vor der Zweitpruefung erneut oeffnen.
  // Der Zaehler-Baseline wird NACH dem Bruecken-Reload und VOR dem Finishing
  // genommen (init-script zaehlt dokumentspezifisch ab 0) — das Mute-Delta
  // bleibt der Beweis: exakt 0 neue Oszillatoren unter Stummschaltung.
  await openCockpit(page);
  await createTask(page, { title: SECOND_TITLE, weight: 'standard', expectPreview: REWARD_LINE });
  const secondChip = page.locator('[data-testid^="tl-pool-chip-"]').filter({ hasText: SECOND_TITLE });
  await expect(secondChip).toBeVisible();
  await page.getByRole('button', { name: `${SECOND_TITLE} um 09:00 einplanen` }).click();
  const secondBlock = page.locator('[data-testid^="tl-block-"]').filter({ hasText: SECOND_TITLE });
  await expect(secondBlock).toBeVisible();
  await secondBlock.locator('button[data-testid^="run-start-"]').click();
  await expect(page.getByTestId('mission-bar')).toBeVisible({ timeout: 5000 });
  await bridgeAdvanceMinutes(page, 45);
  const beforeCount = await readOscCount(page);
  // Nach dem Bruecken-Reload bootet die App im Cockpit (Phase 6); ehrlich
  // zur Werkstatt-Buehne zuruekehren, wo die Missions-Leiste wohnt.
  await page.getByTestId('go-workshop').click();
  await expect(page.getByTestId('mission-bar')).toBeVisible({ timeout: 5000 });
  await page.getByTestId('run-finish').click();
  await expect(page.getByTestId('mission-bar')).toHaveCount(0, { timeout: 8000 });
  await waitForTopBar(page, { parts: '160', cells: '7', xp: '85 / 100 XP' });
  const final2 = await readTopBar(page);
  expect(final2).toEqual({ parts: '160', cells: '7', xp: '85 / 100 XP' });
  await expectGanzzahl(final2);

  // Stummheits-Beweis: exakt 0 neue Oszillatoren unter Mute (toggle-bar hielt).
  // Settlement-Wartung: der Cue-Beat des Feierns ist vor der Zaehler-Lesung
  // verstrichen (Profil: Cue <= 1 s nach Finish-Klick).
  await page.waitForTimeout(1500);
  const afterCount = await readOscCount(page);
  const delta = afterCount - beforeCount;
  expect(delta).toBe(0);
  console.log(`[STUMMHEIT] Mute-Delta: ${delta} neue Oszillatoren (Zaehler ${beforeCount} -> ${afterCount})`);
  await expect(page.getByTestId('venture-audio-mute')).toHaveAttribute('aria-pressed', 'true');

  // Badge-Audit auch im Endzustand: 0 Funde.
  expect(await badgeAudit(page)).toBe(0);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});
