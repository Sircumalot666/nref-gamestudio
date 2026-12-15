// NACHTWACHE α — Full-Mode-Abnahme: Start- und Aktiv-Zustand als Screenshots.
// Lauft NUR gegen einen mit VITE_APP_MODE=full gebauten Dist (siehe
// playwright.full.config.ts); der Thesis-Suite bleibt unberuehrt.

import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOTS_DIR = path.resolve(process.cwd(), 'tests', 'e2e', 'screenshots');

function coreScreenPos(page: import('@playwright/test').Page): { x: number; y: number } {
  const vp = page.viewportSize() ?? { width: 1440, height: 900 };
  const s = Math.min(vp.width / 1600, vp.height / 900);
  const ox = (vp.width - 1600 * s) / 2;
  const oy = (vp.height - 900 * s) / 2;
  return { x: ox + 800 * s, y: oy + 560 * s };
}

async function clickWhenEnabled(locator: ReturnType<import('@playwright/test').Locator>): Promise<void> {
  await expect(async () => {
    await locator.click({ trial: true });
  }).toPass({ timeout: 90000, intervals: [400] });
  await locator.click();
}

test('NACHTWACHE: Startzustand und aktiver Spielzustand', async ({ page }) => {
  test.setTimeout(150000);
  fs.mkdirSync(SHOTS_DIR, { recursive: true });

  await page.goto('/');
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible({ timeout: 20000 });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(SHOTS_DIR, 'iter1-start.png') });

  // Kern beleben: drei Taps (degressiv, aber spuerbar).
  const core = coreScreenPos(page);
  for (let i = 0; i < 3; i++) {
    await page.mouse.click(core.x, core.y);
    await page.waitForTimeout(240);
  }

  // Erste echte Aufgabe in zwei Eingaben anlegen. Der Composer kann sich
  // durch Beat 3 bereits von selbst geoeffnet haben — Pillen-Klick ist dann
  // ein No-op bzw. entfaellt.
  const pill = page.getByRole('button', { name: /Neue Aufgabe/ });
  if (await pill.isVisible().catch(() => false)) await pill.click();
  const input = page.getByLabel('Neue echte Aufgabe benennen');
  await input.fill('Kapitel 2 Literaturliste sichten');
  await input.press('Enter');

  // Abschluss 1: Zeremonie meldet sich via aria-live.
  await page.getByRole('button', { name: /Abschließen/ }).first().click();
  await expect(page.locator('[aria-live="polite"]')).toContainText('Stern gezuendet', { timeout: 4000 });
  await page.waitForTimeout(1100);

  // Erste Drohne kaufen, sobald die Brutstaette bezahlbar ist (AC-E1-Fenster).
  const eggButton = page.getByRole('button', { name: /Brutst/ });
  await clickWhenEnabled(eggButton);
  await page.waitForTimeout(2200);

  // Zweite Aufgabe + Abschluss waehrend Overdrive.
  const pill2 = page.getByRole('button', { name: /Neue Aufgabe/ });
  if (await pill2.isVisible().catch(() => false)) await pill2.click();
  const input2 = page.getByLabel('Neue echte Aufgabe benennen');
  await input2.fill('Versuchsprotokoll sichern');
  await input2.press('Enter');
  await page.getByRole('button', { name: /Abschließen/ }).first().click();
  await page.waitForTimeout(1400);

  await page.screenshot({ path: path.join(SHOTS_DIR, 'iter1-active.png') });
});
