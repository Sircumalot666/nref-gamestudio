// okaforActor.test.ts — reine Logik-Einheiten des Okafor-Animators und der
// Werkstatt-Gedanken (Phase 2 W1): die Frame-Funktion laeuft gegen Fake-
// Uhren (synthetische rAF-Timestamps, kein echter Timer), der calm-Modus
// bleibt beweisbar an der Werkbank, die Spiegelung folgt deterministisch aus
// der Laufrichtung, und die Gedanken-Rotation wiederholt sich nie sofort.
// // @req REQ-GJ-63

import { afterEach, describe, expect, it } from 'vitest';
import {
  easeInOut01,
  okaforFrame,
  okaforTiming,
  okaforWalkOffset,
  type OkaforTiming,
} from '../ui/workshop/OkaforActor.tsx';
import {
  okaforThoughtPool,
  rotateThought,
  type OkaforThoughtContext,
} from '../ui/workshop/OkaforThought.tsx';

const TIMING: OkaforTiming = { benchMs: 600, walkMs: 200, workCx: 0.2, spanCx: 0.3 };
const CYCLE = TIMING.benchMs + TIMING.walkMs;

/** Fake-Uhr: sammelt die Posen einer Sequenz synthetischer Timestamps. */
function posesAt(samples: readonly number[], motion = true) {
  return samples.map((ms) => okaforFrame(ms, TIMING, motion).pose);
}

describe('Okafor-Animator (REQ-GJ-63)', () => {
  it('zyklische Sequenz bench -> walk -> bench ueber die Fake-Uhr', () => {
    // lueckenlose 16-ms-Schritte ueber 1,5 Zyklen: Bank, Gang, Bank, Gang, Bank.
    const samples: number[] = [];
    for (let ms = 0; ms <= Math.floor(CYCLE * 1.5); ms += 16) samples.push(ms);
    const poses = posesAt(samples);
    expect(poses[0]).toBe('bench');
    expect(poses.at(-1)).toBe('bench');
    // Phasenwechsel liegen exakt an den Zykusgrenzen.
    expect(okaforFrame(TIMING.benchMs - 1, TIMING, true).pose).toBe('bench');
    expect(okaforFrame(TIMING.benchMs, TIMING, true).pose).toBe('walking');
    expect(okaforFrame(CYCLE - 1, TIMING, true).pose).toBe('walking');
    expect(okaforFrame(CYCLE, TIMING, true).pose).toBe('bench');
    // Der zweite Zyklus wiederholt denselben Ablauf (keine Drift, keine Sackgasse).
    expect(okaforFrame(CYCLE + TIMING.benchMs, TIMING, true).pose).toBe('walking');
    expect(okaforFrame(CYCLE * 2 + 5, TIMING, true).pose).toBe('bench');
  });

  it('calm bleibt an der Werkbank: null Pose-Wechsel bei beliebiger Fake-Zeit', () => {
    for (let ms = 0; ms <= CYCLE * 3; ms += 50) {
      const frame = okaforFrame(ms, TIMING, false);
      expect(frame).toEqual({ pose: 'bench', cx: TIMING.workCx, dir: 0, mirrored: false });
    }
    // Auch die echten jamParameters-Startwerte aendern im calm-Modus nichts.
    const real = okaforTiming();
    for (let ms = 0; ms <= real.benchMs + real.walkMs + 5000; ms += 7919) {
      expect(okaforFrame(ms, real, false).pose).toBe('bench');
    }
  });

  it('Spiegelung deterministisch aus der Laufrichtung: Hinweg scaleX(-1), Rueckweg nicht', () => {
    // Hinweg (t < 0.5): Richtung rechts, gespiegelt.
    const out = okaforFrame(TIMING.benchMs + TIMING.walkMs * 0.25, TIMING, true);
    expect(out.dir).toBe(1);
    expect(out.mirrored).toBe(true);
    // Rueckweg (t > 0.5): Richtung links, ungespiegelt.
    const back = okaforFrame(TIMING.benchMs + TIMING.walkMs * 0.75, TIMING, true);
    expect(back.dir).toBe(-1);
    expect(back.mirrored).toBe(false);
    // Wendepunkt (t = 0.5): eindeutige Entscheidung (Rueckweg), nie zufaellig.
    const turn = okaforFrame(TIMING.benchMs + TIMING.walkMs / 2, TIMING, true);
    expect(turn.dir).toBe(-1);
    expect(turn.mirrored).toBe(false);
    // Bank: keine Richtung, keine Spiegelung.
    expect(okaforFrame(0, TIMING, true)).toEqual({ pose: 'bench', cx: TIMING.workCx, dir: 0, mirrored: false });
  });

  it('cx pendelt monoton hinaus und zurueck (ease-in-out, Korridorweite)', () => {
    const step = TIMING.walkMs / 20;
    const out: number[] = [];
    const back: number[] = [];
    for (let i = 0; i <= 10; i += 1) {
      out.push(okaforFrame(TIMING.benchMs + step * i, TIMING, true).cx);
      back.push(okaforFrame(TIMING.benchMs + TIMING.walkMs / 2 + step * i, TIMING, true).cx);
    }
    for (let i = 1; i < out.length; i += 1) expect(out[i]).toBeGreaterThan(out[i - 1]);
    for (let i = 1; i < back.length; i += 1) expect(back[i]).toBeLessThan(back[i - 1]);
    // Ende des Gangs: exakt wieder an der Werkbank.
    expect(okaforFrame(CYCLE - 1, TIMING, true).cx).toBeCloseTo(TIMING.workCx, 3);
    // Maximum = Werkbank + Korridorweite.
    const mid = okaforFrame(TIMING.benchMs + TIMING.walkMs / 2, TIMING, true);
    expect(mid.cx).toBeLessThanOrEqual(TIMING.workCx + TIMING.spanCx);
  });

  it('easeInOut01: Enden fix, Mitte symmetrisch, monoton', () => {
    expect(easeInOut01(0)).toBe(0);
    expect(easeInOut01(1)).toBe(1);
    expect(easeInOut01(0.5)).toBe(0.5);
    expect(easeInOut01(-0.5)).toBe(0);
    expect(easeInOut01(1.5)).toBe(1);
    for (let t = 0; t < 1; t += 0.1) {
      expect(easeInOut01(t)).toBeLessThanOrEqual(easeInOut01(t + 0.1) + 1e-12);
    }
  });

  it('Dev-Testhaken: Walk-Offset nur mit okaforForceWalk=1, back im Rueckgang', () => {
    const g = globalThis as { location?: { search?: string } };
    const original = g.location;
    afterEach(() => {
      g.location = original;
    });
    g.location = undefined;
    expect(okaforWalkOffset(TIMING)).toBe(0);
    g.location = { search: '' };
    expect(okaforWalkOffset(TIMING)).toBe(0);
    g.location = { search: '?andererParam=7' };
    expect(okaforWalkOffset(TIMING)).toBe(0);
    g.location = { search: '?okaforForceWalk=1' };
    expect(okaforWalkOffset(TIMING)).toBe(TIMING.benchMs);
    g.location = { search: '?okaforForceWalk=1&okaforWalkDir=back' };
    expect(okaforWalkOffset(TIMING)).toBe(TIMING.benchMs + TIMING.walkMs / 2);
    // Der erzwungene Hingang startet IMMER in der walking-Pose (Smoke-Basis).
    g.location = { search: '?okaforForceWalk=1' };
    expect(okaforFrame(okaforWalkOffset(TIMING), TIMING, true).pose).toBe('walking');
    expect(okaforFrame(okaforWalkOffset(TIMING), TIMING, true).mirrored).toBe(true);
    // Der erzwungene Rueckgang laeuft ungespiegelt.
    g.location = { search: '?okaforForceWalk=1&okaforWalkDir=back' };
    const backFrame = okaforFrame(okaforWalkOffset(TIMING), TIMING, true);
    expect(backFrame.pose).toBe('walking');
    expect(backFrame.mirrored).toBe(false);
  });
});

describe('Okafor-Gedanken (REQ-GJ-63)', () => {
  const COLD: OkaforThoughtContext = { warm: false, expeditionAway: false, crateReady: false };
  const WARM: OkaforThoughtContext = { warm: true, expeditionAway: false, crateReady: false };
  const AWAY: OkaforThoughtContext = { warm: true, expeditionAway: true, crateReady: false };
  const CRATE: OkaforThoughtContext = { warm: true, expeditionAway: false, crateReady: true };

  it('Bestand: mindestens 8 Varianten, jeder Kontext-Pool ohne Sofortwiederholung faehig', () => {
    const pools = [COLD, WARM, AWAY, CRATE].map((ctx) => okaforThoughtPool(ctx));
    const total = new Set(pools.flat());
    expect(total.size).toBeGreaterThanOrEqual(8);
    for (const pool of pools) {
      expect(pool.length).toBeGreaterThanOrEqual(2);
      for (const thought of pool) {
        const words = thought.replace(/[.,]/g, '').split(/\s+/).filter(Boolean).length;
        expect(words).toBeGreaterThanOrEqual(2);
        expect(words).toBeLessThanOrEqual(8);
      }
    }
  });

  it('Kontextwahl: Kiste vor Flug vor Warm/Kalt', () => {
    expect(okaforThoughtPool(CRATE)).toEqual(okaforThoughtPool(CRATE));
    expect(okaforThoughtPool(AWAY)).not.toEqual(okaforThoughtPool(WARM));
    expect(okaforThoughtPool(COLD)).not.toEqual(okaforThoughtPool(WARM));
    // Kisten-Gedanken dominieren auch bei gleichzeitigem Flug.
    expect(okaforThoughtPool({ warm: true, expeditionAway: true, crateReady: true })).toEqual(
      okaforThoughtPool(CRATE),
    );
  });

  it('Rotation: zwei aufeinanderfolgende Gedanken sind stets verschieden', () => {
    for (const ctx of [COLD, WARM, AWAY, CRATE]) {
      const pool = okaforThoughtPool(ctx);
      let last: string | null = null;
      for (let tick = 1; tick <= pool.length * 3; tick += 1) {
        const next = rotateThought(pool, last, tick);
        expect(pool).toContain(next);
        if (last !== null) expect(next).not.toBe(last);
        last = next;
      }
    }
    // Ein-Personen-Pool (hypothetisch) bleibt stabil statt zu rotieren.
    expect(rotateThought(['Immer derselbe.'], 'Immer derselbe.', 5)).toBe('Immer derselbe.');
  });
});
