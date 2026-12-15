// Einmal-Emoji-Scan (QA-Sprint 8): durchsucht alle Code-Dateien nach Unicode-Emojis.
const fs = require('fs');
const path = require('path');

const ROOTS = ['src', 'tests', 'specs'];
const EXTRA = ['AGENTS.md', 'DESIGN_SYSTEM.md'];
const PATTERN =
  /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{1F1E6}-\u{1F1FF}]/u;

function walk(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'screenshots') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|md|json)$/.test(entry.name)) out.push(full);
  }
}

const files = [];
for (const root of ROOTS) walk(root, files);
for (const extra of EXTRA) if (fs.existsSync(extra)) files.push(extra);

let hits = 0;
for (const file of files) {
  const text = fs.readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    if (PATTERN.test(line)) {
      hits += 1;
      console.log(`EMOJI ${file}:${i + 1}: ${line.trim().slice(0, 120)}`);
    }
  });
}
console.log(hits === 0 ? 'EMOJI-SCAN: 0 Treffer' : `EMOJI-SCAN: ${hits} Treffer`);
