import { describe, expect, it } from 'vitest';
import { blitz } from '../config/jamParameters.ts';
import {
  blitzGainForStep,
  clampWindowSec,
  completeBlitzOrder,
  makeBlitzOrder,
} from '../engine/systems/blitzOrders.ts';
import {
  createManualBucket,
  manualHitsInWindow,
  registerManualCompletion,
} from '../engine/systems/yieldShared.ts';

describe('blitzOrders (REQ-GJ-21)', () => {
  it('Kurve kippt am Boden 1 — niemals Null', () => {
    expect(blitz.floorYield).toBeGreaterThanOrEqual(1);
    expect(blitzGainForStep(0)).toBe(5);
    expect(blitzGainForStep(1)).toBe(3);
    expect(blitzGainForStep(2)).toBe(1);
    for (let s = 3; s <= 200; s++) expect(blitzGainForStep(s)).toBe(1);
    expect(blitzGainForStep(1000000)).toBe(1);
    expect(blitzGainForStep(-7)).toBe(5); // negativ wird auf den ersten Schritt geklemmt
  });

  it('teilt EINE Degressions-Bucket-Quelle mit manuellen Abschluessen (Auflage 1)', () => {
    const bucket = createManualBucket();
    const WIN = 60000;
    let seq = 0;
    const mk = (openAtMs: number) =>
      makeBlitzOrder({ id: `b${seq++}`, label: 'Mikro-Tat', nowMs: openAtMs, windowSec: 60 });

    // Zwei fremde manuelle Abschluesse druecken die gemeinsame Kurve bereits hinab:
    expect(registerManualCompletion(bucket, 1000, WIN)).toBe(0);
    expect(registerManualCompletion(bucket, 2000, WIN)).toBe(1);
    const ev1 = completeBlitzOrder({ order: mk(2900), bucket, nowMs: 3000, decayWindowMs: WIN });
    expect(ev1?.kind).toBe('blitzCompleted');
    expect(ev1?.origin).toBe('microCommitment');
    expect(ev1?.stepIndex).toBe(2);
    expect(ev1?.amount).toBe(1); // dritter Treffer im Fenster -> Boden erreicht

    // Nach Fensterablauf klappt die GETEILTE Quelle gemeinsam zurueck:
    const ev2 = completeBlitzOrder({ order: mk(69900), bucket, nowMs: 70000, decayWindowMs: WIN });
    expect(ev2?.stepIndex).toBe(0);
    expect(ev2?.amount).toBe(5); // Fenster leer -> erster Schritt erneut
  });

  it('Fenster wird hart auf 120 s geklemmt und laeuft sauber ab', () => {
    expect(clampWindowSec(9999)).toBe(blitz.windowSecMax);
    expect(clampWindowSec(120)).toBe(120);
    expect(clampWindowSec(0)).toBe(1);

    const order = makeBlitzOrder({ id: 'bx', label: 'x', nowMs: 0, windowSec: 9999 });
    expect(order.windowSec).toBe(120);
    expect(order.expiresAtMs).toBe(120000);
    expect(order.yields).toEqual([5, 3, 1, 1]); // offene Kurvenvorschau inkl. Boden

    const bucket = createManualBucket();
    const expired = completeBlitzOrder({
      order,
      bucket,
      nowMs: 120001,
      decayWindowMs: 60000,
    });
    expect(expired).toBeNull(); // abgelaufen: null — keine Buchung, keine Strafe
    expect(manualHitsInWindow(bucket, 120001, 60000)).toBe(0);
  });
});
