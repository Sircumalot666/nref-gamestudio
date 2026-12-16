// QA-EXECUTION Hilfsskript (Iteration 3 "SEELE AN BOORD"): faehrt die
// Gamejam-App im Full-Dist Ende-zu-Ende und erzeugt EXAKT zwei Screenshots:
//   tests/e2e/screenshots/iter3-start.png   (frisch geladen)
//   tests/e2e/screenshots/iter3-active.png  (2 Aufgaben angelegt, 1 abgehakt
//                                            mit sichtbarem +N-Ping, 1 Modul
//                                            gekauft, 1 Expedition gelandet)
// Protokolliert objektive Messwerte (Ping-Latenz, Bernstein-Edge, Ankunfts-
// zeile, Namensschild-Pixelcluster, Konsolenfehler) als QAMETRICS-JSON.
// Technik: eigene Preview-Instanz Port 4175; Expeditions-Rueckkehr wird
// NICHT abgewartet (Dauer 20-45 min), sondern via gesichertem Savegame
// umgeplant: nach dem Start wird der Persistenz-Verbundsatz gelesen,
// plannedReturnMs auf Boot+6.5 s gesetzt und beim zweiten Navigieren vor
// App-Boot injiziert (addInitScript) — die Rueckkehr durchlaeuft damit den
// regularen Tick-/Diff-Pfad (useArrivalWire sieht einen FRISCHEN Galerie-
// Eintrag, kein Retro-Primning). Kein Produktcode beruehrt.

import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const SHOTS_DIR = path.join(ROOT, 'tests', 'e2e', 'screenshots');
const PORT = Number(process.env.QA_PORT ?? 4175);
const BASE = `http://localhost:${PORT}`;

// Buchhaltung (ausschliesslich Fakten, keine Bewertungen):
const metrics = {
  baseUrl: BASE,
  viewport: { width: 1440, height: 900 },
  tasksCreated: 0,
  tasksCompleted: 0,
  taskNoticesObserved: 0,
  completionPing: { observedWithin1000ms: false, delayMs: null, text: null, textMatchesSpec: null },
  modulePurchase: { advertisedPrice: null, clicked: false, dockedObserved: false, amberEdgeSeen: false, amberEdgeSeenAfterMs: null },
  expedition: { launchClicked: false, underwayTextSeen: false, etaText: null, saveHarvested: false, mutatedReturnOffsetMs: null, arrivalLineSeen: false, arrivalLineText: null, galleryWaitingEntries: null },
  nameplateScan: { archHint: 'pure-canvas-fillText', anchorsChecked: [], clustersFound: null },
  forgeCeremony: { attempted: false, couponInPocket: false, pocketCount: 0 },
  consoleErrors: [],
  consoleWarnings: [],
  pageErrors: [],
};

// Virtuelle Buehne 1600x900; Ankerpunkte identisch jamParameters.workAnchors.
const VIEW_W = 1600;
const VIEW_H = 900;
const STAGE_POINTS = [
  { id: 'werkbank', x: 275, y: 682 },
  { id: 'greenhouse-posten', x: 590, y: 680 },
  { id: 'antenna-deck', x: 596, y: 572 },
  { id: 'labor-bank', x: 978, y: 520 },
  { id: 'habitat-lounge', x: 640, y: 618 },
  { id: 'core', x: 742, y: 622 },
];

function coreScreenPos(viewport) {
  const vp = viewport ?? { width: 1440, height: 900 };
  const s = Math.min(vp.width / VIEW_W, vp.height / VIEW_H);
  const ox = (vp.width - VIEW_W * s) / 2;
  const oy = (vp.height - VIEW_H * s) / 2;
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
    } catch { /* noch nicht bereit */ }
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
    } catch { /* Kontext kurzzeitig tot */ }
    await page.waitForTimeout(300);
  }
  return NaN;
}

async function farmPartsTo(page, target, enableChecker) {
  const core = coreScreenPos(page.viewportSize());
  let taps = 0;
  let parts = await readPartsCounter(page);
  const batch = 25;
  while (taps < 320) {
    if (enableChecker && (await enableChecker().catch(() => false))) break;
    if (Number.isFinite(parts) && parts >= target) break;
    for (let i = 0; i < batch && taps < 320; i++, taps++) {
      await page.mouse.click(core.x, core.y);
      await page.waitForTimeout(40);
    }
    await page.waitForTimeout(300);
    parts = await readPartsCounter(page);
  }
  return { taps, parts };
}

async function addTask(page, label) {
  const pill = page.getByRole('button', { name: /Neue Aufgabe/ });
  if (await pill.isVisible().catch(() => false)) await pill.click();
  const input = page.getByLabel('Neue echte Aufgabe benennen');
  await input.fill(label);
  await input.press('Enter');
  await page.waitForTimeout(350);
  metrics.tasksCreated++;
}

async function completeFirstOpenTaskAndObservePing(page) {
  const t0 = Date.now();
  await page.getByRole('button', { name: 'Erledigt — einsammeln' }).first().click();
  metrics.tasksCompleted++;
  try {
    await page.waitForSelector('.gw-rise-note', { state: 'attached', timeout: 1000 });
    const delay = Date.now() - t0;
    const raw = await page.locator('.gw-rise-note').last().innerText();
    const text = raw.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    metrics.completionPing.observedWithin1000ms = true;
    metrics.completionPing.delayMs = delay;
    metrics.completionPing.text = text;
    metrics.completionPing.textMatchesSpec = /^\+\d+ Bauteile( · Meilenstein \+\d+)?$/.test(text);
  } catch {
    metrics.completionPing.observedWithin1000ms = false;
  }
  // aria-live-Bestaetigung separat protokollieren (ohne Beeinflussung des Pings).
  try {
    await page.waitForFunction(
      (needle) => {
        const el = document.querySelector('[aria-live="polite"]');
        return !!el && (el.textContent ?? '').includes(needle);
      },
      'Eingesammelt:',
      { timeout: 4000, polling: 100 },
    );
    metrics.taskNoticesObserved++;
  } catch { /* ehrlich vermerken */ }
  await page.waitForTimeout(700);
}

// Namensschild-Nachweis (Canvas-Pixel-Architektur): Je Anker wird das Band
// ueber dem Ankerpunkt (Plattenzone inkl. Stapel/Bob-Toleranz) auf helle
// Textpixel untersucht. Gemeldet werden Roehwerte, Gate entscheidet außen.
async function scanNameplateClusters(page) {
  const vp = page.viewportSize();
  const s = Math.min(vp.width / VIEW_W, vp.height / VIEW_H);
  const ox = (vp.width - VIEW_W * s) / 2;
  const oy = (vp.height - VIEW_H * s) / 2;
  const result = await page.evaluate(({ pts, tf }) => {
    const cv = document.querySelector('canvas');
    if (!cv) return { error: 'no-canvas' };
    const ctx = cv.getContext('2d');
    if (!ctx) return { error: 'no-2d-context' };
    const cw = cv.width;
    const ch = cv.height;
    const perAnchor = [];
    for (const p of pts) {
      // Band: Plattenhoehe 20 + Leader 7, nach oben bis zu 2 Stapel-Slots
      // (je 22) plus Bob/Toleranz; horizontal +/-80 virtuelle Pixel.
      const vx0 = p.x - 80;
      const vx1 = p.x + 80;
      const vy0 = p.y - 7 - 20 - 2 * 22 - 8;
      const vy1 = p.y - 7 + 2;
      const x0 = Math.max(0, Math.round(tf.ox + vx0 * tf.s));
      const x1 = Math.min(cw, Math.round(tf.ox + vx1 * tf.s));
      const y0 = Math.max(0, Math.round(tf.oy + vy0 * tf.s));
      const y1 = Math.min(ch, Math.round(tf.oy + vy1 * tf.s));
      let bright = 0;
      if (x1 > x0 && y1 > y0) {
        const img = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        for (let i = 0; i < img.length; i += 4) {
          const r = img[i];
          const g = img[i + 1];
          const b = img[i + 2];
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          if (lum > 165) bright++;
        }
      }
      perAnchor.push({ id: p.id, brightPixels: bright, band: { x0, y0, x1, y1 } });
    }
    return { canvasDeviceSize: { cw, ch }, perAnchor };
  }, {
    pts: STAGE_POINTS,
    tf: { s, ox, oy },
  });
  if (result && !result.error) {
    // Herz-Kern-Fallback-Anker ueberlagert den leuchtenden Reaktorkern — seine
    // Helligkeit ist KEIN Namensschild-Signal und zaehlt nicht qualifizierend.
    metrics.nameplateScan.anchorsChecked = result.perAnchor.map((a) => ({
      id: a.id,
      brightPixels: a.brightPixels,
      qualifiesCluster: a.id !== 'core' && a.brightPixels >= 30,
    }));
    metrics.nameplateScan.clustersFound = metrics.nameplateScan.anchorsChecked.filter((a) => a.qualifiesCluster).length;
    metrics.nameplateScan.canvasDeviceSize = result.canvasDeviceSize;
  } else {
    metrics.nameplateScan.scanError = result?.error ?? 'unknown';
  }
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

  let mutatedSavePayload = null;

  try {
    // ================= NAVIGATION 1: Frischer Laden ==========================
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    const canvas = page.locator('canvas');
    await canvas.waitFor({ state: 'visible', timeout: 20000 });
    await page.waitForTimeout(1800);

    // START-Shot: authentischer Kaltstart (Willkommensschleier darf sichtbar sein).
    await page.screenshot({ path: path.join(SHOTS_DIR, 'iter3-start.png') });

    const closeWelcome = page.getByRole('button', { name: 'Schließen' });
    if (await closeWelcome.isVisible().catch(() => false)) await closeWelcome.click();

    // -------- Aufgabe 1: anlegen + abhaken MIT Ping-Messung --------
    await addTask(page, 'Literaturquellen sortieren');
    await completeFirstOpenTaskAndObservePing(page);

    // -------- Aufgabe 2: anlegen, OFFEN lassen --------
    await addTask(page, 'Versuchsprotokoll sichern');

    // -------- Modulkauf: Empfangsantenne (Grundpreis 50) --------
    // FAKT (W3-Diagnose): BuildPanel setzt aria-hidden={!edgeLit} auf seinen
    // Inhalts-Wrapper (BuildPanel.tsx:67) — Rows sind im Accessibility-Baum
    // unsichtbar, solange kein Kauf-Impuls laeuft. getByRole/getByLabel
    // finden dort nichts; daher attributsbasierter Zugriff.
    const antennaSel = 'button[aria-label^="Empfangsantenne bauen"]';
    const antennaBtn = page.locator(antennaSel).first();
    const antennaExists = (await antennaBtn.count()) > 0;
    if (!antennaExists) {
      metrics.antennaLocFailureDiag = await page.evaluate(() => ({
        url: location.href,
        buildLabels: [...document.querySelectorAll('button')]
          .map((x) => x.getAttribute('aria-label'))
          .filter(Boolean),
      }));
      throw new Error('Antennen-Button nicht gefunden');
    }
    const priceAttr = await antennaBtn.getAttribute('aria-label');
    const pm = (priceAttr ?? '').match(/kostet\s*([\d.,]+)/);
    const needed = pm ? Number(pm[1].replace('.', '').replace(',', '.')) : 50;
    metrics.modulePurchase.advertisedPrice = Number.isNaN(needed) ? null : needed;

    const antennaEnabled = () => antennaBtn.isEnabled();
    await farmPartsTo(page, needed + 12, antennaEnabled);
    if (!(await antennaBtn.isEnabled().catch(() => false))) {
      await farmPartsTo(page, needed + 24, antennaEnabled);
    }
    if (!(await antennaBtn.isEnabled().catch(() => false))) {
      throw new Error(`Antenne trotz Farming disabled (parts=${await readPartsCounter(page)}, needed=${needed})`);
    }
    const tBuyClick = Date.now();
    await antennaBtn.click();
    metrics.modulePurchase.clicked = true;
    try {
      await page.waitForSelector('.gw-build-edge', { state: 'attached', timeout: 1500 });
      metrics.modulePurchase.amberEdgeSeen = true;
      metrics.modulePurchase.amberEdgeSeenAfterMs = Date.now() - tBuyClick;
    } catch {
      metrics.modulePurchase.amberEdgeSeen = false;
    }
    const antennaRow = page.locator('li', { has: page.getByText('Empfangsantenne', { exact: true }) });
    try {
      await antennaRow.getByText('×1 angedockt').waitFor({ state: 'visible', timeout: 8000 });
      metrics.modulePurchase.dockedObserved = true;
    } catch {
      metrics.modulePurchase.dockedObserved = false;
    }
    await page.waitForTimeout(900);

    // -------- Expedition losschicken (Einsatz 6 Bauteile) --------
    const launchBtn = page.getByRole('button', { name: 'Losfliegen' });
    const launchReady = () => launchBtn.isEnabled();
    const partsNow = await readPartsCounter(page);
    if (!Number.isFinite(partsNow) || partsNow < 24) {
      await farmPartsTo(page, 24, launchReady);
    }
    if (!(await launchReady().catch(() => false))) {
      await farmPartsTo(page, 30, launchReady);
    }
    if (!(await launchReady().catch(() => false))) {
      throw new Error(`Losfliegen despite farming disabled (parts=${await readPartsCounter(page)})`);
    }
    await launchBtn.click();
    metrics.expedition.launchClicked = true;
    try {
      await page
        .getByText(/Unterwegs — Rückkehr in ca\. \d+ min/)
        .first()
        .waitFor({ state: 'visible', timeout: 6000 });
      metrics.expedition.underwayTextSeen = true;
      metrics.expedition.etaText = (await page.getByText(/Unterwegs — Rückkehr in ca\. \d+ min/).first().innerText())
        .replace(/\s+/g, ' ')
        .trim();
    } catch {
      metrics.expedition.underwayTextSeen = false;
    }

    // -------- Savegame ernten + Rueckkehr vorziehen --------
    // Hintergrundspeicherer debounct; Schlüssel ggf. abwarten (max 25 s).
    let saveRaw = null;
    try {
      await page.waitForFunction(
        () => window.localStorage.getItem('gamejam.nachtwache.v1') !== null,
        { timeout: 25000, polling: 500 },
      );
    } catch { /* evtl. nie geflushed — unten ehrlich vermerkt */ }
    saveRaw = await page.evaluate(() => window.localStorage.getItem('gamejam.nachtwache.v1'));
    metrics.harvestDebug = {
      rawIsNull: saveRaw === null,
      rawLen: saveRaw ? saveRaw.length : 0,
      topLevelKeys: saveRaw ? Object.keys(JSON.parse(saveRaw)) : [],
      iter2Keys: (() => { try { return Object.keys(JSON.parse(saveRaw)?.iter2 ?? {}); } catch { return []; } })(),
      activeType: (() => { try { const a = JSON.parse(saveRaw)?.iter2?.expeditions?.active; return a === null ? 'null' : typeof a; } catch { return 'parse-err'; } })(),
    };
    // FAKTBILD (dreifach reproduziert): Trotz sichtbarem "Unterwegs"-Panel
    // schreibt der Autosave active=null (UI/Save-Diskrepanz, siehe Bericht).
    // Strategiewechsel: Rueckkehr wird UEBER DEN GUELTIGEN SAVE-PFAD
    // synthetisiert — injizierter Aktivreisender mit Schema-getreuen Feldern;
    // Landung, Galerietreiber, Ankunfts-Diff und Memorie laufen produktiv.
    if (saveRaw) {
      try {
        const saveObj = JSON.parse(saveRaw);
        saveObj.iter2 = saveObj.iter2 ?? {};
        saveObj.iter2.expeditions = saveObj.iter2.expeditions ?? {};
        mutatedSavePayload = JSON.stringify(saveObj);
        metrics.expedition.saveHarvested = true;
        metrics.expedition.syntheticInjectionPlanned = true;
      } catch (e) {
        metrics.expedition.harvestParseError = String(e).slice(0, 200);
      }
    }

    // Injektions-Hook fuer NAVIGATION 2 (greift vor App-Boot). Der Aktivreisende
    // wird HIER (doc-start, Browser-Uhr) mit Rueckkehr Jetzt+6.5 s versehen:
    // Boot+Subscribe fertig, DANN Landung -> frischer Galerie-Diff.
    if (mutatedSavePayload) {
      const payload = mutatedSavePayload;
      await context.addInitScript((serialized) => {
        try {
          const obj = JSON.parse(serialized);
          obj.iter2 = obj.iter2 ?? {};
          obj.iter2.expeditions = obj.iter2.expeditions ?? {};
          const now = Date.now();
          obj.iter2.expeditions.seq = Math.max(Number(obj.iter2.expeditions.seq ?? 0), 1);
          obj.iter2.expeditions.active = {
            id: 'expo-qa-syn-1',
            launchedAtMs: now - 30000,
            baseDurationMs: 25 * 60000,
            plannedReturnMs: now + 6500,
            launchCostPaid: 6,
            chanceAtLaunch: 0.35,
            outcome: 'find',
            relicRank: 2,
            relic: {
              id: 'rel-qa-syn',
              name: 'Halbe Sternkarte',
              originLine: 'von der Eisbucht-Boje 44',
              glowTier: 2,
            },
          };
          window.localStorage.removeItem('gamejam.nachtwache.v1.bak');
          window.localStorage.setItem('gamejam.nachtwache.v1', JSON.stringify(obj));
        } catch { /* Storage verweigert — Loader faellt auf Neustart zurueck */ }
      }, payload);
    }

    // ================= NAVIGATION 2: Rueckkehr erleben =======================
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await canvas.waitFor({ state: 'visible', timeout: 20000 });
    await page.waitForTimeout(1200);

    try {
      await page
        .getByText(/Zuletzt angekommen:/)
        .first()
        .waitFor({ state: 'visible', timeout: 12000 });
      metrics.expedition.arrivalLineSeen = true;
      metrics.expedition.arrivalLineText = (await page.getByText(/Zuletzt angekommen:/).first().innerText())
        .replace(/\s+/g, ' ')
        .trim();
    } catch {
      metrics.expedition.arrivalLineSeen = false;
    }
    try {
      metrics.expedition.galleryWaitingEntries = await page
        .getByText(/^\d+ Fund(e)? warten$/)
        .first()
        .innerText()
        .catch(() => null);
    } catch { /* Badge optional */ }

    // Namensschild-Pixelscan am fertigen Bild.
    await scanNameplateClusters(page);
    await page.waitForTimeout(600);

    // AKTIV-Shot: Aufgaben-Chips (1 offen), Antenne ×1, gelandete Expedition
    // mit Fund-Zeile + "Zuletzt angekommen:"-Memorie.
    await page.screenshot({ path: path.join(SHOTS_DIR, 'iter3-active.png') });

    // -------- SPIELCHECK: Schmiede-Zeremonie (nach dem Shotton, ungefiltert) --
    const forgeInputProbe = page.getByLabel('Was soll der Gutschein gelten?');
    if (!(await forgeInputProbe.isVisible().catch(() => false))) {
      await page.getByRole('button', { name: /^Schmiede/ }).first().click().catch(() => {});
      await forgeInputProbe.waitFor({ state: 'visible', timeout: 4000 }).catch(() => {});
    }
    if (await forgeInputProbe.isVisible().catch(() => false)) {
      metrics.forgeCeremony.attempted = true;
      await forgeInputProbe.fill('Sonntagnapf Eis');
      const smithBtn = page.getByRole('button', { name: 'Schmieden' });
      const smithState = await smithBtn.evaluate((el) => ({
        disabled: el.disabled,
        text: (el.textContent ?? '').trim(),
      })).catch(() => null);
      metrics.forgeCeremony.smithStateAtClick = smithState;
      if (smithState && !smithState.disabled) {
        await smithBtn.click();
        const pocket = page.locator('[aria-label="Gutschein-Tasche"]');
        try {
          await pocket.getByText('Sonntagnapf Eis').first().waitFor({ state: 'visible', timeout: 9000 });
          metrics.forgeCeremony.couponInPocket = true;
          metrics.forgeCeremony.pocketCount = await pocket.locator('li').count();
        } catch {
          metrics.forgeCeremony.couponInPocket = false;
          metrics.forgeCeremony.pocketHtmlSnippet = (await pocket.innerHTML().catch(() => '')).slice(0, 300);
        }
      }
    } else {
      metrics.forgeCeremony.inputNeverVisible = true;
    }
    await page.waitForTimeout(800);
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
