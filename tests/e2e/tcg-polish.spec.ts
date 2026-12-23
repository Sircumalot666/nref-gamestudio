// tcg-polish.spec — Abnahme der Politur-Runde (Blind-Playtest F1-F5):
// F1 OHNE-ZEIT-Klammer (Heute-CTA -> Starten -> Marke + F5-Konsistenz),
// F4 sichtbare Kauf-Ablehnung, F3 Modal-Sperre im Kampf, F2 Survival-Guard.
// // @req REQ-TCG-01, REQ-TCG-14

import { expect, test } from '@playwright/test';

test.describe('Politur nach Blind-Playtest', () => {
  test('F1+F5: OHNE-ZEIT -> Heute -> Starten -> Marke; Zeit-Chip = gearbeitete Minuten', async ({ page }) => {
    test.setTimeout(150_000); // @req REQ-TCG-01 — 65 s ehrliche Arbeit brauchen Raum
    await page.goto('/');
    await expect(page.getByTestId('venture-topbar')).toBeVisible();
    // Quest anlegen (Schaetzung 15 Min).
    await page.getByTestId('cockpit-new-quest').click();
    await page.getByTestId('planner-form-title').fill('Politur-Quest');
    const estField = page.getByTestId('est-free-input');
    if (await estField.isVisible().catch(() => false)) await estField.fill('15');
    await page.getByTestId('planner-form-save').click();
    await page.waitForTimeout(500);
    // OHNE-ZEIT-Rail: sichtbarer Heute-CTA (F1).
    const todayBtn = page.locator('[data-testid^="tl-pool-today-"]').first();
    await expect(todayBtn).toBeVisible(); // @req REQ-TCG-01
    await todayBtn.click();
    await page.waitForTimeout(400);
    // Starten erscheint am Block; Run starten.
    const startBtn = page.locator('[aria-label="Mission starten"]').first();
    await expect(startBtn).toBeVisible();
    await startBtn.click();
    await expect(page.getByTestId('mission-bar')).toBeVisible();
    // Uhr-Bruecke (REQ-GJ-106, dokumentiert): 61 Minuten vorspulen, damit
    // eine ehrliche Viertelstunde Arbeit buchbar wird — 65 Echtsekunden
    // waeren nur 1 gearbeitete Minute (0 Einheiten). Der Autosave-Debounce
    // (1,5 s) muss zuerst den Run geschrieben haben.
    await page.waitForTimeout(2200);
    await page.evaluate((key) => {
      const raw = window.localStorage.getItem(key);
      if (raw === null) throw new Error('v4-Blob fehlt');
      const blob = JSON.parse(raw) as { activeRun?: { startedAtMs: number } | null };
      const startedAtMs = blob.activeRun?.startedAtMs;
      if (typeof startedAtMs !== 'number') throw new Error('kein aktiver Run');
      blob.simClockIso = new Date(startedAtMs + 61 * 60_000).toISOString();
      window.localStorage.setItem(key, JSON.stringify(blob));
    }, 'gamejam.venture.v4');
    await page.reload();
    await expect(page.getByTestId('venture-topbar')).toBeVisible();
    // MissionBar lebt auf der Werkstatt-Buehne — nach dem Reload erst dorthin.
    await page.getByTestId('go-workshop').click();
    await expect(page.getByTestId('mission-bar')).toBeVisible();
    await page.getByTestId('run-finish').click();
    await expect(page.getByTestId('mission-bar')).toHaveCount(0);
    // Marke + F5-Konsistenz: 1 Einheit (20) + Auftakt (20) = 40; Zeit-Chip 15.
    const marks = Number.parseInt(((await page.getByTestId('venture-tcg-marks').innerText()).match(/\d+/) ?? ['0'])[0], 10);
    expect(marks).toBe(40); // @req REQ-TCG-01
    // Zeit-Chip lebt im Cockpit-Header (HeaderHub) — zurueckkehren.
    await page.getByTestId('view-switch-cockpit').click();
    const worked = Number.parseInt(await page.getByTestId('cockpit-worked-minutes').innerText(), 10);
    expect(worked).toBe(15); // @req REQ-TCG-01, REQ-GJ-104 — gearbeitet, nicht geplant
  });

  test('F4: Pack-Kauf mit 0 Marken zeigt ruhige Ablehnung mit Fehlbetrag', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('venture-topbar')).toBeVisible();
    await page.getByTestId('venture-dock-booster').click();
    await expect(page.getByTestId('tcg-booster')).toBeVisible();
    await page.getByTestId('tcg-pack-standard').click();
    await expect(page.getByTestId('tcg-booster-notice')).toContainText('Zu wenig Marken'); // @req REQ-TCG-01
    await expect(page.getByTestId('tcg-booster-notice')).toContainText('es fehlen 110'); // @req REQ-TCG-01
    await expect(page.getByTestId('tcg-ritual-overlay')).toHaveCount(0); // kein Ghost-Ritual
  });

  test('F3: Tages-Einstieg ploppt NICHT in den Bosskampf (Queue bis Cockpit)', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('venture-topbar')).toBeVisible();
    // Frischer Start ohne geplante Aufgaben: Modal wäre im Cockpit sichtbar.
    await page.getByTestId('venture-dock-arena').click();
    await page.getByTestId('tcg-boss-entry-boss1').click();
    await page.getByTestId('tcg-mulligan-apply').click();
    await expect(page.getByTestId('tcg-arena-battle')).toBeVisible();
    await expect(page.getByTestId('day-entrance-overlay')).toHaveCount(0); // @req REQ-TCG-14 — Sperre
    // Zurueck ins Cockpit: die Queue oeffnet dort (kein Verlust).
    await page.getByTestId('venture-dock-tasks').click();
    await expect(page.getByTestId('day-entrance-overlay')).toBeVisible(); // @req REQ-GJ-100
    await page.getByTestId('day-entrance-later').click();
  });

  test('F2: Arena-Survival-Guard — 12 zuege-brisk ohne Renderer-Tod', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('venture-topbar')).toBeVisible();
    await page.getByTestId('venture-dock-arena').click();
    await page.getByTestId('tcg-boss-entry-boss1').click();
    await page.getByTestId('tcg-mulligan-apply').click();
    for (let step = 0; step < 12; step += 1) {
      if (await page.getByTestId('tcg-victory-modal').isVisible().catch(() => false)) break;
      if (await page.getByTestId('tcg-defeat-modal').isVisible().catch(() => false)) break;
      await page.evaluate(() => window.dispatchEvent(new Event('tcg:autopilot-step'))); // @req REQ-TCG-14 testhook
      await page.waitForTimeout(150);
    }
    // Seite lebt: entweder Ergebnis-Modal oder kampffaehige UI.
    const alive =
      (await page.getByTestId('tcg-victory-modal').isVisible().catch(() => false)) ||
      (await page.getByTestId('tcg-defeat-modal').isVisible().catch(() => false)) ||
      (await page.getByTestId('tcg-end-turn').isVisible().catch(() => false)) ||
      (await page.getByTestId('tcg-attack-phase').isVisible().catch(() => false));
    expect(alive).toBe(true); // @req REQ-TCG-14 — kein Renderer-Tod
    await page.screenshot({ path: 'tests/e2e/screenshots/polish-f2-survival.png' });
  });
});
