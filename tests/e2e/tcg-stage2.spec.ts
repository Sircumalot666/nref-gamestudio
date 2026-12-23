// tcg-stage2.spec — Abnahme Stufe 2: Deck umbauen & speichern -> Boss 1
// mit dem Starter-Deck spielen -> Boss-Intent sichtbar -> Sieg &
// Erst-Sieg-Belohnung verbucht -> Reload-Persistenz -> Screenshots.
// // @req REQ-TCG-09, REQ-TCG-12, REQ-TCG-13, REQ-TCG-14

import { expect, test, type Page } from '@playwright/test';

const SAVE_KEY = 'gamejam.venture.v4';

async function seedStage2(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible();
  await page.getByTestId('venture-sense-vivid').click(); // @req REQ-GJ-56 — erster Commit erzeugt den Blob
  await page.waitForTimeout(2200);
  await page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    if (raw === null) throw new Error('v4-Blob fehlt');
    const blob = JSON.parse(raw) as Record<string, unknown>;
    type TcgShape = { owned: Record<string, number>; marks: number };
    const tcg = blob.tcg as TcgShape;
    tcg.marks = 300; // @req REQ-TCG-15 — Picker-Bewegungsfreiheit
    tcg.owned['neutral-sternwartenkadett'] = 2; // @req REQ-TCG-15 — Tauschmaterial
    window.localStorage.setItem(key, JSON.stringify(blob));
  }, SAVE_KEY);
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible();
}

test.describe('Aether-Chronik Stufe 2', () => {
  test('Deckbau -> Boss 1 mit Starter-Deck -> Intent -> Sieg -> Persistenz', async ({ page }) => {
    await seedStage2(page);

    // 1) Deck umbauen & speichern (Deckbau-Segment).
    await page.getByTestId('venture-dock-deck').click();
    await page.getByTestId('tcg-segment-builder').click();
    await expect(page.getByTestId('tcg-deckbuilder')).toBeVisible();
    // Starter laden, eine Karte entfernen, Ersatz hinzufügen, speichern.
    await page.getByTestId('tcg-deck-template-starter').click();
    await page.getByTestId('tcg-deck-card-0').click(); // @req REQ-TCG-15 — Wachposten raus
    await page.getByTestId('tcg-picker-neutral-sternwartenkadett').click(); // @req REQ-TCG-15 — Kadett rein
    await page.getByTestId('tcg-deck-name').fill('Mix-Deck');
    await page.getByTestId('tcg-deck-save').click();
    await expect(page.getByTestId('tcg-deckbuilder-notice')).toContainText('gespeichert');

    // 2) Zurueck zum Starter-Deck (Aktivierung) — Boss 1 mit Starter spielen.
    await page.getByTestId('tcg-deck-template-starter').click();
    await expect(page.getByTestId('tcg-deck-template-starter')).toContainText('(aktiv)');

    // 3) Arena: Boss 1.
    await page.getByTestId('venture-dock-arena').click();
    await expect(page.getByTestId('tcg-arena')).toBeVisible();
    await page.getByTestId('tcg-boss-entry-boss1').click();
    await expect(page.getByTestId('tcg-arena-battle')).toBeVisible();
    // Mulligan ueberspringen.
    await page.getByTestId('tcg-mulligan-apply').click();
    // Boss-Intent sichtbar (Telegraphing).
    await expect(page.getByTestId('tcg-boss-intent')).toContainText('Schlaegt zu'); // @req REQ-TCG-12

    // 4) Kampf via dokumentiertem Test-Hook (Greedy-Zuege) bis zum Sieg.
    // Resilient: jede Runde wartet auf den Zug-Zaehler, kein Blind-Feuer.
    let lastTurn = 'Zug 1'; // @req REQ-TCG-14
    for (let step = 0; step < 14; step += 1) {
      if (await page.getByTestId('tcg-victory-modal').isVisible().catch(() => false)) break; // @req REQ-TCG-13
      if (await page.getByTestId('tcg-defeat-modal').isVisible().catch(() => false)) break; // @req REQ-TCG-14
      await page.evaluate(() => window.dispatchEvent(new Event('tcg:autopilot-step'))); // @req REQ-TCG-14 testhook
      await page.waitForTimeout(250);
      const turnText = await page.getByTestId('tcg-energy-display').innerText().catch(() => ''); // @req REQ-TCG-14
      if (turnText.includes(lastTurn) && step > 3) {
        // Kein Fortschritt: ruhig einen weiteren Step geben (Kappe greift).
        await page.evaluate(() => window.dispatchEvent(new Event('tcg:autopilot-step'))); // @req REQ-TCG-14 testhook
        await page.waitForTimeout(250);
      }
      const match = /Zug (\d+)/.exec(turnText); // @req REQ-TCG-14
      if (match !== null) lastTurn = `Zug ${match[1]}`; // @req REQ-TCG-14
    }
    await expect(page.getByTestId('tcg-victory-modal')).toBeVisible({ timeout: 10_000 }); // @req REQ-TCG-12 — Starter schlaegt Boss 1
    await expect(page.getByTestId('tcg-victory-text')).toContainText('Erstsieg'); // @req REQ-TCG-13
    await page.getByTestId('tcg-back-ladder').click();
    await expect(page.getByTestId('tcg-boss-entry-boss1')).toContainText('Besiegt'); // @req REQ-TCG-13

    // 5) Belohnung sichtbar: Gratis-Standard-Pack im Booster.
    await page.getByTestId('venture-dock-booster').click();
    await expect(page.getByTestId('tcg-gift-badge-standard')).toContainText('Gratis x1'); // @req REQ-TCG-13

    // 6) Reload-Persistenz: Boss-Sieg + Gift-Stock bleiben.
    await page.reload();
    await expect(page.getByTestId('venture-topbar')).toBeVisible();
    await page.getByTestId('venture-dock-arena').click();
    await expect(page.getByTestId('tcg-boss-entry-boss1')).toContainText('Besiegt'); // @req REQ-TCG-16
    await expect(page.getByTestId('tcg-boss-entry-boss2')).toBeEnabled(); // @req REQ-TCG-14 — Leiter schaltet frei
    await page.getByTestId('venture-dock-booster').click();
    await expect(page.getByTestId('tcg-gift-badge-standard')).toContainText('Gratis x1'); // @req REQ-TCG-16

    // 7) Screenshots: Arena-Kampf vivd vs calm.
    await page.getByTestId('venture-dock-arena').click();
    await page.getByTestId('tcg-boss-entry-boss1').click();
    await page.getByTestId('tcg-mulligan-apply').click();
    await page.screenshot({ path: 'tests/e2e/screenshots/tcg-stage2-battle-vivid.png' });
    await page.getByTestId('venture-sense-calm').click();
    await page.screenshot({ path: 'tests/e2e/screenshots/tcg-stage2-battle-calm.png' });
  });
});
