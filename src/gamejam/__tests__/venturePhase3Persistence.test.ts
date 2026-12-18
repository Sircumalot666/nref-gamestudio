// venturePhase3Persistence — Abnahme des Save-Schema-Addons (REQ-GJ-71,
// REQ-GJ-72, REQ-GJ-74, REQ-GJ-76, REQ-GJ-77): v4 bleibt v4 — ALT-Staende
// ohne die neuen Felder laden NEUTRAL mit Defaults, der Roundtrip bleibt
// SYMMETRISCH, kanonische Listen werden sortiert/dedupliziert, falsch
// belegte neue Felder verwerfen den Stand, und das Ausruestungs-Rack
// restauriert nach Reload exakt seine Slots.
// // @req REQ-GJ-56, REQ-GJ-71, REQ-GJ-72, REQ-GJ-74, REQ-GJ-76, REQ-GJ-77

import { describe, expect, it } from 'vitest';
import {
  VENTURE_SAVE_KEY,
  parseVentureSave,
  serializeVentureState,
  validateVentureState,
} from '../persistence/ventureSave.ts';
import { saveFormat } from '../config/jamParameters.ts';
import { craftModule, equipModule } from '../engine/venture/forge.ts';
import { purchaseResearch } from '../engine/venture/research.ts';
import { createVentureStore } from '../state/useVentureSnapshot.ts';
import { createFreshVentureState, type VentureState } from '../engine/ventureTypes.ts';
import { memoryStorage, T_TODAY } from './ventureTestUtils.ts';

/** Reich bestueckter Zustand: ECHTES Schmieden+Ausruesten+Forschung+Zaehler. */
function richModernState(): VentureState {
  let state = createFreshVentureState(T_TODAY); // @req REQ-GJ-71
  state = {
    ...state,
    stations: { ...state.stations, workbench: { level: 1 } }, // Tier-1-Rezept freigeschaltet // @req REQ-GJ-71
    resources: { parts: 50_000, cells: 40, stardust: 2_000 }, // @req REQ-GJ-74
    inventory: {
      ...state.inventory,
      kupferspule: 2, // Schmiede-Vorrat // @req REQ-GJ-71
      messingRitzel: 2, // @req REQ-GJ-71
    },
  };
  const forged = craftModule(state, 'kupferspule', 'messingRitzel'); // @req REQ-GJ-71
  expect(forged.forged).toBe(true); // @req REQ-GJ-71
  state = forged.state; // @req REQ-GJ-71
  const mounted = equipModule(state, 0, forged.moduleId!); // @req REQ-GJ-72
  expect(mounted.applied).toBe(true); // @req REQ-GJ-72
  state = mounted.state; // @req REQ-GJ-72
  const bought = purchaseResearch(state, 1); // @req REQ-GJ-74
  expect(bought.purchased).toBe(true); // @req REQ-GJ-74
  state = bought.state; // @req REQ-GJ-74
  return {
    ...state,
    taskCellCycleCount: 7, // @req REQ-GJ-74
    chapterBonusPaid: [1, 2], // @req REQ-GJ-76
    bannerDismissedKeys: ['rang:2', 'kapitel:1'], // @req REQ-GJ-77
  };
}

describe('v4-Additivitaet: Alt-Stand ohne neue Felder laedt mit Defaults (REQ-GJ-74)', () => {
  it('Sechs neue Felder fehlen im Blob => neutrale Defaults, Alt-Daten intakt', () => {
    const blob = JSON.parse(serializeVentureState(richModernState())) as Record<string, unknown>; // @req REQ-GJ-74
    delete blob.modulesOwned; // @req REQ-GJ-71
    delete blob.equippedModules; // @req REQ-GJ-72
    delete blob.researchCompleted; // @req REQ-GJ-74
    delete blob.taskCellCycleCount; // @req REQ-GJ-74
    delete blob.chapterBonusPaid; // @req REQ-GJ-76
    delete blob.bannerDismissedKeys; // @req REQ-GJ-77
    const loaded = validateVentureState(blob); // @req REQ-GJ-74
    expect(loaded).not.toBeNull(); // @req REQ-GJ-74
    expect(loaded?.modulesOwned).toEqual({}); // @req REQ-GJ-71
    expect(loaded?.equippedModules).toEqual([null, null, null, null]); // @req REQ-GJ-72
    expect(loaded?.researchCompleted).toEqual([]); // @req REQ-GJ-74
    expect(loaded?.taskCellCycleCount).toBe(0); // @req REQ-GJ-74
    expect(loaded?.chapterBonusPaid).toEqual([]); // @req REQ-GJ-76
    expect(loaded?.bannerDismissedKeys).toEqual([]); // @req REQ-GJ-77
    // Alt-Bestaende unangetastet (Spot-Checks ueber die klassischen Kanaelle):
    expect(loaded?.resources.parts).toBe(50_000 - 60 - 100); // Craft + Forschung n1 // @req REQ-GJ-74
    expect(loaded?.relics).toEqual([]); // @req REQ-GJ-74
    expect(loaded?.xp).toBe(20); // Craft-XP (Tier 1) ueberlebte // @req REQ-GJ-74
  });

  it('Version bleibt 4 (saveFormat unveraenderlich, geladener Staat traegt sie)', () => {
    expect(saveFormat.version).toBe(4); // @req REQ-GJ-56
    const loaded = parseVentureSave(serializeVentureState(richModernState())); // @req REQ-GJ-74
    expect(loaded?.v).toBe(4); // @req REQ-GJ-74
  });
});

describe('Roundtrip-Symmetrie mit den neuen Feldern (REQ-GJ-74)', () => {
  it('serialize -> parse -> serialize ist byte-identisch (ALLE Felder erhalten)', () => {
    const state = richModernState(); // @req REQ-GJ-74
    const firstPass = serializeVentureState(state); // @req REQ-GJ-74
    const revived = parseVentureSave(firstPass); // @req REQ-GJ-74
    expect(revived).not.toBeNull(); // @req REQ-GJ-74
    const secondPass = serializeVentureState(revived!); // @req REQ-GJ-74
    expect(secondPass).toBe(firstPass); // byte-identisch // @req REQ-GJ-74
    expect(revived?.equippedModules).toEqual(['kupferRegler', null, null, null]); // Rack restauriert // @req REQ-GJ-72
    expect(revived?.modulesOwned).toEqual({ kupferRegler: 0 }); // Lager stimmt (equip −1) // @req REQ-GJ-71
    expect(revived?.researchCompleted).toEqual([1]); // @req REQ-GJ-74
    expect(revived?.taskCellCycleCount).toBe(7); // @req REQ-GJ-74
    expect(revived?.chapterBonusPaid).toEqual([1, 2]); // @req REQ-GJ-76
    expect(revived?.bannerDismissedKeys).toEqual(['rang:2', 'kapitel:1']); // @req REQ-GJ-77
  });

  it('Kanonisierung: unsortierte/doppelte Listen werden aufsteigend dedupliziert', () => {
    const blob = JSON.parse(serializeVentureState(richModernState())) as Record<string, unknown>; // @req REQ-GJ-74
    blob.researchCompleted = [3, 1, 3, 2]; // fremd geschrieben, wilde Ordnung // @req REQ-GJ-74
    blob.chapterBonusPaid = [5, 2, 5, 1]; // @req REQ-GJ-76
    const loaded = validateVentureState(blob); // @req REQ-GJ-74
    expect(loaded?.researchCompleted).toEqual([1, 2, 3]); // sortiert + dedupliziert // @req REQ-GJ-74
    expect(loaded?.chapterBonusPaid).toEqual([1, 2, 5]); // @req REQ-GJ-76
  });

  it('Rack-Laenge wird neutral auf exakt 4 normiert (zu kurz gepolstert, zu lang gestutzt)', () => {
    const blob = JSON.parse(serializeVentureState(richModernState())) as Record<string, unknown>; // @req REQ-GJ-72
    blob.equippedModules = ['kupferRegler']; // zu kurz // @req REQ-GJ-72
    const shortLoaded = validateVentureState(blob); // @req REQ-GJ-72
    expect(shortLoaded?.equippedModules).toEqual(['kupferRegler', null, null, null]); // @req REQ-GJ-72
    blob.equippedModules = [null, null, null, null, 'messingGetriebe', null]; // zu lang // @req REQ-GJ-72
    const longBlob = JSON.parse(JSON.stringify(blob)) as Record<string, unknown>; // frischer Kandidat // @req REQ-GJ-72
    const longLoaded = validateVentureState(longBlob); // @req REQ-GJ-72
    expect(longLoaded?.equippedModules).toEqual([null, null, null, null]); // Anlauf gestutzt // @req REQ-GJ-72
  });
});

describe('Falsch belegte NEUE Felder verwerfen den ganzen Stand (REQ-GJ-74)', () => {
  const corruptions: Array<[string, unknown]> = [
    ['modulesOwned', { quarzKern: -1 }],
    ['modulesOwned', 'volles Lager'],
    ['equippedModules', 'rostiges Brett'],
    ['equippedModules', ['unbekanntesModul']],
    ['researchCompleted', [99]],
    ['researchCompleted', 'eins'],
    ['taskCellCycleCount', 1.5],
    ['taskCellCycleCount', -3],
    ['chapterBonusPaid', [9]],
    ['chapterBonusPaid', [true]],
    ['bannerDismissedKeys', [42]],
    ['bannerDismissedKeys', 'ja'],
  ];

  it.each(corruptions)('%s = %j => validate null (keine Legacy-Reste)', (field, badValue) => {
    const blob = JSON.parse(serializeVentureState(richModernState())) as Record<string, unknown>; // @req REQ-GJ-74
    blob[field] = badValue; // @req REQ-GJ-74
    expect(validateVentureState(blob)).toBeNull(); // @req REQ-GJ-74
  });
});

describe('Reload-Restore des Ausruestungs-Racks ueber den Store (REQ-GJ-72)', () => {
  it('Nach Boot aus dem Save sitzt das Modul exakt im selben Slot', () => {
    const seed = richModernState(); // @req REQ-GJ-72
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(seed) }); // @req REQ-GJ-72
    const store = createVentureStore({ now: () => T_TODAY + 5, storage, attachWindow: false }); // @req REQ-GJ-72
    const snapshotted = store.getSnapshot(); // @req REQ-GJ-72
    expect(snapshotted.equippedModules[0]).toBe('kupferRegler'); // Slot 0 restauriert // @req REQ-GJ-72
    expect(rackSizeOk(snapshotted)).toBe(true); // Rack-Laenge exakt 4 // @req REQ-GJ-72
    expect(snapshotted.researchCompleted).toEqual([1]); // Forschung ueberlebt // @req REQ-GJ-74
    expect(snapshotted.taskCellCycleCount).toBe(7); // Zaehler ueberlebt // @req REQ-GJ-74
    store.dispose(); // @req REQ-GJ-72
  });
});

/** Lokale Rack-Groessen-Garde (Lesbarkeit im Test). */
function rackSizeOk(state: VentureState): boolean {
  return state.equippedModules.length === 4; // @req REQ-GJ-72
}
