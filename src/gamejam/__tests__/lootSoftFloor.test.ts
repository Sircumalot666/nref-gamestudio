// lootSoftFloor — Rescue-Pass-Abnahme (REQ-GJ-65): die weiche Grenzkante
// der Kaufmoeglichkeits-Pruefung wirkt AUSSCHLIESSLICH als Pruef-Signal —
// 58/60 ist kaufnah, 57/60 bleibt gesperrt, und die Loot-Ertraege bleiben
// BITIDENTISCH (kein Zuschuss, keine Nachzahlung). // @req REQ-GJ-65

import { describe, expect, it } from 'vitest';
import { hasSoftFloorAccess, arriveIfDue, openCrate, startExpedition } from '../engine/venture/expeditions.ts';
import { createFreshVentureState, type VentureState } from '../engine/ventureTypes.ts';
import { T_TODAY } from './ventureTestUtils.ts';

describe('Grenzwall der Kaufmoeglichkeit (REQ-GJ-65)', () => {
  it('58 gegen 60 ist kaufnah (Delta 2, inklusive Kante)', () => {
    expect(hasSoftFloorAccess(58, 60)).toBe(true); // @req REQ-GJ-65
  });

  it('57 gegen 60 bleibt gesperrt', () => {
    expect(hasSoftFloorAccess(57, 60)).toBe(false); // @req REQ-GJ-65
  });

  it('Randfaelle: exakte Kante true, klar darunter false, deutlich drueber true', () => {
    expect(hasSoftFloorAccess(60, 60)).toBe(true); // @req REQ-GJ-65
    expect(hasSoftFloorAccess(59, 60)).toBe(true); // @req REQ-GJ-65
    expect(hasSoftFloorAccess(0, 60)).toBe(false); // @req REQ-GJ-65
    expect(hasSoftFloorAccess(120, 60)).toBe(true); // @req REQ-GJ-65
  });
});

/** Frischer Staat, der per echter Pipeline eine Kiste aufs Pad bringt. */
function crateReadyState(): VentureState {
  const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-65
  const launched = startExpedition(base, 's1', T_TODAY); // @req REQ-GJ-65
  expect(launched.started).toBe(true); // @req REQ-GJ-65
  const arrived = arriveIfDue(launched.state, T_TODAY + 20_000); // @req REQ-GJ-65
  expect(arrived.arrived).toBe(true); // @req REQ-GJ-65
  return arrived.state; // @req REQ-GJ-65
}

describe('Ertraege bitidentisch — der Grenzwall beruehrt den Loot NICHT', () => {
  it('gleicher Seed + gleiche Seq => identische Beute, unabhaengig vom Portemonnaie', () => {
    const ready = crateReadyState(); // @req REQ-GJ-65
    const poor: VentureState = { ...ready, resources: { ...ready.resources, parts: 0 } }; // @req REQ-GJ-65
    const rich: VentureState = { ...ready, resources: { ...ready.resources, parts: 5000 } }; // @req REQ-GJ-65
    const lootPoor = openCrate(structuredClone(poor), T_TODAY + 21_000).loot; // @req REQ-GJ-65
    const lootRich = openCrate(structuredClone(rich), T_TODAY + 21_000).loot; // @req REQ-GJ-65
    expect(lootPoor).not.toBeNull(); // @req REQ-GJ-65
    expect(lootRich).toEqual(lootPoor); // Bitidentische Ertraege // @req REQ-GJ-65
  });
});
