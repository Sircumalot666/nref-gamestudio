// venturePhase2Chapters — Abnahme der Phase-2-Kapitel-Auswertung (REQ-GJ-69):
// (g) ch2-Evidenz (Expedition abgeschlossen + Kiste geoeffnet) feuert genau
// einmal ueber den echten Fluss mit sofortiger Grant-Materialisierung;
// ch3-5 sind Phase-3-RESERVAT: evaluateChapters loest sie NIEMALS aus, selbst
// wenn alle Bedingungen erfuellt waeren (Reservat-Beweis — im Gegensatz zum
// Datenmodell checkChapters, das Phase 3 vorbereitet und testgebunden ist).
// Dazu chapterProgress: Top-Bar-Daten ch1 (0/1), ch2 (0/2 Schritte
// [Expedition, Kiste]), ch3-5 als ehrliche phase3-Markierung.
// // @req REQ-GJ-69

import { describe, expect, it } from 'vitest';
import { deriveBonuses } from '../engine/venture/derived.ts';
import {
  chapterConditionMet,
  chapterProgress,
  evaluateChapters,
  stationUpgrade,
} from '../engine/venture/chapters.ts';
import { arriveIfDue, openCrate, startExpedition } from '../engine/venture/expeditions.ts';
import { claimFinishedConstruction } from '../state/useVentureSnapshot.ts'; // @req REQ-GJ-105 — Phase-5B-Umstellung (W8)
import type { VentureState } from '../engine/ventureTypes.ts';
import { freshState, withModules, T_TODAY } from './ventureTestUtils.ts';

/** Ein Kalendertag in ms (Reifungs-Huepper der Ueber-Nacht-Route). */
const DAY_MS = 24 * 60 * 60 * 1000; // @req REQ-GJ-105

function withParts(state: VentureState, parts: number): VentureState {
  return { ...state, resources: { ...state.resources, parts } };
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

/** Echter Phase-2-Fluss: s1 fliegen, landen, Kiste oeffnen. */
function fullFirstFlight(state: VentureState, atMs: number): VentureState {
  const launched = startExpedition(state, 's1', atMs).state;
  const landed = arriveIfDue(launched, atMs + 20_000).state;
  return openCrate(landed, atMs + 21_000).state;
}

describe('evaluateChapters: Phase-2-Gate ch1/ch2 (REQ-GJ-69)', () => {
  it('ch1 feuert wie gehabt: Generator >= 1 bucht +50 Bauteile, +2 Zellen', () => {
    const out = evaluateChapters(allStationsLevel(freshState(T_TODAY), 1), T_TODAY);
    expect(out.chapters[0].achieved).toBe(true);
    expect(out.resources).toEqual({ parts: 50, cells: 5, stardust: 0 });
  });

  it('ch2-Evidenz: Expedition abgeschlossen + Kiste geoeffnet — echter Fluss, Grant materialisiert', () => {
    const done = fullFirstFlight(freshState(T_TODAY), T_TODAY);
    expect(chapterConditionMet(done, 2)).toBe(true);
    expect(done.chapters[1].achieved).toBe(true);
    // ch2-Grant: +1 Kupferspule, +1 Messing-Ritzel — im Spool UND atomar
    // ins Inventar materialisiert (Materialisierung geschieht beim
    // Kisten-OEffnen, in derselben Transaktion).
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
      grantedAtMs: T_TODAY + 21_000,
      materialized: true,
    });
    expect(done.inventory.kupferspule).toBeGreaterThanOrEqual(1);
    expect(done.inventory.messingRitzel).toBeGreaterThanOrEqual(1);
  });

  it('ch2-Halbevidenz: nur Flug ohne Kiste bleibt unerfuellt', () => {
    const launched = startExpedition(freshState(T_TODAY), 's1', T_TODAY).state;
    const landed = arriveIfDue(launched, T_TODAY + 20_000).state;
    const after = evaluateChapters(landed, T_TODAY + 20_500);
    expect(chapterConditionMet(landed, 2)).toBe(false);
    expect(after.chapters[1].achieved).toBe(false);
    expect(after.chapterGrants).toHaveLength(0);
  });

  it('ch1/ch2 sind idempotent: zweite Auswertung bucht nichts doppelt', () => {
    const done = fullFirstFlight(withParts(allStationsLevel(freshState(T_TODAY), 1), 100), T_TODAY);
    const again = evaluateChapters(done, T_TODAY + 999_999);
    expect(again.resources).toEqual(done.resources);
    expect(again.inventory).toEqual(done.inventory);
    expect(again.chapterGrants).toHaveLength(1);
    expect(again.chapters[1].achievedAtMs).toBe(done.chapters[1].achievedAtMs);
  });
});

describe('evaluateChapters: Phase-3-Aktivierung ch3-5 (REQ-GJ-76)', () => {
  it('AKTIVIERUNG: ch3 loest aus (Modul geschmiedet UND ausgeruestet) und zahlt 1:1 aus', () => {
    // Phase 3 hat die Reservierung abgeloetzt: Schmiede- und Ausrueste-
    // Fluesse existieren, das Laufzeit-Gate feuert und zahlt atomar.
    const state = withModules(allStationsLevel(freshState(T_TODAY), 3), 'kupferRegler');
    state.chapterEvidence.modulesForged = 1;
    expect(chapterConditionMet(state, 3)).toBe(true);
    const after = evaluateChapters(state, T_TODAY);
    expect(after.chapters[2].achieved).toBe(true); // Gate: ausgeloest
    expect(after.chapterBonusPaid).toContain(3); // Paid-Flag im selben Schritt
    const grant = after.chapterGrants.find((g) => g.chapter === 3);
    expect(grant?.parts).toBe(100);
    expect(grant?.stardust).toBe(5);
    expect(grant?.materialized).toBe(true); // Laufzeit zahlt sofort
    expect(after.resources.parts).toBe(150); // ch1 (+50) feuert mit, ch3 (+100)
    expect(after.resources.stardust).toBe(5);
  });

  it('AKTIVIERUNG: ch4 loest aus (Forschung + Sektor-2-Flug) — Slot-Bonus + 15 Staub', () => {
    const state = freshState(T_TODAY);
    state.research[1].unlocked = true;
    state.chapterEvidence.sectorsFlown.push('s2');
    expect(chapterConditionMet(state, 4)).toBe(true);
    const after = evaluateChapters({ ...state }, T_TODAY);
    expect(after.chapters[3].achieved).toBe(true);
    expect(after.chapterBonusPaid).toContain(4);
    const grant = after.chapterGrants.find((g) => g.chapter === 4);
    expect(grant?.moduleSlots).toBe(1);
    expect(grant?.stardust).toBe(15);
    expect(grant?.materialized).toBe(true);
    expect(after.resources.stardust).toBe(15);
  });

  it('AKTIVIERUNG: ch5 loest aus (3 Module + alle Stationen >= 3) — Sektor 4 + Ehren-Relikt', () => {
    const state = withModules(
      allStationsLevel(freshState(T_TODAY), 3),
      'kupferRegler',
      'resonanzSpule',
      'aetherFokus',
    );
    state.chapterEvidence.modulesForged = 3;
    expect(chapterConditionMet(state, 5)).toBe(true);
    const after = evaluateChapters({ ...state }, T_TODAY);
    expect(after.chapters[4].achieved).toBe(true);
    expect(after.chapterBonusPaid).toContain(5);
    const grant = after.chapterGrants.find((g) => g.chapter === 5);
    expect(grant?.unlockSector).toBe('s4');
    expect(grant?.relic).toBe('ehrenRelikt');
    expect(grant?.materialized).toBe(true);
    expect(after.relics).toContain('ehrenRelikt'); // dauerhaft im Regal
    expect(deriveBonuses(after).sectorUnlocks.s4).toBe(true); // Freigabe wirkt
  });

  it('stationUpgrade laeuft durch dasselbe Gate: ch3 feuert jetzt mit (Runtime-Pfad)', () => {
    const state = withModules(allStationsLevel(withParts(freshState(T_TODAY), 500), 3), 'kupferRegler');
    state.chapterEvidence.modulesForged = 1;
    // Phase 5B (W5/W8): Stufe 4 reift ueber Nacht — Kauf queut fair, die
    // Abnahme am Folgetag nimmt die Stufe ab und FEUERT die Gates im selben
    // Schritt (derselbe Pfad, nur ein Reifungstag dazwischen).
    const out = stationUpgrade(state, 'starProjector', T_TODAY);
    expect(out.upgraded).toBe(false); // @req REQ-GJ-105 — queuedOvernight
    expect(out.timing).toBe('overnight'); // @req REQ-GJ-105
    const claimed = claimFinishedConstruction(out.state, T_TODAY + 30 * DAY_MS); // @req REQ-GJ-105
    expect(claimed.claimed).toBe(true); // @req REQ-GJ-105
    expect(claimed.state.chapters[0].achieved).toBe(true); // ch1 feuert bei der Abnahme
    expect(claimed.state.chapters[2].achieved).toBe(true); // ch3: aktiviert
    expect(claimed.state.chapterBonusPaid).toEqual(expect.arrayContaining([1, 3]));
    // Projektor 3->4 kostet floor(60 · 1,55^3) = 223; ch1 (+50) und ch3 (+100) feuern mit.
    expect(claimed.state.resources.parts).toBe(500 - 223 + 50 + 100);
  });
});

describe('chapterProgress: Top-Bar-Daten (REQ-GJ-69)', () => {
  it('ch1 aktiv: Generator-Stufe 0/1 — Schritte 0 und 1', () => {
    expect(chapterProgress(freshState(T_TODAY))).toEqual({
      active: 1,
      steps: 0,
      totalSteps: 1,
      phase3: false,
      title: 'Notstrom beenden',
    });
    const warmed = allStationsLevel(freshState(T_TODAY), 1);
    expect(chapterProgress(warmed).steps).toBe(1);
  });

  it('ch2 aktiv: 0/2 Schritte [Expedition, Kiste] — schrittweise live', () => {
    const launched = startExpedition(freshState(T_TODAY), 's1', T_TODAY).state;
    const landed = arriveIfDue(launched, T_TODAY + 20_000).state;
    const halfway = chapterProgress(evaluateChapters(allStationsLevel(landed, 1), T_TODAY + 20_000));
    expect(halfway).toEqual({
      active: 2,
      steps: 1,
      totalSteps: 2,
      phase3: false,
      title: 'Erster Flug',
    });
    // Nach dem OEffnen ist ch2 erreicht — ab dann zaehlt ch3 als Phase 3.
    const done = openCrate(allStationsLevel(landed, 1), T_TODAY + 21_000).state;
    expect(chapterProgress(done).active).toBe(3);
    expect(chapterProgress(done).phase3).toBe(true);
    expect(chapterProgress(done).steps).toBeNull();
    expect(chapterProgress(done).totalSteps).toBeNull();
  });

  it('Live-Uebergang ch1 -> ch2 ohne Reload: Ausbau macht Kapitel 2 sofort aktiv', () => {
    // Generator 0 -> 1 via stationUpgrade: die Top-Bar-Daten zeigen sofort
    // ch2 samt Fortschritt 0/2 — kein Reload, kein zusaetzlicher Klick.
    const state = stationUpgrade(withParts(freshState(T_TODAY), 500), 'generator', T_TODAY).state;
    const progress = chapterProgress(state);
    expect(progress.active).toBe(2);
    expect(progress.steps).toBe(0);
    expect(progress.totalSteps).toBe(2);
    expect(progress.phase3).toBe(false);
  });

  it('ch3-5: ehrliche phase3-Markierung, null Fake-Fortschritt', () => {
    const done = fullFirstFlight(withParts(allStationsLevel(freshState(T_TODAY), 1), 500), T_TODAY);
    const progress = chapterProgress(done);
    expect(progress).toEqual({
      active: 3,
      steps: null,
      totalSteps: null,
      phase3: true,
      title: 'Erstes Werkstück',
    });
  });
});
