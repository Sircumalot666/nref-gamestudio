// ventureDerived — Abnahme W4 (REQ-GJ-58): jeder Boni-Kanal einzeln, in
// Kombination und mit Hand-Vorrechnung; Determinismus + Reinheit.
// // @req REQ-GJ-58

import { describe, expect, it } from 'vitest';
import { deriveBonuses } from '../engine/venture/derived.ts';
import type { VentureState } from '../engine/ventureTypes.ts';
import { freshState, withModules } from './ventureTestUtils.ts';

/** Praezision fuer Float-Faktor-Vergleiche (binäere Reste tolerieren). */
const P = 12;

function withRank(state: VentureState, rank: number): VentureState {
  return { ...state, rank };
}

function withStation(state: VentureState, key: 'droneDock' | 'workbench' | 'starProjector', level: number): VentureState {
  return { ...state, stations: { ...state.stations, [key]: { level } } };
}

function withResearch(state: VentureState, ...ids: number[]): VentureState {
  const research = { ...state.research };
  for (const id of ids) research[id] = { unlocked: true };
  return { ...state, research };
}

describe('deriveBonuses: Generator-Kanal (REQ-GJ-58)', () => {
  it('Basis: alle Faktoren 1 ohne Ausbau, Module, Relikte, Forschung', () => {
    const b = deriveBonuses(freshState(0));
    expect(b.generatorOutputFactor).toBeCloseTo(1, P);
    expect(b.taskPartsFactor).toBeCloseTo(1, P);
    expect(b.xpFactor).toBeCloseTo(1, P);
    expect(b.stardustFactor).toBeCloseTo(1, P);
    expect(b.flightTimeFactor).toBeCloseTo(1, P);
    expect(b.offlineCapHours).toBe(12);
    expect(b.moduleSlots).toBe(1);
    expect(b.recipeTierCount).toBe(0);
    expect(b.totalYieldFactor).toBeCloseTo(1, P);
    expect(b.flatPartsPerMin).toBe(0);
    expect(b.rareChanceBonus).toBeCloseTo(0, P);
  });

  it('Kupfer-Regler: x1,25 — Aether-Fokus: x1,40 — beide multiplikativ x1,75', () => {
    expect(deriveBonuses(withModules(freshState(0), 'kupferRegler')).generatorOutputFactor).toBeCloseTo(1.25, P);
    expect(deriveBonuses(withModules(freshState(0), 'aetherFokus')).generatorOutputFactor).toBeCloseTo(1.4, P);
    expect(
      deriveBonuses(withModules(freshState(0), 'kupferRegler', 'aetherFokus')).generatorOutputFactor,
    ).toBeCloseTo(1.75, P);
  });

  it('Forschung n1: x1,10 Generator', () => {
    expect(deriveBonuses(withResearch(freshState(0), 1)).generatorOutputFactor).toBeCloseTo(1.1, P);
  });

  it('inaktives Modul (Slot leer) zaehlt NICHT', () => {
    const empty = { ...freshState(0), modules: [{ index: 0, moduleId: null }] };
    expect(deriveBonuses(empty).generatorOutputFactor).toBeCloseTo(1, P);
  });
});

describe('deriveBonuses: Aufgaben-Bauteile-Kanal (REQ-GJ-58)', () => {
  it('Rang 1 = Faktor 1; Rang 5 = 1 + 0,05·4 = 1,20', () => {
    expect(deriveBonuses(withRank(freshState(0), 1)).taskPartsFactor).toBeCloseTo(1, P);
    expect(deriveBonuses(withRank(freshState(0), 5)).taskPartsFactor).toBeCloseTo(1.2, P);
  });

  it('Resonanz-Spule x1,20 — Chrono-Kern x1,25 — Forschung n3 x1,05', () => {
    expect(deriveBonuses(withModules(freshState(0), 'resonanzSpule')).taskPartsFactor).toBeCloseTo(1.2, P);
    expect(deriveBonuses(withModules(freshState(0), 'chronoKern')).taskPartsFactor).toBeCloseTo(1.25, P);
    expect(deriveBonuses(withResearch(freshState(0), 3)).taskPartsFactor).toBeCloseTo(1.05, P);
  });

  it('W4-Referenzbuchung: 30 Bauteile bei Rang 3 => floor(30 · 1,10) = 33', () => {
    const factor = deriveBonuses(withRank(freshState(0), 3)).taskPartsFactor;
    expect(factor).toBeCloseTo(1.1, P);
    expect(Math.floor(30 * factor)).toBe(33);
  });

  it('Kombination mit Hand-Vorrechnung: Rang 5 + Resonanz-Spule + Chrono-Kern = 1,20 · 1,20 · 1,25 = 1,80', () => {
    // 1,20 (Rang) · 1,20 (Resonanz) · 1,25 (Chrono) = 1,80 exakt.
    const state = withModules(withRank(freshState(0), 5), 'resonanzSpule', 'chronoKern');
    expect(deriveBonuses(state).taskPartsFactor).toBeCloseTo(1.8, P);
    // Standard-Aufgabe: floor(75 · 1,80) = 135 Bauteile (Buchungsgrenze!).
    expect(Math.floor(75 * deriveBonuses(state).taskPartsFactor)).toBe(135);
  });
});

describe('deriveBonuses: Flugzeit-Kanal mit Clamp (REQ-GJ-58)', () => {
  it('Messing-Getriebe -15 %, Chrono-Kern -25 %, Dock-Stufe -6 % je Level', () => {
    expect(deriveBonuses(withModules(freshState(0), 'messingGetriebe')).flightTimeFactor).toBeCloseTo(0.85, P);
    expect(deriveBonuses(withModules(freshState(0), 'chronoKern')).flightTimeFactor).toBeCloseTo(0.75, P);
    expect(deriveBonuses(withStation(freshState(0), 'droneDock', 3)).flightTimeFactor).toBeCloseTo(0.82, P);
  });

  it('Forschung n2: -10 % Flugzeit (x0,90)', () => {
    expect(deriveBonuses(withResearch(freshState(0), 2)).flightTimeFactor).toBeCloseTo(0.9, P);
  });

  it('Clamp: Faktor sinkt nie unter 0,5 und steigt nie ueber 1', () => {
    const maxed = withModules(withStation(freshState(0), 'droneDock', 10), 'messingGetriebe', 'chronoKern');
    // Roh: 0,85 · 0,75 · (1 - 0,6) = 0,255 => geclampt auf 0,5.
    expect(deriveBonuses(maxed).flightTimeFactor).toBeCloseTo(0.5, P);
  });
});

describe('deriveBonuses: Offline-Cap, Staub, Slots, Tiers, Sektoren (REQ-GJ-58)', () => {
  it('Offline-Cap: Quarz-Speicher +4 h, Messing-Uhrwerk +2 h, n4 +2 h (Summe)', () => {
    expect(deriveBonuses(withModules(freshState(0), 'quarzSpeicher')).offlineCapHours).toBe(16);
    expect(deriveBonuses({ ...freshState(0), relics: ['uhrwerk' as const] }).offlineCapHours).toBe(14);
    expect(deriveBonuses(withResearch(freshState(0), 4)).offlineCapHours).toBe(14);
  });

  it('Sternenstaub: Prisma x1,35 · Projektor Stufe 2 x1,20 · Bernstein x1,15 · n6 x1,10', () => {
    const state = {
      ...withResearch(withModules(freshState(0), 'sternenPrisma'), 6),
      relics: ['bernsteinPrisma' as const],
      stations: { ...freshState(0).stations, starProjector: { level: 2 } },
    };
    // 1,35 · 1,20 · 1,15 · 1,10 = 2,0493.
    expect(deriveBonuses(state).stardustFactor).toBeCloseTo(2.0493, 6);
    expect(deriveBonuses(state).stardustPerFlightBonus).toBeCloseTo(1.0493, 6);
  });

  it('Modul-Slots: Werkbank 1/2/4/6 => 1/2/3/4, n5 +1', () => {
    expect(deriveBonuses(withStation(freshState(0), 'workbench', 1)).moduleSlots).toBe(1);
    expect(deriveBonuses(withStation(freshState(0), 'workbench', 2)).moduleSlots).toBe(2);
    expect(deriveBonuses(withStation(freshState(0), 'workbench', 4)).moduleSlots).toBe(3);
    expect(deriveBonuses(withStation(freshState(0), 'workbench', 6)).moduleSlots).toBe(4);
    expect(deriveBonuses(withResearch(withStation(freshState(0), 'workbench', 4), 5)).moduleSlots).toBe(4);
  });

  it('Rezept-Tiers: Werkbank >= 1/3/5 => 1/2/3 freigeschaltete Tiers', () => {
    expect(deriveBonuses(withStation(freshState(0), 'workbench', 0)).recipeTierCount).toBe(0);
    expect(deriveBonuses(withStation(freshState(0), 'workbench', 1)).recipeTierCount).toBe(1);
    expect(deriveBonuses(withStation(freshState(0), 'workbench', 2)).recipeTierCount).toBe(1);
    expect(deriveBonuses(withStation(freshState(0), 'workbench', 3)).recipeTierCount).toBe(2);
    expect(deriveBonuses(withStation(freshState(0), 'workbench', 5)).recipeTierCount).toBe(3);
  });

  it('Sektor-Freigaben nach Dock-Stufe 0/2/4/6', () => {
    expect(deriveBonuses(withStation(freshState(0), 'droneDock', 0)).sectorUnlocks).toEqual({
      s1: true,
      s2: false,
      s3: false,
      s4: false,
    });
    expect(deriveBonuses(withStation(freshState(0), 'droneDock', 2)).sectorUnlocks).toEqual({
      s1: true,
      s2: true,
      s3: false,
      s4: false,
    });
    expect(deriveBonuses(withStation(freshState(0), 'droneDock', 4)).sectorUnlocks).toEqual({
      s1: true,
      s2: true,
      s3: true,
      s4: false,
    });
    expect(deriveBonuses(withStation(freshState(0), 'droneDock', 6)).sectorUnlocks).toEqual({
      s1: true,
      s2: true,
      s3: true,
      s4: true,
    });
  });
});

describe('deriveBonuses: XP, seltene Funde, Expeditionsbeute, Gesamt-Ertrag (REQ-GJ-58)', () => {
  it('XP: Wollplaid x1,05 — Aether-Fokus x1,20 — beide x1,26', () => {
    expect(deriveBonuses({ ...freshState(0), relics: ['plaid' as const] }).xpFactor).toBeCloseTo(1.05, P);
    expect(deriveBonuses(withModules(freshState(0), 'aetherFokus')).xpFactor).toBeCloseTo(1.2, P);
    expect(
      deriveBonuses(withModules({ ...freshState(0), relics: ['plaid' as const] }, 'aetherFokus')).xpFactor,
    ).toBeCloseTo(1.26, P);
  });

  it('Seltene-Fund-Chance: +0,10 je Projektor-Stufe', () => {
    expect(deriveBonuses(withStation(freshState(0), 'starProjector', 2)).rareChanceBonus).toBeCloseTo(0.2, P);
    expect(deriveBonuses(withStation(freshState(0), 'starProjector', 10)).rareChanceBonus).toBeCloseTo(1, P);
  });

  it('Expeditionsbeute: Kupfer-Kompass x1,10; Gesamt-Ertrag: Ehren-Relikt x1,10; Terrarium +1/min', () => {
    const state = {
      ...freshState(0),
      relics: ['kupferKompass' as const, 'ehrenRelikt' as const, 'pflanzenterrarium' as const],
    };
    const b = deriveBonuses(state);
    expect(b.expeditionLootFactor).toBeCloseTo(1.1, P);
    expect(b.totalYieldFactor).toBeCloseTo(1.1, P);
    expect(b.flatPartsPerMin).toBe(1);
  });
});

describe('deriveBonuses: Determinismus und Reinheit (REQ-GJ-58)', () => {
  it('gleicher Input => identisches Boni-Objekt; Eingabe bleibt unberuehrt', () => {
    const state = withModules(withRank(freshState(0), 4), 'resonanzSpule');
    const before = JSON.stringify(state);
    const a = deriveBonuses(state);
    const b = deriveBonuses(state);
    expect(a).toEqual(b);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('eingefrorener Zustand wirft nicht (keine Seiteneffekte auf dem Input)', () => {
    const state = Object.freeze(withModules(withRank(freshState(0), 4), 'chronoKern'));
    expect(() => deriveBonuses(state)).not.toThrow();
  });
});
