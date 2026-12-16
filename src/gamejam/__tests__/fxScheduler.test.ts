// Repair R2/V-2 — Unit-Deckel fuer die Wake-Entscheidung der FX-Schleife.
// @req REQ-GJ-53
import { describe, expect, it } from 'vitest';
import { shouldWake } from '../ui/workshop/fxScheduler.ts';

describe('fxScheduler.shouldWake (REQ-GJ-53)', () => {
  it('stillstand + enqueue -> wake', () => {
    // Schleife hat sich nach Leeren des Pools selbst terminiert (Token frei).
    expect(shouldWake(false, 14)).toBe(true);
  });

  it('laufender Loop bleibt unberuehrt (enqueue -> kein Wake)', () => {
    expect(shouldWake(true, 14)).toBe(false);
  });

  it('doppel-enqueue unter belegtem Token -> kein zweites Wake', () => {
    // Kante 1: Schleife stand; Beratung faellt positiv aus, Aufrufer belegt
    // das Token SOFORT synchron (requestAnimationFrame setzt den Handle).
    expect(shouldWake(false, 16)).toBe(true);
    // Kante 2 trifft nun auf belegtes Token (= laufender Loop).
    expect(shouldWake(true, 14)).toBe(false);
    // Auch mitten im ersten schwebenden Frame gibt es keine Zweit-Bewaffnung.
    expect(shouldWake(true, 22)).toBe(false);
  });

  it('stillstand ohne enqueue -> weiterschlafen', () => {
    expect(shouldWake(false, 0)).toBe(false);
  });

  it('nicht-positive Menge gilt als keine Enqueue-Kante', () => {
    expect(shouldWake(false, -1)).toBe(false);
  });
});
