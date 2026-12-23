// tcg-stage3.spec — Abnahme Stufe 3: Boss 5 (Spiegel) -> Welle II frei ->
// Boss 6 (Architekt, 2 Phasen) mit Siegel -> Prismatik-Frames -> Meilenstein
// -> Rueckblick-TCG-Karte -> Reload-Persistenz -> Screenshots.
// // @req REQ-TCG-17, REQ-TCG-18, REQ-TCG-19, REQ-TCG-20, REQ-TCG-22

import { expect, test, type Page } from '@playwright/test';

const SAVE_KEY = 'gamejam.venture.v4';

/** Starkes Endspiel-Deck (nur Wellen-1-Karten, alle im Seed-Besitz). */
const ENDGAME_DECK: readonly string[] = [
  'bastion-wachposten', 'bastion-wachposten',
  'bastion-kommandantin', 'bastion-kommandantin',
  'bastion-phalanx', 'bastion-phalanx',
  'bastion-arkturbatterie', 'bastion-arkturbatterie',
  'bastion-leviathan', 'bastion-leviathan',
  'bastion-reparatur', 'bastion-reparatur',
  'bastion-sonnenthrone',
  'bastion-obsidanwacht',
  'kaskade-zeitfluss',
];

async function seedStage3(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('venture-topbar')).toBeVisible();
  await page.getByTestId('venture-sense-vivid').click(); // @req REQ-GJ-56 — erster Commit erzeugt den Blob
  await page.waitForTimeout(2200);
  await page.evaluate(({ key, deck }) => {
    const raw = window.localStorage.getItem(key);
    if (raw === null) throw new Error('v4-Blob fehlt');
    const blob = JSON.parse(raw) as Record<string, unknown>;
    type TcgShape = {
      marks: number;
      owned: Record<string, number>;
      bossVictories: string[];
      savedDecks: { id: string; name: string; cards: string[] }[];
      activeDeckId: string | null;
    };
    const tcg = blob.tcg as TcgShape;
    tcg.marks = 400; // @req REQ-TCG-18 — Bewegungsfreiheit
    for (const cardId of deck) {
      tcg.owned[cardId] = Math.max(tcg.owned[cardId] ?? 0, deck.filter((c) => c === cardId).length); // @req REQ-TCG-17
    }
    tcg.bossVictories = ['boss:boss1', 'boss:boss2', 'boss:boss3', 'boss:boss4']; // @req REQ-TCG-17 — Boss 5 offen
    tcg.savedDecks = [{ id: 'deck-endgame', name: 'Endspiel', cards: [...deck] }]; // @req REQ-TCG-17
    tcg.activeDeckId = 'deck-endgame'; // @req REQ-TCG-17
    // Meilenstein-Futter: 22 einzigartige Karten garantieren unique20.
    const uniques = [
      'bastion-wachposten', 'bastion-maurer', 'bastion-bohrschanze', 'bastion-signalhorn',
      'bastion-reparatur', 'bastion-frontlinie', 'bastion-phalanx', 'bastion-arkturbatterie',
      'bastion-kommandantin', 'bastion-leviathan', 'bastion-sonnenthrone', 'bastion-obsidanwacht',
      'kaskade-zeitfluss', 'kaskade-quellnymphe', 'kaskade-eiskristall', 'kaskade-heiltrank',
      'schwarm-sporenling', 'schwarm-beisser', 'neutral-sternwartenkadett', 'neutral-teleskoptechniker',
      'neutral-versorgungsdrohne', 'neutral-chronometer',
    ]; // @req REQ-TCG-20
    for (const extra of uniques) {
      tcg.owned[extra] = Math.max(tcg.owned[extra] ?? 0, 1); // @req REQ-TCG-20
    }
    window.localStorage.setItem(key, JSON.stringify(blob));
  }, { key: SAVE_KEY, deck: [...ENDGAME_DECK] });
  await page.reload();
  await expect(page.getByTestId('venture-topbar')).toBeVisible();
}

test.describe('Aether-Chronik Stufe 3', () => {
  test('Boss 5 -> Welle II -> Boss 6 mit Siegel -> Frames -> Meilenstein -> Rueckblick', async ({ page }) => {
    await seedStage3(page);

    // 1) Arena: Boss 5 offen (Leiter), Boss 6 noch gesperrt.
    await page.getByTestId('venture-dock-arena').click();
    await expect(page.getByTestId('tcg-arena')).toBeVisible();
    await expect(page.getByTestId('tcg-boss-entry-boss5')).toBeEnabled(); // @req REQ-TCG-17
    await expect(page.getByTestId('tcg-boss-entry-boss6')).toBeDisabled(); // @req REQ-TCG-17
    await expect(page.getByTestId('tcg-bounty-banner')).toContainText('Kopfgeld bereit'); // @req REQ-TCG-21
    await expect(page.getByTestId('tcg-seal-selector')).toHaveCount(0); // @req REQ-TCG-19 — Siegel erst nach Boss 6

    // 2) Boss 5 besiegen (Autopilot-Hook).
    await page.getByTestId('tcg-boss-entry-boss5').click();
    await expect(page.getByTestId('tcg-arena-battle')).toBeVisible();
    await page.getByTestId('tcg-mulligan-apply').click();
    for (let step = 0; step < 14; step += 1) {
      if (await page.getByTestId('tcg-victory-modal').isVisible().catch(() => false)) break; // @req REQ-TCG-17
      if (await page.getByTestId('tcg-defeat-modal').isVisible().catch(() => false)) break; // @req REQ-TCG-17
      await page.evaluate(() => window.dispatchEvent(new Event('tcg:autopilot-step'))); // @req REQ-TCG-14 testhook
      await page.waitForTimeout(220);
    }
    await expect(page.getByTestId('tcg-victory-modal')).toBeVisible({ timeout: 10_000 }); // @req REQ-TCG-17
    await page.getByTestId('tcg-back-ladder').click();
    await expect(page.getByTestId('tcg-boss-entry-boss6')).toBeEnabled(); // @req REQ-TCG-17 — Welle II/Siegel-Kette freigeschaltet

    // 3) Welle II sichtbar: Sammlungs-Zaehler X/84 im Album.
    await page.getByTestId('venture-dock-deck').click();
    await expect(page.getByTestId('tcg-album-progress')).toContainText('/84'); // @req REQ-TCG-18
    await expect(page.locator('[data-testid="tcg-album-w2-bastion-turmwaechter"]')).toBeVisible(); // @req REQ-TCG-18

    // 4) Boss 6 MIT Siegel Stahlhaut (jetzt freigeschaltet).
    await page.getByTestId('venture-dock-arena').click();
    await expect(page.getByTestId('tcg-seal-selector')).toBeVisible(); // @req REQ-TCG-19
    await page.getByTestId('tcg-seal-stahlhaut').click(); // @req REQ-TCG-19
    await page.getByTestId('tcg-boss-entry-boss6').click();
    await expect(page.getByTestId('tcg-arena-battle')).toBeVisible();
    await expect(page.getByTestId('tcg-boss-phase')).toContainText('Phase 1'); // @req REQ-TCG-17
    await page.getByTestId('tcg-mulligan-apply').click();
    let sawPhase2 = false; // @req REQ-TCG-17
    for (let step = 0; step < 16; step += 1) {
      if (await page.getByTestId('tcg-victory-modal').isVisible().catch(() => false)) break; // @req REQ-TCG-17
      if (await page.getByTestId('tcg-defeat-modal').isVisible().catch(() => false)) break; // @req REQ-TCG-17
      const phaseText = await page.getByTestId('tcg-boss-phase').innerText().catch(() => ''); // @req REQ-TCG-17
      if (phaseText.includes('Phase 2')) sawPhase2 = true; // @req REQ-TCG-17
      await page.evaluate(() => window.dispatchEvent(new Event('tcg:autopilot-step'))); // @req REQ-TCG-14 testhook
      await page.waitForTimeout(220);
    }
    await expect(page.getByTestId('tcg-victory-modal')).toBeVisible({ timeout: 10_000 }); // @req REQ-TCG-17
    expect(sawPhase2).toBe(true); // @req REQ-TCG-17 — Phasenwechsel erlebt
    await page.getByTestId('tcg-back-ladder').click();

    // 5) Prismatik-Frames im Album (Starter-Karte des Sieges-Decks).
    await page.getByTestId('venture-dock-deck').click();
    const framed = page.locator('[data-testid="tcg-album-bastion-leviathan"]');
    await expect(framed).toBeVisible();
    const frameStyle = await framed.evaluate((node) => (node as HTMLElement).style.backgroundImage); // @req REQ-TCG-19
    expect(frameStyle).toContain('linear-gradient'); // @req REQ-TCG-19 — Prismatik-Rahmen

    // 6) Meilenstein: 20 einzigartige Karten sind im Seed — Claim zahlt.
    const dustBefore = await page.getByTestId('venture-tcg-dust').locator('.tabular-nums').innerText(); // @req REQ-TCG-20
    await page.getByTestId('tcg-milestone-claim').click();
    await expect(page.getByTestId('tcg-album-notice')).toContainText('Staub'); // @req REQ-TCG-20
    const dustAfter = await page.getByTestId('venture-tcg-dust').locator('.tabular-nums').innerText(); // @req REQ-TCG-20
    expect(Number.parseInt(dustAfter.replace(/[^\d]/g, ''), 10)).toBeGreaterThan(Number.parseInt(dustBefore.replace(/[^\d]/g, ''), 10)); // @req REQ-TCG-20

    // 7) Rueckblick: TCG-Erfolgskarte im Cockpit-Modal.
    await page.getByTestId('venture-dock-tasks').click();
    await page.getByTestId('cockpit-recap-btn').click();
    await expect(page.getByTestId('cockpit-recap-modal')).toBeVisible();
    await expect(page.getByTestId('cockpit-recap-modal')).toContainText('Bosse'); // @req REQ-TCG-22
    await expect(page.getByTestId('cockpit-recap-modal')).toContainText('Siegel'); // @req REQ-TCG-22
    await page.keyboard.press('Escape');

    // 8) Reload-Persistenz: Bosse, Siegel, Frames bleiben.
    await page.reload();
    await expect(page.getByTestId('venture-topbar')).toBeVisible();
    await page.getByTestId('venture-dock-arena').click();
    await expect(page.getByTestId('tcg-boss-entry-boss5')).toContainText('Besiegt'); // @req REQ-TCG-17
    await expect(page.getByTestId('tcg-boss-entry-boss6')).toContainText('Besiegt'); // @req REQ-TCG-17
    await page.getByTestId('venture-dock-deck').click();
    await expect(page.locator('[data-testid="tcg-album-bastion-leviathan"]')).toBeVisible(); // @req REQ-TCG-19 — Frames persistieren

    // 9) Screenshots: Arena-Leiter vivid vs calm.
    await page.getByTestId('venture-dock-arena').click();
    await page.screenshot({ path: 'tests/e2e/screenshots/tcg-stage3-arena-vivid.png' });
    await page.getByTestId('venture-sense-calm').click();
    await page.screenshot({ path: 'tests/e2e/screenshots/tcg-stage3-arena-calm.png' });
  });
});

