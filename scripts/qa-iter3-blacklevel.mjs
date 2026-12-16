// qa-iter3-blacklevel.mjs — Kaltstart-Pixelmessung (Iteration 3, W2-Abnahme 1).
// Misst je Reiz-Modus am Spiel-Canvas: Anteil Fast-Schwarz (max Kanal < 26)
// und mittlere rohe Helligkeit (Rec.709-Grau, 0..255). Methode: getPage ->
// getImageData ueber die komplette Canvas-Bitmap (device-pixel-genau).
// Kein Produktcode betroffen. // @req REQ-GJ-31 (Nachweis Blacklevel-Ziel)
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import path from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.QA_PORT ?? 4176);
const BASE = `http://localhost:${PORT}`;

async function startPreviewServer() {
  const proc = spawn('npm', ['run', 'preview', '--', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], shell: true,
  });
  let out = '';
  proc.stdout.on('data', (d) => { out += String(d); });
  proc.stderr.on('data', (d) => { out += String(d); });
  const dl = Date.now() + 60000;
  while (Date.now() < dl) {
    try { const r = await fetch(BASE); if (r.ok) return proc; } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`preview unreachable: ${out.slice(-1200)}`);
}
function stopServer(p) {
  if (!p || p.killed) return;
  if (process.platform === 'win32' && p.pid) {
    spawn('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore', shell: true });
  } else p.kill('SIGTERM');
}

const STATS_FN = () => {
  const cv = document.querySelector('canvas');
  if (!cv) return null;
  const w = cv.width;
  const h = cv.height;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const img = ctx.getImageData(0, 0, w, h).data;
  let dark = 0;
  let sum = 0;
  const n = w * h;
  for (let i = 0; i < n; i++) {
    const r = img[i * 4];
    const g = img[i * 4 + 1];
    const b = img[i * 4 + 2];
    const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
    if (mx < 26) dark++;
    sum += 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  return { w, h, darkShare: +(dark / n * 100).toFixed(2), meanBright: +(sum / n).toFixed(2) };
};

const MODES = [
  { btn: 'Ruhe-Level Ruhig', tag: 'calm' },
  { btn: 'Ruhe-Level Normal', tag: 'balanced' },
  { btn: 'Ruhe-Level Lebhaft', tag: 'vivid' },
];

const server = await startPreviewServer();
try {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.locator('canvas').first().waitFor({ state: 'visible', timeout: 20000 });
  await page.waitForTimeout(1200); // Kaltstart-Ruhelage etablieren

  const results = {};
  for (const m of MODES) {
    await page.locator(`[aria-label="${m.btn}"]`).click();
    await page.waitForTimeout(900); // Uebergang abklingen lassen (statische Lage)
    const s = await page.evaluate(STATS_FN);
    results[m.tag] = s;
  }
  console.log(JSON.stringify(results, null, 2));

  const ok = Object.values(results).every(
    (s) => s && s.darkShare <= 86 && s.meanBright >= 28,
  );
  console.log(ok ? 'BLACKLEVEL-GATE: PASS (<=86% fast-schwarz, >=28/255 Mittel)' : 'BLACKLEVEL-GATE: FAIL');
  await browser.close();
  process.exitCode = ok ? 0 : 1;
} finally {
  stopServer(server);
}
