import { test, expect } from '@playwright/test';

const SHOTS = 'tests/e2e/screenshots';
const STORE_KEY = 'nref.task-engine.v1';

type Page = import('@playwright/test').Page;

async function boot(page: Page, seed: Record<string, unknown> = {}) {
  await page.addInitScript(
    ([key, val]) => window.localStorage.setItem(String(key), String(val)),
    [STORE_KEY, JSON.stringify({ points: 500, ...seed })],
  );
  await page.goto('/');
  await page.getByTestId('game-hud-bar').waitFor({ timeout: 30000 });
  await page.getByTestId('deck-tab-bridge').waitFor({ timeout: 30000 });
  await page.waitForTimeout(400);
}

async function openDeck(page: Page, id: 'bridge' | 'base' | 'starmap' | 'chronicle') {
  await page.getByTestId(`deck-tab-${id}`).click();
  await page.getByTestId(`deck-${id}`).waitFor({ timeout: 15000 });
  await page.waitForTimeout(350);
}

async function createMission(page: Page, name: string, steps: string) {
  await page.getByTestId('route-new').click();
  await page.getByTestId('route-name-input').fill(name);
  await page.getByTestId('route-steps-input').fill(steps);
  await page.getByTestId('route-submit').click();
  await page.getByRole('heading', { name }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(300);
}

async function readEnergy(page: Page): Promise<number> {
  const txt = ((await page.getByTestId('points-badge').textContent()) ?? '0').trim();
  return parseFloat(txt.replace(/\./g, '').replace(',', '.').replace(/[^\d.,-]/g, ''));
}

// ---------------------------------------------------------------------------
// Zweistufiger Loop: Schritt -> Kern -> Reaktor -> Relikt (REQ-BEL-06/07)
// ---------------------------------------------------------------------------

// @req REQ-BEL-06 — AK-REACT-01/03: Schritt vergibt Kern, Reaktor verzehrt ihn
// und legt ein dauerhaftes Relikt in Reveal, Vitrine und Szene ab.
test('step completion feeds the reactor and reveals a permanent relic', async ({ page }) => {
  await boot(page);
  await createMission(page, 'Reaktor-Testfahrt', 'Kalibrieren, Kurs setzen');

  // Stufe 1 — Mikro-Kick: Kern-Zaehler steigt um exakt 1.
  await expect(page.getByTestId('core-counter')).toHaveText(/^0\s*Kern$/);
  await page.locator('button', { hasText: 'Schritt abschließen' }).first().click();
  await expect(page.getByTestId('core-counter')).toContainText('1');

  // Stufe 2 — Reaktor oeffnen und Kern einspeisen.
  await page.getByTestId('reactor-open').click();
  await expect(page.getByTestId('reactor-modal')).toBeVisible();
  await page.getByTestId('reactor-feed').click();

  // balanced: 2 s Spannungsaufbau, dann knackiger Reveal (nie in calm).
  await expect(page.getByTestId('reactor-charge-phase')).toBeVisible();
  await page.getByTestId('reactor-reveal-card').waitFor({ timeout: 10000 });
  const revealName = ((await page.getByTestId('reactor-reveal-name').textContent()) ?? '').trim();
  expect(revealName.length).toBeGreaterThan(2);
  await page.screenshot({ path: `${SHOTS}/full-reactor-reveal.png` });

  // Kern ist verbraucht; Reveal laesst sich schliessen.
  await expect(page.getByTestId('reactor-core-count')).toContainText('0');
  await page.getByTestId('reactor-close-reveal').click();
  await expect(page.getByTestId('reactor-modal')).toHaveCount(0);

  // Relikt ist dauerhaft: genau ein Vitrinen-Slot gehoert dir, Name sichtbar,
  // und die Szene zeigt das Diorama-Objekt.
  await openDeck(page, 'chronicle');
  await expect(page.getByTestId('vitrine-count')).toHaveText('1/8');
  await expect(page.locator('[data-testid^="vitrine-slot-"][data-owned="true"]')).toHaveCount(1);
  await expect(page.getByTestId('vitrine-grid')).toContainText(revealName);
  await expect(page.getByTestId('relic-diorama-layer')).toBeVisible();
  await expect(page.getByTestId('relic-diorama-layer').locator('g').first()).toBeVisible();

  // Danach sauber gesperrt: 0 Kerne -> Trigger zu, Hinweis sichtbar.
  await openDeck(page, 'bridge');
  await expect(page.getByTestId('reactor-open')).toBeDisabled();
  await expect(page.getByTestId('reactor-locked-hint')).toContainText(
    'Erledige einen Schritt',
  );
});

// @req REQ-BEL-06 — AK-REACT-02: Reaktor ohne Kern ist sauber gesperrt.
test('reactor stays cleanly locked without any core', async ({ page }) => {
  await boot(page);
  await createMission(page, 'Sperr-Testfahrt', 'Warten auf Kern');
  await expect(page.getByTestId('core-counter')).toContainText('0');
  await expect(page.getByTestId('reactor-open')).toBeDisabled();
  await expect(page.getByTestId('reactor-locked-hint')).toBeVisible();
});

// @req REQ-BEL-06 — AK-REACT-04: Chancen offen im Reaktor-Info-Toggle.
test('reactor shows its open probability table', async ({ page }) => {
  await boot(page);
  await createMission(page, 'Chancen-Testfahrt', 'Kalibrieren');
  await page.locator('button', { hasText: 'Schritt abschließen' }).first().click();
  await page.getByTestId('reactor-open').click();
  await page.getByTestId('reactor-chances-toggle').click();
  const chances = page.getByTestId('reactor-chances');
  await expect(chances).toContainText('70 %');
  await expect(chances).toContainText('25 %');
  await expect(chances).toContainText('5 %');
  await expect(chances).toContainText('keine Nieten');
  await page.screenshot({ path: `${SHOTS}/full-reactor-chances.png` });
  await page.getByTestId('reactor-close').click();
});

// @req REQ-REI-01 — AK-REACT-05: calm liefert einen sofortigen, stillen Reveal.
test('calm mode reveals instantly without charge loop', async ({ page }) => {
  await boot(page);
  await createMission(page, 'Calm-Reaktor-Fahrt', 'Stiller Schritt');
  await page.locator('button[title="Calm"]').click();
  await page.waitForTimeout(300);
  await page.locator('button', { hasText: 'Schritt abschließen' }).first().click();
  await page.getByTestId('reactor-open').click();
  await page.getByTestId('reactor-feed').click();

  // Sofortiger Reveal — keine Spannungsphase, keine Ladeflaeche.
  await page.getByTestId('reactor-reveal-card').waitFor({ timeout: 5000 });
  await expect(page.getByTestId('reactor-charge-phase')).toHaveCount(0);
  await page.getByTestId('reactor-close-reveal').click();
  await expect(page.getByTestId('reactor-modal')).toHaveCount(0);
});

// ---------------------------------------------------------------------------
// Diorama & Vitrine (REQ-BEL-07)
// ---------------------------------------------------------------------------

// @req REQ-BEL-07 — AK-REL-01/05: gesammelte Relikte leuchten, unentdeckte
// bleiben Silhouetten; die Szene zeigt alles dauerhaft.
test('relic vitrine shows owned and silhouettes, diorama shows collection', async ({ page }) => {
  await boot(page, {
    relicCollection: ['drone', 'prisms', 'lantern', 'comet-mirror'],
    energyCores: 2,
  });
  await createMission(page, 'Vitrinen-Fahrt', 'Etappenziel');

  await openDeck(page, 'chronicle');
  await expect(page.getByTestId('vitrine-count')).toHaveText('4/8');
  await expect(page.getByTestId('vitrine-slot-drone')).toHaveAttribute('data-owned', 'true');
  await expect(page.getByTestId('vitrine-slot-solar-sail')).toHaveAttribute('data-owned', 'false');
  await expect(page.getByTestId('relic-art-drone')).toBeVisible();
  await expect(page.getByTestId('relic-art-silhouette-solar-sail')).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/full-relic-gallery.png` });

  // Szene zeigt die Diorama-Objekte dauerhaft (Hintergrund hinter dem HUD).
  await expect(page.getByTestId('relic-diorama-layer')).toBeVisible();
  await openDeck(page, 'bridge');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/full-diorama-bridge.png` });
});

// @req REQ-BEL-07 — AK-REL-03: Relikt-Rate-Bonus ist in der HUD-Rate sichtbar.
test('owned rate relics raise the visible passive rate', async ({ page }) => {
  await boot(page, {
    observatoryLevels: { telescope: 2, astrolabe: 0, relay: 0, biosphere: 0 },
    relicCollection: ['drone', 'prisms', 'comet-mirror'],
  });
  // Rate = 2*0.5 (Module) + 4*0.1 (Relikte) = 1,4/min
  await expect(page.getByTestId('hud-yield-rate')).toContainText('+1,4/min');
});

// ---------------------------------------------------------------------------
// Willkommens-Bericht (REQ-ERF-05)
// ---------------------------------------------------------------------------

// @req REQ-ERF-05 — AK-WELCOME-01: Ein-Klick-Abholung des aufgelaufenen Ertrags.
test('welcome modal collects accrued yield in one click', async ({ page }) => {
  const tick = Date.now() - 60 * 60_000; // 60 Minuten Abwesenheit
  await boot(page, {
    points: 50,
    observatoryLevels: { telescope: 1, astrolabe: 0, relay: 0, biosphere: 0 },
    baseYieldAccrued: 0,
    baseYieldLastTickAt: tick,
  });

  // Modal erscheint mit dem aufgelaufenen Betrag (~30 Energie bei 0,5/min).
  await expect(page.getByTestId('welcome-modal')).toBeVisible();
  const amountText = (await page.getByTestId('welcome-amount').textContent()) ?? '';
  expect(amountText).toContain('+');
  const before = await readEnergy(page);
  await page.getByTestId('welcome-collect').click();
  await expect(page.getByTestId('welcome-modal')).toHaveCount(0);
  expect(await readEnergy(page)).toBeGreaterThan(before);

  // Nach der Abholung bleibt der Speicher leer (kein Doppel-Abholen).
  await openDeck(page, 'base');
  await expect(page.getByTestId('collect-caption')).toContainText('Speicher leer');
});

// @req REQ-ERF-05 — AK-WELCOME-02: „Spaeter“ schliesst straffrei ohne Folgen.
test('welcome modal defers without any consequence', async ({ page }) => {
  const tick = Date.now() - 60 * 60_000;
  await boot(page, {
    points: 50,
    observatoryLevels: { telescope: 1, astrolabe: 0, relay: 0, biosphere: 0 },
    baseYieldAccrued: 0,
    baseYieldLastTickAt: tick,
  });

  await expect(page.getByTestId('welcome-modal')).toBeVisible();
  const before = await readEnergy(page);
  await page.getByTestId('welcome-later').click();
  await expect(page.getByTestId('welcome-modal')).toHaveCount(0);

  // Keine Folgen: Guthaben unberuehrt, Ertrag bleibt sicher angelauen.
  expect(await readEnergy(page)).toBeCloseTo(before, 1);
  await openDeck(page, 'base');
  await expect(page.getByTestId('collect-button')).toBeEnabled();
});

// @req REQ-ERF-05 — AK-WELCOME-03: unterhalb der Schwelle erscheint kein Modal.
test('no welcome modal below the threshold', async ({ page }) => {
  await boot(page);
  await expect(page.getByTestId('welcome-modal')).toHaveCount(0);
});
