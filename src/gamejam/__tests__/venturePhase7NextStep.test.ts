// venturePhase7NextStep — Abnahme der "Naechster Schritt"-Leiter (Phase 7,
// Mikro-Ticket W1): die Sieben-Stufen-Prioritaet REQ-GJ-115 mit Dominanz-
// beweis (hoehere Stufe anwesend => niedrigere ignoriert), ganzzahlige
// Restminuten der laufenden Fenster (Math.ceil, immer > 0), altReadyCount
// inklusive Cap und Jungfraeulich-Fallback. Fixture-Stil der Nachbar-
// Engine-Tests (tempo/construction). // @req REQ-GJ-115

import { describe, expect, it } from 'vitest';
import {
  NEXT_STEP_ALT_READY_CAP,
  computeNextWorkshopStep,
  wholeRemainingMinutes,
} from '../engine/venture/nextStep.ts';
import { freshState, ISO_TODAY, T_TODAY } from './ventureTestUtils.ts';
import type { MaterialId, VentureState } from '../engine/ventureTypes.ts';

const MINUTE_MS = 60_000; // @req REQ-GJ-115

/** Brieftasche setzen (parts + optional stardust). */
function withWallet(state: VentureState, parts: number, stardust = 0): VentureState {
  return { ...state, resources: { ...state.resources, parts, stardust } }; // @req REQ-GJ-115
}

/** Bauposten-Seeds (manuell, wie im Construction-Nachbartest). */
function withPending(
  state: VentureState,
  refId: string,
  targetLevel: number,
  readyAtDate: string = ISO_TODAY,
): VentureState {
  return {
    ...state,
    pendingConstruction: {
      kind: 'station', // @req REQ-GJ-105
      refId, // @req REQ-GJ-115
      targetLevel, // @req REQ-GJ-115
      bookedAtDayKey: ISO_TODAY, // @req REQ-GJ-115
      readyAtDate, // @req REQ-GJ-115
    },
  };
}

/** Expeditions-Pad-Seeds: Kiste auf der Rampe. */
function withCrateReady(state: VentureState): VentureState {
  return {
    ...state,
    expedition: {
      ...state.expedition,
      status: 'crateReady', // @req REQ-GJ-65
      sectorId: 's1', // @req REQ-GJ-115
      launchedAtMs: T_TODAY - MINUTE_MS, // @req REQ-GJ-115
      etaMs: T_TODAY - 1, // @req REQ-GJ-115 — längst gelandet
    },
  };
}

/** Expeditions-Pad-Seeds: Drohne unterwegs mit ETA-Offset in Minuten. */
function withExpeditionAway(state: VentureState, etaOffsetMin: number, extraMs = 0): VentureState {
  return {
    ...state,
    expedition: {
      ...state.expedition,
      status: 'away', // @req REQ-GJ-65
      sectorId: 's1', // @req REQ-GJ-115
      launchedAtMs: T_TODAY, // @req REQ-GJ-115
      etaMs: T_TODAY + etaOffsetMin * MINUTE_MS + extraMs, // @req REQ-GJ-115
    },
  };
}

/** Mission-Run-Seeds: Start am T_TODAY, Planung in Minuten. */
function withRun(state: VentureState, plannedMinutes: number): VentureState {
  return {
    ...state,
    activeRun: { taskId: 'mis', startedAtMs: T_TODAY, plannedMinutes }, // @req REQ-GJ-103
  };
}

/** Werkbank-Stufe setzen (Schmiede-Tier-Freischaltung). */
function withWorkbench(state: VentureState, level: number): VentureState {
  return { ...state, stations: { ...state.stations, workbench: { level } } }; // @req REQ-GJ-115
}

/** Materiallager setzen (partielle Overrides). */
function withInventory(state: VentureState, entries: Partial<Record<MaterialId, number>>): VentureState {
  return { ...state, inventory: { ...state.inventory, ...entries } }; // @req REQ-GJ-115
}

/** Schmiede-Bereitschaft: Basisrezept (Tier 1) voll bezahlbar. */
function forgeReadyState(state: VentureState): VentureState {
  return withInventory(
    withWallet(withWorkbench(state, 1), 60),
    { kupferspule: 1, messingRitzel: 1 }, // @req REQ-GJ-115 — Rezept kupferRegler
  );
}

/** Forschungsangebot: Knoten 1 wurzelt frei, Wallet reicht (wie HeaderHub). */
function researchOpenState(state: VentureState): VentureState {
  return withWallet(state, 100, 15); // @req REQ-GJ-115 — node1 kostet 100/15
}

/** Puffer/Leicht-Ruhe: Ladungen plus heutiger Leicht-Tag. */
function withBuffer(state: VentureState, charges: number): VentureState {
  return {
    ...state,
    bufferCharges: charges, // @req REQ-GJ-85
    dayConfigs: { [ISO_TODAY]: { mode: 'leicht' } }, // @req REQ-GJ-115
  };
}

describe('wholeRemainingMinutes: ganzzahlig, ceil, immer > 0 (REQ-GJ-115)', () => {
  it('299999 ms Rest: ceil ergibt 5 ganze Minuten', () => {
    expect(wholeRemainingMinutes(T_TODAY + 299_999, T_TODAY)).toBe(5); // @req REQ-GJ-115
  });

  it('Genaues Ende und Ueberlauf clippen friedlich auf 1 (nie <= 0)', () => {
    expect(wholeRemainingMinutes(T_TODAY, T_TODAY)).toBe(1); // @req REQ-GJ-115
    expect(wholeRemainingMinutes(T_TODAY - 3_600_000, T_TODAY)).toBe(1); // @req REQ-GJ-115
  });

  it('Millisekunden-Rest rundet hoch, volle Minute bleibt 1', () => {
    expect(wholeRemainingMinutes(T_TODAY + 1, T_TODAY)).toBe(1); // @req REQ-GJ-115
    expect(wholeRemainingMinutes(T_TODAY + MINUTE_MS, T_TODAY)).toBe(1); // @req REQ-GJ-115
    expect(wholeRemainingMinutes(T_TODAY + MINUTE_MS + 1, T_TODAY)).toBe(2); // @req REQ-GJ-115
  });
});

describe('Stufe 1 stations-claim: fertiger Ausbau dominiert alles (REQ-GJ-115)', () => {
  it('Claim gewinnt gegen Kiste, Schmiede, Forschung UND Puffer — Alt-Cap 2 greift', () => {
    let state = freshState(T_TODAY);
    state = withBuffer(withPending(state, 'generator', 2), 1); // Stufe 1 Trigger + Puffer-Spur
    state = withCrateReady(state); // Stufe 2 anwesend
    state = forgeReadyState(state); // Stufe 4 anwesend
    state = researchOpenState(state); // Stufe 6 anwesend
    const step = computeNextWorkshopStep(state, T_TODAY);
    expect(step.stepId).toBe('ns-stations-claim'); // @req REQ-GJ-115 — Dominanz
    expect(step.kind).toBe('action'); // @req REQ-GJ-115
    expect(step.targetKind).toBe('stations-claim'); // @req REQ-GJ-115
    expect(step.altReadyCount).toBe(NEXT_STEP_ALT_READY_CAP); // 3 Alternativen => Cap 2 // @req REQ-GJ-115
  });

  it('Genau eine Alternative: altReadyCount 1', () => {
    const step = computeNextWorkshopStep(
      researchOpenState(withPending(freshState(T_TODAY), 'generator', 2)),
      T_TODAY,
    );
    expect(step.stepId).toBe('ns-stations-claim'); // @req REQ-GJ-115
    expect(step.altReadyCount).toBe(1); // @req REQ-GJ-115
  });

  it('Ohne Nebenbereitschaft: altReadyCount 0', () => {
    const step = computeNextWorkshopStep(withPending(freshState(T_TODAY), 'generator', 2), T_TODAY);
    expect(step.altReadyCount).toBe(0); // @req REQ-GJ-115
  });
});

describe('Stufe 2 crate: Kiste dominiert Schmiede/Forschung (REQ-GJ-115)', () => {
  it('Kiste gewinnt, zwei niedrigere Bereitschaften bleiben Alternativen (Cap)', () => {
    let state = withCrateReady(freshState(T_TODAY));
    state = forgeReadyState(state); // Stufe 4 niedriger
    state = researchOpenState(state); // Stufe 6 niedriger
    const step = computeNextWorkshopStep(state, T_TODAY);
    expect(step.stepId).toBe('ns-crate'); // @req REQ-GJ-115 — Dominanz
    expect(step.label).toBe('Kiste bereit'); // @req REQ-GJ-115 — HeaderHub-Wortlaut
    expect(step.altReadyCount).toBe(2); // @req REQ-GJ-115
  });

  it('Kiste allein: altReadyCount 0 — der Fallback geht nie als Alternative ein', () => {
    const step = computeNextWorkshopStep(withCrateReady(freshState(T_TODAY)), T_TODAY);
    expect(step.stepId).toBe('ns-crate'); // @req REQ-GJ-115
    expect(step.altReadyCount).toBe(0); // @req REQ-GJ-115
  });
});

describe('Stufe 3 mission-bar: laufender Run, ganzzahlige Restminuten (REQ-GJ-115)', () => {
  it('25:01 von 30 Minuten: Rest ceil = 5, Forschung/Puffer niedriger ignoriert', () => {
    let state = withRun(freshState(T_TODAY), 30);
    state = researchOpenState(state); // Stufe 6 niedriger
    state = withBuffer(state, 1); // Fallback-Spur niedriger
    const step = computeNextWorkshopStep(state, T_TODAY + 25 * MINUTE_MS + 1);
    expect(step.stepId).toBe('ns-mission-bar'); // @req REQ-GJ-115 — Dominanz
    expect(step.kind).toBe('running'); // @req REQ-GJ-115
    expect(step.targetKind).toBe('mission-bar'); // @req REQ-GJ-115
    expect(step.label).toBe('Mission läuft · 5 min'); // @req REQ-GJ-115 — ganzzahlig
    expect(step.altReadyCount).toBe(1); // @req REQ-GJ-115 — nur Forschung zaehlt
  });

  it('Ueberlaufener Run zeigt friedlich 1 Minute — Restminuten bleiben > 0', () => {
    const step = computeNextWorkshopStep(withRun(freshState(T_TODAY), 30), T_TODAY + 31 * MINUTE_MS);
    expect(step.kind).toBe('running'); // @req REQ-GJ-115
    expect(step.label).toBe('Mission läuft · 1 min'); // @req REQ-GJ-115
    expect(step.altReadyCount).toBe(0); // @req REQ-GJ-115
  });
});

describe('Stufe 4 forge: bezahlbares Rezept dominiert laufende Expedition (REQ-GJ-115)', () => {
  it('Schmiede gewinnt gegen fliegende Drohne UND Ausbau — laufende Stufe 5 zaehlt NICHT als Alt', () => {
    let state = forgeReadyState(freshState(T_TODAY));
    state = withExpeditionAway(state, 10); // Stufe 5 niedriger, running
    const step = computeNextWorkshopStep(state, T_TODAY);
    expect(step.stepId).toBe('ns-forge'); // @req REQ-GJ-115 — Dominanz
    expect(step.targetKind).toBe('forge'); // @req REQ-GJ-115
    expect(step.altReadyCount).toBe(1); // @req REQ-GJ-115 — nur Ausbau (Stufe 6), Expedition ausgeklammert
  });

  it('Verschlossene Werkbank (Stufe 0) meldet keine Schmiede', () => {
    const state = withWallet(withInventory(freshState(T_TODAY), { kupferspule: 5 }), 500);
    const step = computeNextWorkshopStep(state, T_TODAY);
    expect(step.stepId).not.toBe('ns-forge'); // @req REQ-GJ-115 — kein Tier freigeschaltet
  });
});

describe('Stufe 5 expeditions: Drohne unterwegs mit ceil-Restminuten (REQ-GJ-115)', () => {
  it('ETA +10 min 500 ms: Rest ceil = 11, niedrigere Forschung ignoriert', () => {
    let state = withExpeditionAway(freshState(T_TODAY), 10, 500);
    state = researchOpenState(state); // Stufe 6 niedriger
    const step = computeNextWorkshopStep(state, T_TODAY);
    expect(step.stepId).toBe('ns-expeditions'); // @req REQ-GJ-115 — Dominanz
    expect(step.kind).toBe('running'); // @req REQ-GJ-115
    expect(step.targetKind).toBe('expeditions'); // @req REQ-GJ-115
    expect(step.label).toBe('Expedition unterwegs · 11 min'); // @req REQ-GJ-115 — ganzzahlig > 0
    expect(step.altReadyCount).toBe(1); // @req REQ-GJ-115 — running schliesst selbst aus
  });
});

describe('Stufe 6 upgrade-or-research: Forschung ODER Ausbau, Fallback gedämpft (REQ-GJ-115)', () => {
  it('Offene Forschung gewinnt das Label, Puffer bleibt ungespielter Fallback', () => {
    let state = researchOpenState(freshState(T_TODAY));
    state = withBuffer(state, 1); // Stufe 7 niedriger
    const step = computeNextWorkshopStep(state, T_TODAY);
    expect(step.stepId).toBe('ns-upgrade-or-research'); // @req REQ-GJ-115 — Dominanz
    expect(step.targetKind).toBe('upgrade-or-research'); // @req REQ-GJ-115
    expect(step.label).toBe('Forschung offen'); // @req REQ-GJ-115 — HeaderHub-Wortlaut
    expect(step.altReadyCount).toBe(0); // @req REQ-GJ-115
  });

  it('Ohne Forschungsbudget, aber mit Bauteilen: Ausbau-Label', () => {
    const state = withWallet(freshState(T_TODAY), 100, 0); // stardust 0 => Forschung zu
    const step = computeNextWorkshopStep(state, T_TODAY);
    expect(step.stepId).toBe('ns-upgrade-or-research'); // @req REQ-GJ-115
    expect(step.label).toBe('Ausbau möglich'); // @req REQ-GJ-115 — Generator 0->1 kostet 60
    expect(step.altReadyCount).toBe(0); // @req REQ-GJ-115
  });
});

describe('Stufe 7 cockpit-quest: jungfraeulicher Fallback ohne Alternativen (REQ-GJ-115)', () => {
  it('Frischer Zustand fällt auf die ruhige Cockpit-Quest, altReadyCount 0', () => {
    const step = computeNextWorkshopStep(freshState(T_TODAY), T_TODAY);
    expect(step.stepId).toBe('ns-cockpit-quest'); // @req REQ-GJ-115
    expect(step.kind).toBe('action'); // @req REQ-GJ-115
    expect(step.targetKind).toBe('cockpit-quest'); // @req REQ-GJ-115
    expect(step.label).toBe('Cockpit-Quest'); // @req REQ-GJ-115
    expect(step.altReadyCount).toBe(0); // @req REQ-GJ-115
  });

  it('Leicht/Ruhe-Tag mit Ladung faerbt den Fallback-Label, zaehlt aber nie als Alt', () => {
    const step = computeNextWorkshopStep(withBuffer(freshState(T_TODAY), 1), T_TODAY);
    expect(step.stepId).toBe('ns-cockpit-quest'); // @req REQ-GJ-115
    expect(step.label).toBe('Puffer-Zelle einlösen'); // @req REQ-GJ-115 — Puffer/Leicht-Ruhe-Spiegel
    expect(step.altReadyCount).toBe(0); // @req REQ-GJ-115 — Fallback nie als Alt
  });
});
