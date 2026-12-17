// venturePhase2Hash — Abnahme der minimalen deterministischen Hash-Utility
// (W3/W5): FNV-1a-32-Vektoren, Determinismus, Wertebereich, Zahl-Kanonik und
// Journal-Distinctness. // @req REQ-GJ-65, REQ-GJ-67

import { describe, expect, it } from 'vitest';
import { hashInt, hashString } from '../engine/venture/hash.ts';

describe('hashString: FNV-1a 32 bit (REQ-GJ-65)', () => {
  it('bekannte FNV-1a-Vektoren exakt: "", "a", "foobar"', () => {
    // Referenz-Vektoren des FNV-1a-32-Algorithmus (Offset 0x811c9dc5).
    expect(hashString('')).toBe(0x811c9dc5); // 2166136261
    expect(hashString('a')).toBe(0xe40c292c); // 3826002220
    expect(hashString('foobar')).toBe(0xbf9cf968); // 3214735720
  });

  it('deterministisch: 100 Aufrufe mit gleichem Input => gleicher Wert', () => {
    const first = hashString('1797498000000:0:0');
    for (let i = 0; i < 100; i += 1) {
      expect(hashString('1797498000000:0:0')).toBe(first);
    }
  });

  it('Wertebereich: vorzeichenfreies 32-Bit-Integer (0 bis 2^32 - 1)', () => {
    for (let i = 0; i < 500; i += 1) {
      const h = hashString(`seed-${i}`);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(0xffff_ffff);
    }
  });
});

describe('hashInt: Zahlen-Kanonik (REQ-GJ-67)', () => {
  it('hashInt(273600) === hashString("273600")', () => {
    expect(hashInt(273600)).toBe(hashString('273600'));
  });

  it('unterschiedliche Plaene ziehen unterschiedliche Ziehungen', () => {
    expect(hashInt(360000)).not.toBe(hashInt(273600));
    expect(hashInt(42)).not.toBe(hashInt(43));
  });

  it('Loot-Journal: 100 Journal-Positionen sind paarweise verschieden', () => {
    const seen = new Set<number>();
    for (let step = 0; step < 100; step += 1) {
      seen.add(hashInt(`1797498000000:0:${step}`));
    }
    expect(seen.size).toBe(100);
  });

  it('Signal-Spanne: [12..24] wird ueber 50 Plaene voll ausgereizt (inklusiv)', () => {
    const draws = new Set<number>();
    for (let plan = 0; plan < 200; plan += 1) {
      const parts = 12 + (hashInt(plan) % 13);
      expect(Number.isInteger(parts)).toBe(true);
      expect(parts).toBeGreaterThanOrEqual(12);
      expect(parts).toBeLessThanOrEqual(24);
      draws.add(parts);
    }
    expect(draws.size).toBe(13);
  });
});
