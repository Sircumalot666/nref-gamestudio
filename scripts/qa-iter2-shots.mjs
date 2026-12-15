// QA-EXECUTION Hilfsskript (Iteration 2 "AUSSENPOSTEN"): faehrt die Gamejam-App
// im Full-Dist Ende-zu-Ende und erzeugt EXAKT drei Screenshots:
//   tests/e2e/screenshots/iter2-start.png   (frisch geladen)
//   tests/e2e/screenshots/iter2-active.png  (nach Abschluessen + Modulkauf)
//   tests/e2e/screenshots/iter2-forge.png   (Schmiede-Zeremonie mit Coupon)
// Daneben protokolliert es OBJEKTIVE Messwerte (Latency, Kostenpaare,
// Konsolenfehler) als JSON auf stdout ("QAMETRICS <json>"). Keine Bewertung.
// Server: eigener `vite preview --port 4174` (Konvention playwright.full.config).

import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const SHOTS_DIR = path.join(ROOT, 'tests', 'e2e', 'screenshots');
const PORT = Number(process.env.QA_PORT ?? 4174);
const BASE = `http://localhost:${PORT}`;

const metrics = {
  baseUrl: BASE,
  viewport: { width: 1440, height: 900 },
  blitzFeedbackLatencyMs: null,
  blitzRewardAmount: null,
  blitzAttemptFailedWithGracefulRotate: false,
  tasksCompleted: 0,
  taskNoticesObserved: 0,
  moduleAdvertisedPrice: null,
  moduleDockedObserved: false,
  lightDay: null,
  expeditionOddsTextPresentAtStart: false,
  expeditionOddsTextPresentAtEnd: false,
  forgeCeremony: null,
  consoleErrors: [],
  consoleWarnings: [],
  pageErrors: [],
  canvasBoundingBox: null,
};

function coreScreenPos(viewport) {
  const vp = viewport ?? { width: 1440, height: 900 };
  const s = Math.min(vp.width / 1600, vp.height / 900);
  const ox = (vp.width - 1600 * s) / 2;
  const oy = (vp.height - 900 * s) / 2;
  return { x: ox + 800 * s, y: oy + 560 * s };
}

async function startPreviewServer() {
  const proc = spawn('npm', ['run', 'preview', '--', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
  });
  let out = '';
  proc.stdout.on('data', (d) => { out += String(d); });
  proc.stderr.on('data', (d) => { out += String(d); });
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(BASE, { method: 'GET' });
      if (res.ok) return proc;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`preview server not reachable on ${BASE}; log:\n${out.slice(-2000)}`);
}

function stopPreviewServer(proc) {
  if (!proc || proc.killed) return;
  if (process.platform === 'win32' && proc.pid) {
    spawn('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore', shell: true });
  } else {
    proc.kill('SIGTERM');
  }
}

async function readPartsCounter(page) {
  // Redundante Lesestrategien; NaN = "just jetzt unlesbar" (Caller reagiert
  // autoritativ auf den Button-Zustand, nicht auf diese Zahl).
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const viaEval = await page.evaluate(() => {
        let best = null;
        for (const el of document.querySelectorAll('div')) {
          const tc = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
          if (/Bauteile · ca\. [\d.,]+\/min/.test(tc) && tc.length <= 80) {
            if (best === null || tc.length < best.length) best = tc;
          }
        }
        return best;
      });
      if (viaEval !== null) {
        const m = viaEval.match(/^(\d+)/);
        if (m) return Number(m[1]);
      }
    } catch { /* Kontext kurzzeitig tot — nächster Versuch */ }
    try {
      const cap = page
        .locator('xpath=//div[contains(normalize-space(.), "Bauteile · ca.") and contains(., "/min")]')
        .last();
      const holder = cap.locator('xpath=..');
      const txt = (await holder.innerText({ timeout: 2000 })).replace(/\s+/g, ' ').trim();
      const m = txt.match(/^(\d+)/);
      if (m) return Number(m[1]);
    } catch { /* ebenfalls toleriert */ }
    await page.waitForTimeout(300);
  }
  return NaN;
}

async function readExpeditionCost(page) {
  const txt = await page.getByText(/Einsatz: [\d.,]+ Bauteile/).first().innerText();
  const m = txt.match(/Einsatz:\s*([\d.,]+)/);
  return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : NaN;
}

async function readAntennaPrice(page) {
  const btn = page.getByRole('button', { name: /^Empfangsantenne bauen — kostet [\d.,]+ Bauteile$/ }).first();
  const name = await btn.getAttribute('aria-label');
  const m = (name ?? '').match(/kostet\s*([\d.,]+)/);
  return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : NaN;
}

async function addAndCompleteTask(page, label) {
  const pill = page.getByRole('button', { name: /Neue Aufgabe/ });
  if (await pill.isVisible().catch(() => false)) await pill.click();
  const input = page.getByLabel('Neue echte Aufgabe benennen');
  await input.fill(label);
  await input.press('Enter');
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: 'Erledigt — einsammeln' }).first().click();
  metrics.tasksCompleted++;
  const live = page.locator('[aria-live="polite"]');
  let noticed = false;
  try {
    await page.waitForFunction(
      (needle) => {
        const el = document.querySelector('[aria-live="polite"]');
        return !!el && (el.textContent ?? '').includes(needle);
      },
      `Eingesammelt: ${label}`,
      { timeout: 4000, polling: 100 },
    );
    noticed = true;
    metrics.taskNoticesObserved++;
  } catch { /* notice TTL or race — record honestly */ }
  void live;
  await page.waitForTimeout(700);
  return noticed;
}

async function ensureBlitzCompleted(page) {
  const section = page.locator('section[aria-label="Blitz-Auftrag"]');
  await section.waitFor({ state: 'visible', timeout: 10000 });
  for (let attempt = 0; attempt < 3; attempt++) {
    const btn = section.getByRole('button', { name: 'Jetzt machen' });
    if (await btn.isEnabled().catch(() => false)) {
      const t0 = Date.now();
      await btn.click();
      const ping = section.locator('.gw-rise-note');
      try {
        await ping.first().waitFor({ state: 'attached', timeout: 3000 });
        metrics.blitzFeedbackLatencyMs = Date.now() - t0;
        const pingText = await ping.first().innerText().catch(() => '');
        const m = pingText.match(/\+(\d+)/);
        metrics.blitzRewardAmount = m ? Number(m[1]) : null;
      } catch {
        metrics.blitzFeedbackLatencyMs = -1; // Ping nicht innerhalb 3 s erschienen
      }
      return true;
    }
    // Fenster verstrichen: NREF-konformes Rotate via echtem Abschluss provozieren.
    metrics.blitzAttemptFailedWithGracefulRotate = true;
    await addAndCompleteTask(page, `Rotate-Assist ${attempt + 1}`);
    await page.waitForTimeout(400);
  }
  return false;
}

async function farmPartsTo(page, target, enableChecker) {
  // Autoritative Abbruchbedingung ist der Button-Zustand (enableChecker);
  // der Counter dient nur der Telemetrie. Blind-Batches halten den Takt,
  // falls der Counter unlesbar bleibt.
  const core = coreScreenPos(page.viewportSize());
  let taps = 0;
  let parts = await readPartsCounter(page);
  const batch = 25;
  while (taps < 260) {
    if (enableChecker && (await enableChecker().catch(() => false))) break;
    if (Number.isFinite(parts) && parts >= target) break;
    for (let i = 0; i < batch && taps < 260; i++, taps++) {
      await page.mouse.click(core.x, core.y);
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(300);
    parts = await readPartsCounter(page);
  }
  return { taps, parts };
}

async function run() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const server = await startPreviewServer();

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: metrics.viewport,
    deviceScaleFactor: 1,
  });
  await context.addInitScript(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('gamejam')) localStorage.removeItem(key);
    }
  });
  const page = await context.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') metrics.consoleErrors.push(msg.text().slice(0, 300));
    else if (msg.type() === 'warning') metrics.consoleWarnings.push(msg.text().slice(0, 300));
  });
  page.on('pageerror', (err) => metrics.pageErrors.push(String(err).slice(0, 300)));

  try {
    // ---------- START ----------
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    const canvas = page.locator('canvas');
    await canvas.waitFor({ state: 'visible', timeout: 20000 });
    await page.waitForTimeout(1800);

    metrics.expeditionOddsTextPresentAtStart =
      (await page.getByText(/\d+\s?%/).count()) > 0;

    metrics.canvasBoundingBox = await canvas.boundingBox();
    await page.screenshot({ path: path.join(SHOTS_DIR, 'iter2-start.png') });

    // Willkommenszahlung (nur falls vorhanden) diskret schliessen.
    const closeWelcome = page.getByRole('button', { name: 'Schließen' });
    if (await closeWelcome.isVisible().catch(() => false)) await closeWelcome.click();

    // ---------- BLITZ (sofort, Fenster jung) ----------
    metrics.blitzCompleted = await ensureBlitzCompleted(page);
    await page.waitForTimeout(500);

    // ---------- Zwei echte Aufgaben anlegen + abschliessen ----------
    await addAndCompleteTask(page, 'Kapitel 2 Literaturliste sichten');
    await addAndCompleteTask(page, 'Versuchsprotokoll sichern');

    // ---------- Bauteile gruenden, dann Modul kaufen ----------
    const antennaBtn = page.getByRole('button', { name: /^Empfangsantenne bauen — kostet [\d.,]+ Bauteile$/ }).first();
    metrics.moduleAdvertisedPrice = await readAntennaPrice(page);
    const needed = Number.isFinite(metrics.moduleAdvertisedPrice) ? metrics.moduleAdvertisedPrice : 50;
    const antennaEnabled = () => antennaBtn.isEnabled();
    const farm = await farmPartsTo(page, needed + 6, antennaEnabled);
    metrics.coreTapsUsed = farm.taps;
    metrics.partsAfterFarm = Number.isFinite(farm.parts) ? farm.parts : null;

    if (!(await antennaBtn.isEnabled())) {
      await farmPartsTo(page, needed + 12, antennaEnabled);
    }
    if (!(await antennaBtn.isEnabled())) {
      const diag = await page.evaluate(() =>
        [...document.querySelectorAll('button')]
          .filter((b) => (b.getAttribute('aria-label') ?? '').includes('bauen'))
          .map((b) => ({ label: b.getAttribute('aria-label'), disabled: b.disabled })),
      );
      throw new Error(
        `Antenne trotz Farming disabled: parts=${await readPartsCounter(page)} needed=${needed} diag=${JSON.stringify(diag)}`,
      );
    }
    await antennaBtn.click();
    const antennaRow = page.locator('li', { has: page.getByText('Empfangsantenne', { exact: true }) });
    try {
      await antennaRow.getByText('×1 angedockt').waitFor({ state: 'visible', timeout: 6000 });
      metrics.moduleDockedObserved = true;
    } catch {
      metrics.moduleDockedObserved = false;
    }
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(SHOTS_DIR, 'iter2-active.png') });

    // ---------- LEICHTER TAG: Kostenpaare messen ----------
    const expBefore = await readExpeditionCost(page);
    const antennaBefore = await readAntennaPrice(page);
    await page.locator('[role="switch"]').first().click();
    await page.waitForTimeout(350);
    const expDuring = await readExpeditionCost(page);
    const antennaDuring = await readAntennaPrice(page);
    const switchSubtitle = await page
      .locator('[role="switch"]')
      .first()
      .innerText();
    await page.locator('[role="switch"]').first().click();
    await page.waitForTimeout(350);
    const expRestored = await readExpeditionCost(page);
    const antennaRestored = await readAntennaPrice(page);
    metrics.lightDay = {
      expeditionCost: { before: expBefore, during: expDuring, restored: expRestored },
      antennaRepeatPrice: { before: antennaBefore, during: antennaDuring, restored: antennaRestored },
      activeSubtitleContainsHalb: switchSubtitle.includes('alles halb so schwer'),
    };

    // ---------- SCHMIEDE-ZEREMONIE ----------
    // P4: Schmiede startet standardmaessig ZUGEKLAPPT — Header erst expandieren.
    const forgeInputProbe = page.getByLabel('Was soll der Gutschein gelten?');
    if (!(await forgeInputProbe.isVisible().catch(() => false))) {
      await page.locator('section[aria-label="Schmiede"]').getByRole('button').first().click();
      await forgeInputProbe.waitFor({ state: 'visible', timeout: 4000 });
    }
    const forgeInput = forgeInputProbe;
    await forgeInput.fill('Sonntagnapf Eis');
    const smithBtn = page.getByRole('button', { name: 'Schmieden' });
    const t0 = Date.now();
    await smithBtn.click();
    const pocket = page.locator('[aria-label="Gutschein-Tasche"]');
    let couponAppeared = false;
    try {
      await pocket.getByText('Sonntagnapf Eis').first().waitFor({ state: 'visible', timeout: 5000 });
      couponAppeared = true;
    } catch { /* Zeremonie scheiterte — ehrlich vermerken */ }
    metrics.forgeCeremony = {
      completed: couponAppeared,
      elapsedMs: Date.now() - t0,
      pocketCount: couponAppeared ? await pocket.locator('li').count() : 0,
    };
    await page.waitForTimeout(1500);

    // Schlusskontrolle: Chancen-Klartext weiterhin da, keine JS-Abstuerze.
    metrics.expeditionOddsTextPresentAtEnd =
      (await page.getByText(/\d+\s?%/).count()) > 0;
    await page.screenshot({ path: path.join(SHOTS_DIR, 'iter2-forge.png') });
  } finally {
    await browser.close();
    stopPreviewServer(server);
  }

  metrics.consoleErrors = [...new Set(metrics.consoleErrors)];
  metrics.consoleWarnings = [...new Set(metrics.consoleWarnings)].slice(0, 10);
  console.log('QAMETRICS ' + JSON.stringify(metrics));
}

run().catch((err) => {
  console.error('QA-SCRIPT FAILED:', err);
  console.log('QAMETRICS ' + JSON.stringify(metrics));
  process.exitCode = 1;
});
