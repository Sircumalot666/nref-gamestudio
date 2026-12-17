// ventureChapters — Abnahme der Kapitel-Prueflogik + stationUpgrade +
// Leichter-Tag-Kosten (REQ-GJ-56): ch1-Warmbild-Wahrheit, Bonus-Verbuchung,
// ch2-5 per direkter State-Manipulation, Ertraege unveraendert bei aktivem
// Leichtem Tag. // @req REQ-GJ-56

import { describe, expect, it } from 'vitest';
import {
  chapterConditionMet,
  checkChapters,
  costWithLightDay,
  stationUpgrade,
  stationUpgradeCostFor,
} from '../engine/venture/chapters.ts';
import { completeTask, createTask } from '../engine/venture/tasks.ts';
import type { ChapterEvidence, VentureState } from '../engine/ventureTypes.ts';
import { freshState, withModules, T_TODAY } from './ventureTestUtils.ts';

function withParts(state: VentureState, parts: number): VentureState {
  return { ...state, resources: { ...state.resources, parts } };
}

function withEvidence(state: VentureState, evidence: Partial<ChapterEvidence>): VentureState {
  return {
    ...state,
    chapterEvidence: {
      expeditionsCompleted: 0,
      cratesOpened: 0,
      sectorsFlown: [],
      modulesForged: 0,
      ...evidence,
    },
  };
}

function allStationsLevel(state: VentureState, level: number): VentureState {
  return {
    ...state,
    stations: {
      generator: { level },
      droneDock: { level },
      workbench: { level },
      starProjector: { level },
    },
  };
}

describe('costWithLightDay: Kosten halbiert, MINDESTENS 1 (REQ-GJ-56)', () => {
  it('60 -> 30, 5 -> 2, 1 -> 1; ohne Leichten Tag unveraendert', () => {
    expect(costWithLightDay(60, false)).toBe(60);
    expect(costWithLightDay(60, true)).toBe(30);
    expect(costWithLightDay(5, true)).toBe(2);
    expect(costWithLightDay(1, true)).toBe(1);
    expect(costWithLightDay(3, true)).toBe(1);
  });

  it('Ertraege UNVERAENDERT bei aktivem Leichtem Tag (expliziter Diff-Assert)', () => {
    const light = withTaskStandard({ ...freshState(T_TODAY), lighterDay: true });
    const dark = withTaskStandard({ ...freshState(T_TODAY), lighterDay: false });
    const bookingLight = completeTask(light, light.tasks[0].id, T_TODAY + 1);
    const bookingDark = completeTask(dark, dark.tasks[0].id, T_TODAY + 1);
    expect([bookingLight.parts, bookingLight.cells, bookingLight.xp]).toEqual(
      [bookingDark.parts, bookingDark.cells, bookingDark.xp],
    );
    expect([bookingLight.parts, bookingLight.cells, bookingLight.xp]).toEqual([75, 2, 40]);
  });
});

function withTaskStandard(state: VentureState): VentureState {
  return createTask(
    state,
    { title: 'Standard', category: 'Arbeit', weight: 'standard', checklist: [], routine: false },
    T_TODAY,
  );
}

describe('stationUpgrade: Zahlung + ch1-Trigger (REQ-GJ-56)', () => {
  it('Generator 0 -> 1 kostet 60 Bauteile; ch1 bucht +50 Bauteile, +2 Zellen; Warmbild-Wahrheit', () => {
    const state = withParts(freshState(T_TODAY), 200);
    const out = stationUpgrade(state, 'generator', T_TODAY + 5);
    expect(out.upgraded).toBe(true);
    expect(out.paidParts).toBe(60);
    expect(out.state.stations.generator.level).toBe(1);
    expect(out.state.stations.generator.level >= 1).toBe(true); // Warmbild-Bindung
    expect(out.state.resources).toEqual({ parts: 200 - 60 + 50, cells: 3 + 2, stardust: 0 });
    expect(out.state.chapters[0]).toEqual({ chapter: 1, achieved: true, achievedAtMs: T_TODAY + 5 });
  });

  it('Leichter Tag an: gleicher Ausbau kostet 30 (200 - 30 + 50 = 220)', () => {
    const state = { ...withParts(freshState(T_TODAY), 200), lighterDay: true };
    const out = stationUpgrade(state, 'generator', T_TODAY);
    expect(out.paidParts).toBe(30);
    expect(out.state.resources.parts).toBe(220);
  });

  it('stationUpgradeCostFor spiegelt die aktuelle Kosten inklusive Leichtem Tag', () => {
    expect(stationUpgradeCostFor(withParts(freshState(T_TODAY), 0), 'generator')).toBe(60);
    expect(
      stationUpgradeCostFor({ ...withParts(freshState(T_TODAY), 0), lighterDay: true }, 'generator'),
    ).toBe(30);
  });

  it('zu teuer oder Stufe 10: No-Op mit Referenz-Stabilitaet', () => {
    const broke = withParts(freshState(T_TODAY), 59);
    expect(stationUpgrade(broke, 'generator', T_TODAY)).toEqual({
      state: broke,
      paidParts: 0,
      upgraded: false,
    });
    const maxed = { ...freshState(T_TODAY), stations: { ...freshState(0).stations, generator: { level: 10 } } };
    expect(stationUpgrade(maxed, 'generator', T_TODAY).upgraded).toBe(false);
  });

  it('ch1 bleibt einmalig: zweite Pruefung bucht nicht doppelt', () => {
    const once = stationUpgrade(withParts(freshState(T_TODAY), 200), 'generator', T_TODAY).state;
    const twice = checkChapters(once, T_TODAY + 999);
    expect(twice.resources).toEqual(once.resources);
    expect(twice.chapters[0].achievedAtMs).toBe(T_TODAY);
  });
});

describe('ch2-ch5: Bedingungen per direkter State-Manipulation (REQ-GJ-56)', () => {
  it('ch2 "Erster Flug": Expedition abgeschlossen UND Kiste geoeffnet => Materials-Grant', () => {
    const state = withEvidence(freshState(T_TODAY), { expeditionsCompleted: 1, cratesOpened: 1 });
    expect(chapterConditionMet(state, 2)).toBe(true);
    const done = checkChapters(state, T_TODAY);
    expect(done.chapters[1].achieved).toBe(true);
    expect(done.chapterGrants).toHaveLength(1);
    expect(done.chapterGrants[0]).toEqual({
      chapter: 2,
      parts: 0,
      cells: 0,
      stardust: 0,
      materials: { kupferspule: 1, messingRitzel: 1 },
      moduleSlots: 0,
      relic: null,
      unlockSector: null,
      grantedAtMs: T_TODAY,
      materialized: false,
    });
    expect(done.resources.parts).toBe(0); // Spool, keine Direkt-Buchung
  });

  it('ch2 halbe Evidenz (nur Flug, keine Kiste) bleibt unerfuellt', () => {
    const state = withEvidence(freshState(T_TODAY), { expeditionsCompleted: 1 });
    expect(chapterConditionMet(state, 2)).toBe(false);
    expect(checkChapters(state, T_TODAY).chapters[1].achieved).toBe(false);
  });

  it('ch3 "Erstes Werkstueck": geschmiedet UND ausgeruestet => +100 Teile, +5 Staub im Spool', () => {
    const state = withModules(withEvidence(freshState(T_TODAY), { modulesForged: 1 }), 'kupferRegler');
    const done = checkChapters(state, T_TODAY);
    expect(done.chapters[2].achieved).toBe(true);
    expect(done.chapterGrants[0].parts).toBe(100);
    expect(done.chapterGrants[0].stardust).toBe(5);
  });

  it('ch4 "Horizont erweitern": Forschung UND Sektor-2-Flug => Modul-Slot + 15 Staub', () => {
    const state = withEvidence(freshState(T_TODAY), { sectorsFlown: ['s2'] });
    state.research[1].unlocked = true;
    const done = checkChapters({ ...state }, T_TODAY);
    expect(done.chapters[3].achieved).toBe(true);
    expect(done.chapterGrants[0].moduleSlots).toBe(1);
    expect(done.chapterGrants[0].stardust).toBe(15);
  });

  it('ch4 ohne Forschung bleibt unerfuellt', () => {
    const state = withEvidence(freshState(T_TODAY), { sectorsFlown: ['s2'] });
    expect(chapterConditionMet(state, 4)).toBe(false);
  });

  it('ch5 "Vollbetrieb": 3 aktive Module UND alle Stationen >= 3 => Sektor 4 + Ehren-Relikt', () => {
    const state = withModules(
      allStationsLevel(withEvidence(freshState(T_TODAY), { modulesForged: 3 }), 3),
      'kupferRegler',
      'resonanzSpule',
      'aetherFokus',
    );
    expect(chapterConditionMet(state, 5)).toBe(true);
    const done = checkChapters(state, T_TODAY);
    expect(done.chapters[4].achieved).toBe(true);
    // ch1/ch3 feuern mit (Generator >= 1, Module geschmiedet+ausgeruestet):
    // ch1 bucht +50/+2 direkt, ch3 und ch5 landen im Spool.
    const grant5 = done.chapterGrants.find((g) => g.chapter === 5);
    expect(grant5?.unlockSector).toBe('s4');
    expect(grant5?.relic).toBe('ehrenRelikt');
    expect(done.chapterGrants.map((g) => g.chapter)).toEqual([3, 5]);
    expect(done.resources.parts).toBe(50);
    expect(done.resources.cells).toBe(5);
  });

  it('ch5 mit nur 2 Modulen oder Station < 3 bleibt unerfuellt', () => {
    const twoModules = withModules(
      allStationsLevel(freshState(T_TODAY), 3),
      'kupferRegler',
      'resonanzSpule',
    );
    expect(chapterConditionMet(twoModules, 5)).toBe(false);
    const lowStation = withModules(
      allStationsLevel(freshState(T_TODAY), 2),
      'kupferRegler',
      'resonanzSpule',
      'aetherFokus',
    );
    expect(chapterConditionMet(lowStation, 5)).toBe(false);
  });

  it('ch1-Bedingung ist exakt der Generator-Stand (Warmbild-Wahrheit)', () => {
    expect(chapterConditionMet(freshState(T_TODAY), 1)).toBe(false);
    const warmed = { ...freshState(T_TODAY), stations: { ...freshState(0).stations, generator: { level: 1 } } };
    expect(chapterConditionMet(warmed, 1)).toBe(true);
  });
});
