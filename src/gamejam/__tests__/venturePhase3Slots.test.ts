// venturePhase3Slots — Abnahme W2 (REQ-GJ-72): Slot-Freischaltregel
// (Werkbank-Schiene + Beschleuniger-Konto, hart gedeckelt auf 4), Equip-/
// Unequip-Vertrag, Doppelequip-Verbot ueber BEIDE Raende, atomarer Tausch
// und Wiederholungs-No-Ops.
// // @req REQ-GJ-72

import { describe, expect, it } from 'vitest';
import {
  effectiveModuleSlots,
  equipModule,
  unequipModule,
  usableModuleSlots,
} from '../engine/venture/forge.ts';
import { createFreshVentureState, type ModuleId, type VentureState } from '../engine/ventureTypes.ts';
import { T_TODAY } from './ventureTestUtils.ts';

/** Grundzustand mit Lagerbestand und (optionalem) Rack-Vorbefuellung. */
function slotState(options: {
  workbenchLevel: number;
  owned?: Partial<Record<ModuleId, number>>;
  equipped?: (ModuleId | null)[];
  researchFive?: boolean;
  chapterFourGrants?: number;
}): VentureState {
  const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-72
  const research = { ...base.research };
  if (options.researchFive === true) research[5] = { unlocked: true }; // @req REQ-GJ-72
  const chapterGrants = Array.from({ length: options.chapterFourGrants ?? 0 }, () => ({
    chapter: 1, // Platzhalter-Grant-Geometrie (nur Kapitel-4-Summand zaehlt)
    parts: 0, // @req REQ-GJ-72
    cells: 0, // @req REQ-GJ-72
    stardust: 0, // @req REQ-GJ-72
    materials: {}, // @req REQ-GJ-72
    moduleSlots: 0, // @req REQ-GJ-72
    relic: null, // @req REQ-GJ-72
    unlockSector: null, // @req REQ-GJ-72
    grantedAtMs: T_TODAY, // @req REQ-GJ-72
    materialized: true, // @req REQ-GJ-72
  })).map((grant, i) => (i === 0 ? { ...grant, chapter: 4, moduleSlots: 1 } : grant)); // @req REQ-GJ-72
  return {
    ...base,
    stations: { ...base.stations, workbench: { level: options.workbenchLevel } }, // @req REQ-GJ-72
    modulesOwned: options.owned ?? {}, // @req REQ-GJ-72
    equippedModules: options.equipped ?? [null, null, null, null], // @req REQ-GJ-72
    research, // @req REQ-GJ-72
    chapterGrants, // @req REQ-GJ-72
  };
}

describe('Slot-Freischaltregel (REQ-GJ-72)', () => {
  it('Werkbank 1/2/4/6 => 1/2/3/4 Basisslots (Tabelle)', () => {
    expect(effectiveModuleSlots(1, 0)).toBe(1); // @req REQ-GJ-72
    expect(effectiveModuleSlots(2, 0)).toBe(2); // @req REQ-GJ-72
    expect(effectiveModuleSlots(4, 0)).toBe(3); // @req REQ-GJ-72
    expect(effectiveModuleSlots(6, 0)).toBe(4); // @req REQ-GJ-72
  });

  it('Beschleuniger heben frueher; Cap 4 hart (n5 + Kapitel-4 stapelbar)', () => {
    expect(effectiveModuleSlots(1, 1)).toBe(2); // n5 allein // @req REQ-GJ-72
    expect(effectiveModuleSlots(1, 2)).toBe(3); // n5 + Kapitel-4 // @req REQ-GJ-72
    expect(effectiveModuleSlots(2, 2)).toBe(4); // @req REQ-GJ-72
    expect(effectiveModuleSlots(6, 2)).toBe(4); // HARTER CAP — nie ueber 4 // @req REQ-GJ-72
    expect(effectiveModuleSlots(6, 5)).toBe(4); // auch masslos gestapelt // @req REQ-GJ-72
  });

  it('usableModuleSlots liest Forschung n5 UND Kapitel-4-Grants aus dem Zustand', () => {
    expect(usableModuleSlots(slotState({ workbenchLevel: 1 }))).toBe(1); // @req REQ-GJ-72
    expect(usableModuleSlots(slotState({ workbenchLevel: 1, researchFive: true }))).toBe(2); // @req REQ-GJ-72
    expect(usableModuleSlots(slotState({ workbenchLevel: 1, chapterFourGrants: 1 }))).toBe(2); // @req REQ-GJ-72
    expect(usableModuleSlots(slotState({ workbenchLevel: 2, researchFive: true, chapterFourGrants: 1 }))).toBe(4); // @req REQ-GJ-72
  });
});

describe('equipModule / unequipModule (REQ-GJ-72)', () => {
  it('Equip: Lager −1, Slot gefuellt; Unequip stellt wieder her; Wiederholung ist No-Op', () => {
    const state = slotState({ workbenchLevel: 1, owned: { kupferRegler: 1 } }); // @req REQ-GJ-72
    const equipped = equipModule(state, 0, 'kupferRegler'); // @req REQ-GJ-72
    expect(equipped.applied).toBe(true); // @req REQ-GJ-72
    expect(equipped.reason).toBe('ok'); // @req REQ-GJ-72
    expect(equipped.swappedOff).toBeNull(); // @req REQ-GJ-72
    expect(equipped.state.modulesOwned?.kupferRegler).toBe(0); // −1 // @req REQ-GJ-72
    expect(equipped.state.equippedModules?.[0]).toBe('kupferRegler'); // @req REQ-GJ-72
    const undone = unequipModule(equipped.state, 0); // @req REQ-GJ-72
    expect(undone.applied).toBe(true); // @req REQ-GJ-72
    expect(undone.state.modulesOwned?.kupferRegler).toBe(1); // zurueck im Lager // @req REQ-GJ-72
    expect(undone.state.equippedModules?.[0]).toBeNull(); // @req REQ-GJ-72
    const repeat = unequipModule(undone.state, 0); // @req REQ-GJ-72
    expect(repeat.applied).toBe(false); // No-Op // @req REQ-GJ-72
    expect(repeat.reason).toBe('emptyAlready'); // @req REQ-GJ-72
    expect(repeat.state).toBe(undone.state); // Referenz-Identitaet // @req REQ-GJ-72
  });

  it('Doppel-Ausruestung desselben Moduls wird freundlich abgewiesen (null Diff)', () => {
    const state = slotState({ workbenchLevel: 2, owned: { kupferRegler: 2 } }); // @req REQ-GJ-72
    const first = equipModule(state, 0, 'kupferRegler'); // @req REQ-GJ-72
    expect(first.applied).toBe(true); // @req REQ-GJ-72
    const second = equipModule(first.state, 1, 'kupferRegler'); // @req REQ-GJ-72
    expect(second.applied).toBe(false); // @req REQ-GJ-72
    expect(second.reason).toBe('duplicate'); // @req REQ-GJ-72
    expect(second.state).toBe(first.state); // @req REQ-GJ-72
    expect(second.state.modulesOwned?.kupferRegler).toBe(1); // unveraendet // @req REQ-GJ-72
    expect(second.state.equippedModules?.[1]).toBeNull(); // @req REQ-GJ-72
  });

  it('Doppelequip gilt auch GEGENUER dem Legacy-Werkbank-Rack (EIN Wahrheitsbereich)', () => {
    const base = slotState({ workbenchLevel: 2, owned: { kupferRegler: 1 } }); // @req REQ-GJ-72
    const legacy = { ...base, modules: [{ index: 0, moduleId: 'kupferRegler' as ModuleId }] }; // @req REQ-GJ-72
    const attempt = equipModule(legacy, 0, 'kupferRegler'); // @req REQ-GJ-72
    expect(attempt.applied).toBe(false); // @req REQ-GJ-72
    expect(attempt.reason).toBe('duplicate'); // @req REQ-GJ-72
    expect(attempt.state).toBe(legacy); // @req REQ-GJ-72
  });

  it('Tausch auf belegtem Slot: alt +1 ins Lager, neu −1, EINE Transaktion', () => {
    const state = slotState({ workbenchLevel: 1, owned: { kupferRegler: 1, messingGetriebe: 1 } }); // @req REQ-GJ-72
    const mounted = equipModule(state, 0, 'kupferRegler'); // @req REQ-GJ-72
    const swapped = equipModule(mounted.state, 0, 'messingGetriebe'); // @req REQ-GJ-72
    expect(swapped.applied).toBe(true); // @req REQ-GJ-72
    expect(swapped.swappedOff).toBe('kupferRegler'); // @req REQ-GJ-72
    expect(swapped.state.equippedModules?.[0]).toBe('messingGetriebe'); // @req REQ-GJ-72
    expect(swapped.state.modulesOwned?.kupferRegler).toBe(1); // zurueck im Lager // @req REQ-GJ-72
    expect(swapped.state.modulesOwned?.messingGetriebe).toBe(0); // verlaesst das Lager // @req REQ-GJ-72
  });

  it('Gespeerter Slot jenseits der Freischaltung wird sanft abgelehnt', () => {
    const state = slotState({ workbenchLevel: 1, owned: { kupferRegler: 1 } }); // Kapazitaet 1 // @req REQ-GJ-72
    const attempt = equipModule(state, 1, 'kupferRegler'); // @req REQ-GJ-72
    expect(attempt.applied).toBe(false); // @req REQ-GJ-72
    expect(attempt.reason).toBe('slotLocked'); // @req REQ-GJ-72
    expect(attempt.state).toBe(state); // @req REQ-GJ-72
  });

  it('Slot ausserhalb des Racks (negativ, >= 4) wird abgelehnt', () => {
    const state = slotState({ workbenchLevel: 6, owned: { kupferRegler: 1 } }); // @req REQ-GJ-72
    expect(equipModule(state, -1, 'kupferRegler').reason).toBe('slotOutOfRange'); // @req REQ-GJ-72
    expect(equipModule(state, 4, 'kupferRegler').reason).toBe('slotOutOfRange'); // @req REQ-GJ-72
  });

  it('Nicht besessene Module werden abgelehnt (Netto-Bestand entscheidet)', () => {
    const state = slotState({ workbenchLevel: 1, owned: {} }); // @req REQ-GJ-72
    const attempt = equipModule(state, 0, 'sternenPrisma'); // @req REQ-GJ-72
    expect(attempt.reason).toBe('notOwned'); // @req REQ-GJ-72
    expect(attempt.state).toBe(state); // @req REQ-GJ-72
  });

  it('Gesperrter, aber belegter Slot gibt sein Modul still heraus (kein Verlust)', () => {
    const shrunk = slotState({
      workbenchLevel: 1, // Kapazitaet nur 1 // @req REQ-GJ-72
      owned: { messingGetriebe: 0 },
      equipped: [null, 'messingGetriebe', null, null], // historisch bestueckt // @req REQ-GJ-72
    }); // @req REQ-GJ-72
    const rescued = unequipModule(shrunk, 1); // @req REQ-GJ-72
    expect(rescued.applied).toBe(true); // @req REQ-GJ-72
    expect(rescued.state.modulesOwned?.messingGetriebe).toBe(1); // zurueck im Lager // @req REQ-GJ-72
    expect(rescued.state.equippedModules?.[1]).toBeNull(); // @req REQ-GJ-72
  });
});
