// TEMPORAERES MESSSKRIPT (UI-REVIEW EMERGENCY-DELEGATE) — Interaktionsfluss
// identisch zu scripts/qa-iter2-shots.mjs, aber statt Screenshots: DOM-Messung.
// Kein Produktcode betroffen; Datei wird nach Review geloescht.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'tmp-ui-review-out');
const PORT = Number(process.env.QA_PORT ?? 4175);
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

const MEASURE_FN = () => {
  const round = (v) => Math.round(v * 10) / 10;
  function parseCol(s) {
    const m = (s || '').match(/[-\d.]+/g) || [];
    return { r: +(m[0] ?? 0), g: +(m[1] ?? 0), b: +(m[2] ?? 0), a: m[3] === undefined ? 1 : +m[3] };
  }
  function blendOver(c, under) {
    const a = Math.max(0, Math.min(1, c.a));
    return {
      r: Math.round(c.r * a + under.r * (1 - a)),
      g: Math.round(c.g * a + under.g * (1 - a)),
      b: Math.round(c.b * a + under.b * (1 - a)),
    };
  }
  const OBSIDIAN = { r: 11, g: 15, b: 23 };
  function lum(c) {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function contrast(c1, c2) {
    const l1 = lum(c1), l2 = lum(c2);
    return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
  }
  function hex(c) {
    return '#' + [c.r, c.g, c.b].map((n) => (n < 0 ? 0 : n > 255 ? 255 : n).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  function selHint(el) {
    const parts = []; let cur = el, d = 0;
    while (cur && cur.nodeType === 1 && d < 4) {
      const tag = cur.tagName.toLowerCase();
      if (tag === 'body' || tag === 'html') break;
      if (cur.id) { parts.unshift('#' + cur.id); break; }
      const cls = typeof cur.className === 'string' ? cur.className.trim().split(/\s+/)[0] : '';
      const al = cur.getAttribute && cur.getAttribute('aria-label');
      if (cls) parts.unshift(tag + '.' + cls.slice(0, 22));
      else if (al) parts.unshift(tag + '[' + al.slice(0, 20) + ']');
      else parts.unshift(tag);
      cur = cur.parentElement; d++;
    }
    return parts.join('>') || '(root)';
  }

  const SELECTORS = [
    'canvas', 'header', 'footer', 'nav', 'aside',
    '[role="dialog"]', '[role="status"]', '[role="alert"]', '[role="switch"]',
    'section', 'article', 'form', 'ul', 'ol',
    'h1', 'h2', 'h3', 'h4', 'p',
    'button', '[role="button"]',
  ].join(',');

  const els = [];
  document.querySelectorAll(SELECTORS).forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const bgRaw = parseCol(cs.backgroundColor);
    const bgEff = blendOver(bgRaw, OBSIDIAN);
    const fgRaw = parseCol(cs.color);
    const kind =
      el.matches('button,[role="button"]') ? 'btn'
      : el.matches('[role="switch"]') ? 'ctl'
      : el.matches('canvas') ? 'cv'
      : el.matches('h1,h2,h3,h4') ? 'hd'
      : el.matches('section,article,[role="dialog"],aside,header,footer') ? 'pn'
      : el.matches('p') ? 'tx'
      : el.matches('ul,ol,form,nav') ? 'ls'
      : 'oth';
    const ownLab = el.getAttribute('aria-label');
    let text = ownLab != null ? ownLab : (kind === 'btn' || kind === 'ctl' || kind === 'hd' || kind === 'tx' ? el.textContent : '');
    text = (text || '').replace(/\s+/g, ' ').trim().slice(0, 170);
    const dis = kind === 'btn' ? (!!el.closest('[disabled]') || el.getAttribute('aria-disabled') === 'true') : undefined;
    const entry = {
      k: kind, tag: el.tagName.toLowerCase(), sel: selHint(el),
      dis, x: round(r.x), y: round(r.y), w: round(r.width), h: round(r.height),
      bg: hex(bgEff) + (bgRaw.a < 1 ? '~' + bgRaw.a : ''),
      fg: hex(blendOver(fgRaw, OBSIDIAN)),
      cr: contrast(blendOver(fgRaw, OBSIDIAN), bgEff),
      t: text, len: text.length,
    };
    els.push(entry);
  });

  const contained = (A, B) => B.x >= A.x - 1 && B.y >= A.y - 1 && B.x + B.w <= A.x + A.w + 1 && B.y + B.h <= A.y + A.h + 1;
  const overlaps = [];
  for (let i = 0; i < els.length; i++) {
    for (let j = i + 1; j < els.length; j++) {
      const A = els[i], B = els[j];
      const ix = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x);
      const iy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
      if (ix <= 0 || iy <= 0) continue;
      if (contained(A, B) || contained(B, A)) continue;
      const nm = (E) => E.tag + ':' + ((E.sel.split('>').pop() || '') + '|' + E.t).slice(0, 30);
      overlaps.push({ a: nm(A), b: nm(B), ax: [round(A.x), round(A.y), round(A.w), round(A.h)], bx: [round(B.x), round(B.y), round(B.w), round(B.h)], px: Math.round(ix * iy) });
    }
  }
  const tight = [];
  for (let i = 0; i < els.length; i++) {
    for (let j = i + 1; j < els.length; j++) {
      const A = els[i], B = els[j];
      const ix = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x);
      const iy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y);
      const vyGap = Math.abs(iy > 0 ? 0 : B.y > A.y ? B.y - (A.y + A.h) : A.y - (B.y + B.h));
      const hxGap = Math.abs(ix > 0 ? 0 : B.x > A.x ? B.x - (A.x + A.w) : A.x - (B.x + B.w));
      if (vyGap > 0 && vyGap < 8 && ix > 0) tight.push({ p: [(A.tag + '|' + A.t.slice(0, 20)), (B.tag + '|' + B.t.slice(0, 20))], gapY: round(vyGap) });
      if (hxGap > 0 && hxGap < 8 && iy > 0) tight.push({ p: [(A.tag + '|' + A.t.slice(0, 20)), (B.tag + '|' + B.t.slice(0, 20))], gapX: round(hxGap) });
    }
  }
  // dedupe tight
  const seenT = new Set();
  const tightU = tight.filter((tp) => { const key = tp.p.join('~') + (tp.gapY ?? '') + (tp.gapX ?? ''); if (seenT.has(key)) return false; seenT.add(key); return true; });

  const RX = /\b(Ledger|Ignitions?|Queues?|Indexes?|Indices?|Streaks?|Beats?|Cores?|Funke[nrs]|Photon(en)?)\b/giu;
  const CORE_RX = /\b(CORE|CORES)\b/;
  const NUM_RX = /^[0-9][0-9.,]*$/;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const jargonSamples = {}; let jargonCount = 0;
  const bareNums = [];
  while (walker.nextNode()) {
    const tn = walker.currentNode;
    const raw = tn.nodeValue || ''; const tr = raw.replace(/\s+/g, ' ').trim();
    if (!tr) continue;
    const host = tn.parentElement ? selHint(tn.parentElement) : '(root)';
    let m; RX.lastIndex = 0;
    while ((m = RX.exec(tr)) !== null) {
      jargonCount++;
      const key = m[1].toLowerCase();
      if (!jargonSamples[key]) jargonSamples[key] = [];
      if (jargonSamples[key].length < 3) {
        jargonSamples[key].push('"' + tr.slice(Math.max(0, m.index - 20), m.index + m[0].length + 20) + '" @' + host);
      }
    }
    if (CORE_RX.test(tr)) { jargonCount++; if (!jargonSamples['core-upper']) jargonSamples['core-upper'] = []; if (jargonSamples['core-upper'].length < 3) jargonSamples['core-upper'].push('"' + tr.slice(0, 60) + '" @' + host); }
    if (NUM_RX.test(tr) && tr.length <= 6) {
      if (bareNums.length < 30) bareNums.push({ num: tr, sel: host });
    }
  }
  const aria = Array.from(document.querySelectorAll('[aria-live]')).map((e) => ({
    pol: e.getAttribute('aria-live'), txt: (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 150),
  }));
  const cvEl = document.querySelector('canvas');
  const cv = cvEl ? (() => { const rr = cvEl.getBoundingClientRect(); return { x: round(rr.x), y: round(rr.y), w: round(rr.width), h: round(rr.height) }; })() : null;
  return { title: document.title, canvas: cv, elements: els, overlaps, tight: tightU, jargonSamples, jargonCount, bareNums, aria };
};

function coreScreenPos(viewport) {
  const vp = viewport ?? { width: 1440, height: 900 };
  const s = Math.min(vp.width / 1600, vp.height / 900);
  const ox = (vp.width - 1600 * s) / 2, oy = (vp.height - 900 * s) / 2;
  return { x: ox + 800 * s, y: oy + 560 * s };
}
async function readPartsCounter(page) {
  for (let a = 0; a < 3; a++) {
    try {
      const t = await page.evaluate(() => {
        let b = null;
        for (const el of document.querySelectorAll('div')) {
          const tc = (el.textContent ?? '').replace(/\s+/g, ' ').trim();
          if (/Bauteile · ca\. [\d.,]+\/min/.test(tc) && tc.length <= 80) { if (b === null || tc.length < b.length) b = tc; }
        }
        return b;
      });
      if (t !== null) { const m = t.match(/^(\d+)/); if (m) return Number(m[1]); }
    } catch {}
    try {
      const loc = page.locator('xpath=//div[contains(normalize-space(.), "Bauteile · ca.") and contains(., "/min")]').last();
      const txt = (await loc.locator('xpath=..').innerText({ timeout: 2000 })).replace(/\s+/g, ' ').trim();
      const m = txt.match(/^(\d+)/); if (m) return Number(m[1]);
    } catch {}
    await page.waitForTimeout(300);
  }
  return NaN;
}
async function readAntennaPrice(page) {
  const btn = page.getByRole('button', { name: /^Empfangsantenne bauen — kostet [\d.,]+ Bauteile$/ }).first();
  const m = ((await btn.getAttribute('aria-label')) ?? '').match(/kostet\s*([\d.,]+)/);
  return m ? Number(m[1].replace(/\./g, '').replace(',', '.')) : NaN;
}
async function addAndCompleteTask(page, label) {
  const pill = page.getByRole('button', { name: /Neue Aufgabe/ });
  if (await pill.isVisible().catch(() => false)) await pill.click();
  const inp = page.getByLabel('Neue echte Aufgabe benennen');
  await inp.fill(label); await inp.press('Enter');
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: 'Erledigt — einsammeln' }).first().click();
  await page.waitForTimeout(700);
}
async function ensureBlitzCompleted(page) {
  const sec = page.locator('section[aria-label="Blitz-Auftrag"]');
  await sec.waitFor({ state: 'visible', timeout: 10000 });
  for (let att = 0; att < 3; att++) {
    const btn = sec.getByRole('button', { name: 'Jetzt machen' });
    if (await btn.isEnabled().catch(() => false)) { await btn.click(); await page.waitForTimeout(900); return true; }
    await addAndCompleteTask(page, `Rotate-Assist ${att + 1}`);
    await page.waitForTimeout(400);
  }
  return false;
}
async function farmPartsTo(page, target, checker) {
  const core = coreScreenPos(page.viewportSize());
  let taps = 0, parts = await readPartsCounter(page);
  while (taps < 260) {
    if (checker && (await checker().catch(() => false))) break;
    if (Number.isFinite(parts) && parts >= target) break;
    for (let i = 0; i < 25 && taps < 260; i++, taps++) { await page.mouse.click(core.x, core.y); await page.waitForTimeout(40); }
    await page.waitForTimeout(300);
    parts = await readPartsCounter(page);
  }
  return { taps, parts };
}

async function measure(page, label) {
  const snap = await page.evaluate(MEASURE_FN);
  fs.writeFileSync(path.join(OUT_DIR, `${label}.json`), JSON.stringify(snap, null, 1));
  console.log(`MEASDONE ${label}: elems=${snap.elements.length} ovlp=${snap.overlaps.length} tight=${snap.tight.length} jargon=${snap.jargonCount} nums=${snap.bareNums.length}`);
}

(async () => {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const server = await startPreviewServer();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('gamejam')) localStorage.removeItem(k); });
  const page = await ctx.newPage();
  const errs = [], cerrs = [];
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 200)));
  page.on('console', (mg) => { if (mg.type() === 'error') cerrs.push(mg.text().slice(0, 200)); });
  try {
    await page.goto(BASE, { waitUntil: 'domcontentloaded' });
    await page.locator('canvas').waitFor({ state: 'visible', timeout: 20000 });
    await page.waitForTimeout(1800);
    const cw = page.getByRole('button', { name: 'Schließen' });
    if (await cw.isVisible().catch(() => false)) await cw.click();
    await measure(page, 'state1-start');

    await ensureBlitzCompleted(page);
    await page.waitForTimeout(500);
    await addAndCompleteTask(page, 'Kapitel 2 Literaturliste sichten');
    await addAndCompleteTask(page, 'Versuchsprotokoll sichern');

    const ant = page.getByRole('button', { name: /^Empfangsantenne bauen — kostet [\d.,]+ Bauteile$/ }).first();
    const price = await readAntennaPrice(page);
    const chk = () => ant.isEnabled();
    await farmPartsTo(page, (Number.isFinite(price) ? price : 50) + 6, chk);
    if (!(await ant.isEnabled())) await farmPartsTo(page, (Number.isFinite(price) ? price : 50) + 12, chk);
    if (!(await ant.isEnabled())) throw new Error('antenna still disabled after farming');
    await ant.click();
    await page.waitForTimeout(1200);
    await measure(page, 'state2-active');

    await page.locator('[role="switch"]').first().click(); await page.waitForTimeout(350);
    await page.locator('[role="switch"]').first().click(); await page.waitForTimeout(350);

    const fin = page.getByLabel('Was soll der Gutschein gelten?');
    await fin.fill('Sonntagnapf Eis');
    await page.getByRole('button', { name: 'Schmieden' }).click();
    const poc = page.locator('[aria-label="Gutschein-Tasche"]');
    let coupon = false;
    try { await poc.getByText('Sonntagnapf Eis').first().waitFor({ state: 'visible', timeout: 5000 }); coupon = true; } catch {}
    await page.waitForTimeout(1500);
    await measure(page, 'state3-forge');
    console.log('SUMMARY couponOk=' + coupon + ' pageErr=' + JSON.stringify([...new Set(errs)]) + ' conErr=' + JSON.stringify([...new Set(cerrs)].slice(0, 5)));
  } finally {
    await browser.close(); stopServer(server);
  }
})().catch((e) => { console.error('RUN-FAILED: ' + e.message); process.exitCode = 1; });
