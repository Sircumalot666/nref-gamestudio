import { test, expect } from '@playwright/test';

const SHOTS = 'tests/e2e/screenshots';
const STORE_KEY = 'nref.task-engine.v1';

async function boot(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByText('Fokus-Anker').waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
}

// Seeded Zustand mit ueberfaelligen Inbox-Eintraegen (Loader mergt Rest-Defaults).
async function seedOverdue(page: import('@playwright/test').Page) {
  const now = Date.now();
  const state = {
    sensoryMode: 'balanced',
    mainGoals: [],
    activeMainGoalId: null,
    brainDumpInbox: [
      { id: 'od_old', text: 'Alte Notiz zur Literatursuche', created: now - 7200000, status: 'inbox', dueAt: now - 3600000 },
      { id: 'od_mid', text: 'Rueckruf Versuchslabor vergessen', created: now - 5400000, status: 'inbox', dueAt: now - 1800000 },
      { id: 'od_future', text: 'Zukuenftige Idee', created: now, status: 'inbox', dueAt: now + 86400000 },
    ],
    points: 0,
    repeatedSmallTaskCount: 0,
    dailySmallTaskCount: 0,
    activeDayKey: '',
    lastReward: null,
    focusSession: null,
    lastSessionEvaluation: null,
  };
  await page.addInitScript(
    ([key, val]) => window.localStorage.setItem(String(key), String(val)),
    [STORE_KEY, JSON.stringify(state)],
  );
}

// @req REQ-FOK-02 — Sitzung mit freiwilligem Schild; Schild blendet Strom aus.
test('focus session with distraction shield', async ({ page }) => {
  await boot(page);
  await expect(page.getByTestId('activity-stream')).toBeVisible();

  await page.getByTestId('session-start-shield').click();
  await expect(page.getByTestId('session-clock')).toBeVisible();
  await expect(page.getByTestId('activity-stream')).toHaveCount(0);
  await expect(page.getByTestId('shield-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/focus-session-shield.png` });

  await page.getByTestId('shield-toggle').click();
  await expect(page.getByTestId('activity-stream')).toBeVisible();

  await page.getByTestId('session-end').click();
  await expect(page.getByTestId('session-evaluation')).toBeVisible();
  const evalText = (await page.getByTestId('session-evaluation').textContent()) ?? '';
  expect(evalText.toLowerCase()).not.toContain('strafe');
  // Entwaehrnde Formulierungen muessen explizit sichtbar sein (kein Straf-Wording, sondern Zusicherung).
  expect(/(kein abzug)|(\+\d+ punkte)/.test(evalText.toLowerCase())).toBe(true);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/session-eval.png` });
});

// @req REQ-ERF-02 — Ueberfaellige Eintraege sanft im Violett + Ein-Klick-Adoption.
test('overdue violet entries and adoption', async ({ page }) => {
  await seedOverdue(page);
  await boot(page);

  const strip = page.getByTestId('overdue-strip');
  await expect(strip).toBeVisible();
  await expect(page.getByTestId('overdue-item')).toHaveCount(2);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/overdue-violet.png` });

  await page.getByTestId('overdue-adopt').first().click();
  await expect(page.getByTestId('overdue-item')).toHaveCount(1);
  await expect(page.getByText('Alte Notiz zur Literatursuche').first()).toBeVisible();
});

// @req REQ-ERF-03 — Freiwilliger lokaler Beleg ohne Bonuskopplung.
test('voluntary local evidence note', async ({ page }) => {
  await boot(page);
  await page.locator('button', { hasText: 'Beleg notieren' }).first().click();
  await page
    .getByTestId('evidence-input')
    .fill('Ordnerstruktur angelegt, Screenshot in Ablage/projekt/');
  await page.getByTestId('evidence-save').click();
  await expect(page.getByTestId('evidence-status')).toContainText('rein lokal');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/evidence-note.png` });
});

// @req REQ-SOZ-01 — Aktivitaetsstrom mit Beispieldaten-Kennzeichnung, einklappbar.
test('activity stream with sample-data notice', async ({ page }) => {
  await boot(page);
  const stream = page.getByTestId('activity-stream');
  await expect(stream).toBeVisible();
  await expect(stream).toContainText('Simulierte Gefährten-Signale');
  await expect(page.getByTestId('activity-feed-item')).toHaveCount(4);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/activity-stream.png` });

  await page.getByTestId('stream-collapse').click();
  await expect(page.getByTestId('activity-feed')).toHaveCount(0);
});

// @req REQ-SOZ-01 / REQ-REI-01 — calm blendet den Strom automatisch aus.
test('calm suppresses activity stream', async ({ page }) => {
  await boot(page);
  await expect(page.getByTestId('activity-stream')).toBeVisible();
  await page.locator('button', { hasText: 'Calm' }).click();
  await page.waitForTimeout(300);
  await expect(page.getByTestId('activity-stream')).toHaveCount(0);
});
