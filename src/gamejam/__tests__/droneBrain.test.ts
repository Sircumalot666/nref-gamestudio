import { describe, expect, it } from 'vitest';
import {
  cargoValue,
  departureCargo,
  outboundMs,
  pickTargetIndex,
  returnMs,
} from '../engine/systems/droneBrain.ts';
import type { StarQueues } from '../engine/systems/econLedger.ts';

describe('droneBrain — Logistik-Kern', () => {
  it('waehlt die vollste Warteschlange', () => {
    const q: StarQueues = { q: [0.1, 2.5, 0.4] };
    expect(pickTargetIndex(q)).toBe(1);
    expect(pickTargetIndex({ q: [0, 0] })).toBe(-1);
  });

  it('Kapazitaet begrenzt die Ladung', () => {
    expect(departureCargo(3, 5)).toBe(3);
    expect(departureCargo(9, 5)).toBe(5);
    expect(departureCargo(0, 5)).toBe(0);
  });

  it('Ladungswert friert Spiegel- und Overdrive-Bonus beim Abflug ein', () => {
    expect(cargoValue(4, 1.0, false)).toBeCloseTo(4, 10);
    expect(cargoValue(4, 1.5, false)).toBeCloseTo(6, 10);
    expect(cargoValue(4, 1.5, true)).toBeCloseTo(9, 10); // ×1.5 Fangbonus
  });

  it('Overdrive verkuerzt Flugbeine exakt um Faktor 3', () => {
    const base = outboundMs(0.5, 1, false);
    const boosted = outboundMs(0.5, 1, true);
    expect(boosted).toBeGreaterThan(0);
    expect(base / boosted).toBeCloseTo(3, 6);
    const rb = returnMs(0.5, 1, true);
    expect(returnMs(0.5, 1, false) / rb).toBeCloseTo(3, 6);
  });
});
