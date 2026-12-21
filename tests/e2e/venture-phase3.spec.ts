// venture-phase3.spec.ts — PFLICHT-ABNAHME PHASE 3 (REQ-GJ-71..78) des
// VentureQIDLE-Neubaus (LIVE-GAMEJAM-MODUS, gebauter Dist):
//
// Deckung der Suite (je Szenario frischer Kontext, Konsole/Pageerror 0/0,
// Seeds strikt nach validateVentureState gebaut — alle Pflichtfelder inkl.
// der additiven Phase-3-Felder, plausible Zeitstempel, KEINE Offline-
// Gutschrift da lastSeenMs = jetzt):
// - (a) Fehlrezept: zwei nicht kombinierbare Materialien (Kupferspule +
//   Aether-Linse, kein Rezept der acht) via Klick-Pfad eingesetzt —
//   Vorher/Nachher-Beweis: saemtliche Materialbestaende, Bauteile und XP
//   UNVERAENDERT, dreifacher Wiederholversuch straffrei mit rotierendem
//   Okafor-Hinweis (kein Sofort-Repeat), Hinweis im violetten Inline-Feld.
// - (b) Gueltiges Modul ZWEIMAL geschmiedet: einmal via Rezeptbuch-Klick
//   (Klick-zum-Befuellen + Schmieden), einmal via Drag-and-Drop der
//   Paletten-Chips auf die Werkbank-Sockel (dragAndDrop-API) — je Durchgang
//   exakter Material-/Bauteil-/XP-Verbrauch, Modul-Chip im Lager sichtbar.
// - (c) Modul in Slot 1 eingeruestet (Klick-Kette): Live-Stat Generator
//   springt messbar +0 % -> +25 %, ch3-Gate zahlt atomar (+100 Bauteile)
//   und das Kapitel-Banner schaltet GENAU EINMAL durch (Banner-DOM +
//   chapterBonusPaid-Flag + dismissed-Ledger); Reload: Slot belegt, Stats
//   identisch, Paid-Flag beharrt, KEIN erneuter Banner.
// - (d) Erste Forschung (Knoten 1, wurzelt frei) gekauft — Kosten exakt
//   reserviert, Nachfolgeknoten 2 freigegeben, +10 % Generator sofort in
//   der Live-Stat-UEbersicht messbar.
// - (e) Relikt-Regal-Drawer: genau 6 Plaetze mit Herkunftszeile und
//   publizierter Chance; Vergleichsshots Ruhig (calm) vs. Lebhaft (vivid).
//
// NAV-ADAPTION PHASE 6 (Boot=Cockpit, REQ-GJ-108): alle Drawer-Wegaenge
// laufen ueber die Dock-Faecher (forge/research) — diese schalten SELBST
// auf die Werkstatt-Buehne. gotoSeeded raeumt nach jedem Laden den nicht-
// blockierenden Tages-Einstieg (REQ-GJ-100) per Esc (clearDayEntrance) —
// rein navigative Haushaelte, fachliche Assertions unangetastet.

import { test, expect, type Page } from '@playwright/test';

const SAVE_KEY = 'gamejam.venture.v4';
const BANNER_LEDGER_KEY = 'gamejam.ui.banner.dismissed.v1';
const CHAPTER_BONUS_LINE = '+100 Bauteile, +5 Sternenstaub';

interface SeedShape {
  workbenchLevel: number;
  parts: number;
  cells: number;
  stardust: number;
  inventory: Record<string, number>;
  modulesOwned: Record<string, number>;
  equippedModules: Array<string | null>;
  modulesForged: number;
}

/**
 * Gueltiger v4-Save (Phase-3-Fassung): werkzeug bank/Stufe, Bestaende und
 * Ressourcen frei waehlbar; alles andere neutral (keine Forschung, keine
 * Relikte, keine Kapitel gezahlt, idle-Expedition, frisches Signal).
 */
function buildPhase3Seed(nowMs: number, shape: SeedShape): Record<string, unknown> {
  const materialIds = ['kupferspule', 'messingRitzel', 'quarzKern', 'sternenglas', 'aetherLinse'];
  return {
    v: 4,
    tasks: [],
    stations: {
      generator: { level: 0 },
      droneDock: { level: 0 },
      workbench: { level: shape.workbenchLevel },
      starProjector: { level: 0 },
    },
    resources: { parts: shape.parts, cells: shape.cells, stardust: shape.stardust },
    rank: 1,
    xp: 0,
    partsAcc: 0,
    chapters: [1, 2, 3, 4, 5].map((chapter) => ({
      chapter,
      achieved: false,
      achievedAtMs: null,
    })),
    chapterEvidence: {
      expeditionsCompleted: 0,
      cratesOpened: 0,
      sectorsFlown: [],
      modulesForged: shape.modulesForged,
    },
    chapterGrants: [],
    inventory: Object.fromEntries(materialIds.map((id) => [id, shape.inventory[id] ?? 0])),
    modules: [],
    modulesOwned: { ...shape.modulesOwned },
    equippedModules: shape.equippedModules,
    researchCompleted: [],
    taskCellCycleCount: 0,
    chapterBonusPaid: [],
    bannerDismissedKeys: [],
    relics: [],
    research: Object.fromEntries([1, 2, 3, 4, 5, 6].map((id) => [`${id}`, { unlocked: false }])),
    offlineReport: null,
    sensory: 'balanced',
    muted: false,
    lighterDay: false,
    lastSeenMs: nowMs,
    expedition: {
      status: 'idle',
      sectorId: null,
      launchedAtMs: null,
      etaMs: null,
      crateSeq: 0,
    },
    nextSignalAtMs: nowMs + 6 * 60_000,
  };
}

/** Konsole- (Typ error) und Pageerror-Sammler; Assert am Testende: 0/0. */
function attachCleanliness(page: Page, sink: string[]): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') sink.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => sink.push(`pageerror: ${err.message}`));
}

/**
 * Boot = Cockpit (Phase 6 UI-1): den nicht-blockierenden Tages-Einstieg
 * (REQ-GJ-100) per Esc raemen, bevor irgendwelche Dock-/Drawer-Ziele
 * getroffen werden — rein navigativ, ohne fachliche Wirkung.
 */
async function clearDayEntrance(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400); // Exit-Fade der Overlay-Schicht einschliessen
}

/** Kaltladen, Seed injizieren, neu laden — Seed gilt ab dem ersten Render. */
async function gotoSeeded(
  page: Page,
  seed: Record<string, unknown>,
): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15_000 });
  await page.evaluate(
    ({ key, payload }) => {
      localStorage.setItem(key, JSON.stringify(payload));
    },
    { key: SAVE_KEY, payload: seed },
  );
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15_000 });
  await clearDayEntrance(page);
}

/** TopBar-Zahlenfeld (verschachtelte Zahlspanne, crate-delivery-Muster). */
async function readCounter(page: Page, testid: string): Promise<number> {
  const raw = await page.evaluate((tid) => {
    const host = document.querySelector(`[data-testid="${tid}"]`);
    const nested = host?.querySelector('span:not([data-testid])')?.textContent ?? '';
    return nested.trim().length > 0 ? nested : (host?.textContent ?? '');
  }, testid);
  const value = Number.parseInt(raw.replace(/[^0-9-]/g, ''), 10);
  return Number.isNaN(value) ? -1 : value;
}

/** Materialbestand einer Paletten-Kachel (letzte Zahlspanne = Bestand). */
async function readStock(page: Page, materialId: string): Promise<number> {
  const raw = await page.evaluate((mid) => {
    const host = document.querySelector(`[data-testid="forge-palette-${mid}"]`);
    const spans = host ? Array.from(host.querySelectorAll('span')) : [];
    return spans.length === 0 ? '' : (spans[spans.length - 1]?.textContent ?? '');
  }, materialId);
  const value = Number.parseInt(raw.replace(/[^0-9-]/g, ''), 10);
  return Number.isNaN(value) ? -1 : value;
}

/** Bestand eines Moduls im Schmiede-Lager (0, wenn noch kein Chip existiert). */
async function readOwnedCount(page: Page, moduleId: string): Promise<number> {
  const raw = await page.evaluate((mid) => {
    const host = document.querySelector(`[data-testid="forge-owned-${mid}"]`);
    if (host === null) return '0';
    const spans = Array.from(host.querySelectorAll('span'));
    return spans.length === 0 ? '0' : (spans[spans.length - 1]?.textContent ?? '0');
  }, moduleId);
  const value = Number.parseInt(raw.replace(/[^0-9-]/g, ''), 10);
  return Number.isNaN(value) ? -1 : value;
}

/** Wertzelle (letzte Spanne) einer Zeile der Live-Statistik „Aktive Boni“. */
async function readStat(page: Page, rowId: string): Promise<string> {
  return page.evaluate((rid) => {
    const host = document.querySelector(`[data-testid="forge-stat-${rid}"]`);
    const spans = host ? Array.from(host.querySelectorAll('span')) : [];
    return spans.length === 0 ? '' : (spans[spans.length - 1]?.textContent ?? '').trim();
  }, rowId);
}

/** Gespeicherter v4-Stand (rohes JSON) oder null. */
async function readSavedState(page: Page): Promise<Record<string, unknown> | null> {
  return page.evaluate((key) => {
    const rawJson = localStorage.getItem(key);
    return rawJson === null ? null : (JSON.parse(rawJson) as Record<string, unknown>);
  }, SAVE_KEY);
}

async function openForge(page: Page): Promise<void> {
  await page.getByTestId('venture-dock-forge').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5_000 });
  await expect(page.getByTestId('forge-inventory')).toBeVisible();
}

async function openResearch(page: Page): Promise<void> {
  await page.getByTestId('venture-dock-research').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5_000 });
  await expect(page.getByTestId('research-nodes')).toBeVisible();
}

async function closeDrawer(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);
}

/** (a) FEHLREZEPT — kostet exakt 0, Okafor-Hinweis, straffree Wiederholung. */
test('Fehlrezept: Kupferspule plus Aether-Linse kostet exakt 0, Bestaende unveraendert, Okafor-Hinweis rotiert straffrei', async ({ page }) => {
  test.setTimeout(90_000);
  const sink: string[] = [];
  attachCleanliness(page, sink);

  await gotoSeeded(
    page,
    buildPhase3Seed(Date.now(), {
      workbenchLevel: 1,
      parts: 500,
      cells: 3,
      stardust: 0,
      inventory: { kupferspule: 3, aetherLinse: 2 },
      modulesOwned: {},
      equippedModules: [null, null, null, null],
      modulesForged: 0,
    }),
  );

  await openForge(page);

  // Vorher-Beweis: alle fuenf Bestaende + Bauteile + XP greppen.
  const materialIds = ['kupferspule', 'messingRitzel', 'quarzKern', 'sternenglas', 'aetherLinse'];
  const stocksBefore: number[] = [];
  for (const materialId of materialIds) stocksBefore.push(await readStock(page, materialId));
  const partsBefore = await readCounter(page, 'venture-parts');
  expect(partsBefore).toBe(500);
  await expect(page.getByTestId('venture-xp')).toHaveText('0 / 100 XP');

  // Klick-Pfad: erster Chip fuellt Sockel 1, zweiter fuellt Sockel 2.
  await page.getByTestId('forge-palette-kupferspule').click();
  await expect(page.getByTestId('forge-socket-0')).toContainText('Kupferspule');
  await page.getByTestId('forge-palette-aetherLinse').click();
  await expect(page.getByTestId('forge-socket-1')).toContainText('Aether-Linse');

  // Kein Rezept erkennt die Paarung — die Voraussage sagt es ohne Drohung.
  await expect(page.getByTestId('forge-preview')).toContainText('Ohne Vorlage');

  // Dreifacher Fehlversuch: hinweise rotieren, Kosten bleiben exakt 0.
  const hintTexts: string[] = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await page.getByTestId('forge-craft').click();
    const status = page.getByTestId('forge-status');
    await expect(status).not.toHaveText(/^$/, { timeout: 5_000 });
    const text = ((await status.textContent()) ?? '').trim();
    expect(text.length).toBeGreaterThan(15);
    expect(text.startsWith('Geschmiedet')).toBe(false);
    hintTexts.push(text);
  }
  expect(hintTexts[1]).not.toBe(hintTexts[0]);
  expect(hintTexts[2]).not.toBe(hintTexts[0]);
  expect(hintTexts[2]).not.toBe(hintTexts[1]);

  // Nachher-Beweis: null Diff auf Materialien, Bauteilen, XP, Modullager.
  for (let i = 0; i < materialIds.length; i += 1) {
    expect(await readStock(page, materialIds[i])).toBe(stocksBefore[i]);
  }
  expect(await readCounter(page, 'venture-parts')).toBe(partsBefore);
  await expect(page.getByTestId('venture-xp')).toHaveText('0 / 100 XP');
  expect(await readOwnedCount(page, 'kupferRegler')).toBe(0);

  await page.screenshot({ path: 'tests/e2e/screenshots/ph3-01-failrecipe.png', fullPage: false });

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** (b) GUETIGES MODUL ZWEIMAL — Klick-Pfad und Drag-and-Drop-Pfad. */
test('Gueltiges Modul zweimal geschmiedet: Rezeptbuch-Klick und Drag-and-Drop je mit exaktem Verbrauch, Modul im Lager sichtbar', async ({ page }) => {
  test.setTimeout(120_000);
  const sink: string[] = [];
  attachCleanliness(page, sink);

  await gotoSeeded(
    page,
    buildPhase3Seed(Date.now(), {
      workbenchLevel: 1,
      parts: 500,
      cells: 3,
      stardust: 0,
      inventory: { kupferspule: 4, messingRitzel: 4, quarzKern: 2, sternenglas: 2, aetherLinse: 2 },
      modulesOwned: {},
      equippedModules: [null, null, null, null],
      modulesForged: 0,
    }),
  );

  await openForge(page);

  // ---- Durchgang 1: KLICK-Pfad (Rezeptbuch Klick-zum-Befuellen). --------
  await page.getByTestId('forge-cook-kupferRegler').click();
  await expect(page.getByTestId('forge-socket-0')).toContainText('Kupferspule');
  await expect(page.getByTestId('forge-socket-1')).toContainText('Messing-Ritzel');
  await expect(page.getByTestId('forge-preview')).toContainText('Kupfer-Regler');
  await expect(page.getByTestId('forge-preview')).toContainText('60 Bauteile');

  await page.getByTestId('forge-craft').click();
  await expect(page.getByTestId('forge-status')).toContainText('Geschmiedet: Kupfer-Regler', { timeout: 5_000 });

  // Exakter Verbrauch: je 1 Kupferspule/Messing-Ritzel, 60 Bauteile, +20 XP.
  expect(await readStock(page, 'kupferspule')).toBe(3);
  expect(await readStock(page, 'messingRitzel')).toBe(3);
  expect(await readStock(page, 'quarzKern')).toBe(2);
  expect(await readStock(page, 'sternenglas')).toBe(2);
  expect(await readStock(page, 'aetherLinse')).toBe(2);
  expect(await readCounter(page, 'venture-parts')).toBe(440);
  await expect(page.getByTestId('venture-xp')).toHaveText('20 / 100 XP');
  expect(await readOwnedCount(page, 'kupferRegler')).toBe(1);

  await page.screenshot({ path: 'tests/e2e/screenshots/ph3-02-craft-click.png', fullPage: false });

  // ---- Durchgang 2: DRAG-AND-DROP-Pfad (dragAndDrop-API). ---------------
  await page.dragAndDrop(
    '[data-testid="forge-palette-kupferspule"]',
    '[data-testid="forge-socket-0"]',
  );
  await expect(page.getByTestId('forge-socket-0')).toContainText('Kupferspule');
  await page.dragAndDrop(
    '[data-testid="forge-palette-messingRitzel"]',
    '[data-testid="forge-socket-1"]',
  );
  await expect(page.getByTestId('forge-socket-1')).toContainText('Messing-Ritzel');
  await expect(page.getByTestId('forge-preview')).toContainText('Kupfer-Regler');

  await page.getByTestId('forge-craft').click();
  await expect(page.getByTestId('forge-status')).toContainText('Geschmiedet: Kupfer-Regler', { timeout: 5_000 });

  // Identisch exakter zweiter Verbrauch; beide Module im Lager sichtbar.
  expect(await readStock(page, 'kupferspule')).toBe(2);
  expect(await readStock(page, 'messingRitzel')).toBe(2);
  expect(await readCounter(page, 'venture-parts')).toBe(380);
  await expect(page.getByTestId('venture-xp')).toHaveText('40 / 100 XP');
  expect(await readOwnedCount(page, 'kupferRegler')).toBe(2);
  await expect(page.getByTestId('forge-owned-kupferRegler')).toBeVisible();

  await page.screenshot({ path: 'tests/e2e/screenshots/ph3-03-craft-drag.png', fullPage: false });

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** (c) SLOT 1 + ch3-BANNER GENAU EINMAL + RELOAD-PERSISTENZ. */
test('Modul in Slot 1: Generator-Bonus springt messbar, ch3-Banner genau einmal durch, Reload restaurobert ohne Wiederholung', async ({ page }) => {
  test.setTimeout(120_000);
  const sink: string[] = [];
  attachCleanliness(page, sink);

  // Seed repraesentiert den bereits geschmiedeten Zustand (Evidenz 1) —
  // das Ausruesten vervollstaendigt das ch3-Gate (geschmiedet UND aktiv).
  await gotoSeeded(
    page,
    buildPhase3Seed(Date.now(), {
      workbenchLevel: 1,
      parts: 0,
      cells: 3,
      stardust: 0,
      inventory: {},
      modulesOwned: { kupferRegler: 1 },
      equippedModules: [null, null, null, null],
      modulesForged: 1,
    }),
  );

  await openForge(page);

  // Baselinie: Generator-Bonus neutrale Null, Slot 1 leer, 0 Bauteile.
  expect(await readStat(page, 'generator')).toBe('0 %');
  await expect(page.getByTestId('forge-slot-0')).toContainText('Leer');
  expect(await readCounter(page, 'venture-parts')).toBe(0);

  // Klick-Kette: Slot antippen -> Menue -> Kandidat einsetzen.
  await page.getByTestId('forge-slot-0').click();
  await expect(page.getByTestId('forge-slot-equip-0-kupferRegler')).toBeVisible({ timeout: 5_000 });
  await page.getByTestId('forge-slot-equip-0-kupferRegler').click();
  await expect(page.getByTestId('forge-status')).toContainText('Kupfer-Regler eingeruestet', { timeout: 5_000 });

  // MESSBARER Sprung der Live-Stat: +0 % -> +25 %.
  await expect.poll(() => readStat(page, 'generator'), { timeout: 5_000 }).toBe('+25 %');

  // ch3 zahlte atomar im selben Atemzug: 0 -> 100 Bauteile.
  expect(await readCounter(page, 'venture-parts')).toBe(100);

  // Banner schaltet durch: Kartentitel Kapitel 3 + reservierte Bonus-Zeile.
  await expect(page.getByTestId('banner-card')).toBeVisible({ timeout: 6_000 });
  await expect(page.getByTestId('banner-title')).toContainText('Kapitel 3');
  await expect(page.getByTestId('banner-bonus')).toHaveText(CHAPTER_BONUS_LINE);

  // Flag-Beweis: chapterBonusPaid enthaelt GENAU [3] (Autosave-Debounce).
  await expect
    .poll(
      async () => {
        const saved = await readSavedState(page);
        return (saved?.['chapterBonusPaid'] as number[] | undefined) ?? [];
      },
      { timeout: 8_000 },
    )
    .toEqual([3]);

  await page.screenshot({ path: 'tests/e2e/screenshots/ph3-04-slot-ch3.png', fullPage: false });

  // Schliessen: dismissed-Ledger nimmt den Key dauerhaft auf.
  await page.getByTestId('banner-close').click();
  await expect(page.getByTestId('banner-card')).toHaveCount(0, { timeout: 3_000 });
  await expect
    .poll(
      async () =>
        (await page.evaluate((key) => {
          const raw = localStorage.getItem(key);
          return raw === null ? [] : (JSON.parse(raw) as string[]);
        }, BANNER_LEDGER_KEY)),
      { timeout: 5_000 },
    )
    .toContain('kapitel:3');

  // GENAU EINMAL: weitere Drain-Zyklen poppen nichts nach.
  await page.waitForTimeout(2_500);
  await expect(page.getByTestId('banner-card')).toHaveCount(0);

  // RELOAD: Slot belegt, Stats identisch, Paid-Flag beharrt, KEIN Banner.
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15_000 });
  await clearDayEntrance(page);
  await page.waitForTimeout(2_500);
  await expect(page.getByTestId('banner-card')).toHaveCount(0);
  expect(await readCounter(page, 'venture-parts')).toBe(100);

  await openForge(page);
  await expect(page.getByTestId('forge-slot-0')).toContainText('Kupfer-Regler');
  expect(await readStat(page, 'generator')).toBe('+25 %');

  const saved = await readSavedState(page);
  expect(saved).not.toBeNull();
  const equipped = saved!['equippedModules'] as Array<string | null>;
  expect(equipped[0]).toBe('kupferRegler');
  expect(saved!['chapterBonusPaid']).toEqual([3]);
  const chapters = saved!['chapters'] as Array<{ chapter: number; achieved: boolean }>;
  expect(chapters.find((c) => c.chapter === 3)?.achieved).toBe(true);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** (d) ERSTE FORSCHUNG — Knoten 1, Kosten exakt, Bonus sofort messbar. */
test('Forschung Knoten 1 erworben: Kosten exakt reserviert, Nachfolger freigegeben, Generator-Bonus sofort in der Live-Statistik', async ({ page }) => {
  test.setTimeout(120_000);
  const sink: string[] = [];
  attachCleanliness(page, sink);

  await gotoSeeded(
    page,
    buildPhase3Seed(Date.now(), {
      workbenchLevel: 1,
      parts: 500,
      cells: 3,
      stardust: 100,
      inventory: {},
      modulesOwned: {},
      equippedModules: [null, null, null, null],
      modulesForged: 0,
    }),
  );

  // Baselinie der Live-Statistik vor dem Kauf.
  await openForge(page);
  expect(await readStat(page, 'generator')).toBe('0 %');
  await closeDrawer(page);

  await openResearch(page);

  // Knoten 1 wurzelt frei: Bereit, Kosten exakt reserviert (100 / 15).
  await expect(page.getByTestId('research-node-1')).toBeVisible();
  await expect(page.getByTestId('research-cost-parts-1')).toHaveText(/100/);
  await expect(page.getByTestId('research-cost-stardust-1')).toHaveText(/15/);
  await expect(page.getByTestId('research-buy-1')).toBeEnabled();

  // Knoten 2 ist ehrlich gesperrt: Vorgaenger sanft benannt.
  await expect(page.getByTestId('research-blocked-2')).toContainText('Basis-Kalibrierung');

  // Kauf: atomar, Erfolgsmeldung nennt beide Preisanteile.
  await page.getByTestId('research-buy-1').click();
  await expect(page.getByTestId('research-status')).toContainText(
    'Freigeschaltet: Basis-Kalibrierung — 100 Bauteile, 15 Sternenstaub',
    { timeout: 5_000 },
  );
  await expect(page.getByTestId('research-node-1')).toContainText('Wirksam');

  // Sofortwirksamkeit: Nachfolger 2 ohne Sperrhinweis und kaufbereit.
  await expect(page.getByTestId('research-blocked-2')).toHaveCount(0, { timeout: 5_000 });
  await expect(page.getByTestId('research-buy-2')).toBeEnabled();

  await page.screenshot({ path: 'tests/e2e/screenshots/ph3-05-research.png', fullPage: false });

  // MESSBAR in der Live-Stat-UEbersicht: +0 % -> +10 % Generator.
  await closeDrawer(page);
  await openForge(page);
  expect(await readStat(page, 'generator')).toBe('+10 %');

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** (e) RELIKT-REGAL — 6 Plaetze, Herkunftszeilen, Ruhig-vs-Lebhaft-Shots. */
test('Relikt-Regal: sechs Plaetze mit Herkunftszeile und Chance, Vergleichsshots Ruhig gegen Lebhaft', async ({ page }) => {
  test.setTimeout(120_000);
  const sink: string[] = [];
  attachCleanliness(page, sink);

  await gotoSeeded(
    page,
    buildPhase3Seed(Date.now(), {
      workbenchLevel: 1,
      parts: 0,
      cells: 3,
      stardust: 0,
      inventory: {},
      modulesOwned: {},
      equippedModules: [null, null, null, null],
      modulesForged: 0,
    }),
  );

  await openResearch(page);

  // GENAU 6 Plaetze, jede mit Fundort-Zeile samt publizierter Chance.
  const tiles = page.locator('[data-testid^="regal-tile-"]');
  await expect(page.getByTestId('reliquien-regal')).toBeVisible();
  await expect(tiles).toHaveCount(6);
  const expectedOrigins = [
    'Relais-Turm · Chance 10 %',
    'Relais-Turm · Chance 10 %',
    'Relais-Turm · Chance 10 %',
    'Tiefraum-Observatorium · Chance 25 %',
    'Tiefraum-Observatorium · Chance 25 %',
    'Tiefraum-Observatorium · Chance 25 %',
  ];
  const tileIds = ['kupferKompass', 'bernsteinPrisma', 'pflanzenterrarium', 'sternenkarte', 'uhrwerk', 'plaid'];
  for (let i = 0; i < tileIds.length; i += 1) {
    await expect(page.getByTestId(`regal-tile-${tileIds[i]}`)).toBeVisible();
    await expect(page.getByTestId(`regal-origin-${tileIds[i]}`)).toHaveText(expectedOrigins[i]);
  }

  // RUHIG (calm): Modus wechseln, Drawer ruhig neu oeffnen, Shot.
  await closeDrawer(page);
  await page.getByTestId('venture-sense-calm').click();
  await expect(page.getByTestId('venture-sense-calm')).toHaveAttribute('aria-pressed', 'true');
  await openResearch(page);
  await expect(page.getByTestId('reliquien-regal')).toBeVisible();
  await expect(tiles).toHaveCount(6);
  const calmShot = await page.screenshot({ path: 'tests/e2e/screenshots/ph3-06-regal-calm.png', fullPage: false });

  // LEBHAFT (vivid): gleiche Prozedur, zweiter Vergleichs-Shot.
  await closeDrawer(page);
  await page.getByTestId('venture-sense-vivid').click();
  await expect(page.getByTestId('venture-sense-vivid')).toHaveAttribute('aria-pressed', 'true');
  await openResearch(page);
  await expect(page.getByTestId('reliquien-regal')).toBeVisible();
  await expect(tiles).toHaveCount(6);
  const vividShot = await page.screenshot({ path: 'tests/e2e/screenshots/ph3-07-regal-vivid.png', fullPage: false });

  // Beide Shots existieren mit Inhalt und unterscheiden sich messbar
  // (Bytevergleich ohne Node-Buffer-Typen, lib.dom-genuegsam).
  expect(calmShot.byteLength).toBeGreaterThan(1_000);
  expect(vividShot.byteLength).toBeGreaterThan(1_000);
  const differ =
    calmShot.byteLength !== vividShot.byteLength ||
    (() => {
      const a = new Uint8Array(calmShot);
      const b = new Uint8Array(vividShot);
      for (let i = 0; i < a.length; i += 1) {
        if (a[i] !== b[i]) return true;
      }
      return false;
    })();
  expect(differ).toBe(true);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});
