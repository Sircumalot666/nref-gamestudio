// tcg-stage1.spec — Abnahme Stufe 1 (Aether-Chronik): 60-Min-Quest ->
// Marken-Buchung -> Pack #1 mit garantierter Epic -> Alle aufdecken ->
// 55-M-Leichttag-Einstieg -> Haendler-Kauf -> Reload-Persistenz ->
// calm/vivid Screenshots. // @req REQ-TCG-01, REQ-TCG-03, REQ-TCG-05, REQ-TCG-06

import { expect, test, type Page } from '@playwright/test';

const SAVE_KEY = 'gamejam.venture.v4';

async function seedStage1(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible();
  // Erste echte Mutation erzwingt den ersten Autosave-Blob (Debounce 1.5 s).
  await page.getByTestId('venture-sense-vivid').click(); // @req REQ-GJ-56
  await page.waitForTimeout(2200);
  await page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    if (raw === null) throw new Error('v4-Blob fehlt');
    const blob = JSON.parse(raw) as Record<string, unknown>;
    const today = new Date().toISOString().slice(0, 10);
    // Kohaerente Vorgeschichte: 180 Min gearbeitet, Marken-Ledger passend
    // gefuellt (12 Einheiten + Auftakt + Takt), 280 Marken Startguthaben.
    (blob as { dailyWorkedMinutesByDate: Record<string, number> }).dailyWorkedMinutesByDate = { [today]: 180 };
    type TcgShape = {
      marks: number;
      quarterUnitsPaidByDay: Record<string, number>;
      kickoffDays: string[];
      pulseDays: string[];
      introPackDays: string[];
      merchantSoldKeys: string[];
    };
    const tcg = blob.tcg as TcgShape;
    tcg.marks = 280;
    tcg.quarterUnitsPaidByDay = { [today]: 12 };
    tcg.kickoffDays = [today];
    tcg.pulseDays = [today];
    // Quest-Instanz (60-Min-Schaetzung, heute geplant).
    type TaskShape = {
      id: string;
      title: string;
      category: string;
      weight: string;
      status: string;
      checklist: unknown[];
      routine: boolean;
      createdAtMs: number;
      doneAtMs: number | null;
      estimatedMinutes?: number;
      scheduledDate?: string;
      startMinute?: number;
    };
    const tasks = (blob.tasks as TaskShape[]) ?? [];
    tasks.push({
      id: 'task-tcg-stage1',
      title: 'Chronik-Quest',
      category: 'Arbeit',
      weight: 'standard',
      status: 'focus',
      checklist: [],
      routine: false,
      createdAtMs: Date.now(),
      doneAtMs: null,
      estimatedMinutes: 60,
      scheduledDate: today,
      startMinute: 540,
    });
    blob.tasks = tasks;
    // Laufender Mission-Run: 61 Sekunden gealtert (echte Uhr).
    (blob as { activeRun: { taskId: string; startedAtMs: number; plannedMinutes: number } }).activeRun = {
      taskId: 'task-tcg-stage1',
      startedAtMs: Date.now() - 61 * 60_000, // @req REQ-TCG-01 — 61 Minuten gealtert
      plannedMinutes: 60,
    };
    window.localStorage.setItem(key, JSON.stringify(blob));
  }, SAVE_KEY);
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible();
}

test.describe('Aether-Chronik Stufe 1', () => {
  test('Quest-Marke -> Pack #1 Epic -> Leichttag-Einstieg -> Haendler -> Persistenz', async ({ page }) => {
    await seedStage1(page);

    // 1) 60-Min-Quest im Cockpit: Run laeuft (61 s gealtert), Abschluss zahlt.
    await page.getByTestId('go-workshop').click();
    await expect(page.getByTestId('mission-bar')).toBeVisible();
    const marksBefore = await page.getByTestId('venture-tcg-marks').locator('.tabular-nums').innerText();
    await page.getByTestId('run-finish').click();
    await expect(page.getByTestId('mission-bar')).toHaveCount(0);
    const marksAfterText = await page.getByTestId('venture-tcg-marks').locator('.tabular-nums').innerText();
    const before = Number.parseInt(marksBefore.replace(/[^\d]/g, ''), 10);
    const after = Number.parseInt(marksAfterText.replace(/[^\d]/g, ''), 10);
    expect(after - before).toBe(80); // @req REQ-TCG-01 — 4 Viertelstunden x 20

    // 2) Booster: Pack #1 (Standard) — garantiert Epic/Legendary-Kante.
    await page.getByTestId('venture-dock-booster').click();
    await expect(page.getByTestId('tcg-booster')).toBeVisible();
    await page.getByTestId('tcg-pack-standard').click();
    await expect(page.getByTestId('tcg-ritual-overlay')).toBeVisible();
    await page.getByTestId('tcg-reveal-all').click(); // @req REQ-TCG-07 — immer klickbar
    await expect(page.locator('[data-testid^="tcg-pulled-"]')).toHaveCount(4);
    const borders = await page.locator('[data-testid^="tcg-pulled-"]').evaluateAll((nodes) =>
      nodes.map((node) => ((node as HTMLElement).style.borderColor ?? '').replace(/\s+/g, '')),
    );
    const hasHighRarity = borders.some(
      (border) => border.includes('167,139,250') || border.includes('245,158,11'),
    ); // @req REQ-TCG-03 — Epic (violett) oder Legendary (bernstein)
    expect(hasHighRarity).toBe(true);
    await page.getByTestId('tcg-ritual-close').click();
    await expect(page.getByTestId('tcg-ritual-overlay')).toHaveCount(0);

    // 3) Leichter Tag -> Einstiegs-Pack fuer 55 (genau 1x).
    await page.getByTestId('venture-toggle-lighterday').click();
    await expect(page.getByTestId('tcg-pack-intro')).toBeEnabled();
    await page.getByTestId('tcg-pack-intro').click();
    await expect(page.getByTestId('tcg-ritual-overlay')).toBeVisible();
    await page.getByTestId('tcg-reveal-all').click();
    await page.getByTestId('tcg-ritual-close').click();
    await expect(page.getByTestId('tcg-pack-intro')).toBeDisabled(); // @req REQ-TCG-01 — Ledger bewacht 1x

    // 4) Haendler: erstes Angebot kaufen (0-RNG, verkauft-Status).
    await page.getByTestId('venture-dock-merchant').click();
    await expect(page.getByTestId('tcg-merchant')).toBeVisible();
    const firstOffer = page.locator('[data-testid^="tcg-buy-"]').first();
    const boughtId = await firstOffer.getAttribute('data-testid'); // @req REQ-TCG-05 — Karten-Id merken
    await firstOffer.click();
    await expect(page.getByTestId('tcg-merchant-notice')).toContainText('gekauft');

    // 5) Reload-Persistenz: Marken und Verkauf bleiben.
    const marksPersistent = await page.getByTestId('venture-tcg-marks').locator('.tabular-nums').innerText();
    await page.reload();
    await expect(page.getByTestId('venture-topbar')).toBeVisible();
    expect(await page.getByTestId('venture-tcg-marks').locator('.tabular-nums').innerText()).toBe(marksPersistent);
    await page.getByTestId('venture-dock-merchant').click();
    const boughtCardId = (boughtId ?? '').replace('tcg-buy-', ''); // @req REQ-TCG-05
    const soldRow = page.locator(`[data-card-id="${boughtCardId}"]`); // @req REQ-TCG-05 — idempotente Verkaufsanzeige
    await expect(soldRow).toContainText('Heute verkauft');

    // 6) Reiz-Vergleich: vivid vs calm Screenshots der Booster-Ansicht.
    await page.getByTestId('venture-dock-booster').click();
    await page.getByTestId('venture-sense-vivid').click();
    await expect(page.getByTestId('tcg-booster')).toBeVisible();
    await page.screenshot({ path: 'tests/e2e/screenshots/tcg-stage1-vivid.png', fullPage: false });
    await page.getByTestId('venture-sense-calm').click();
    await expect(page.getByTestId('tcg-booster')).toBeVisible();
    await page.screenshot({ path: 'tests/e2e/screenshots/tcg-stage1-calm.png', fullPage: false });
  });
});


