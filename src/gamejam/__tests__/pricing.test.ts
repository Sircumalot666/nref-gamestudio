import { describe, expect, it } from 'vitest';
import {
  chargeCapacity,
  ignitionCost,
  mirrorMultiplier,
  travelTimeFactor,
  upgradeQuote,
} from '../engine/systems/pricing.ts';

describe('pricing — offene Eskalation', () => {
  it('Brutstaette eskaliert mit 1.6 und erschoepft ehrlich bei 6', () => {
    expect(upgradeQuote('eggs', 0).cost).toBe(25);
    expect(upgradeQuote('eggs', 5).cost).toBe(263); // ceil(25 · 1.6^5)
    const q6 = upgradeQuote('eggs', 6);
    expect(q6.exhausted).toBe(true);
    expect(q6.reason).toContain('6');
  });

  it('Leitseil und Spiegel folgen ihren Ratios', () => {
    expect(upgradeQuote('tether', 0).cost).toBe(40);
    expect(upgradeQuote('tether', 1).cost).toBe(72); // ceil(40 · 1.8)
    expect(upgradeQuote('mirror', 0).cost).toBe(60);
    expect(upgradeQuote('mirror', 2).cost).toBe(217); // ceil(60 · 1.9²)
  });

  it('Ignitionsstufen kosten 5/15/40 und enden im α-Stillstand', () => {
    expect(ignitionCost(0)).toBe(5);
    expect(ignitionCost(1)).toBe(15);
    expect(ignitionCost(2)).toBe(40);
    expect(ignitionCost(3)).toBeNull();
  });

  it('Leitseil-Faktor hat Boden 0.35; Spiegel multipliziert linear', () => {
    expect(chargeCapacity(0)).toBe(5);
    expect(chargeCapacity(3)).toBe(11);
    expect(travelTimeFactor(0)).toBe(1);
    expect(travelTimeFactor(10)).toBeGreaterThanOrEqual(0.35);
    expect(mirrorMultiplier(2)).toBeCloseTo(1.5, 10);
  });
});
