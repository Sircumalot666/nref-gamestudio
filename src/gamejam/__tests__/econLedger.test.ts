import { describe, expect, it } from 'vitest';
import {
  allocProduction,
  drainFractions,
  largestQueueIndex,
  offlineGrant,
  takeFromQueue,
  totalQueued,
  type StarQueues,
} from '../engine/systems/econLedger.ts';

function mk(values: number[]): StarQueues {
  return { q: [...values] };
}

describe('econLedger — Buchungshauptbuch', () => {
  it('verteilt Produktion gleichmaessig', () => {
    const q = mk([0, 0, 0]);
    allocProduction(q, 3);
    expect(q.q[0]).toBeCloseTo(1, 10);
    expect(q.q[2]).toBeCloseTo(1, 10);
  });

  it('drainFractions nimmt global aus den vollsten Queues und respektiert Bestand', () => {
    const q = mk([1, 1, 1]);
    const took = drainFractions(q, 2.5);
    expect(took).toBeCloseTo(2.5, 10);
    expect(totalQueued(q)).toBeCloseTo(0.5, 10);
    expect(drainFractions(q, 99)).toBeCloseTo(0.5, 10);
    expect(totalQueued(q)).toBe(0);
  });

  it('largestQueueIndex findet das vollste Ziel', () => {
    const q = mk([0.2, 0.9, 0.4]);
    expect(largestQueueIndex(q)).toBe(1);
    expect(largestQueueIndex(mk([0, 0]))).toBe(-1);
  });

  it('takeFromQueue begrenzt auf Bestand', () => {
    const q = mk([0.5, 2]);
    expect(takeFromQueue(q, 1, 10)).toBeCloseTo(2, 10);
    expect(takeFromQueue(q, 0, 0.25)).toBeCloseTo(0.25, 10);
    expect(takeFromQueue(q, 9, 1)).toBe(0);
  });

  it('Erhaltungsgesetz: allokoiert == abgeflossen + Restbestand', () => {
    const q = mk([0, 0, 0]);
    allocProduction(q, 10);
    const mothTake = drainFractions(q, 4);
    const droneTake = takeFromQueue(q, largestQueueIndex(q), 3);
    expect(mothTake + droneTake + totalQueued(q)).toBeCloseTo(10, 10);
  });

  it('Offline-Zahlung: 0.6 Effizienz, 8-h-Deckel, kein negatives Delta', () => {
    const o = { minGapMs: 600000, efficiency: 0.6, capMs: 8 * 3600000 };
    expect(offlineGrant(2, 9 * 3600000, o).amount).toBeCloseTo(2 * 0.6 * 8 * 3600, 6);
    expect(offlineGrant(2, 5 * 60000, o).amount).toBe(0);
    expect(offlineGrant(2, -1000, o).amount).toBe(0);
    expect(offlineGrant(0, 9 * 3600000, o).amount).toBe(0);
  });
});
