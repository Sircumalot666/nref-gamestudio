// venturePhase3Research — Abnahme W4 (REQ-GJ-74): Abhaengigkeitsgraph
// (kaufbar erst nach Vorgaenger; 4 verlangt 2 UND 3 in beiden Reihenfolgen),
// freundliche Ablehnung ohne jeden Diff, exakte Kosten (Bauteile via
// Leichtetag halbiert, Sternenstaub rabattfrei voll), Sofortwirksamkeit im
// naechsten deriveBonuses-Aufruf und die Bonus-Energiezellen-Mechanik
// (jede 3. Aufgabe +1 Zelle, monotoner Reload-fester Zaehler, modulo-3).
// // @req REQ-GJ-74

import { describe, expect, it } from 'vitest';
import {
  areResearchDependenciesMet,
  isResearchAvailable,
  purchaseResearch,
} from '../engine/venture/research.ts';
import { deriveBonuses } from '../engine/venture/derived.ts';
import { costWithLightDay } from '../engine/venture/chapters.ts';
import {
  checkSubItem,
  completeTask,
  createTask,
} from '../engine/venture/tasks.ts';
import {
  parseVentureSave,
  serializeVentureState,
} from '../persistence/ventureSave.ts';
import { createFreshVentureState, type VentureState } from '../engine/ventureTypes.ts';
import { T_TODAY } from './ventureTestUtils.ts';

/** Grundzustand mit Forschungs-Vorbefuellung, Bausteilen und Sternenstaub. */
function labState(options: {
  completed?: number[];
  parts?: number;
  stardust?: number;
  lighterDay?: boolean;
}): VentureState {
  const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-74
  const research = { ...base.research }; // @req REQ-GJ-74
  const completed = options.completed ?? []; // @req REQ-GJ-74
  for (const id of completed) research[id] = { unlocked: true }; // @req REQ-GJ-74
  return {
    ...base,
    lighterDay: options.lighterDay ?? false, // @req REQ-GJ-74
    research, // @req REQ-GJ-74
    researchCompleted: [...completed].sort((a, b) => a - b), // @req REQ-GJ-74
    resources: {
      parts: options.parts ?? 0, // @req REQ-GJ-74
      cells: base.resources.cells, // @req REQ-GJ-74
      stardust: options.stardust ?? 0, // @req REQ-GJ-74
    },
  };
}

describe('Forschungs-Dependencies (REQ-GJ-74)', () => {
  it('Knoten 2/3 brauchen Knoten 1; ohne Vorgaenger freundlich abgelehnt, null Diff', () => {
    const poor = labState({ parts: 100_000, stardust: 100_000 }); // @req REQ-GJ-74
    const blocked2 = purchaseResearch(poor, 2); // @req REQ-GJ-74
    expect(blocked2.purchased).toBe(false); // @req REQ-GJ-74
    expect(blocked2.reason).toBe('dependencyMissing'); // @req REQ-GJ-74
    expect(blocked2.state).toBe(poor); // Referenz-Identitaet = null Diff // @req REQ-GJ-74
    const blocked3 = purchaseResearch(poor, 3); // @req REQ-GJ-74
    expect(blocked3.reason).toBe('dependencyMissing'); // @req REQ-GJ-74
    expect(isResearchAvailable(poor, 1)).toBe(true); // 1 wurzelt frei // @req REQ-GJ-74
    expect(isResearchAvailable(poor, 2)).toBe(false); // @req REQ-GJ-74
  });

  it('Knoten 4 verlangt 2 UND 3 — beide Reihenfolgen fuehren zur Freigabe', () => {
    const onlyTwo = labState({ completed: [1, 2], parts: 100_000, stardust: 100_000 }); // @req REQ-GJ-74
    expect(areResearchDependenciesMet(onlyTwo, 4)).toBe(false); // 3 fehlt // @req REQ-GJ-74
    const onlyThree = labState({ completed: [1, 3], parts: 100_000, stardust: 100_000 }); // @req REQ-GJ-74
    expect(areResearchDependenciesMet(onlyThree, 4)).toBe(false); // 2 fehlt // @req REQ-GJ-74
    const twoThenThree = purchaseResearch(onlyTwo, 3); // @req REQ-GJ-74
    expect(twoThenThree.purchased).toBe(true); // 2-dann-3 // @req REQ-GJ-74
    expect(areResearchDependenciesMet(twoThenThree.state, 4)).toBe(true); // @req REQ-GJ-74
    const threeThenTwo = purchaseResearch(onlyThree, 2); // @req REQ-GJ-74
    expect(threeThenTwo.purchased).toBe(true); // 3-dann-2 // @req REQ-GJ-74
    expect(areResearchDependenciesMet(threeThenTwo.state, 4)).toBe(true); // @req REQ-GJ-74
  });

  it('Kette 5 <- 4 <- (2 UND 3) und 6 <- 5; bereits abgeschlossene Knoten sind fertig', () => {
    const chain = labState({ completed: [1, 2, 3, 4], parts: 100_000, stardust: 100_000 }); // @req REQ-GJ-74
    expect(isResearchAvailable(chain, 5)).toBe(true); // @req REQ-GJ-74
    expect(isResearchAvailable(chain, 6)).toBe(false); // 5 fehlt noch // @req REQ-GJ-74
    const fifth = purchaseResearch(chain, 5); // @req REQ-GJ-74
    expect(fifth.purchased).toBe(true); // @req REQ-GJ-74
    const retry = purchaseResearch(fifth.state, 5); // @req REQ-GJ-74
    expect(retry.reason).toBe('alreadyCompleted'); // @req REQ-GJ-74
    expect(retry.state).toBe(fifth.state); // null Diff // @req REQ-GJ-74
    const sixth = purchaseResearch(fifth.state, 6); // @req REQ-GJ-74
    expect(sixth.purchased).toBe(true); // @req REQ-GJ-74
    expect(sixth.state.researchCompleted).toEqual([1, 2, 3, 4, 5, 6]); // aufsteigend // @req REQ-GJ-74
  });
});

describe('Forschungs-Kosten (REQ-GJ-74)', () => {
  it('Voller Tag: exakt reservierte Werte (n1: 100 Bauteile, 15 Sternenstaub)', () => {
    const state = labState({ parts: 1000, stardust: 100 }); // @req REQ-GJ-74
    const out = purchaseResearch(state, 1); // @req REQ-GJ-74
    expect(out.purchased).toBe(true); // @req REQ-GJ-74
    expect(out.paidParts).toBe(100); // @req REQ-GJ-74
    expect(out.paidStardust).toBe(15); // @req REQ-GJ-74
    expect(out.state.resources.parts).toBe(900); // @req REQ-GJ-74
    expect(out.state.resources.stardust).toBe(85); // @req REQ-GJ-74
  });

  it('Leichter Tag: Bauteile exakt max(1, floor(x · 0,5)); Sternenstaub RABATTFREI voll', () => {
    const state = labState({ parts: 1000, stardust: 100, lighterDay: true }); // @req REQ-GJ-74
    const out = purchaseResearch(state, 1); // @req REQ-GJ-74
    expect(out.paidParts).toBe(50); // floor(100 · 0,5) // @req REQ-GJ-74
    expect(out.paidStardust).toBe(15); // ungeschmaelert — keine Mischkalkulation // @req REQ-GJ-74
    expect(out.state.resources.stardust).toBe(85); // @req REQ-GJ-74
    expect(costWithLightDay(1, true)).toBe(1); // Minimum-1-Boden der Formel // @req REQ-GJ-74
  });

  it('zu wenig Bauteile ODER Sternenstaub: null Diff, typisierte Gruende', () => {
    const poorParts = labState({ parts: 99, stardust: 100 }); // @req REQ-GJ-74
    const deniedParts = purchaseResearch(poorParts, 1); // @req REQ-GJ-74
    expect(deniedParts.reason).toBe('missingParts'); // @req REQ-GJ-74
    expect(deniedParts.state).toBe(poorParts); // @req REQ-GJ-74
    const poorDust = labState({ parts: 1000, stardust: 14 }); // @req REQ-GJ-74
    const deniedDust = purchaseResearch(poorDust, 1); // @req REQ-GJ-74
    expect(deniedDust.reason).toBe('missingStardust'); // @req REQ-GJ-74
    expect(deniedDust.state.resources.parts).toBe(1000); // nichts angelikaufert // @req REQ-GJ-74
  });
});

describe('Sofortwirksamkeit im naechsten derived-Aufruf (REQ-GJ-74)', () => {
  it('n1 Generator, n2 Flugzeit, n4 Cap, n5 Slots, n6 Sternenstaub — ohne Tick-Wartezeit', () => {
    const before = deriveBonuses(labState({})); // @req REQ-GJ-74
    expect(before.generatorOutputFactor).toBeCloseTo(1, 12); // @req REQ-GJ-74
    expect(before.flightTimeFactor).toBeCloseTo(1, 12); // @req REQ-GJ-74
    expect(before.offlineCapHours).toBe(12); // @req REQ-GJ-74
    expect(before.stardustFactor).toBeCloseTo(1, 12); // @req REQ-GJ-74

    const afterN1 = deriveBonuses(purchaseResearch(labState({ parts: 1000, stardust: 100 }), 1).state); // @req REQ-GJ-74
    expect(afterN1.generatorOutputFactor).toBeCloseTo(1.1, 12); // +10 % // @req REQ-GJ-74
    const afterN2 = deriveBonuses(labState({ completed: [2] })); // @req REQ-GJ-74
    expect(afterN2.flightTimeFactor).toBeCloseTo(0.9, 12); // -10 % // @req REQ-GJ-74
    const afterN4 = deriveBonuses(labState({ completed: [4] })); // @req REQ-GJ-74
    expect(afterN4.offlineCapHours).toBe(14); // +2 h // @req REQ-GJ-74
    const afterN6 = deriveBonuses(labState({ completed: [6] })); // @req REQ-GJ-74
    expect(afterN6.stardustFactor).toBeCloseTo(1.1, 12); // +10 % // @req REQ-GJ-74
  });

  it('n5 Meister-Schmiede hebt den Slot-Beschleuniger sofort (Cap 4 bleibt hart)', () => {
    const state = labState({ completed: [1, 2, 3, 4], parts: 10_000, stardust: 1000 }); // Voraussetzung fuer 5 // @req REQ-GJ-74
    const before = deriveBonuses(state).moduleSlots; // Werkbank 0 -> Basisschiene 1 // @req REQ-GJ-74
    expect(before).toBeGreaterThanOrEqual(1); // @req REQ-GJ-74
    const bought = purchaseResearch(state, 5); // @req REQ-GJ-74
    expect(bought.purchased).toBe(true); // @req REQ-GJ-74
    expect(deriveBonuses(bought.state).moduleSlots).toBe(Math.min(4, before + 1)); // @req REQ-GJ-74
  });
});

describe('Bonus-Energiezellen-Zyklus: jede 3. Aufgabe +1 (REQ-GJ-74)', () => {
  function plannerWithSixTasks(state: VentureState): { ids: string[]; state: VentureState } {
    let next = state; // @req REQ-GJ-74
    const ids: string[] = []; // @req REQ-GJ-74
    for (let i = 1; i <= 6; i += 1) {
      next = createTask(
        next,
        { title: `Aufgabe ${i}`, category: 'Alltag', weight: 'standard', checklist: [], routine: false },
        T_TODAY + i, // @req REQ-GJ-74
      );
      ids.push(next.tasks[next.tasks.length - 1].id); // @req REQ-GJ-74
    }
    return { ids, state: next }; // @req REQ-GJ-74
  }

  it('Abschluesse 1/2 zahlen nichts, Abschluss 3 zahlt exakt +1; 6. zahlt erneut (modulo)', () => {
    const planned = plannerWithSixTasks(labState({})); // @req REQ-GJ-74
    let cursor = planned.state; // @req REQ-GJ-74
    const payouts: number[] = []; // @req REQ-GJ-74
    for (let i = 0; i < 6; i += 1) {
      const booking = completeTask(cursor, planned.ids[i], T_TODAY + 100 + i); // @req REQ-GJ-74
      payouts.push(booking.cycleBonusCell); // @req REQ-GJ-74
      cursor = booking.state; // @req REQ-GJ-74
    }
    expect(payouts).toEqual([0, 0, 1, 0, 0, 1]); // modulo-3-Rhythmus // @req REQ-GJ-74
    expect(cursor.taskCellCycleCount).toBe(6); // monoton, nie rueckgesetzt // @req REQ-GJ-74
    expect(cursor.resources.cells).toBe(3 + 6 * 2 + 2); // Basis + Kernzellen + 2 Bonuszellen // @req REQ-GJ-74
  });

  it('Unterpunkt-Haken verschieben den Zyklus NICHT (kein Aufgaben-Abschluss)', () => {
    let state = createTask(
      labState({}),
      {
        title: 'Mit Checkliste',
        category: 'Arbeit',
        weight: 'standard',
        checklist: ['Schritt A'],
        routine: false,
      },
      T_TODAY,
    ); // @req REQ-GJ-74
    const taskId = state.tasks[state.tasks.length - 1].id; // @req REQ-GJ-74
    const itemId = state.tasks[state.tasks.length - 1].checklist[0].id; // @req REQ-GJ-74
    const checked = checkSubItem(state, taskId, itemId); // @req REQ-GJ-74
    expect(checked.cycleBonusCell).toBe(0); // @req REQ-GJ-74
    expect(checked.state.taskCellCycleCount).toBe(0); // Zaehler unberuehrt // @req REQ-GJ-74
  });

  it('Zaehler ueberlebt den Reload (Stand 2 gespeichert + 1 Abschluss = Zahlung)', () => {
    const planned = plannerWithSixTasks(labState({})); // @req REQ-GJ-74
    const first = completeTask(planned.state, planned.ids[0], T_TODAY + 100); // @req REQ-GJ-74
    const second = completeTask(first.state, planned.ids[1], T_TODAY + 101); // @req REQ-GJ-74
    expect(second.state.taskCellCycleCount).toBe(2); // @req REQ-GJ-74
    // Reload: Serialize -> Parse (symmetrischer v4-Roundtrip)
    const revived = parseVentureSave(serializeVentureState(second.state)); // @req REQ-GJ-74
    expect(revived).not.toBeNull(); // @req REQ-GJ-74
    expect(revived?.taskCellCycleCount).toBe(2); // Reload-fest // @req REQ-GJ-74
    const third = completeTask(revived!, planned.ids[2], T_TODAY + 102); // @req REQ-GJ-74
    expect(third.cycleBonusCell).toBe(1); // 2 gespeichert + 1 Abschluss = Zahlung // @req REQ-GJ-74
    expect(third.state.taskCellCycleCount).toBe(3); // @req REQ-GJ-74
  });
});
