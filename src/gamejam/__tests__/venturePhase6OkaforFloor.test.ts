// venturePhase6OkaforFloor.test.ts — Microticket W4 (REQ-GJ-114): Beweis,
// dass jeder produzierbare Okafor-Frame (bench, Gang hin/zurueck, Endpunkte,
// Dev-Offsets) ausschliesslich im FREIEN Boden-Korridor landet und niemals
// die Werkbank- oder Generatorsokkel-Grafik ueberlappt. Dieselben Rect-
// Konstanten wie die Szene, keine Kopien. // @req REQ-GJ-114

import { describe, expect, it } from 'vitest';
import {
  clampToCorridor,
  OKAFOR,
  OKAFOR_FLOOR_CORRIDOR,
  OKAFOR_FORBIDDEN_RECTS,
  OKAFOR_WALK,
} from '../ui/workshop/layoutConstants.ts';
import { okaforFrame, okaforTiming, okaforWalkOffset } from '../ui/workshop/OkaforActor.tsx';

const CORRIDOR = OKAFOR_FLOOR_CORRIDOR;

/** Horizontale Ueberlappung eines Punktes (Fusslinie) mit einem Verbotsrect. */
function overlaps(rect: { x: number; w: number; y: number; h: number }, cx: number, cy: number): boolean {
  return cx >= rect.x && cx <= rect.x + rect.w && cy >= rect.y && cy <= rect.y + rect.h;
}

describe('Okafor-Boden-Korridor (REQ-GJ-114)', () => {
  it('Konstanten: Korridor liegt frei zwischen beiden Verbotsrects', () => {
    const benchRight =
      OKAFOR_FORBIDDEN_RECTS.bench.x + OKAFOR_FORBIDDEN_RECTS.bench.w;
    const genLeft = OKAFOR_FORBIDDEN_RECTS.generatorPedestal.x;
    expect(benchRight).toBeLessThanOrEqual(CORRIDOR.cxMin);
    expect(genLeft).toBeGreaterThanOrEqual(CORRIDOR.cxMax);
    expect(CORRIDOR.cxMin).toBeLessThan(CORRIDOR.cxMax);
  });

  it('Anker: Bank-Lock und Gang-Ende liegen im Korridor', () => {
    expect(OKAFOR.workCx).toBeGreaterThanOrEqual(CORRIDOR.cxMin);
    expect(OKAFOR.workCx).toBeLessThanOrEqual(CORRIDOR.cxMax);
    expect(OKAFOR.workCx + OKAFOR_WALK.spanCx).toBeLessThanOrEqual(CORRIDOR.cxMax + 1e-9);
    expect(OKAFOR.footY).toBe(CORRIDOR.cyFoot);
  });

  it('Dichter Echt-Takt-Zyklus: jeder Frame im Korridor, keiner auf Grafik', () => {
    const timing = okaforTiming();
    const horizon = (timing.benchMs + timing.walkMs) * 2 + 2500;
    for (let ms = 0; ms <= horizon; ms += 13) {
      const frame = okaforFrame(ms, timing, true);
      expect(frame.cx).toBeGreaterThanOrEqual(CORRIDOR.cxMin - 1e-9);
      expect(frame.cx).toBeLessThanOrEqual(CORRIDOR.cxMax + 1e-9);
      expect(overlaps(OKAFOR_FORBIDDEN_RECTS.bench, frame.cx, CORRIDOR.cyFoot)).toBe(false);
      expect(
        overlaps(OKAFOR_FORBIDDEN_RECTS.generatorPedestal, frame.cx, CORRIDOR.cyFoot),
      ).toBe(false);
    }
  });

  it('Endpunkte: Bench-Lock vor der Bank, Gangspitze am fernen Korridorrand', () => {
    const timing = okaforTiming();
    const bench = okaforFrame(0, timing, true);
    expect(bench.pose).toBe('bench');
    expect(bench.cx).toBeCloseTo(OKAFOR.workCx, 9);
    const apex = okaforFrame(timing.benchMs + timing.walkMs / 2, timing, true);
    expect(apex.cx).toBeCloseTo(OKAFOR.workCx + OKAFOR_WALK.spanCx, 9);
    const home = okaforFrame(timing.benchMs + timing.walkMs - 1, timing, true);
    expect(home.cx).toBeCloseTo(OKAFOR.workCx, 3);
  });

  it('Dev-Offsets (okaforForceWalk) landen ebenfalls im Korridor', () => {
    const timing = okaforTiming();
    const g = globalThis as { location?: { search?: string } };
    const original = g.location;
    try {
      g.location = { search: '?okaforForceWalk=1' };
      expect(clampInvariants(okaforWalkOffset(timing))).toBe(true);
      g.location = { search: '?okaforForceWalk=1&okaforWalkDir=back' };
      expect(clampInvariants(okaforWalkOffset(timing))).toBe(true);
    } finally {
      g.location = original;
    }
  });

  it('clampToCorridor: klemmt links/rechts, erzwingt Korridor-Bodentiefe', () => {
    expect(clampToCorridor(0.1)).toEqual({ cx: CORRIDOR.cxMin, cy: CORRIDOR.cyFoot });
    expect(clampToCorridor(0.9, 0.5)).toEqual({ cx: CORRIDOR.cxMax, cy: CORRIDOR.cyFoot });
    expect(clampToCorridor(CORRIDOR.cxMin, 0.3)).toEqual({
      cx: CORRIDOR.cxMin,
      cy: CORRIDOR.cyFoot,
    });
    expect(clampToCorridor(CORRIDOR.cxMax, 999)).toEqual({
      cx: CORRIDOR.cxMax,
      cy: CORRIDOR.cyFoot,
    });
  });
});

/** Hilfspruefung: Offset-Frame (echtes Timing) korridor-konform. */
function clampInvariants(offsetMs: number): boolean {
  const timing = okaforTiming();
  const frame = okaforFrame(offsetMs, timing, true);
  return (
    frame.cx >= CORRIDOR.cxMin &&
    frame.cx <= CORRIDOR.cxMax &&
    !overlaps(OKAFOR_FORBIDDEN_RECTS.bench, frame.cx, CORRIDOR.cyFoot) &&
    !overlaps(OKAFOR_FORBIDDEN_RECTS.generatorPedestal, frame.cx, CORRIDOR.cyFoot)
  );
}
