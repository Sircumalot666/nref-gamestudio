// venturePhase3Derived — Abnahme W3 (REQ-GJ-73): die Modul-Kanaele der
// Derived-Aggregation mit Beispielwerten (GANZZAHLLICH an der Buchungs-
// grenze), Ausruestungs-Rack als Zusatzquelle derselben Ketten, neuer
// Bonus-Material-Kanal, Flugzeit-Boden 0,5 und Determinismus.
// // @req REQ-GJ-73

import { describe, expect, it } from 'vitest';
import { deriveBonuses } from '../engine/venture/derived.ts';
import { generatorRatePerMin } from '../engine/venture/tick.ts';
import { createFreshVentureState, type ModuleId, type VentureState } from '../engine/ventureTypes.ts';
import { T_TODAY } from './ventureTestUtils.ts';

/** Praezision fuer Float-Faktor-Vergleiche (binaere Reste tolerieren). */
const P = 12;

/** Zustand mit Ausruestungs-Rack-Befuellung (Phase-3-Rack, nicht Legacy). */
function withEquipped(state: VentureState, ...moduleIds: (ModuleId | null)[]): VentureState {
  const rack: (ModuleId | null)[] = [null, null, null, null]; // @req REQ-GJ-73
  for (let i = 0; i < moduleIds.length && i < 4; i += 1) rack[i] = moduleIds[i]; // @req REQ-GJ-73
  return { ...state, equippedModules: rack }; // @req REQ-GJ-73
}

describe('Bonus-Material-Kanal (REQ-GJ-73)', () => {
  it('Magnet-Greifer aktiv: +1 Bonus-Material/Flug; inaktiv: 0', () => {
    expect(deriveBonuses(createFreshVentureState(T_TODAY)).bonusMaterialPerFlight).toBe(0); // @req REQ-GJ-73
    expect(deriveBonuses(withEquipped(createFreshVentureState(T_TODAY), 'magnetGreifer')).bonusMaterialPerFlight).toBe(1); // @req REQ-GJ-73
    expect(deriveBonuses(withEquipped(createFreshVentureState(T_TODAY), 'kupferRegler')).bonusMaterialPerFlight).toBe(0); // @req REQ-GJ-73
  });

  it('Das Rack speist DENSELBEN Generator-Kanal wie das Legacy-Rack (x1,25 Kupfer-Regler)', () => {
    const viaRack = deriveBonuses(withEquipped(createFreshVentureState(T_TODAY), 'kupferRegler')); // @req REQ-GJ-73
    expect(viaRack.generatorOutputFactor).toBeCloseTo(1.25, P); // @req REQ-GJ-73
  });
});

describe('Ganzzahlige Beispielwerte an der Buchungsgrenze (REQ-GJ-73)', () => {
  it('Generator: Stufe 3 Basis 52/min, mit Kupfer-Regler floor(52 · 1,25) = 65', () => {
    const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-73
    expect(generatorRatePerMin(deriveBonuses(base), 3)).toBe(52); // @req REQ-GJ-73
    expect(generatorRatePerMin(deriveBonuses(withEquipped(base, 'kupferRegler')), 3)).toBe(65); // @req REQ-GJ-73
  });

  it('Aufgaben-Bauteile: Standard 75 mit Resonanz-Spule floor(75 · 1,20) = 90', () => {
    const factor = deriveBonuses(withEquipped(createFreshVentureState(T_TODAY), 'resonanzSpule')).taskPartsFactor; // @req REQ-GJ-73
    expect(factor).toBeCloseTo(1.2, P); // @req REQ-GJ-73
    expect(Math.floor(75 * factor)).toBe(90); // @req REQ-GJ-73
  });

  it('XP: Basis 100 mit Aether-Fokus + Wollplaid floor(100 · 1,26) = 126', () => {
    const state = withEquipped({ ...createFreshVentureState(T_TODAY), relics: ['plaid' as const] }, 'aetherFokus'); // @req REQ-GJ-73
    const factor = deriveBonuses(state).xpFactor; // @req REQ-GJ-73
    expect(factor).toBeCloseTo(1.26, P); // @req REQ-GJ-73
    expect(Math.floor(100 * factor)).toBe(126); // @req REQ-GJ-73
  });

  it('Sternenstaub: Spanne [1,3] mit Sternen-Prisma floor => [1, 4]', () => {
    const factor = deriveBonuses(withEquipped(createFreshVentureState(T_TODAY), 'sternenPrisma')).stardustFactor; // @req REQ-GJ-73
    expect(factor).toBeCloseTo(1.35, P); // @req REQ-GJ-73
    expect(Math.floor(1 * factor)).toBe(1); // @req REQ-GJ-73
    expect(Math.floor(3 * factor)).toBe(4); // @req REQ-GJ-73
  });

  it('Offline-Cap: 12 h Basis + 4 h Quarz-Speicher aus dem Rack = 16', () => {
    expect(deriveBonuses(withEquipped(createFreshVentureState(T_TODAY), 'quarzSpeicher')).offlineCapHours).toBe(16); // @req REQ-GJ-73
  });
});

describe('Flugzeit-Boden und Reihenfolge (REQ-GJ-73)', () => {
  it('Extreme Stapelung ueber BEIDE Raende unterschreitet den Boden 0,5 nie', () => {
    const mixed = withEquipped(createFreshVentureState(T_TODAY), 'messingGetriebe'); // Rack-Quelle // @req REQ-GJ-73
    const stacked = {
      ...mixed,
      modules: [{ index: 0, moduleId: 'chronoKern' as ModuleId }], // Legacy-Quelle // @req REQ-GJ-73
      stations: { ...mixed.stations, droneDock: { level: 10 } }, // @req REQ-GJ-73
      research: { ...mixed.research, 2: { unlocked: true } }, // @req REQ-GJ-73
    };
    // Roh: 0,85 · 0,75 · 0,40 · 0,90 = 0,2295 => geclampt auf 0,5.
    expect(deriveBonuses(stacked).flightTimeFactor).toBeCloseTo(0.5, P); // @req REQ-GJ-73
  });
});

describe('Determinismus und Reinheit mit Rack (REQ-GJ-73)', () => {
  it('gleicher Zustand => bitgleiches Boni-Objekt; eingefrorene Eingabe wirft nicht', () => {
    const state = withEquipped(createFreshVentureState(T_TODAY), 'resonanzSpule', 'chronoKern'); // @req REQ-GJ-73
    const a = deriveBonuses(state); // @req REQ-GJ-73
    const b = deriveBonuses(state); // @req REQ-GJ-73
    expect(a).toEqual(b); // @req REQ-GJ-73
    const frozen = Object.freeze(withEquipped(createFreshVentureState(T_TODAY), 'aetherFokus')); // @req REQ-GJ-73
    expect(() => deriveBonuses(frozen)).not.toThrow(); // @req REQ-GJ-73
  });
});
