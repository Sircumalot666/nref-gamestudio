#!/usr/bin/env node
// @req REQ-REI-01
// Generiert docs/TRACEABILITY_MATRIX.md und docs/traceability-matrix.csv
// aus Quellcode-Annotationen (@req), Specs und Tests. Deckungspruefung hart: 12 IDs.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const SPECS_DIR = path.join(ROOT, 'specs');
const TEST_DIRS = [SRC_DIR, path.join(ROOT, 'tests', 'e2e')];
const OUT_MD = path.join(ROOT, 'docs', 'TRACEABILITY_MATRIX.md');
const OUT_CSV = path.join(ROOT, 'docs', 'traceability-matrix.csv');

const REQUIRED_IDS = [
  'REQ-REI-01', 'REQ-ZIEL-01', 'REQ-FOK-01', 'REQ-FOK-02',
  'REQ-ERF-01', 'REQ-ERF-02', 'REQ-ERF-03',
  'REQ-BEL-01', 'REQ-BEL-02', 'REQ-BEL-03', 'REQ-BEL-04',
  'REQ-NOT-01', 'REQ-SOZ-01',
];

const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

// ---------------------------------------------------------------------------
// 1) Implementierungen: // @req <ID> in src/**
// ---------------------------------------------------------------------------
function collectImplementations() {
  const map = new Map();
  const files = walk(SRC_DIR).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.ts$/.test(f));
  for (const file of files) {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      const m = line.match(/@req\s+(REQ-[A-Z]+-\d{2})/);
      if (m) {
        const id = m[1];
        if (!map.has(id)) map.set(id, []);
        map.get(id).push(`${rel(file)}:${idx + 1}`);
      }
    });
  }
  return map;
}

// ---------------------------------------------------------------------------
// 2) Titel: produktkonzept.md "[REQ-XX-YY] Titel"
// ---------------------------------------------------------------------------
function collectTitles() {
  const map = new Map();
  const file = path.join(SPECS_DIR, 'produktkonzept.md');
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(/^\s*-\s*\[(REQ-[A-Z]+-\d{2})\]\s*(.+)$/gm)) {
    const title = m[2].split('(')[0].trim().replace(/[.]$/, '');
    map.set(m[1], title);
  }
  return map;
}

// ---------------------------------------------------------------------------
// 3) Spezifikation + NREF-Urteil aus specs/sprint-*.md
// ---------------------------------------------------------------------------
function collectSpecifications() {
  const map = new Map(RQUIRED_FALLBACK());
  const files = walk(SPECS_DIR).filter((f) => /sprint-.*\.md$/.test(f));
  for (const file of files.sort()) {
    const text = fs.readFileSync(file, 'utf8');
    const sections = [];
    let heads = [...text.matchAll(/^#{1,3}\s+(.*)$/gm)].map((m) => m.index);
    heads.push(text.length);
    for (let i = 0; i < heads.length - 1; i += 1) {
      const body = text.slice(heads[i], heads[i + 1]);
      const heading = body.split(/\r?\n/)[0].replace(/^#+\s*/, '').trim();
      sections.push({ heading, body });
    }
    for (const sec of sections) {
      for (const id of REQUIRED_IDS) {
        if (!sec.body.includes(id)) continue;
        const isOwner = sec.heading.toUpperCase().includes(id);
        const prev = map.get(id);
        if (!prev || (isOwner && !prev.owner)) {
          const statusLine = sec.body
            .split(/\r?\n/)
            .find((l) => /\*\*Status:\*\*/.test(l));
          const vm = (statusLine ?? sec.body).match(/\[(K|KA|NK)\]/);
          map.set(id, {
            owner: isOwner,
            spec: `${rel(file)} · ${sec.heading}`,
            verdict: vm ? `[${vm[1]}]` : '',
          });
        }
      }
    }
  }
  return map;
}

function RQUIRED_FALLBACK() {
  return new Map(REQUIRED_IDS.map((id) => [id, { owner: false, spec: '', verdict: '' }]));
}

// ---------------------------------------------------------------------------
// 4) Pruefabdeckung: Unit- + E2E-Tests
// ---------------------------------------------------------------------------
function collectTests() {
  const map = new Map();
  const candidates = []
    .concat(walk(SRC_DIR).filter((f) => /\.test\.ts$/.test(f)))
    .concat(fs.existsSync(TEST_DIRS[1]) ? walk(TEST_DIRS[1]).filter((f) => /\.spec\.ts$/.test(f)) : []);
  for (const file of candidates) {
    const text = fs.readFileSync(file, 'utf8');
    for (const id of REQUIRED_IDS) {
      if (!text.includes(id)) continue;
      if (!map.has(id)) map.set(id, []);
      map.get(id).push(rel(file));
    }
  }
  for (const [id, arr] of map) map.set(id, [...new Set(arr)]);
  return map;
}

// ---------------------------------------------------------------------------
// 5) Artefakte
// ---------------------------------------------------------------------------
function csvCell(v) {
  const s = String(v ?? '');
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function main() {
  const impl = collectImplementations();
  const titles = collectTitles();
  const specs = collectSpecifications();
  const tests = collectTests();

  const rows = REQUIRED_IDS.map((id) => {
    const iRefs = impl.get(id) ?? [];
    const t = specs.get(id) ?? {};
    const tRefs = tests.get(id) ?? [];
    const complete = iRefs.length > 0 && !!t.spec && !!t.verdict && tRefs.length > 0;
    return {
      id,
      title: titles.get(id) ?? '',
      verdict: t.verdict || '',
      spec: t.spec || '',
      impl: iRefs,
      tests: tRefs,
      status: complete ? 'GRUEN' : 'OFFEN',
    };
  });

  const missing = rows.filter((r) => !titles.has(r.id) || r.impl.length === 0);
  if (missing.length) {
    console.error('Traceability-Luecken:', missing.map((m) => m.id).join(', '));
  }

  fs.mkdirSync(path.dirname(OUT_MD), { recursive: true });

  const md = [
    '# Traceability-Matrix (Kapitel 6.3)',
    '',
    'Automatisch generiert via `npm run traceability`. Quelle der Wahrheit:',
    '`// @req`-Annotationen im Code, `specs/produktkonzept.md`, `specs/sprint-*.md`,',
    'Unit- (`src/**/*.test.ts`) und E2E-Tests (`tests/e2e/*.spec.ts`).',
    '',
    '| Anforderungs-ID | Titel | NREF-Urteil | Spezifikation | Implementierung | Pruefstatus |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) =>
      `| ${r.id} | ${r.title} | ${r.verdict} | ${r.spec} | ${r.impl.join('<br>') || '—'} | ${r.status} |`),
    '',
    `_Abdeckung: ${REQUIRED_IDS.length - missing.length}/${REQUIRED_IDS.length} Anforderungen._`,
    '_Pruefreferenzen (Tests):_',
    ...rows.map((r) => `- ${r.id}: ${r.tests.join('; ') || 'keine Testreferenz'}`),
    '',
  ].join('\n');
  fs.writeFileSync(OUT_MD, md, 'utf8');

  const header = ['Anforderungs-ID', 'Titel', 'NREF-Urteil', 'Spezifikation', 'Implementierung', 'Pruefstatus', 'Testreferenzen'];
  const csv = [
    '\ufeff' + header.join(';'),
    ...rows.map((r) =>
      [r.id, r.title, r.verdict, r.spec, r.impl.join(' | '), r.status, r.tests.join(' | ')]
        .map(csvCell)
        .join(';')),
  ].join('\n');
  fs.writeFileSync(OUT_CSV, csv, 'utf8');

  console.log(`Traceability geschrieben: ${rel(OUT_MD)}, ${rel(OUT_CSV)}`);
  console.log(`Abdeckung: ${REQUIRED_IDS.length - missing.length}/${REQUIRED_IDS.length}`);
  if (missing.length) process.exit(1);
}

main();
