import { describe, expect, it } from 'vitest';
import { hueShiftFor, pointForSlot, slotForIndex } from '../engine/systems/starPlacement.ts';

describe('starPlacement — seedstabile Phyllotaxis', () => {
  it('ist deterministisch je Index', () => {
    const a = slotForIndex(7);
    const b = slotForIndex(7);
    expect(a).toEqual(b);
  });

  it('erzeugt paarweise verschiedene Slots', () => {
    for (let i = 0; i < 20; i++) {
      for (let j = i + 1; j < 20; j++) {
        const a = slotForIndex(i);
        const b = slotForIndex(j);
        const same = Math.abs(a.azDeg - b.azDeg) < 1e-9 && Math.abs(a.alt01 - b.alt01) < 1e-9;
        expect(same).toBe(false);
      }
    }
  });

  it('projiziert innerhalb der Buehne', () => {
    for (let i = 0; i < 60; i++) {
      const pt = pointForSlot(slotForIndex(i), 0, 0.4);
      expect(pt.x).toBeGreaterThanOrEqual(8);
      expect(pt.x).toBeLessThanOrEqual(1592);
      expect(pt.y).toBeGreaterThanOrEqual(24);
    }
  });

  it('Gruppen-Hue bleibt dezent', () => {
    const h = hueShiftFor('Pruefung', 3);
    expect(h).toBeGreaterThanOrEqual(-14);
    expect(h).toBeLessThanOrEqual(14);
  });
});
