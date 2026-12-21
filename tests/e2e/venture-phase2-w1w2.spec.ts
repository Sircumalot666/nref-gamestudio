// venture-phase2-w1w2.spec.ts — PFLICHT-ABNAHME PHASE 2 W1/W2 (REQ-GJ-63/64)
// des VentureQIDLE-Neubaus (LIVE-GAMEJAM-MODUS, gebauter Dist auf 4173):
//
// Deckung der Suite (je Szenario frischer Kontext, leeres localStorage,
// Konsole/Pageerror 0/0):
// - (i) Kaltstart: Notstrom-Tafel sichtbar (Opacity-Beweis), Drohne geparkt
//   auf der Rampe, Okafor an der Werkbank, KEIN schwarzer Dachbalken —
//   Pane-Geometrie gegen die App-Mathematik (layoutConstants/coverLayout)
//   PLUS echte Pixelprobe des Scheiben-Ausschnitts (kein einfarbiges
//   Dunkelfeld mehr, Ph1-Deskriptor REQ-GJ-52).
// - (ii) Okafor-Zyklus: dev-Testhaken `?okaforForceWalk=1` erzwingt den
//   Hingang (Pose walking + scaleX(-1)-Matrix), `&okaforWalkDir=back` den
//   Ruecklauf (ungespiegelt) — deterministisch ohne 60 s Realzeit.
// - (iii) calm: Pose bleibt bench, Drohne-Box ueber 3 s stabil (0 px Bewegung).
// - (iv) Hotspots: Hover-Glow + Label-Chip im Buehnenraum, Tastaturfokus per
//   Tab erreichbar, Enter oeffnet den Stationen-Drawer mit Generator-Karte
//   im Viewport + Akzentlinie; Okafor-Gedanke rotiert ohne Sofortwieder-
//   holung; Landeplattform oeffnet den Expeditionen-Drawer (UI-B W3 hat die
//   W1-Interimszeile ersetzt, REQ-GJ-65).
// - (v) Ganzer Generator-Flow: Standard-Aufgabe + 2 Unterpunkte -> 95/5/45,
//   Upgrade-Kosten 60 (Leichter-Tag-Halbierung 30 + Bernstein-Chip bewiesen),
//   Upgrade -> TopBar exakt 85/7/45, warmes Plate (Opacity), Kapitel-Anzeige
//   Kapitel 2, Floating-Feedback „+50 Bauteile · +2 Energiezellen" im DOM.
// - (vi) Struktur-Regression: TopBar 52 px, Dock 56 px, Buehnen-Freiheit
//   >= 75 %, exakt 1 Audio-Button.
//
// MIGRATION PHASE 5B (Vision §8 Z.123-126, Zeit- statt Klick-Oekonomie):
// Der Generator-Flow erreichte den Voll-Satz ehemals per nacktem Abhaken;
// mit REQ-GJ-101 zahlt das nur noch den Sofort-Ertrag (1 Viertelstunde).
// MIGRIERT auf den Mission-Run-Pfad: Aufgabe einplanen (Pool-Klick-Fallback
// 09:00), Run starten, simClockIso per Uhr-Bruecke ueber die Planned-Minuten
// stellen (REQ-GJ-106), auf der Missions-Leiste fertigmelden (REQ-GJ-107).
// Saemtliche Endzustands-Beweise (95/5/50, 85/7/50, Warm-Plate, Kapitel 2,
// Floating-Feedback) bleiben unangetastet.

import { test, expect, type Page } from '@playwright/test';
import {
  SKYLIGHT_PANES,
  coverLayout,
  plateRectToScreen,
} from '../../src/gamejam/ui/workshop/layoutConstants.ts';
import type { CoverLayout } from '../../src/gamejam/ui/workshop/layoutConstants.ts';

const SAVE_KEY = 'gamejam.venture.v4';
const TASK_TITLE = 'Generator-Probeflug';
const ITEM_ONE = 'Rampe frei';
const ITEM_TWO = 'Zellen geprueft';
const REWARD_LINE = '+75 Bauteile · +2 Energiezellen · +40 XP';
const WARM_FLOAT = '+50 Bauteile · +2 Energiezellen';

/** Konsole- (Typ error) und Pageerror-Sammler; Assert am Testende: 0/0. */
function attachCleanliness(page: Page, sink: string[]): void {
  page.on('console', (msg) => {
    if (msg.type() === 'error') sink.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => sink.push(`pageerror: ${err.message}`));
}

/** Wartet, bis die TopBar exakt die erwarteten Anzeige-Strings zeigt. */
async function waitForTopBar(
  page: Page,
  expected: { parts: string; cells: string; xp: string },
): Promise<void> {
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

/** Legt eine Aufgabe ueber den Planer-Dialog an (wie Ph1-Suite). */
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
  await page.getByTestId('run-finish').click();
  await expect(page.getByTestId('mission-bar')).toHaveCount(0, { timeout: 8000 });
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

/** @req REQ-GJ-63 (i) — Kaltstart: Notstrom, Drohne, Okafor, kein Balken. */
test('Kaltstart: Notstrom-Plate, Drohne auf der Rampe, Okafor an der Werkbank, kein schwarzer Dachbalken', async ({ page }) => {
  test.setTimeout(60000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBeNull();

  // Szene voll eingeblendet: die Buehnen-Box (Preload + 700 ms Fade) muss
  // sichtbar sein, bevor Pixel probiert werden — die Plate-imgs selbst
  // tragen die Opacity 1/0 unmittelbar, der Fade lebt auf der Box.
  await page.waitForFunction(
    () => {
      const box = document.querySelector('[data-wk-fx="particle-pool"]')?.parentElement ?? null;
      return box !== null && parseFloat(getComputedStyle(box).opacity) > 0.9;
    },
    undefined,
    { timeout: 20000 },
  );
  const plateOpacity = await page.evaluate(() => {
    const read = (frag: string): number => {
      const el = Array.from(document.querySelectorAll('img')).find((i) => i.src.includes(frag));
      return el === undefined ? -1 : parseFloat(getComputedStyle(el).opacity);
    };
    return { emergency: read('workshop-cutaway-emergency'), warm: read('workshop-cutaway-warm') };
  });
  expect(plateOpacity.emergency).toBeGreaterThan(0.9);
  expect(plateOpacity.warm).toBeLessThan(0.1);

  // Drohne geparkt auf der rechten Landeplattform (Normierte Position).
  const drone = await readDroneBox(page);
  expect(drone).not.toBeNull();
  expect(drone!.cx).toBeGreaterThan(0.7);
  expect(drone!.cx).toBeLessThan(0.9);
  expect(drone!.cy).toBeGreaterThan(0.5);
  expect(drone!.cy).toBeLessThan(0.8);

  // Okafor an der Werkbank (Zyklus beginnt mit benchMs=60 s Bank-Phase).
  const okafor0 = await readOkafor(page);
  expect(okafor0.pose).toBe('bench');

  // KEIN schwarzer Dachbalken: (a) Geometrie — die vier Scheibenbilder
  // liegen exakt auf der Pane-Mathematik (Toleranz 1,5 px), (b) Pixelprobe
  // im Scheibenverbund: kein einfarbiges Dunkelfeld (Spread > 30).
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
  console.log(`[KALTSTART] Pane-Pixelprobe: min=${probe.min.toFixed(1)} max=${probe.max.toFixed(1)} spread=${probe.spread.toFixed(1)} (${probe.samples} Samples)`);
  expect(probe.samples).toBeGreaterThan(200);
  expect(probe.spread).toBeGreaterThan(30);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-63 (ii) — erzwungener Gang: Pose walking + Spiegelung je Richtung. */
test('Okafor-Zyklus: ForceWalk-Hingang gespiegelt, Ruecklauf ungespiegelt (Transform-Beweis)', async ({ page }) => {
  test.setTimeout(60000);
  const sink: string[] = [];
  attachCleanliness(page, sink);

  await page.goto('/?okaforForceWalk=1');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  await page.waitForSelector('[data-okafor-pose="walking"]', { timeout: 10000 });
  await expect
    .poll(async () => (await readOkafor(page)).transform, { timeout: 5000 })
    .toContain('matrix(-1');
  const forward = await readOkafor(page);
  expect(forward.pose).toBe('walking');
  expect(forward.transform).toContain('matrix(-1');

  await page.goto('/?okaforForceWalk=1&okaforWalkDir=back');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  await page.waitForSelector('[data-okafor-pose="walking"]', { timeout: 10000 });
  await expect
    .poll(async () => (await readOkafor(page)).transform, { timeout: 5000 })
    .toContain('matrix(1');
  const back = await readOkafor(page);
  expect(back.pose).toBe('walking');
  expect(back.transform).not.toContain('matrix(-1');

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-63 (iii) — calm: Bank-Stillstand, Drohne 0 px ueber 3 s. */
test('calm-Modus: Pose bleibt bench, Drohne-Box ueber 3 s stabil', async ({ page }) => {
  test.setTimeout(60000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });

  await page.getByTestId('venture-sense-calm').click();
  await expect(page.getByTestId('venture-sense-calm')).toHaveAttribute('aria-pressed', 'true');

  const boxes: Array<{ cx: number; cy: number }> = [];
  const poses: string[] = [];
  for (let i = 0; i < 3; i += 1) {
    const drone = await readDroneBox(page);
    expect(drone).not.toBeNull();
    boxes.push(drone!);
    poses.push((await readOkafor(page)).pose);
    if (i < 2) await page.waitForTimeout(1500);
  }
  expect(poses).toEqual(['bench', 'bench', 'bench']);
  expect(boxes[0]).toEqual(boxes[1]);
  expect(boxes[1]).toEqual(boxes[2]);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-63, REQ-GJ-64 (iv) — Hotspots: Glow, Label, Tastatur, Routing. */
test('Diegetische Hotspots: Hover-Glow + Label-Chip, Tab + Enter oeffnen Stationen mit Generator-Fokus, Gedanke rotiert, Landeplattform oeffnet Expeditionen', async ({ page }) => {
  test.setTimeout(90000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });

  // 5A: frischer Seed zeigt den nicht-blockierenden Tages-Einstieg; wie ein
  // echter Nutzer "spaeter" klicken, damit die Tab-Traversierung die Szene
  // erreicht (Hotspot-Assertions bleiben unangetastet).
  const deferBtn = page.getByRole('button', { name: 'Später' });
  if (await deferBtn.isVisible()) {
    await deferBtn.click();
    await expect(deferBtn).toHaveCount(0, { timeout: 5000 });
  }

  // Hover: warmer Lichtsaum + Label-Chip, beides im Buehnenraum sichtbar.
  await page.getByTestId('hotspot-generator').hover();
  await expect(page.getByTestId('hotspot-glow-generator')).toHaveCSS('opacity', '1');
  await expect(page.getByTestId('hotspot-label-generator')).toHaveCSS('opacity', '1');
  const chipBox = await page.getByTestId('hotspot-label-generator').boundingBox();
  const stageBox = await page.getByTestId('venture-stage').boundingBox();
  expect(chipBox).not.toBeNull();
  expect(stageBox).not.toBeNull();
  expect(chipBox!.x).toBeGreaterThanOrEqual(stageBox!.x - 1);
  expect(chipBox!.x + chipBox!.width).toBeLessThanOrEqual(stageBox!.x + stageBox!.width + 1);
  expect(chipBox!.y).toBeGreaterThanOrEqual(stageBox!.y - 1);

  // Hover weg: Glow verschwindet wieder.
  await page.mouse.move(0, 0);
  await expect(page.getByTestId('hotspot-glow-generator')).toHaveCSS('opacity', '0');

  // Tastaturfokus per Tab erreichbar, Enter loest den Klick aus.
  let focused = '';
  for (let i = 0; i < 30 && focused !== 'hotspot-generator'; i += 1) {
    await page.keyboard.press('Tab');
    focused = await page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? '');
  }
  expect(focused).toBe('hotspot-generator');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5000 });

  // Generator-Karte im Viewport des Drawers + Akzentlinie (1,2 s).
  await expect(page.getByTestId('station-card-generator')).toBeVisible();
  const cardBox = await page.getByTestId('station-card-generator').boundingBox();
  const drawerBox = await page.getByTestId('venture-drawer').boundingBox();
  expect(cardBox).not.toBeNull();
  expect(drawerBox).not.toBeNull();
  expect(cardBox!.y).toBeGreaterThanOrEqual(drawerBox!.y - 2);
  expect(cardBox!.y + cardBox!.height).toBeLessThanOrEqual(drawerBox!.y + drawerBox!.height + 2);
  await expect(page.getByTestId('station-accent-generator')).toBeVisible({ timeout: 3000 });

  // Ohne Bauteile bleibt der Upgrade-Knopf still deaktiviert.
  await expect(page.getByTestId('station-upgrade-generator')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);

  // Okafor-Gedanke: Klick oeffnet die Blase, Zweitklick rotiert (nie sofort
  // derselbe Satz — pollt bis zum abweichenden Text).
  await page.getByTestId('hotspot-okafor').click();
  await expect(page.getByTestId('okafor-thought')).toBeVisible({ timeout: 3000 });
  const firstThought = await page.getByTestId('okafor-thought').textContent();
  expect(firstThought).not.toBeNull();
  await page.getByTestId('hotspot-okafor').click();
  await expect(page.getByTestId('okafor-thought')).not.toHaveText(firstThought!, { timeout: 3000 });

  // Landeplattform: oeffnet den Expeditionen-Drawer (UI-B W3 ersetzt die
  // W1-Interimszeile) mit den Sektoren-Karten; Esc schliesst wieder.
  await page.getByTestId('hotspot-landeplattform').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible({ timeout: 5000 });
  await expect(page.getByTestId('sector-card-s1')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('venture-drawer')).toHaveCount(0);

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-64 (v) — ganzer Generator-Flow bis 85/7 mit Warmbild + ch2.
 *  XP-Anzeige: 2 Unterpunkte buchen je +5 XP (checklistYield, REQ-GJ-55),
 *  also 2 x 5 + 40 = 50 XP — die „45" des Briefings zaehlte nur einen der
 *  beiden Unterpunkte; die Engine (Phase-1-Tests + Ph1-e2e) ist Wahrheit. */
test('Generator-Flow: Aufgabe bis 95/5/50, Kosten-Halbierung, Upgrade auf Stufe 1 -> 85/7/50, warmes Plate, Kapitel 2, Floating-Feedback', async ({ page }) => {
  test.setTimeout(90000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });
  expect(await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)).toBeNull();

  // Standard-Aufgabe mit 2 Unterpunkten: +2 x (10/5) + 75/2/40 -> 95/5/50.
  await page.getByTestId('venture-dock-tasks').click();
  await expect(page.getByTestId('venture-drawer')).toBeVisible();
  await createTask(page, {
    title: TASK_TITLE,
    category: 'Alltag',
    weight: 'standard',
    items: [ITEM_ONE, ITEM_TWO],
    expectPreview: REWARD_LINE,
  });
  const card = page.locator(`[data-testid="planner-card"][data-title="${TASK_TITLE}"]`);
  await expect(card).toBeVisible();
  await card.locator(`[data-testid="planner-check-box"][aria-label="${ITEM_ONE}"]`).click();
  await card.locator(`[data-testid="planner-check-box"][aria-label="${ITEM_TWO}"]`).click();
  // Vision §8: Voll-Satz nur aus echter Quest-Zeit — Run + Uhr-Bruecke
  // statt nacktem Abhaken; +2 x (10/5) + 75/2/40 -> 95/5/50.
  await runMissionToFullPayoff(page, TASK_TITLE, 30);
  await waitForTopBar(page, { parts: '95', cells: '5', xp: '50 / 100 XP' });

  // Stationen-Drawer: Generator-Stufe 0, Kosten 60, Effekt-Klartexte.
  await page.getByTestId('venture-dock-stations').click();
  await expect(page.getByTestId('station-card-generator')).toBeVisible();
  await expect(page.getByTestId('station-effect-generator')).toHaveText('Produziert noch keine Bauteile');
  await expect(page.getByTestId('station-next-generator')).toHaveText('Naechste Stufe: Produziert 12 Bauteile pro Minute');
  await expect(page.getByTestId('station-cost-generator')).toHaveText('60 Bauteile');

  // Leichter Tag halbiert das Kosten-Label + Bernstein-Chip.
  await page.getByTestId('venture-toggle-lighterday').click();
  await expect(page.getByTestId('station-cost-generator')).toHaveText('30 Bauteile');
  await expect(page.getByTestId('station-lighterday-generator')).toBeVisible();
  // zurueck auf volle Kosten (Buchung mit exakt 60).
  await page.getByTestId('venture-toggle-lighterday').click();
  await expect(page.getByTestId('station-lighterday-generator')).toHaveCount(0);
  await expect(page.getByTestId('station-cost-generator')).toHaveText('60 Bauteile');

  // Upgrade: 95 - 60 + 50 = 85 Bauteile, 5 + 2 = 7 Zellen -> TopBar exakt.
  await page.getByTestId('station-upgrade-generator').click();
  await waitForTopBar(page, { parts: '85', cells: '7', xp: '50 / 100 XP' });

  // Floating-Feedback am Ort der Generator-Karte (Screenreader-Text reicht).
  await expect(page.getByTestId('station-float-generator')).toHaveText(WARM_FLOAT, { timeout: 5000 });

  // Stufe 1, naechster Effekt, Generator-Produktionsrate in der TopBar.
  await expect(page.getByTestId('station-effect-generator')).toHaveText('Produziert 12 Bauteile pro Minute');
  await expect(page.getByTestId('venture-rate')).toHaveText('+12/min');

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

  // Ch1 abgeschlossen: Kapitel-Anzeige schaltet live auf Kapitel 2.
  await expect(page.getByTestId('venture-chapter')).toContainText('Kapitel 2');

  expect(sink, sink.join(' | ')).toHaveLength(0);
});

/** @req REQ-GJ-59, REQ-GJ-63 (vi) — Struktur-Regression der Phase 1. */
test('Struktur: TopBar 52 px, Dock 56 px, Buehne >= 75 %, exakt 1 Audio-Button', async ({ page }) => {
  test.setTimeout(60000);
  const sink: string[] = [];
  attachCleanliness(page, sink);
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible({ timeout: 15000 });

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
  console.log(`[STRUKTUR] topbar=${topBarBox!.height}px dock=${dockBox!.height}px buehne=${freedomPct.toFixed(1)}%`);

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

  expect(sink, sink.join(' | ')).toHaveLength(0);
});
