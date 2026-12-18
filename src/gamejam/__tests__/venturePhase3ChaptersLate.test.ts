// venturePhase3ChaptersLate — Abnahme W6/W7-Engine-Seite (REQ-GJ-76,
// REQ-GJ-77): die Kapitel-Gates ch3/ch4/ch5 feuern ueber die echte Pipeline
// (Schmieden/Ausruesten, Forschungskauf, Ausbau) GENAU EINMAL — auch bei
// Gate-Flattern (oscillierte Bedingungen brechen die Zahlung nie) — und
// emittieren deduplizierte Ui-Events (kapitel:/rang:) ueber den Store.
// // @req REQ-GJ-76, REQ-GJ-77

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { craftModule, equipModule, unequipModule, usableModuleSlots } from '../engine/venture/forge.ts';
import { evaluateChapters } from '../engine/venture/chapters.ts';
import { purchaseResearch } from '../engine/venture/research.ts';
import { deriveBonuses } from '../engine/venture/derived.ts';
import { createTask } from '../engine/venture/tasks.ts';
import {
  createVentureStore,
  type VentureStore,
} from '../state/useVentureSnapshot.ts';
import { VENTURE_SAVE_KEY, serializeVentureState } from '../persistence/ventureSave.ts';
import { createFreshVentureState, type SectorId, type VentureState } from '../engine/ventureTypes.ts';
import { memoryStorage, T_TODAY } from './ventureTestUtils.ts';

/** Grundzustand mit Bausteilen/Zellen/Sternenstaub und Werkbank-Stufe. */
function workshopState(options: {
  workbenchLevel?: number;
  parts?: number;
  stardust?: number;
  cells?: number;
}): VentureState {
  const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-76
  return {
    ...base,
    stations: { ...base.stations, workbench: { level: options.workbenchLevel ?? 1 } }, // @req REQ-GJ-76
    resources: {
      parts: options.parts ?? 0, // @req REQ-GJ-76
      cells: options.cells ?? base.resources.cells, // @req REQ-GJ-76
      stardust: options.stardust ?? 0, // @req REQ-GJ-76
    },
    inventory: {
      ...base.inventory,
      kupferspule: 4, // Schmiede-Vorrat // @req REQ-GJ-76
      messingRitzel: 4, // @req REQ-GJ-76
      quarzKern: 4, // @req REQ-GJ-76
      sternenglas: 4, // @req REQ-GJ-76
      aetherLinse: 4, // @req REQ-GJ-76
    },
  };
}

describe('ch3: geschmiedet UND ausgeruestet — GENAU EINE Auszahlung (REQ-GJ-76)', () => {
  it('Pipeline feuert einmal; Flattern (unequip/re-equip) zahl nie doppelt', () => {
    let state = workshopState({ parts: 500 }); // @req REQ-GJ-76
    const forged = craftModule(state, 'kupferspule', 'messingRitzel'); // @req REQ-GJ-76
    expect(forged.forged).toBe(true); // @req REQ-GJ-76
    state = forged.state; // @req REQ-GJ-76
    const midway = evaluateChapters(state, T_TODAY); // geschmiedet, NICHT ausgeruestet // @req REQ-GJ-76
    expect(midway.chapters[2].achieved).toBe(false); // Gate noch zu // @req REQ-GJ-76
    const equipped = equipModule(midway, 0, forged.moduleId!); // @req REQ-GJ-76
    expect(equipped.applied).toBe(true); // @req REQ-GJ-76
    const paidOnce = evaluateChapters(equipped.state, T_TODAY + 1); // @req REQ-GJ-76
    expect(paidOnce.chapters[2].achieved).toBe(true); // @req REQ-GJ-76
    expect(paidOnce.chapterBonusPaid).toContain(3); // @req REQ-GJ-76
    expect(paidOnce.resources.parts).toBe(500 - 60 + 100); // Craft-Kosten + Bonus // @req REQ-GJ-76
    expect(paidOnce.resources.stardust).toBe(5); // @req REQ-GJ-76
    // OSCILLATION: Modul abnehmen (Bedingung bricht) und wieder ansetzen.
    const dropped = unequipModule(paidOnce, 0); // @req REQ-GJ-76
    const collapsed = evaluateChapters(dropped.state, T_TODAY + 2); // @req REQ-GJ-76
    expect(collapsed.resources.parts).toBe(paidOnce.resources.parts); // kein Entzug // @req REQ-GJ-76
    const remounted = equipModule(collapsed, 0, forged.moduleId!); // @req REQ-GJ-76
    const reflashed = evaluateChapters(remounted.state, T_TODAY + 3); // @req REQ-GJ-76
    expect(reflashed.resources.parts).toBe(paidOnce.resources.parts); // KEINE zweite Zahlung // @req REQ-GJ-76
    expect(reflashed.resources.stardust).toBe(5); // @req REQ-GJ-76
    expect(reflashed.chapterGrants.filter((g) => g.chapter === 3)).toHaveLength(1); // @req REQ-GJ-76
  });
});

describe('ch4: erste Forschung UND Sektor 2 — GENAU EINE Auszahlung (REQ-GJ-76)', () => {
  it('Kauf + Flug-Evidenz zahlen einmal; Evidenz-Flattern bleibt unschaedlich', () => {
    let state = workshopState({ parts: 500, stardust: 50 }); // @req REQ-GJ-76
    state.chapterEvidence.sectorsFlown = ['s2']; // angeflogen // @req REQ-GJ-76
    const bought = purchaseResearch(state, 1); // @req REQ-GJ-76
    expect(bought.purchased).toBe(true); // @req REQ-GJ-76
    const paidOnce = evaluateChapters(bought.state, T_TODAY); // @req REQ-GJ-76
    expect(paidOnce.chapters[3].achieved).toBe(true); // @req REQ-GJ-76
    expect(paidOnce.chapterBonusPaid).toContain(4); // @req REQ-GJ-76
    expect(paidOnce.resources.stardust).toBe(50 - 15 + 15); // Kauf + Bonus // @req REQ-GJ-76
    expect(usableModuleSlots(paidOnce)).toBe(2); // Beschleuniger-Konto +1 // @req REQ-GJ-76
    // OSCILLATION: Sektor-Evidenz entfernen und wieder ansetzen.
    const s2Flown: SectorId[] = ['s2']; // typisierte Evidenz (kein Widening) // @req REQ-GJ-76
    const torn = { ...paidOnce, chapterEvidence: { ...paidOnce.chapterEvidence, sectorsFlown: [] as SectorId[] } }; // @req REQ-GJ-76
    const collapsed = evaluateChapters(torn, T_TODAY + 1); // @req REQ-GJ-76
    expect(collapsed.resources.stardust).toBe(paidOnce.resources.stardust); // kein Entzug // @req REQ-GJ-76
    const restored = { ...collapsed, chapterEvidence: { ...collapsed.chapterEvidence, sectorsFlown: s2Flown } }; // @req REQ-GJ-76
    const reflashed = evaluateChapters(restored, T_TODAY + 2); // @req REQ-GJ-76
    expect(reflashed.resources.stardust).toBe(paidOnce.resources.stardust); // KEINE zweite Zahlung // @req REQ-GJ-76
    expect(reflashed.chapterGrants.filter((g) => g.chapter === 4)).toHaveLength(1); // @req REQ-GJ-76
  });
});

describe('ch5: 3 aktive Module UND alle Stationen >= 3 — GENAU EINE Auszahlung (REQ-GJ-76)', () => {
  function fullHouse(): VentureState {
    // Werkbank 4: drei Basisslots FREI (Tabelle {1:1, 2:2, 4:3}) UND Stufe >= 3.
    let state = workshopState({ workbenchLevel: 4, parts: 1000, stardust: 100 }); // @req REQ-GJ-76
    state = {
      ...state,
      stations: {
        generator: { level: 3 }, // @req REQ-GJ-76
        droneDock: { level: 3 }, // @req REQ-GJ-76
        workbench: { level: 4 }, // >= 3 UND 3 Slots // @req REQ-GJ-76
        starProjector: { level: 3 }, // @req REQ-GJ-76
      },
    };
    for (const [a, b] of [['kupferspule', 'messingRitzel'], ['messingRitzel', 'quarzKern'], ['kupferspule', 'sternenglas']] as const) {
      const forged = craftModule(state, a, b); // @req REQ-GJ-76
      expect(forged.forged).toBe(true); // @req REQ-GJ-76
      state = forged.state; // @req REQ-GJ-76
    }
    const mounts = [
      'kupferRegler', // @req REQ-GJ-76
      'messingGetriebe', // @req REQ-GJ-76
      'resonanzSpule', // @req REQ-GJ-76
    ] as const;
    let slot = 0; // @req REQ-GJ-76
    for (const moduleId of mounts) {
      const mounted = equipModule(state, slot, moduleId); // @req REQ-GJ-76
      expect(mounted.applied).toBe(true); // @req REQ-GJ-76
      state = mounted.state; // @req REQ-GJ-76
      slot += 1; // @req REQ-GJ-76
    }
    return state; // @req REQ-GJ-76
  }

  it('Gate feuert einmal; Sektor 4 offen, Ehren-Relikt dauerhaft; Flattern zahlt nie doppelt', () => {
    const ready = fullHouse(); // @req REQ-GJ-76
    const paidOnce = evaluateChapters(ready, T_TODAY); // @req REQ-GJ-76
    expect(paidOnce.chapters[4].achieved).toBe(true); // @req REQ-GJ-76
    expect(paidOnce.chapterBonusPaid).toContain(5); // @req REQ-GJ-76
    expect(paidOnce.relics).toContain('ehrenRelikt'); // @req REQ-GJ-76
    expect(deriveBonuses(paidOnce).sectorUnlocks.s4).toBe(true); // Sektor-Freigabe wirkt // @req REQ-GJ-76
    expect(deriveBonuses(paidOnce).totalYieldFactor).toBeCloseTo(1.1, 12); // @req REQ-GJ-76
    // OSCILLATION: alle Module abnehmen (Bedingung zerfaellt), wieder ansetzen.
    let collapsed = paidOnce; // @req REQ-GJ-76
    for (let slot = 0; slot < 3; slot += 1) {
      collapsed = unequipModule(collapsed, slot).state; // @req REQ-GJ-76
    }
    const shaken = evaluateChapters(collapsed, T_TODAY + 1); // @req REQ-GJ-76
    expect(shaken.relics).toContain('ehrenRelikt'); // kein Verfall (NREF) // @req REQ-GJ-76
    expect(shaken.chapterGrants.filter((g) => g.chapter === 5)).toHaveLength(1); // @req REQ-GJ-76
    let remounted = shaken; // @req REQ-GJ-76
    const stock = remounted.modulesOwned; // Lager haelt alle drei // @req REQ-GJ-76
    let slot = 0; // @req REQ-GJ-76
    for (const moduleId of ['kupferRegler', 'messingGetriebe', 'resonanzSpule'] as const) {
      expect(stock?.[moduleId]).toBe(1); // zurueck im Lager // @req REQ-GJ-76
      const mount = equipModule(remounted, slot, moduleId); // @req REQ-GJ-76
      expect(mount.applied).toBe(true); // @req REQ-GJ-76
      remounted = mount.state; // @req REQ-GJ-76
      slot += 1; // @req REQ-GJ-76
    }
    const reflashed = evaluateChapters(remounted, T_TODAY + 2); // @req REQ-GJ-76
    expect(reflashed.relics.filter((r) => r === 'ehrenRelikt')).toHaveLength(1); // KEIN Doppel-Grant // @req REQ-GJ-76
    expect(reflashed.chapterGrants.filter((g) => g.chapter === 5)).toHaveLength(1); // @req REQ-GJ-76
  });
});

describe('Ui-Events ueber den Store (REQ-GJ-77)', () => {
  beforeEach(() => {
    vi.useFakeTimers(); // Debounce-Timeline kontrollieren // @req REQ-GJ-77
  });
  afterEach(() => {
    vi.useRealTimers(); // @req REQ-GJ-77
  });

  function storeFromState(seed: VentureState, nowMs: number): VentureStore {
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(seed) }); // @req REQ-GJ-77
    return createVentureStore({ now: () => nowMs, storage, attachWindow: false }); // @req REQ-GJ-77
  }

  it('Rang-Aufstieg emittiert rang:2 GENAU EINMAL; Drain entleert die Queue', () => {
    let seed = workshopState({}); // @req REQ-GJ-77
    for (let i = 1; i <= 3; i += 1) {
      seed = createTask(
        seed,
        { title: `Rang-Booster ${i}`, category: 'Alltag', weight: 'big', checklist: [], routine: false },
        T_TODAY + i, // @req REQ-GJ-77
      );
    }
    const store = storeFromState(seed, T_TODAY + 10); // @req REQ-GJ-77
    expect(store.drainUiEvents()).toEqual([]); // Start: keine Events // @req REQ-GJ-77
    const ids = store.getSnapshot().tasks.map((t) => t.id); // @req REQ-GJ-77
    store.actions.completeTask(ids[0]); // 100 XP < 100? big=100 -> genau Rang 2 // @req REQ-GJ-77
    const keys = store.drainUiEvents(); // @req REQ-GJ-77
    expect(keys).toEqual(['rang:2']); // exakt der eine Key // @req REQ-GJ-77
    expect(store.drainUiEvents()).toEqual([]); // entleert // @req REQ-GJ-77
    store.actions.completeTask(ids[1]); // weiterer Abschluss, kein neuer Rang // @req REQ-GJ-77
    expect(store.drainUiEvents()).toEqual([]); // @req REQ-GJ-77
  });

  it('Kapitelabschluss emittiert kapitel:3; dismissed Keys werden NIE erneut emittiert', () => {
    const seed = workshopState({ parts: 500 }); // @req REQ-GJ-77
    const store = storeFromState(seed, T_TODAY); // @req REQ-GJ-77
    const forged = store.actions.craftModule('kupferspule', 'messingRitzel'); // @req REQ-GJ-77
    expect(forged.forged).toBe(true); // @req REQ-GJ-77
    expect(store.drainUiEvents()).toEqual([]); // geschmiedet allein loest noch nichts // @req REQ-GJ-77
    store.actions.equipModule(0, forged.moduleId!); // Gate voll -> Kapitel 3 // @req REQ-GJ-77
    expect(store.drainUiEvents()).toEqual(['kapitel:3']); // @req REQ-GJ-77
    // Suppression: dismissed-Key bleibt stumm, auch bei erneuter Gelegenheit.
    const silencedSeed = { ...seed, bannerDismissedKeys: ['kapitel:3'] }; // @req REQ-GJ-77
    const silentStore = storeFromState(silencedSeed, T_TODAY); // @req REQ-GJ-77
    const silentForge = silentStore.actions.craftModule('kupferspule', 'messingRitzel'); // @req REQ-GJ-77
    expect(silentForge.forged).toBe(true); // @req REQ-GJ-77
    silentStore.actions.equipModule(0, silentForge.moduleId!); // @req REQ-GJ-77
    expect(silentStore.drainUiEvents()).toEqual([]); // verworfen bleibt verworfen // @req REQ-GJ-77
  });
});
