// @req REQ-BEL-05
// @req REQ-ERF-04
//
// Vitest-Unit-Tests fuer den passiven Basis-Ertrag (Sprint 8) und die neuen
// full-Modus-Aktionen (Eigene Schritte, Debris-Verwertung).
// Kern-Schutzregeln aus specs/sprint-8-game-reboot-core.md:
//  - additiv, ohne Verfall, mit fairer Kappe (Monotonie-Nachweis)
//  - kein rueckwirkender Inflations-Sprung (lazy-Init)
//  - Settlement beim Upgrade mit der ALTEN Rate (nichts geht verloren)

import { describe, it, expect } from 'vitest';
import {
  getPassiveYieldPerMinute,
  getModuleYieldPerMinute,
  getBaseYieldMaxStore,
  settleBaseYield,
  type ObservatoryLevels,
} from './observatoryEngine';
import {
  createInitialState,
  upgradeObservatoryModule,
  collectBaseYield,
  getBaseYieldView,
  addStepToActiveGoal,
  salvageBrainDumpEntry,
  getOrbitDebris,
  captureBrainDump,
  setActiveMainGoal,
  getActiveMainGoal,
  getVisibleStep,
  createTaskEngine,
  persistState,
  loadState,
  type TaskEngineState,
} from './taskEngine';
import {
  BASE_YIELD_PER_MINUTE_PER_LEVEL,
  BASE_YIELD_MAX_STORE_MINUTES,
  DEBRIS_SALVAGE_BONUS,
} from '../config/designParameters';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

const MIN = 60_000;
const T0 = 1_700_000_000_000;

function levels(partial: Partial<ObservatoryLevels>): ObservatoryLevels {
  return { telescope: 0, astrolabe: 0, relay: 0, biosphere: 0, ...partial };
}

function funded(partial: Partial<ObservatoryLevels>, points = 500): TaskEngineState {
  return {
    ...createInitialState('full'),
    points,
    observatoryLevels: levels(partial),
  };
}

// ---------------------------------------------------------------------------
// AK-YIELD-01 — deterministische Rate-Formel
// ---------------------------------------------------------------------------
describe('REQ-BEL-05 passive yield rate', () => {
  it('berechnet rate = perLevel * Summe aller Stufen', () => {
    expect(getPassiveYieldPerMinute(levels({}))).toBe(0);
    expect(getPassiveYieldPerMinute(levels({ telescope: 3 }))).toBe(
      3 * BASE_YIELD_PER_MINUTE_PER_LEVEL,
    );
    expect(getPassiveYieldPerMinute(levels({ telescope: 1, astrolabe: 2, relay: 3, biosphere: 1 }))).toBe(
      7 * BASE_YIELD_PER_MINUTE_PER_LEVEL,
    );
  });

  it('exponiert den transparenten Beitrag einer einzelnen Stufe', () => {
    expect(getModuleYieldPerMinute(1)).toBe(BASE_YIELD_PER_MINUTE_PER_LEVEL);
    expect(getModuleYieldPerMinute(0)).toBe(0);
  });

  it('koppelt die faire Speicher-Kappe an rate * maxStoreMinutes', () => {
    const rate = getPassiveYieldPerMinute(levels({ telescope: 2 }));
    expect(getBaseYieldMaxStore(rate)).toBe(rate * BASE_YIELD_MAX_STORE_MINUTES);
    expect(getBaseYieldMaxStore(0)).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// AK-YIELD-02/03/04 — Settlement: linear, monoton, gedeckelt, lazy-Init
// ---------------------------------------------------------------------------
describe('REQ-BEL-05 settlement', () => {
  it('rechnet bei lastTickAt=0 NICHT rueckwirkend an (kein Inflations-Sprung)', () => {
    const settled = settleBaseYield(0, 1.5, 0, T0 + 365 * 24 * 60 * MIN);
    expect(settled.accrued).toBe(0);
    expect(settled.elapsedMinutes).toBe(0);
    expect(settled.lastTickAt).toBe(T0 + 365 * 24 * 60 * MIN);
  });

  it('waechst linear mit der Echtzeit-Differenz', () => {
    const settled = settleBaseYield(0, 0.5, T0, T0 + 120 * MIN);
    expect(settled.accrued).toBeCloseTo(60, 8);
  });

  it('stoppt an der Kappe und verfaellt NIE (Monotonie-Nachweis)', () => {
    const rate = 0.5;
    const capped = settleBaseYield(0, rate, T0, T0 + 10_000 * MIN);
    expect(capped.accrued).toBe(getBaseYieldMaxStore(rate));
    const later = settleBaseYield(capped.accrued, rate, capped.lastTickAt, capped.lastTickAt + 5000 * MIN);
    expect(later.accrued).toBe(capped.accrued);
  });

  it('ist monoton nicht-fallend, auch bei Operatoren-Parameterwechsel', () => {
    const highStore = settleBaseYield(0, 5, T0, T0 + 300 * MIN);
    // Rate faellt nur im Gedankenexperiment; das Settlement nimmt nichts weg.
    const shrunk = settleBaseYield(highStore.accrued, 0.1, highStore.lastTickAt, highStore.lastTickAt + MIN);
    expect(shrunk.accrued).toBeGreaterThanOrEqual(highStore.accrued);
  });

  it('ignoriert negative Zeitdifferenzen defensiv', () => {
    const settled = settleBaseYield(12, 1, T0, T0 - 60 * MIN);
    expect(settled.accrued).toBe(12);
    expect(settled.elapsedMinutes).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// AK-YIELD-05 — Sammeln: exakte additive Gutschrift
// ---------------------------------------------------------------------------
describe('REQ-BEL-05 collect', () => {
  it('schreibt den exakten Betrag gut und resettet den Speicher', () => {
    let state = funded({ telescope: 1 }, 100); // rate 0.5/min
    state = { ...state, baseYieldLastTickAt: T0 };
    const { state: collected, granted } = collectBaseYield(state, T0 + 20 * MIN);
    expect(granted).toBeCloseTo(10, 8);
    expect(collected.points).toBeCloseTo(110, 8);
    expect(collected.baseYieldAccrued).toBe(0);
    expect(collected.baseYieldLastTickAt).toBe(T0 + 20 * MIN);
    expect(
      collected.chronicle.some((e) => e.kind === 'base_yield_collected'),
    ).toBe(true);
  });

  it('ist bei Rate 0 ein harmloser No-Op ohne Chronik-Spam', () => {
    const state = funded({}, 100);
    const { state: collected, granted } = collectBaseYield(state, T0);
    expect(granted).toBe(0);
    expect(collected.points).toBe(100);
    expect(collected.chronicle.some((e) => e.kind === 'base_yield_collected')).toBe(false);
  });

  it('liefert der UI eine identische, nebenwirkungsfreie Projektion', () => {
    let state = funded({ telescope: 2 }, 100); // rate 1.0/min
    state = { ...state, baseYieldAccrued: 5, baseYieldLastTickAt: T0 };
    const view = getBaseYieldView(state, T0 + 10 * MIN);
    expect(view.ratePerMinute).toBeCloseTo(1, 8);
    expect(view.accrued).toBeCloseTo(15, 8);
    expect(view.maxStore).toBeCloseTo(BASE_YIELD_MAX_STORE_MINUTES, 8);
    expect(view.fillFraction).toBeCloseTo(
      15 / (view.ratePerMinute * BASE_YIELD_MAX_STORE_MINUTES),
      8,
    );
    // Projektion veraendert den Zustand nicht.
    expect(state.baseYieldAccrued).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// AK-YIELD-06 — Upgrade settle-t mit der ALTEN Rate (nichts geht verloren)
// ---------------------------------------------------------------------------
describe('REQ-BEL-05 upgrade settlement', () => {
  it('rechnet angelaufenen Rest zur alten Rate an und laeuft dann schneller weiter', () => {
    let state = funded({ telescope: 1 }, 500); // alte rate 0.5/min
    state = { ...state, baseYieldAccrued: 10, baseYieldLastTickAt: T0 };

    // Upgrade nach 20 Minuten: Rest = 10 + 0.5*20 = 20; neue Rate 1.0/min.
    const upgraded = upgradeObservatoryModule(state, 'telescope', T0 + 20 * MIN);
    expect(upgraded.observatoryLevels.telescope).toBe(2);
    expect(upgraded.baseYieldAccrued).toBeCloseTo(20, 8);
    expect(upgraded.baseYieldLastTickAt).toBe(T0 + 20 * MIN);

    // Weitere 10 Minuten mit NEUER Rate: 20 + 1.0*10 = 30.
    const view = getBaseYieldView(upgraded, T0 + 30 * MIN);
    expect(view.accrued).toBeCloseTo(30, 8);
  });

  it('veraendert bei Upgrade-Ablehnung auch den Ertrag nicht', () => {
    const state = funded({ telescope: 0 }, 1); // zu wenig Energie
    const rejected = upgradeObservatoryModule(state, 'telescope', T0);
    expect(rejected).toBe(state);
  });
});

// ---------------------------------------------------------------------------
// AK-YIELD-07 — Persistenz & No-Decay ueber Reload
// ---------------------------------------------------------------------------
describe('REQ-BEL-05 persistence', () => {
  it('ueberlebt Speichern/Neuladen inklusive angelaufenem Ertrag', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'nref.task-engine.v1',
      JSON.stringify({ ...createInitialState('full'), points: 500 }),
    );
    const engine = createTaskEngine('full', { storage, now: () => T0 });
    engine.upgradeModule('telescope');
    engine.collectBaseYield(); // lastTickAt = T0, accrued 0

    // Nach 60 Minuten (Rate 0.5): accrued 30, gesammelt = 30.
    const later = createTaskEngine('full', { storage, now: () => T0 + 60 * MIN });
    expect(later.collectBaseYield()).toBeCloseTo(30, 8);
    expect(later.getState().points).toBeCloseTo(500 - 40 + 30, 6);

    // No-Decay: Reload nach "Jahren" — Stufen unveraendert, accrued hoechstens Kappe.
    persistState(later.getState(), storage);
    const farFuture = loadState('full', storage);
    expect(farFuture.observatoryLevels.telescope).toBe(1);
    const capped = settleBaseYield(
      farFuture.baseYieldAccrued,
      getPassiveYieldPerMinute(farFuture.observatoryLevels),
      farFuture.baseYieldLastTickAt,
      T0 + 3650 * 24 * 60 * MIN,
    );
    expect(capped.accrued).toBe(getBaseYieldMaxStore(0.5));
  });
});

// ---------------------------------------------------------------------------
// REQ-ZIEL-01 (full) — eigene Schritte direkt anlegen
// ---------------------------------------------------------------------------
describe('addStepToActiveGoal', () => {
  it('haengt einen offenen Schritt an die aktive Route an', () => {
    let state = createInitialState('full');
    state = setActiveMainGoal(state, 'Mission Tau', ['Erster Schritt']);
    state = addStepToActiveGoal(state, '  Eigener Schritt  ');
    const goal = getActiveMainGoal(state)!;
    expect(goal.steps.map((s) => s.title)).toEqual(['Erster Schritt', 'Eigener Schritt']);
    expect(goal.completed).toBe(false);
    expect(getVisibleStep(state)!.title).toBe('Erster Schritt');
  });

  it('macht den neuen Schritt aktiv, wenn alle bisherigen abgeschlossen sind', () => {
    let state = createInitialState('full');
    state = setActiveMainGoal(state, 'Mission Tau', ['Erster Schritt']);
    const goal = getActiveMainGoal(state)!;
    const firstId = goal.steps[0].id;
    let stepped: TaskEngineState = {
      ...state,
      mainGoals: state.mainGoals.map((g) => ({
        ...g,
        steps: g.steps.map((s) => (s.id === firstId ? { ...s, completed: true } : s)),
        activeStepId: null,
        completed: true,
      })),
    };
    stepped = addStepToActiveGoal(stepped, 'Frischer Schritt');
    expect(getVisibleStep(stepped)!.title).toBe('Frischer Schritt');
  });

  it('wirkt ohne aktive Route und bei leerem Titel nicht', () => {
    const empty = createInitialState('full');
    expect(addStepToActiveGoal(empty, '   ')).toBe(empty);
    const withGoal = setActiveMainGoal(empty, 'Mission Tau', ['Schritt']);
    expect(addStepToActiveGoal(withGoal, '  ')).toBe(withGoal);
  });
});

// ---------------------------------------------------------------------------
// REQ-ERF-04 — Debris verwerten (Schrott-Token, positiv, ohne Zufall)
// ---------------------------------------------------------------------------
describe('salvageBrainDumpEntry', () => {
  it('verwertet ein Fragment: status done, Token additiv, Chronik positiv', () => {
    let state = createInitialState('full');
    state = captureBrainDump(state, 'Altes Signal bergen');
    const entry = getOrbitDebris(state)[0];

    const salvaged = salvageBrainDumpEntry(state, entry.id, T0);
    expect(salvageBrainDumpEntry(state, 'unbekannt', T0)).toBe(state);
    expect(salvaged.points).toBeCloseTo(DEBRIS_SALVAGE_BONUS, 8);
    expect(salvaged.brainDumpInbox[0].status).toBe('done');
    expect(getOrbitDebris(salvaged)).toHaveLength(0);
    expect(salvaged.chronicle.some((e) => e.kind === 'debris_salvaged')).toBe(true);
  });

  it('verweigert Doppel-Verwertung und Nicht-Inbox-Eintraege', () => {
    let state = createInitialState('full');
    state = captureBrainDump(state, 'Signal A');
    const first = salvageBrainDumpEntry(state, state.brainDumpInbox[0].id, T0);
    const second = salvageBrainDumpEntry(first, first.brainDumpInbox[0].id, T0);
    expect(second.points).toBeCloseTo(first.points, 8);
  });

  it('verwaltet der komplette Orbit nur Inbox-Eintraege', () => {
    let state = createInitialState('full');
    state = captureBrainDump(state, 'Signal A');
    state = captureBrainDump(state, 'Signal B');
    expect(getOrbitDebris(state)).toHaveLength(2);
  });
});
