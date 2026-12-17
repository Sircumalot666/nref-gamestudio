// ventureTick — Abnahme W3 (REQ-GJ-57): Ratenformel, Aequivalenz-Beweis
// Sekunden-Schleife vs. geschlossene Formel ueber 1000 s und 7 Tage,
// Ganzzahl-Disziplin im Akkumulator und im Save-JSON.
// // @req REQ-GJ-57

import { describe, expect, it } from 'vitest';
import { generatorPartsPerMin } from '../config/jamParameters.ts';
import { advance, generatorRatePerMin } from '../engine/venture/tick.ts';
import { deriveBonuses } from '../engine/venture/derived.ts';
import { serializeVentureState } from '../persistence/ventureSave.ts';
import { freshState, withModules } from './ventureTestUtils.ts';

/**
 * Referenz-Sekunden-Schleife EXAKT nach Spezifikation: pro ganzer Sekunde
 * acc += R; bei >= 60: parts += floor(acc/60), Rest bleibt. NIE Float.
 */
function simulateLoop(startParts: number, startAcc: number, ratePerMin: number, seconds: number) {
  let parts = startParts;
  let acc = startAcc;
  for (let s = 0; s < seconds; s += 1) {
    acc += ratePerMin;
    if (acc >= 60) {
      parts += Math.floor(acc / 60);
      acc = acc % 60;
    }
  }
  return { parts, acc };
}

const RATES: ReadonlyArray<{ level: number; rate: number }> = [0, 1, 3, 7, 10].map((level) => ({
  level,
  rate: generatorPartsPerMin(level),
}));

/** Formel-Konformitaet der Raten: Stufe 1 = 12, hoehere exakt nach floor(12·lvl^1,35). */
describe('generatorRatePerMin (REQ-GJ-57)', () => {
  it('Stufe 0 = 0/min, Stufe 1 = 12/min, Stufe 10 = floor(12·10^1,35)', () => {
    expect(generatorRatePerMin(deriveBonuses(freshState(0)), 0)).toBe(0);
    expect(generatorRatePerMin(deriveBonuses(freshState(0)), 1)).toBe(12);
    expect(generatorRatePerMin(deriveBonuses(freshState(0)), 10)).toBe(
      Math.floor(12 * Math.pow(10, 1.35)),
    );
  });

  it('Bonus-Rundung EINMAL an der Buchungsgrenze: Kupfer-Regler + Aether-Fokus', () => {
    // Handgerechnet: 12 · 1,25 · 1,40 = 21,0 => 21/min Integer.
    const boni = deriveBonuses(withModules(freshState(0), 'kupferRegler', 'aetherFokus'));
    expect(boni.generatorOutputFactor).toBeCloseTo(1.75, 12);
    expect(generatorRatePerMin(boni, 1)).toBe(21);
  });

  it('Pflanzenterrarium arbeitet flach auch bei Stufe 0 (+1/min)', () => {
    const state = { ...freshState(0), relics: ['pflanzenterrarium' as const] };
    expect(generatorRatePerMin(deriveBonuses(state), 0)).toBe(1);
  });
});

describe('advance: Aequivalenz Schleife vs. geschlossene Formel (REQ-GJ-57)', () => {
  for (const { level, rate } of RATES) {
    it(`Stufe ${level} (R=${rate}/min): 1000 s Schleife === Formel`, () => {
      const state = freshState(0);
      const out = advance(state, 0, 1000_000, rate);
      const ref = simulateLoop(state.resources.parts, state.partsAcc, rate, 1000);
      expect(out.partsGained).toBe(ref.parts);
      expect(out.state.resources.parts).toBe(ref.parts);
      expect(out.state.partsAcc).toBe(ref.acc);
      expect(Number.isInteger(out.state.partsAcc)).toBe(true);
      expect(Number.isInteger(out.state.resources.parts)).toBe(true);
    });

    it(`Stufe ${level} (R=${rate}/min): 604800 s (7 Tage) Schleife === Formel`, () => {
      const state = freshState(0);
      const out = advance(state, 0, 604_800_000, rate);
      const ref = simulateLoop(state.resources.parts, state.partsAcc, rate, 604_800);
      expect(out.partsGained).toBe(ref.parts);
      expect(out.state.partsAcc).toBe(ref.acc);
    });
  }

  it('Akkumulator-Rest bleibt exakt erhalten: R=12, 4 s => 48/60, 5 s => 1 Teil', () => {
    const base = freshState(0);
    const after4 = advance(base, 0, 4_000, 12);
    expect(after4.partsGained).toBe(0);
    expect(after4.state.partsAcc).toBe(48);
    const after5 = advance(base, 0, 5_000, 12);
    expect(after5.partsGained).toBe(1);
    expect(after5.state.partsAcc).toBe(0);
  });

  it('Aufsetzen auf vorhandenen Akkumulator: 48/60 + 5 s bei R=12 => 1 Teil, Rest 48', () => {
    const seeded = { ...freshState(0), partsAcc: 48 };
    const out = advance(seeded, 0, 5_000, 12);
    expect(out.partsGained).toBe(1);
    expect(out.state.partsAcc).toBe(48);
  });

  it('Subsekunden-Rest geht nicht verloren: 999 ms bleiben fuer den naechsten Tick', () => {
    const state = freshState(0);
    const out = advance(state, 0, 999, 12);
    expect(out.partsGained).toBe(0);
    expect(out.consumedMs).toBe(0);
    expect(out.nextTickMs).toBe(0);
    const second = advance(out.state, out.nextTickMs, 1000, 12);
    expect(second.partsGained).toBe(0); // erst 1 s vergangen: 12/60 Teile
    expect(second.state.partsAcc).toBe(12);
  });

  it('Rate 0: keine Produktion, aber Tick-Anker rueckt vor (kein Spaetzünder-Kredit)', () => {
    const state = freshState(0);
    const out = advance(state, 0, 3_600_000, 0);
    expect(out.partsGained).toBe(0);
    expect(out.nextTickMs).toBe(3_600_000);
    expect(out.state).toBe(state);
  });

  it('Negative Zeitspruenge (Clock-Skew) sind harmlose No-Ops', () => {
    const state = freshState(0);
    const out = advance({ ...state, partsAcc: 30 }, 5_000, 1_000, 12);
    expect(out.partsGained).toBe(0);
    expect(out.state.resources.parts).toBe(state.resources.parts);
  });

  it('Ganzzahl-Beweis auf der Platte: Serialisierung bleibt frei von Dezimalpunkten', () => {
    let state = freshState(0);
    let anchor = 0;
    const first = advance(state, anchor, 604_800_000, 165);
    state = first.state;
    anchor = first.nextTickMs;
    const second = advance(state, anchor, anchor + 604_807_000, 268);
    state = second.state;
    const json = serializeVentureState(state);
    expect(json).not.toMatch(/\d\.\d/);
    expect(Number.isInteger(state.resources.parts)).toBe(true);
  });
});
