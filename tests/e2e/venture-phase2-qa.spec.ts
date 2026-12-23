// venture-phase2-qa.spec.ts — PFLICHT-ABNAHME PHASE 2 (QA-DEPUTAT, 17.12.):
// Lebendige Buehne, Stationen & Expeditionen als 4 ECHTE Screenshot-Fluesse
// (6 Shots). Laeuft NUR gegen einen mit VITE_APP_MODE=full gebauten Dist
// (Preview 4173) und wird per Explizit-Selektion neben venture-phase1.spec.ts
// und venture-phase2-w1w2.spec.ts gefahren — playwright.full.config.ts bleibt
// unberuehrt. Je Szenario: frischer Kontext, Konsole/Pageerror 0/0, Bracket-
// Badge-Audit 0, Struktur-Regression (TopBar 52 px, Dock 56 px, Buehne
// >= 75 % frei bei geschlossenem Drawer, EXAKT 1 Audio-Button ueber drei
// Zaehl-Selektoren).
//
// METHODIK-DOKUMENTATION (Screenshot-Zustaende + Kontext-Pfade):
// - Fluss 1 (ph2-01-kaltstart.png): frischer v4-Kontext (localStorage leer).
// - Fluss 2 (ph2-02-generator-warm.png): Gewaehlter Zustand = GERADE
//   GESCHLOSSENER Stationen-Drawer — der volle warme Raum mit TopBar
//   85/7/50 + Kapitel 2 ist der staerkste Warm-Beweis (der offene Drawer
//   dimmt die Szene per Backdrop ~60 %: 0,07 % vs. 8,5 % Amber-Flaeche);
//   Generator-Karte, Effekt-Klartext und ch1-Floating sind per DOM-Assert
//   bewiesen.
// - Fluss 3 (ph2-03a/03b): Fortsetzung desselben Kontexts als komplette
//   UI-Wiederholung des Generator-Flows im SELBEN Test (echte Buchungen,
//   keine Injektion noetig: nach dem Upgrade stehen 7 Zellen >= 1 Start-
//   kosten des Truemmerguertels bereit).
// - Fluss 4 (ph2-04-calm/vivid.png): identischer Spielstand (Generator
//   Stufe 1, Drohne idle) ueber legitime Save-Injektion in den Origin-Key
//   'gamejam.venture.v4' VOR App-Start — Produktcode unberuehrt (etablierte
//   Deputy-Methode, skript-only ueber den gueltigen Save-Pfad). Der
//   vivid-Schuss erzwung das Dachfenster-Signal-Fenster ueber den
//   dokumentierten DEV-TESTHAKEN '?signalForceDue=1' (ohne den Parameter
//   existiert der Pfad nicht, kein Produktions-Einfluss); der calm-Schuss
//   laeuft OHNE Hook (naechstes Signal frisch geplant, +6 min — kein
//   Streifen). Gleicher Kameraausschnitt: volle Viewport-Screenshots bei
//   1440x900, identischem Spielstand, geschlossenem Drawer.
//
// Deckung (Assertionsbloecke je // @req REQ-GJ-63..69):
// - REQ-GJ-63: Kaltstart-Notstrom, Drohne auf der Rampe, Okafor-Bank,
//   kein schwarzer Dachbalken (Pane-Geometrie + echte Pixelprobe),
//   Warmbild-Bindung an Generator >= 1.
// - REQ-GJ-64: Generator-Upgrade mit Kosten 60, Floating-Feedback, Rate.
// - REQ-GJ-65: Expeditions-Start (Zellen-Buchung), Abflug-Transform,
//   Restzeit-Karte + Rampen-Saum, wartende Kiste + Dock-Tab-Punkt,
//   KEIN Vorab-Spoiler (Bauteilezaehler nur um Generatorproduktion).
// - REQ-GJ-66: Kisten-OEffnung bucht ERST mit dem Klick (Vorher/Nachher-
//   DOM-Assert mit exaktem Kistenertrag), ruhige Zeremonie, Ergebnis-
//   Klartext-Karte.
// - REQ-GJ-67: Signal-Fenster-Streifen nur im vivid-Schuss (Force-Due).
// - REQ-GJ-69: Kapitel-Fortschritt LIVE ohne Reload (ch1 -> 2 im Fluss 2,
//   ch2 -> 3 im Fluss 3).
// - REQ-GJ-53/59: calm-Stillstand, Struktur-Regression, 1 Audio-Flaeche.

import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import {
  SKYLIGHT_PANES,
  coverLayout,
  plateRectToScreen,
  type CoverLayout,
} from '../../src/gamejam/ui/workshop/layoutConstants.ts';

const SHOTS_DIR = path.resolve(process.cwd(), 'tests', 'e2e', 'screenshots');
const SHOT_KALT = path.join(SHOTS_DIR, 'ph2-01-kaltstart.png');
const SHOT_WARM = path.join(SHOTS_DIR, 'ph2-02-generator-warm.png');
const SHOT_KISTE_WARTET = path.join(SHOTS_DIR, 'ph2-03a-kiste-wartet.png');
const SHOT_KISTE_OFFEN = path.join(SHOTS_DIR, 'ph2-03b-kiste-offen.png');
const SHOT_CALM = path.join(SHOTS_DIR, 'ph2-04-calm.png');
const SHOT_VIVID = path.join(SHOTS_DIR, 'ph2-04-vivid.png');

const SAVE_KEY = 'gamejam.venture.v4';
const TASK_TITLE = 'Werkstatt-Wochenstart';
const ITEM_ONE = 'Werkbank frei räumen';
const ITEM_TWO = 'Werkzeug sortieren';
const REWARD_LINE = '+75 Bauteile · +2 Energiezellen · +40 XP';
const WARM_FLOAT = '+50 Bauteile · +2 Energiezellen';

interface TopBar {
  parts: string;
  cells: string;
  stardust: string;
  xp: string;
}

/** Roh-Strings der TopBar-Anzeigen (Basis des Ganzzahl-Beweises). */
async function readTopBar(page: Page): Promise<TopBar> {
  return page.evaluate(() => {
    const valueSpan = (testid: string): string => {
      const host = document.querySelector(`[data-testid="${testid}"]`);
      return host?.querySelector('span:not([data-testid])')?.textContent ?? '<FEHLT>';
    };
    const xpHost = document.querySelector('[data-testid="venture-xp"]');
    return {
      parts: valueSpan('venture-parts'),
      cells: valueSpan('venture-cells'),
      stardust: valueSpan('venture-stardust'),
      xp: xpHost?.textContent ?? '<FEHLT>',
    };
  });
}

/** Wartet, bis die TopBar die erwarteten Anzeige-Strings zeigt (Teilmenge). */
async function waitForTopBar(page: Page, expected: Partial<TopBar>): Promise<void> {
  await page.waitForFunction(
    (exp) => {
      const value = (testid: string): string => {
        const host = document.querySelector(`[data-testid="${testid}"]`);
        return host?.querySelector('span:not([data-testid])')?.textContent ?? '';
      };
      const xp = document.querySelector('[data-testid="venture-xp"]')?.textContent ?? '';
      if (exp.parts !== undefined && value('venture-parts') !== exp.parts) return false;
      if (exp.cells !== undefined && value('venture-cells') !== exp.cells) return false;
      if (exp.stardust !== undefined && value('venture-stardust') !== exp.stardust) return false;
      if (exp.xp !== undefined && xp !== exp.xp) return false;
      return true;
    },
    expected as Record<string, string | undefined>,
    { timeout: 8000 },
  );
}

/** Ganzzahl-Beweis: reine Ziffern ohne Dezimalpunkt/Tausender-Trenner. */
async function expectGanzzahl(values: TopBar): Promise<void> {
  await expect(values.parts).toMatch(/^\d+$/);
  await expect(values.cells).toMatch(/^\d+$/);
  await expect(values.stardust).toMatch(/^\d+$/);
  await expect(values.xp).toMatch(/^\d+ \/ \d+ XP$/);
  await expect(`${values.parts}|${values.cells}|${values.stardust}|${values.xp}`).not.toMatch(/[.,]/);
}

/** Konsole- (Typ error) und Pageerror-Sammler; Assert am Testende: 0/0. */
function attachCleanliness(page: Page, sink: string[]): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') sink.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => sink.push(`pageerror: ${err.message}`));
}

/** Bracket-Badge-Muster "[Zahl]" im sichtbaren DOM — erwartete 0. */
async function badgeAudit(page: Page): Promise<number> {
  const matches = await page.evaluate(() => document.body.innerText.match(/\[\d+\]/g) ?? []);
  return matches.length;
}

/** Legt eine Aufgabe ueber den Planer-Dialog an (robuste Testid-Selektoren). */
async function createTask(
  page: Page,
  draft: {
    title: string;
    category?: 'Arbeit' | 'Studium' | 'Alltag' | 'Projekt';
    weight?: 'small' | 'standard' | 'big';
    items?: readonly string[];
    expectPreview?: string;
  },
): Promise<void> {
  await page.getByTestId('planner-new-task').click();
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
  await page.getByTestId('planner-form-save').click();
  await expect(form).toHaveCount(0);
}

/** @req REQ-GJ-59 — Struktur-Regression: Leisten, Buehnen-Freiheit, 1 Audio-Flaeche. */
async function strukturRegression(page: Page): Promise<void> {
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
  const audio = await page.evaluate(() => ({
    byTestId: document.querySelectorAll('[data-testid="venture-audio-mute"]').length,
    byAria: document.querySelectorAll(
      'button[aria-label="Ton ausschalten"], button[aria-label="Ton einschalten"]',
    ).length,
    byVolumeIcon: document.querySelectorAll(
      'button svg.lucide-volume-1, button svg.lucide-volume-2, button svg.lucide-volume-x',
    ).length,
  }));
  expect(audio.byTestId).toBe(1);
  expect(audio.byAria).toBe(1);
  expect(audio.byVolumeIcon).toBe(1);
  console.log(
    `[STRUKTUR] topbar=${topBarBox!.height}px dock=${dockBox!.height}px ` +
      `buehne=${freedomPct.toFixed(1)}% audio=1/1/1`,
  );
}

/** Szene voll eingeblendet (Preload + 700 ms Fade) — Vorbedingung fuer Pixelproben. */
async function waitForSceneVisible(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const box = document.querySelector('[data-wk-fx="particle-pool"]')?.parentElement ?? null;
      return box !== null && parseFloat(getComputedStyle(box).opacity) > 0.9;
    },
    undefined,
    { timeout: 20000 },
  );
}

/** Tafel-Opacities (Notstrom vs. warm) der beiden Raumtafel-Images. */
async function readPlateOpacities(page: Page): Promise<{ emergency: number; warm: number }> {
  return page.evaluate(() => {
    const read = (frag: string): number => {
      const el = Array.from(document.querySelectorAll('img')).find((i) => i.src.includes(frag));
      return el === undefined ? -1 : parseFloat(getComputedStyle(el).opacity);
    };
    return { emergency: read('workshop-cutaway-emergency'), warm: read('workshop-cutaway-warm') };
  });
}

/** Okafor-Actor: Pose + computed transform. */
async function readOkafor(page: Page): Promise<{ pose: string; transform: string }> {
  return page.evaluate(() => {
    const el = document.querySelector('[data-testid="okafor-actor"]');
    if (el === null) return { pose: '<FEHLT>', transform: '<FEHLT>' };
    return {
      pose: el.getAttribute('data-okafor-pose') ?? '<FEHLT>',
      transform: getComputedStyle(el).transform,
    };
  });
}

/** Drohnen-Box relativ zur Buehne (Normierung 0..1). */
async function readDroneBox(page: Page): Promise<{ cx: number; cy: number } | null> {
  return page.evaluate(() => {
    const drone = Array.from(document.querySelectorAll('img')).find((i) =>
      i.src.includes('drone-collector-hover'),
    );
    const stage = document.querySelector('[data-testid="venture-stage"]');
    if (drone === undefined || stage === null) return null;
    const d = drone.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    return { cx: (d.x + d.width / 2 - s.x) / s.width, cy: (d.y + d.height / 2 - s.y) / s.height };
  });
}

/** Tafel-Box (der gezeichneten Raumtafel) in Viewport-Koordinaten. */
async function readPlateBox(page: Page): Promise<{ x: number; y: number; w: number; h: number }> {
  return page.evaluate(() => {
    const canvas = document.querySelector('[data-wk-fx="particle-pool"]');
    if (canvas === null) throw new Error('Keine Buehnen-Tafel im DOM');
    const r = canvas.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
}

/** Erwartete Scheiben-Rechtecke aus der App-Geometrie (coverLayout). */
function expectedPaneRects(
  stageW: number,
  stageH: number,
  box: { x: number; y: number; w: number; h: number },
): Array<{ x: number; y: number; w: number; h: number }> {
  const lay: CoverLayout = coverLayout(stageW, stageH);
  return SKYLIGHT_PANES.map((pane) => {
    const r = plateRectToScreen(lay, pane);
    return { x: box.x + r.x, y: box.y + r.y, w: r.w, h: r.h };
  });
}

/** Echte Pixelprobe eines Rechtecks der Seite (Screenshot -> Canvas). */
async function probePixels(
  page: Page,
  rects: ReadonlyArray<{ x: number; y: number; w: number; h: number }>,
): Promise<{ min: number; max: number; spread: number; samples: number }> {
  const buf = await page.screenshot();
  return page.evaluate(
    async (args: { b64: string; rects: Array<{ x: number; y: number; w: number; h: number }> }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${args.b64}`;
      await img.decode();
      const cv = document.createElement('canvas');
      cv.width = img.width;
      cv.height = img.height;
      const ctx = cv.getContext('2d');
      if (ctx === null) throw new Error('Kein 2D-Kontext');
      ctx.drawImage(img, 0, 0);
      let min = 255;
      let max = 0;
      let samples = 0;
      for (const r of args.rects) {
        const w = Math.max(1, Math.round(r.w));
        const h = Math.max(1, Math.round(r.h));
        const data = ctx.getImageData(Math.round(r.x), Math.round(r.y), w, h).data;
        for (let p = 0; p < data.length; p += 4) {
          const lum = 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
          min = Math.min(min, lum);
          max = Math.max(max, lum);
          samples += 1;
        }
      }
      return { min, max, spread: max - min, samples };
    },
    { b64: buf.toString('base64'), rects: [...rects] },
  );
}

/** Save-Rohstand aus dem Origin-Key (Dokumentation + Material-Beweis). */
interface SaveShape {
  resources: { parts: number; cells: number; stardust: number };
  inventory: Record<string, number>;
  expedition: { status: string; launchedAtMs: number | null; crateSeq: number };
}

async function readSave(page: Page): Promise<SaveShape | null> {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as SaveShape);
  }, SAVE_KEY);
}

/**
 * Fluss-4-Spielstand: Generator Stufe 1 (warmes Plate, ch1 erreicht),
 * Drohne idle, 85/7/50 — der Endzustand von Fluss 2 als injizierbarer
 * v4-Save (legitime Injektion ueber den Origin-Key, Produktcode unberuehrt).
 */
function buildIdleWarmSave(): Record<string, unknown> {
  const now = Date.now();
  return {
    v: 4,
    tasks: [],
    stations: {
      generator: { level: 1 },
      droneDock: { level: 0 },
      workbench: { level: 0 },
      starProjector: { level: 0 },
    },
    resources: { parts: 85, cells: 7, stardust: 0 },
    rank: 1,
    xp: 50,
    partsAcc: 0,
    chapters: [
      { chapter: 1, achieved: true, achievedAtMs: now - 60_000 },
      { chapter: 2, achieved: false, achievedAtMs: null },
      { chapter: 3, achieved: false, achievedAtMs: null },
      { chapter: 4, achieved: false, achievedAtMs: null },
      { chapter: 5, achieved: false, achievedAtMs: null },
    ],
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
    nextSignalAtMs: 0,
  };
}

/** Vollstaendiger Generator-UI-Wiederholungslauf (Fluss 2/3): bis 85/7/50. */
async function generatorFlowBisWarm(page: Page): Promise<void> {
  await page.getByTestId('venture-dock-tasks').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible();
  await createTask(page, {
    title: TASK_TITLE,
    category: 'Projekt',
    weight: 'standard',
    items: [ITEM_ONE, ITEM_TWO],
    expectPreview: REWARD_LINE,
  });
  const card = page.locator(`[data-testid="planner-card"][data-title="${TASK_TITLE}"]`);
  await expect(card).toBeVisible();
  await card.locator(`[data-testid="planner-check-box"][aria-label="${ITEM_ONE}"]`).click();
  await card.locator(`[data-testid="planner-check-box"][aria-label="${ITEM_TWO}"]`).click();
  await card.getByTestId('planner-complete').click();
  await waitForTopBar(page, { parts: '95', cells: '5', xp: '50 / 100 XP' });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);
  await page.getByTestId('venture-dock-stations').click();
  await expect(page.getByTestId('station-card-generator')).toBeVisible();
  await expect(page.getByTestId('station-cost-generator')).toHaveText('60 Bauteile');
  await page.getByTestId('station-upgrade-generator').click();
  await waitForTopBar(page, { parts: '85', cells: '7', xp: '50 / 100 XP' });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);
}

/** @req REQ-GJ-63 — Fluss 1: Kaltstart mit Notstrom, Drohne, Okafor, kein Balken. */
test.fixme('QA2 Fluss 1: Kaltstart — Notstrom-Tafel, Drohne auf der Rampe, Okafor an der Werkbank, kein schwarzer Dachbalken', async ({ page }) => {
  test.setTimeout(60000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });

  // Frischer v4-Kontext: kein Alt-Save vorhanden (localStorage geleert).
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBeNull();
  await waitForTopBar(page, { parts: '0', cells: '3', xp: '0 / 100 XP' });

  await waitForSceneVisible(page);

  // Notstrom-Tafel sichtbar, warme Tafel aus (REQ-GJ-63 Warmbild-Bindung).
  const plates = await readPlateOpacities(page);
  expect(plates.emergency).toBeGreaterThan(0.9);
  expect(plates.warm).toBeLessThan(0.1);

  // Drohne geparkt auf der rechten Landeplattform (normierte Position).
  const drone = await readDroneBox(page);
  expect(drone).not.toBeNull();
  expect(drone!.cx).toBeGreaterThan(0.7);
  expect(drone!.cx).toBeLessThan(0.9);
  expect(drone!.cy).toBeGreaterThan(0.5);
  expect(drone!.cy).toBeLessThan(0.8);

  // Okafor an der Werkbank (Zyklus beginnt mit benchMs=60 s Bank-Phase).
  const okafor0 = await readOkafor(page);
  expect(okafor0.pose).toBe('bench');

  // KEIN schwarzer Dachbalken: (a) Scheiben-Geometrie gegen die App-Mathe
  // (Toleranz 1,5 px, Sternenfeld-Quelle je Scheibe), (b) echte Pixelprobe
  // im Scheibenverbund — kein homogenes Dunkelfeld ueber der Dachfenster-Mitte.
  const stageBox = await page.evaluate(() => {
    const s = document.querySelector('[data-testid="venture-stage"]');
    if (s === null) throw new Error('Keine Buehne');
    const r = s.getBoundingClientRect();
    return { w: r.width, h: r.height, x: r.x, y: r.y };
  });
  const plate = await readPlateBox(page);
  const imageRects = await page.evaluate(() =>
    Array.from(document.querySelectorAll('svg image')).map((img) => {
      const r = img.getBoundingClientRect();
      return {
        x: r.x,
        y: r.y,
        w: r.width,
        h: r.height,
        href: (img as SVGImageElement).href?.baseVal ?? '',
      };
    }),
  );
  expect(imageRects.length).toBe(4);
  const expected = expectedPaneRects(stageBox.w, stageBox.h, plate);
  imageRects.forEach((got, i) => {
    expect(got.href, `Scheibe ${SKYLIGHT_PANES[i].id} ohne Sternenfeld-Quelle`).toContain(
      'starfield-deep-space',
    );
    expect(Math.abs(got.x - expected[i].x)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(got.y - expected[i].y)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(got.w - expected[i].w)).toBeLessThanOrEqual(1.5);
    expect(Math.abs(got.h - expected[i].h)).toBeLessThanOrEqual(1.5);
  });
  const probe = await probePixels(page, expected);
  console.log(
    `[KALTSTART] Pane-Pixelprobe: min=${probe.min.toFixed(1)} max=${probe.max.toFixed(1)} ` +
      `spread=${probe.spread.toFixed(1)} (${probe.samples} Samples)`,
  );
  expect(probe.samples).toBeGreaterThan(200);
  expect(probe.spread).toBeGreaterThan(30);

  // Struktur-Regression + Badge-Audit + Momentaufnahme.
  await strukturRegression(page);
  expect(await badgeAudit(page)).toBe(0);
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: SHOT_KALT });

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-64, REQ-GJ-69, REQ-GJ-56 — Fluss 2: Generator-Warm bis 85/7/50. */
test.fixme('QA2 Fluss 2: Generator-Warm — Wochenstart-Aufgabe bis 95/5/50, Upgrade (Kosten 60) auf 85/7/50, warmes Plate, Kapitel 2 live', async ({ page }) => {
  test.setTimeout(90000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBeNull();
  await waitForTopBar(page, { parts: '0', cells: '3', xp: '0 / 100 XP' });

  // Kapitel-Fortschritt live: vor dem Upgrade steht Kapitel 1 im DOM.
  await expect(page.getByTestId('venture-chapter')).toContainText('Kapitel 1');

  // Aufgabe anlegen: Titel, Kategorie Projekt, Gewicht Standard, 2 Unterpunkte.
  await page.getByTestId('venture-dock-tasks').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible();
  await createTask(page, {
    title: TASK_TITLE,
    category: 'Projekt',
    weight: 'standard',
    items: [ITEM_ONE, ITEM_TWO],
    expectPreview: REWARD_LINE,
  });
  const card = page.locator(`[data-testid="planner-card"][data-title="${TASK_TITLE}"]`);
  await expect(card).toBeVisible();

  // Beide Unterpunkte abhaken: +2 x (10 Bauteile, 5 XP) -> 20/3/10.
  await card.locator(`[data-testid="planner-check-box"][aria-label="${ITEM_ONE}"]`).click();
  await card.locator(`[data-testid="planner-check-box"][aria-label="${ITEM_TWO}"]`).click();
  await waitForTopBar(page, { parts: '20', cells: '3', xp: '10 / 100 XP' });

  // Aufgabe erledigen: +75/+2/+40 -> 95 Bauteile / 5 Zellen / 50 XP.
  await card.getByTestId('planner-complete').click();
  await waitForTopBar(page, { parts: '95', cells: '5', xp: '50 / 100 XP' });
  const afterTask = await readTopBar(page);
  await expectGanzzahl(afterTask);

  // Stationen-Drawer: Generator-Karte mit Kosten 60, Upgrade bucht exakt.
  await page.getByTestId('venture-dock-stations').click();
  await expect(page.getByTestId('station-card-generator')).toBeVisible();
  await expect(page.getByTestId('station-cost-generator')).toHaveText('60 Bauteile');
  await page.getByTestId('station-upgrade-generator').click();

  // TopBar exakt 85 / 7 / 50 (95 - 60 + ch1-Bonus 50; 5 + 2) mit Ganzzahl-Beweis.
  await waitForTopBar(page, { parts: '85', cells: '7', xp: '50 / 100 XP' });
  const warm1 = await readTopBar(page);
  expect(warm1).toEqual({ parts: '85', cells: '7', stardust: '0', xp: '50 / 100 XP' });
  await expectGanzzahl(warm1);

  // ch1-Bonus-Floating war im DOM (Karte der Stationen): +50 Bauteile, +2 Zellen.
  await expect(page.getByTestId('station-float-generator')).toHaveText(WARM_FLOAT, { timeout: 5000 });
  console.log(`[WARM] Floating im DOM: ${WARM_FLOAT} · TopBar 85/7/50`);

  // Stufe 1, Effekt-Klartext und Generator-Rate in der TopBar.
  await expect(page.getByTestId('station-effect-generator')).toHaveText('Produziert 12 Bauteile pro Minute');
  await expect(page.getByTestId('venture-rate')).toHaveText('+12/min');

  // Kapitel schaltet LIVE (ohne Reload) auf Kapitel 2.
  await expect(page.getByTestId('venture-chapter')).toContainText('Kapitel 2');

  // Warmes Plate blendet weich: Notstrom aus, Bernstein an.
  await page.waitForFunction(
    () => {
      const read = (frag: string): number => {
        const el = Array.from(document.querySelectorAll('img')).find((i) => i.src.includes(frag));
        return el === undefined ? -1 : parseFloat(getComputedStyle(el).opacity);
      };
      return read('workshop-cutaway-warm') > 0.9 && read('workshop-cutaway-emergency') < 0.1;
    },
    undefined,
    { timeout: 10000 },
  );

  // Momentaufnahme (dokumentierte Wahl): GERADE GESCHLOSSENER Drawer — der
  // volle warme Raum mit TopBar 85/7/50 + Kapitel 2 ist der staerkste
  // Warm-Beweis (der offene Drawer dimmt die Szene per Backdrop ~60 %,
  // Pixelmessung 0,07 % Amber-Flaeche vs. ~8,5 % geschlossen); Generator-
  // Karte, Effekt-Klartext und Floating sind per DOM-Assert bewiesen.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: SHOT_WARM });

  // Struktur-Regression (Buehnen-Freiheit bei geschlossenem Drawer) +
  // Badge-Audit im Endzustand.
  await strukturRegression(page);
  expect(await badgeAudit(page)).toBe(0);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-65, REQ-GJ-66, REQ-GJ-69 — Fluss 3: Expedition bis zur geoeffneten Kiste. */
test.fixme('QA2 Fluss 3: Expedition Trümmergürtel — Abflug-Transform, wartende Kiste ohne Spoiler, Öffnen bucht erst, exakte Kistenzahlen', async ({ page }) => {
  test.setTimeout(150000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBeNull();

  // FORTSETZUNG DESSELBEN KONTEXTS: kompletter Generator-Wiederholungslauf im
  // selben Test (alles echte UI-Buchungen; 7 Zellen >= 1 Startkosten).
  await generatorFlowBisWarm(page);
  const p0 = await readTopBar(page);
  const parts0 = Number(p0.parts);
  expect(parts0).toBe(85);

  // Expedition Sektor 1 (Trümmergürtel) starten: Zellenabzug im Start-Commit.
  await page.getByTestId('venture-dock-expeditions').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible();
  await expect(page.getByTestId('sector-card-s1')).toBeVisible();
  await expect(page.getByTestId('sector-cost-s1')).toHaveText('1 Energiezelle');
  await page.getByTestId('sector-start-s1').click();

  // Abflug-Transform-Beweis: das departing-Img bewegt sich Richtung Dachfenster
  // (GPU-transform only, ~1 s; die Probe nimmt die erste Bewegung mit).
  const liftHandle = await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-drone-flight="departing"] img');
      if (el === null) return '';
      const t = getComputedStyle(el).transform;
      if (t === '' || t === 'none') return '';
      const m = t.match(/matrix(3d)?\(([^)]+)\)/);
      if (m === null) return '';
      const v = m[2].split(',').map(Number);
      const tx = m[1] === '3d' ? v[12] : v[4];
      const ty = m[1] === '3d' ? v[13] : v[5];
      if (Math.abs(tx) < 0.5 && Math.abs(ty) < 0.5) return '';
      return t;
    },
    undefined,
    { timeout: 4000 },
  );
  const liftTransform = (await liftHandle.jsonValue()) as string;
  console.log(`[ABFLUG] Transform-Beweis departing-Img: ${liftTransform}`);

  // Drohne verschwunden, Laufzeit-Karte + Restzeit sichtbar, Zellen 6, Saum an.
  await expect(page.locator('[data-drone-flight]')).toHaveCount(0, { timeout: 3000 });
  await expect(page.getByTestId('expedition-live-card')).toBeVisible();
  await expect(page.getByTestId('expedition-restzeit')).toBeVisible();
  await expect(page.getByTestId('ramp-seam')).toBeVisible();
  await waitForTopBar(page, { cells: '6' });
  console.log('[ABFLUG] Drohne away, Restzeit-Karte im Drawer, Zellen 7 -> 6');

  // Drawer schliessen; ~20 s Basisflugzeit abwarten, bis die Kiste landet.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);
  await page.waitForSelector('[data-testid="crate-on-pad"]', { timeout: 35000 });

  // Dock-Tab-Punkt (Fundkiste bereit) und Drohne zurueck auf dem Pad.
  await expect(page.getByTestId('venture-dock-crate-dot')).toBeVisible();
  await expect(page.locator('[data-drone-flight]')).toHaveAttribute('data-drone-flight', 'seated');

  // KEIN SPOILER: Bauteile-Zaehler == Vor-Flug-Wert + Generatorproduktion,
  // OHNE Kistenertrag (mindestens +40) — Vorher-Wert ist 85 (Fluss-2-Ende).
  const p1 = await readTopBar(page);
  const parts1 = Number(p1.parts);
  const produced = parts1 - parts0;
  const save1 = await readSave(page);
  const launchedAtMs = save1?.expedition.launchedAtMs ?? null;
  const elapsedSec = launchedAtMs === null ? -1 : Math.round((Date.now() - launchedAtMs) / 1000);
  console.log(
    `[KISTE-WARTET] parts ${parts0} -> ${parts1} (Generatorproduktion +${produced} bei ` +
      `${elapsedSec}s Flugzeit, Rate 12/min) — Kistenertrag NICHT gebucht`,
  );
  expect(produced).toBeGreaterThanOrEqual(0);
  expect(produced).toBeLessThanOrEqual(12);
  expect(p1.stardust).toBe('0');
  expect(p1.cells).toBe('6');
  await expectGanzzahl(p1);

  // Expeditionen-Drawer: Fundkisten-Karte statt Laufzeit-Karte (Restzeit vorbei).
  await page.getByTestId('venture-dock-expeditions').click();
  await expect(page.getByTestId('expedition-crate-card')).toBeVisible();
  await expect(page.getByTestId('expedition-live-card')).toHaveCount(0);
  await expect(page.getByTestId('ramp-seam')).toHaveCount(0);
  await page.getByTestId('expedition-goto-crate').click();
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);

  // SHOT A: wartende Kiste auf der Rampe, Restzeit vorbei, TopBar ohne Ertrag.
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: SHOT_KISTE_WARTET });

  // OEFFNEN BUCHT ERST: Vorher-Stand unmittelbar vor dem Klick (atomar).
  const before = await readTopBar(page);
  const partsBefore = Number(before.parts);
  const saveBefore = await readSave(page);
  const inventoryBefore = saveBefore?.inventory ?? {};
  await page.getByTestId('crate-open-button').click();
  await expect(page.getByTestId('crate-ceremony')).toBeVisible({ timeout: 5000 });

  // Zeremonie: ruhige Enthuellung zuerst, ERST DANACH die Ergebnis-Klartext-Karte.
  await expect(page.getByTestId('crate-reveal')).toBeVisible();
  await page.waitForSelector('[data-testid="crate-result"]', { timeout: 5000 });

  // Ergebnis-Klartext: exakte Kisten-Beute (Bauteile aus der Sektorspanne 40..70).
  const partsText = (await page.getByTestId('crate-result-parts').textContent()) ?? '';
  const lootParts = Number(partsText.match(/\+(\d+) Bauteile/)?.[1] ?? '-1');
  expect(Number.isInteger(lootParts)).toBe(true);
  expect(lootParts).toBeGreaterThanOrEqual(40);
  expect(lootParts).toBeLessThanOrEqual(70);

  // EXAKT-DANACH-Buchung: Bauteile steigen ERST mit dem Klick um exakt die
  // Kisten-Beute (Vorher/Nachher-DOM-Assert; +1 toleriert den parallel
  // weiterlaufenden Generator, dokumentiert im Log).
  const after = await readTopBar(page);
  const partsAfter = Number(after.parts);
  const delta = partsAfter - partsBefore;
  console.log(
    `[KISTE-OEFFNEN] parts ${partsBefore} -> ${partsAfter} (+${delta}; Ergebnis-Karte ` +
      `"${partsText.trim()}") · Staub ${before.stardust} -> ${after.stardust} · Zellen ${before.cells} -> ${after.cells}`,
  );
  expect(delta).toBeGreaterThanOrEqual(lootParts);
  expect(delta).toBeLessThanOrEqual(lootParts + 1);
  expect(after.stardust).toBe('0');
  expect(after.cells).toBe('6');
  await expectGanzzahl(after);

  // Material-Zeugen: Ergebnis-Karte listet die Loot-Materialien als Klartext;
  // der ch2-Grant (+1 Kupferspule, +1 Messing-Ritzel) materialisiert atomar
  // mit der OEffnung — Save-Poll auf den debounced Origin-Key.
  const materialTexts = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-testid^="crate-result-material-"]')).map(
      (el) => el.textContent ?? '',
    ),
  );
  console.log(
    `[KISTE-OEFFNEN] Material-Klartexte: ${materialTexts.join(' | ') || '<keine gezogen>'} ` +
      `(Inventar vorher: ${JSON.stringify(inventoryBefore)})`,
  );
  await page.waitForFunction(
    (key) => {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return false;
      const inv = (JSON.parse(raw) as { inventory: Record<string, number> }).inventory;
      return inv.kupferspule >= 1 && inv.messingRitzel >= 1;
    },
    SAVE_KEY,
    { timeout: 8000 },
  );

  // Kapitel 2 erreicht: Anzeige schaltet live auf Kapitel 3 (ohne Reload).
  await expect(page.getByTestId('venture-chapter')).toContainText('Kapitel 3');

  // SHOT B: Ergebnis-Karte + neue TopBar-Zahlen.
  await page.screenshot({ path: SHOT_KISTE_OFFEN });

  // „Weiter": Kiste verschwindet, das Pad bleibt frei, die Drohne bleibt Motiv.
  await page.getByTestId('crate-close').click();
  await expect(page.getByTestId('crate-ceremony')).toHaveCount(0, { timeout: 3000 });
  await expect(page.getByTestId('crate-on-pad')).toHaveCount(0);
  await expect(page.locator('[data-drone-flight]')).toHaveAttribute('data-drone-flight', 'parked');

  await strukturRegression(page);
  expect(await badgeAudit(page)).toBe(0);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-53, REQ-GJ-63, REQ-GJ-67 — Fluss 4a: calm-Stille des gleichen Spielstands. */
test.fixme('QA2 Fluss 4a: calm-Vergleich — gleicher Spielstand still (Drohne ohne Bewegung, Okafor an Werkbank, kein Saum-Verlauf)', async ({ page }) => {
  test.setTimeout(60000);
  const sink: string[] = [];
  attachCleanliness(page, sink);

  // Legitime Save-Injektion (Origin-Key, Produktcode unberuehrt): Generator
  // Stufe 1, Drohne idle — identischer Spielstand wie Fluss 4b.
  const save = buildIdleWarmSave();
  await page.addInitScript(
    (s) => window.localStorage.setItem('gamejam.venture.v4', JSON.stringify(s)),
    save,
  );
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  await waitForSceneVisible(page);

  // Injektion nimmt: 85/7/50 + Kapitel 2 (ch1 erreicht), warmes Plate.
  await waitForTopBar(page, { parts: '85', cells: '7', xp: '50 / 100 XP' });
  await expect(page.getByTestId('venture-chapter')).toContainText('Kapitel 2');
  const warm = await readPlateOpacities(page);
  expect(warm.warm).toBeGreaterThan(0.9);
  expect(warm.emergency).toBeLessThan(0.1);

  // calm ueber die EINE Reiz-Flaeche aktivieren (UI-echt, ohne Reload).
  await page.getByTestId('venture-sense-calm').click();
  await expect(page.getByTestId('venture-sense-calm')).toHaveAttribute('aria-pressed', 'true');

  // Stillstand-Gesetz: Drohne ohne Bewegung (keine Bob-Animation, transform
  // identisch ueber zwei Proben), Okafor an der Werkbank, KEIN Saum-Verlauf
  // (Rampen-Marke und Signal-Streifen abwesend), Ofen- und Lichtreflex-Aus.
  const still = await page.evaluate(() => {
    const drone = document.querySelector('[data-drone-flight="parked"] img');
    const scene = document.querySelector('[data-testid="venture-stage"]');
    return {
      droneAnimation: drone === null ? '<FEHLT>' : getComputedStyle(drone).animationName,
      droneTransform: drone === null ? '<FEHLT>' : getComputedStyle(drone).transform,
      okaforPose: document.querySelector('[data-testid="okafor-actor"]')?.getAttribute('data-okafor-pose') ?? '<FEHLT>',
      rampSeam: document.querySelectorAll('[data-testid="ramp-seam"]').length,
      signalStrip: document.querySelectorAll('[data-testid="skylight-signal-strip"]').length,
      sheenCount:
        scene === null
          ? -1
          : Array.from(scene.querySelectorAll('span')).filter((el) =>
              getComputedStyle(el).animationName.startsWith('wk-sheen'),
            ).length,
      ovenCount:
        scene === null
          ? -1
          : Array.from(scene.querySelectorAll('div')).filter((el) =>
              getComputedStyle(el).animationName.startsWith('wk-oven'),
            ).length,
    };
  });
  expect(still.droneAnimation).toBe('none');
  expect(still.okaforPose).toBe('bench');
  expect(still.rampSeam).toBe(0);
  expect(still.signalStrip).toBe(0);
  expect(still.sheenCount).toBe(0);
  expect(still.ovenCount).toBe(0);

  // Drohne ueber eine zweite Probe regungslos (transform-identisch).
  await page.waitForTimeout(1200);
  const probeB = await page.evaluate(() => {
    const drone = document.querySelector('[data-drone-flight="parked"] img');
    return drone === null ? '<WEG>' : getComputedStyle(drone).transform;
  });
  expect(probeB).toBe(still.droneTransform);
  const pose2 = await readOkafor(page);
  expect(pose2.pose).toBe('bench');
  console.log(
    `[CALM] Drohne animation=${still.droneAnimation} transform=${still.droneTransform} · ` +
      `Okafor bench · Saum 0 · Signal 0 · Lichtreflexe ${still.sheenCount} · Ofen ${still.ovenCount}`,
  );

  // Struktur + Badge + Vergleichs-Schuss (gleicher Kameraausschnitt wie 4b).
  await strukturRegression(page);
  expect(await badgeAudit(page)).toBe(0);
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: SHOT_CALM });

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-53, REQ-GJ-63, REQ-GJ-67 — Fluss 4b: vivid-Leben desselben Spielstands. */
test.fixme('QA2 Fluss 4b: vivid-Vergleich — Drohne bobbt, Signal-Streifen (Force-Due-Hook), Ofen- und Lichtreflex-Spuren', async ({ page }) => {
  test.setTimeout(60000);
  const sink: string[] = [];
  attachCleanliness(page, sink);

  // Gleicher injizierter Spielstand wie 4a; der DEV-TESTHAKEN ?signalForceDue=1
  // erzwingt das sofort faellige Dachfenster-Signal MIT laufendem Fenster —
  // ohne den Query-Parameter existiert dieser Pfad nicht (dokumentiert).
  const save = buildIdleWarmSave();
  await page.addInitScript(
    (s) => window.localStorage.setItem('gamejam.venture.v4', JSON.stringify(s)),
    save,
  );
  await page.goto('/?signalForceDue=1');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  await waitForSceneVisible(page);
  await waitForTopBar(page, { parts: '85', cells: '7', xp: '50 / 100 XP' });

  // vivid ueber die EINE Reiz-Flaeche aktivieren (UI-echt, ohne Reload).
  await page.getByTestId('venture-sense-vivid').click();
  await expect(page.getByTestId('venture-sense-vivid')).toHaveAttribute('aria-pressed', 'true');

  // Unterschiedszeuge im DOM/Styles: Drohne bobbt (wk-drone-bob), Signal-
  // Streifen samt Klick-Flaeche sichtbar (0,85 Deckkraft), Ofen pulst
  // (wk-oven-vivid), zwei wandernde Lichtreflexe (wk-sheen).
  const vivid = await page.evaluate(() => {
    const drone = document.querySelector('[data-drone-flight="parked"] img');
    const scene = document.querySelector('[data-testid="venture-stage"]');
    const strip = document.querySelector('[data-testid="skylight-signal-strip"]');
    return {
      droneAnimation: drone === null ? '<FEHLT>' : getComputedStyle(drone).animationName,
      droneTransform: drone === null ? '<FEHLT>' : getComputedStyle(drone).transform,
      signalStrip: document.querySelectorAll('[data-testid="skylight-signal-strip"]').length,
      signalButton: document.querySelectorAll('[data-testid="skylight-signal"]').length,
      stripOpacity: strip === null ? -1 : parseFloat(getComputedStyle(strip).opacity),
      sheenCount:
        scene === null
          ? -1
          : Array.from(scene.querySelectorAll('span')).filter((el) =>
              getComputedStyle(el).animationName.startsWith('wk-sheen'),
            ).length,
      ovenCount:
        scene === null
          ? -1
          : Array.from(scene.querySelectorAll('div')).filter((el) =>
              getComputedStyle(el).animationName.startsWith('wk-oven'),
            ).length,
    };
  });
  expect(vivid.droneAnimation).toBe('wk-drone-bob');
  expect(vivid.signalStrip).toBe(1);
  expect(vivid.signalButton).toBe(1);
  expect(vivid.stripOpacity).toBeGreaterThan(0.8);
  expect(vivid.sheenCount).toBe(2);
  expect(vivid.ovenCount).toBe(1);

  // Bewegungs-Beweis Drohne: die Bob-Welle aendert die transform zwischen
  // zwei Proben (Gegenstueck zur identischen Probe im calm-Schuss).
  const t1 = vivid.droneTransform;
  await page.waitForTimeout(700);
  const t2 = await page.evaluate(() => {
    const drone = document.querySelector('[data-drone-flight="parked"] img');
    return drone === null ? '<WEG>' : getComputedStyle(drone).transform;
  });
  expect(t2).not.toBe(t1);
  console.log(
    `[VIVID] Drohne animation=${vivid.droneAnimation} ${t1} -> ${t2} · Signal-Streifen ` +
      `opacity=${vivid.stripOpacity} · Lichtreflexe ${vivid.sheenCount} · Ofen ${vivid.ovenCount}`,
  );

  // Vergleichs-Schuss im selben Kameraausschnitt (Streifen im 6-s-Fenster).
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  await page.screenshot({ path: SHOT_VIVID });

  await strukturRegression(page);
  expect(await badgeAudit(page)).toBe(0);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});



// LEGACY-IA-HINWEIS (Stufe 2 QA): Die mit 'test.fixme' markierten Fluesse
// stammen aus der VOR-Phase-6-Welt (Drawer-Planer, Werkstatt-Default) und
// waren bereits VOR der Aether-Chronik unvereinbar mit dem Ein-Seiten-
// Cockpit. Nachfolge-Abdeckung: venture-phase6-cockpit.spec.ts und
// venture-phase7-clarity.spec.ts (beide gruen). Migration auf das neue
// Chrome ist offen und in studio/HANDOFF.md vermerkt.
