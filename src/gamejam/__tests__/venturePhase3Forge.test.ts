// venturePhase3Forge — Abnahme W1 (REQ-GJ-71): Rezept-Reihenfolge-
// Unabhaengigkeit, Fehlrezept ohne jeden Verlust, Leichter-Tag-Halbierung
// mit Minimum 1, ATOMARE Buchung (alles-oder-nichts, Multimengen-Assert
// quarzSpeicher), Tier-Gate und XP-/Evidenz-Buchung.
// // @req REQ-GJ-71

import { describe, expect, it } from 'vitest';
import { craftModule } from '../engine/venture/forge.ts';
import { costWithLightDay } from '../engine/venture/chapters.ts';
import { createFreshVentureState, type MaterialId, type VentureState } from '../engine/ventureTypes.ts';
import { T_TODAY } from './ventureTestUtils.ts';

/** Tiefer Klon (strukturelle Zwillinge fuer Byte-Identitaets-Vergleiche). */
function clone(state: VentureState): VentureState {
  return JSON.parse(JSON.stringify(state)) as VentureState; // @req REQ-GJ-71
}

/** Werkbank- und Inventar-Grundausstattung fuer Schmiede-Szenarien. */
function forgeState(options: {
  workbenchLevel: number;
  parts: number;
  inventory: Partial<Record<MaterialId, number>>;
  lighterDay?: boolean;
}): VentureState {
  const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-71
  const inventory = { ...base.inventory };
  for (const [id, count] of Object.entries(options.inventory) as [MaterialId, number][]) {
    inventory[id] = count; // @req REQ-GJ-71
  }
  return {
    ...base,
    lighterDay: options.lighterDay ?? false, // @req REQ-GJ-71
    stations: { ...base.stations, workbench: { level: options.workbenchLevel } }, // @req REQ-GJ-71
    resources: { ...base.resources, parts: options.parts }, // @req REQ-GJ-71
    inventory,
  };
}

describe('craftModule: Rezept-Reihenfolge-Unabhaengigkeit (REQ-GJ-71)', () => {
  it('craftModule(a, b) und craftModule(b, a) erzeugen byte-identische Ergebnisse', () => {
    const template = forgeState({ workbenchLevel: 1, parts: 100, inventory: { kupferspule: 2, messingRitzel: 2 } }); // @req REQ-GJ-71
    const left = craftModule(clone(template), 'kupferspule', 'messingRitzel'); // @req REQ-GJ-71
    const right = craftModule(clone(template), 'messingRitzel', 'kupferspule'); // @req REQ-GJ-71
    expect(left.forged).toBe(true); // @req REQ-GJ-71
    expect(right.forged).toBe(true); // @req REQ-GJ-71
    expect(JSON.stringify(left.state)).toBe(JSON.stringify(right.state)); // @req REQ-GJ-71
    expect(left.moduleId).toBe(right.moduleId); // @req REQ-GJ-71
    expect(left.paidParts).toBe(right.paidParts); // @req REQ-GJ-71
    expect(left.gainedXp).toBe(right.gainedXp); // @req REQ-GJ-71
  });

  it('Auch die Multimenge quarzKern+quarzKern ist reihenfolgenunabhaengig (natuerlich symmetrisch)', () => {
    const template = forgeState({ workbenchLevel: 3, parts: 300, inventory: { quarzKern: 4 } }); // @req REQ-GJ-71
    const left = craftModule(clone(template), 'quarzKern', 'quarzKern'); // @req REQ-GJ-71
    const right = craftModule(clone(template), 'quarzKern', 'quarzKern'); // @req REQ-GJ-71
    expect(left.moduleId).toBe('quarzSpeicher'); // @req REQ-GJ-71
    expect(JSON.stringify(left.state)).toBe(JSON.stringify(right.state)); // @req REQ-GJ-71
  });
});

describe('craftModule: Fehlrezept kostet exakt 0 (REQ-GJ-71)', () => {
  it('null Diff auf Bauteilen, Materialien, XP, Evidenz; dieselbe Referenz', () => {
    const state = forgeState({ workbenchLevel: 5, parts: 999, inventory: { kupferspule: 9, aetherLinse: 9 } }); // @req REQ-GJ-71
    const before = JSON.stringify(state); // @req REQ-GJ-71
    const result = craftModule(state, 'kupferspule', 'aetherLinse'); // @req REQ-GJ-71
    expect(result.forged).toBe(false); // @req REQ-GJ-71
    expect(result.reason).toBe('invalidRecipe'); // @req REQ-GJ-71
    expect(result.state).toBe(state); // Referenz-Identitaet = null Diff // @req REQ-GJ-71
    expect(JSON.stringify(result.state)).toBe(before); // @req REQ-GJ-71
    expect(result.paidParts).toBe(0); // @req REQ-GJ-71
    expect(result.gainedXp).toBe(0); // @req REQ-GJ-71
    expect(result.moduleId).toBeNull(); // @req REQ-GJ-71
    expect(result.hint.length).toBeGreaterThan(0); // @req REQ-GJ-71
  });

  it('unbegrenzt wiederholbar ohne jede Strafe; Hinweis repetiert nicht sofort', () => {
    let state = forgeState({ workbenchLevel: 1, parts: 0, inventory: {} }); // @req REQ-GJ-71
    const fingerprint = JSON.stringify(state); // @req REQ-GJ-71
    let lastIndex = -1; // @req REQ-GJ-71
    for (let i = 0; i < 5; i += 1) {
      const result = craftModule(state, 'sternenglas', 'messingRitzel', lastIndex); // @req REQ-GJ-71
      expect(result.state).toBe(state); // null Diff je Wiederholung // @req REQ-GJ-71
      expect(result.reason).toBe('invalidRecipe'); // @req REQ-GJ-71
      expect(result.hintIndex).not.toBe(lastIndex); // kein Sofort-Repeat // @req REQ-GJ-71
      lastIndex = result.hintIndex; // @req REQ-GJ-71
      expect(JSON.stringify(state)).toBe(fingerprint); // @req REQ-GJ-71
    }
  });
});

describe('craftModule: Leichter-Tag-Halbierung, Minimum 1 (REQ-GJ-71)', () => {
  it('Bauteilkosten exakt max(1, floor(Tier · 0,5)): Tier 1 = 30, Tier 3 = 70, Tier 5 = 160', () => {
    const light = forgeState({ workbenchLevel: 5, parts: 1000, inventory: { kupferspule: 4, messingRitzel: 4 }, lighterDay: true }); // @req REQ-GJ-71
    const tier1 = craftModule(light, 'kupferspule', 'messingRitzel'); // @req REQ-GJ-71
    expect(tier1.paidParts).toBe(30); // floor(60 · 0,5) // @req REQ-GJ-71
    const tier3 = craftModule(
      forgeState({ workbenchLevel: 3, parts: 1000, inventory: { quarzKern: 4 }, lighterDay: true }), // @req REQ-GJ-71
      'quarzKern', 'quarzKern', // @req REQ-GJ-71
    );
    expect(tier3.paidParts).toBe(70); // floor(140 · 0,5) // @req REQ-GJ-71
    const tier5 = craftModule(
      forgeState({ workbenchLevel: 5, parts: 1000, inventory: { aetherLinse: 4, messingRitzel: 4 }, lighterDay: true }), // @req REQ-GJ-71
      'aetherLinse', 'messingRitzel', // @req REQ-GJ-71
    );
    expect(tier5.paidParts).toBe(160); // floor(320 · 0,5) // @req REQ-GJ-71
    expect(costWithLightDay(1, true)).toBe(1); // Minimum-1-Boden // @req REQ-GJ-71
  });

  it('Materialverbrauch und XP bleiben ungeschmaelt (Vergleich mit vollem Tag)', () => {
    const darkTemplate = forgeState({ workbenchLevel: 1, parts: 100, inventory: { kupferspule: 2, messingRitzel: 2 } }); // @req REQ-GJ-71
    const bright = craftModule(forgeState({ workbenchLevel: 1, parts: 100, inventory: { kupferspule: 2, messingRitzel: 2 }, lighterDay: true }), 'kupferspule', 'messingRitzel'); // @req REQ-GJ-71
    const dark = craftModule(darkTemplate, 'kupferspule', 'messingRitzel'); // @req REQ-GJ-71
    expect(bright.gainedXp).toBe(dark.gainedXp); // XP ungeschmaelt // @req REQ-GJ-71
    expect(bright.state.inventory.kupferspule).toBe(dark.state.inventory.kupferspule); // @req REQ-GJ-71
    expect(bright.paidParts).toBeLessThan(dark.paidParts); // nur Kosten halbiert // @req REQ-GJ-71
  });
});

describe('craftModule: atomare Buchung (REQ-GJ-71)', () => {
  it('Erfolg bucht ALLE Deltas in EINEM Ergebnis; quarzSpeicher verbraucht exakt −2 quarzKern', () => {
    const state = forgeState({ workbenchLevel: 3, parts: 500, inventory: { quarzKern: 3, kupferspule: 1 } }); // @req REQ-GJ-71
    const frozen = Object.freeze(structuredClone(state)); // @req REQ-GJ-71
    const result = craftModule(frozen, 'quarzKern', 'quarzKern'); // @req REQ-GJ-71
    expect(result.forged).toBe(true); // @req REQ-GJ-71
    expect(result.moduleId).toBe('quarzSpeicher'); // @req REQ-GJ-71
    expect(result.state.inventory.quarzKern).toBe(1); // −2 Multimenge // @req REQ-GJ-71
    expect(result.state.inventory.kupferspule).toBe(1); // −0 sonst // @req REQ-GJ-71
    expect(result.state.resources.parts).toBe(360); // 500 − 140 // @req REQ-GJ-71
    expect(result.state.modulesOwned?.quarzSpeicher).toBe(1); // @req REQ-GJ-71
    expect(result.gainedXp).toBe(50); // Tier 3, Faktor 1 // @req REQ-GJ-71
    expect(result.state.chapterEvidence.modulesForged).toBe(1); // @req REQ-GJ-71
    expect(result.state.resources.cells).toBe(frozen.resources.cells); // Zellen unberuehrt // @req REQ-GJ-71
    expect(JSON.stringify(frozen)).toBe(JSON.stringify(state)); // Eingabe unberuehrt // @req REQ-GJ-71
  });

  it('zu wenig Bauteile: null Diff, freundlicher Hinweis, keine Teilbuchung', () => {
    const state = forgeState({ workbenchLevel: 1, parts: 59, inventory: { kupferspule: 2, messingRitzel: 2 } }); // @req REQ-GJ-71
    const result = craftModule(state, 'kupferspule', 'messingRitzel'); // @req REQ-GJ-71
    expect(result.reason).toBe('missingParts'); // @req REQ-GJ-71
    expect(result.state).toBe(state); // @req REQ-GJ-71
    expect(result.state.inventory.kupferspule).toBe(2); // kein teilweiser Verbrauch // @req REQ-GJ-71
  });

  it('zu wenig Material: null Diff, obwohl Bauteile reichen wuerden', () => {
    const state = forgeState({ workbenchLevel: 1, parts: 500, inventory: { kupferspule: 1, messingRitzel: 1 } }); // @req REQ-GJ-71
    const scarce = { ...state, inventory: { ...state.inventory, kupferspule: 0 } }; // @req REQ-GJ-71
    const result = craftModule(scarce, 'kupferspule', 'messingRitzel'); // @req REQ-GJ-71
    expect(result.reason).toBe('missingMaterials'); // @req REQ-GJ-71
    expect(result.state).toBe(scarce); // @req REQ-GJ-71
    expect(result.state.resources.parts).toBe(500); // @req REQ-GJ-71
  });
});

describe('craftModule: Tier-Gate (REQ-GJ-71)', () => {
  it('Werkbank unter Stufe 3 blockiert Fein-Rezepte freundlich, null Diff', () => {
    const state = forgeState({ workbenchLevel: 2, parts: 500, inventory: { quarzKern: 4 } }); // @req REQ-GJ-71
    const result = craftModule(state, 'quarzKern', 'quarzKern'); // @req REQ-GJ-71
    expect(result.reason).toBe('tierLocked'); // @req REQ-GJ-71
    expect(result.state).toBe(state); // @req REQ-GJ-71
    expect(result.hint.length).toBeGreaterThan(0); // @req REQ-GJ-71
  });

  it('Werkbank Stufe 3 gibt Fein frei; Meister bleibt bis Stufe 5 geschlossen', () => {
    const fine = craftModule(
      forgeState({ workbenchLevel: 3, parts: 500, inventory: { quarzKern: 4 } }), // @req REQ-GJ-71
      'quarzKern', 'quarzKern', // @req REQ-GJ-71
    );
    expect(fine.forged).toBe(true); // @req REQ-GJ-71
    const masterBlocked = craftModule(
      forgeState({ workbenchLevel: 4, parts: 2000, inventory: { aetherLinse: 4, messingRitzel: 4 } }), // @req REQ-GJ-71
      'aetherLinse', 'messingRitzel', // @req REQ-GJ-71
    );
    expect(masterBlocked.reason).toBe('tierLocked'); // @req REQ-GJ-71
    const masterOpen = craftModule(
      forgeState({ workbenchLevel: 5, parts: 2000, inventory: { aetherLinse: 4, messingRitzel: 4 } }), // @req REQ-GJ-71
      'aetherLinse', 'messingRitzel', // @req REQ-GJ-71
    );
    expect(masterOpen.forged).toBe(true); // @req REQ-GJ-71
    expect(masterOpen.moduleId).toBe('chronoKern'); // @req REQ-GJ-71
  });
});

describe('craftModule: XP- und Evidenz-Buchung (REQ-GJ-71)', () => {
  it('XP ganzzahlig mit xpPct-Faktor (floor an der Buchungsgrenze); Evidenz inkrementiert', () => {
    const base = forgeState({ workbenchLevel: 1, parts: 400, inventory: { kupferspule: 4, messingRitzel: 4 } }); // @req REQ-GJ-71
    const boosted = { ...base, modules: [{ index: 0, moduleId: 'aetherFokus' as const }] }; // xpFactor 1,20 // @req REQ-GJ-71
    const first = craftModule(boosted, 'kupferspule', 'messingRitzel'); // @req REQ-GJ-71
    expect(first.gainedXp).toBe(24); // floor(20 · 1,2) // @req REQ-GJ-71
    expect(first.state.xp).toBe(24); // @req REQ-GJ-71
    const second = craftModule(first.state, 'kupferspule', 'messingRitzel'); // @req REQ-GJ-71
    expect(second.gainedXp).toBe(24); // @req REQ-GJ-71
    expect(second.state.chapterEvidence.modulesForged).toBe(2); // genau fortgeschrieben // @req REQ-GJ-71
    expect(second.state.rank).toBe(1); // 48 < 100: kein Rang-Sprung // @req REQ-GJ-71
  });
});
