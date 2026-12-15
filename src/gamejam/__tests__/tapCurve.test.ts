import { describe, expect, it } from 'vitest';
import { tapGain } from '../engine/systems/tapCurve.ts';

describe('tapCurve (NJ-DEGRESS)', () => {
  const p = { base: 3, decay: 0.85, floor: 0.5 };

  it('startet bei Basis und faellt monoton im Fenster', () => {
    let prev = tapGain(0, p);
    expect(prev).toBeCloseTo(3, 10);
    for (let n = 1; n <= 40; n++) {
      const g = tapGain(n, p);
      expect(g).toBeLessThanOrEqual(prev + 1e-12);
      prev = g;
    }
  });

  it("hat harten Boden > 0 (nie Nullstellung)", () => {
    expect(tapGain(1000, p)).toBe(0.5);
    expect(tapGain(Number.MAX_SAFE_INTEGER, p)).toBeGreaterThan(0);
  });

  it('negativer Zaehler wird geklemmt', () => {
    expect(tapGain(-5, p)).toBe(tapGain(0, p));
  });
});
