import { describe, it, expect, beforeEach } from 'vitest';
import {
  createInitialState,
  setSensoryMode,
  setActiveMainGoal,
  getActiveMainGoal,
  enterFocusMode,
  exitFocusMode,
  completeActiveStep,
  getVisibleStep,
  captureBrainDump,
  enterEmergencyMode,
  completeEmergencyTask,
  exitEmergencyMode,
  computeDegressiveReward,
  createTaskEngine,
  loadState,
  persistState,
  type TaskEngineState,
} from './taskEngine';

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

function threeStepGoal(
  state: TaskEngineState,
  title = 'Hauptziel Alpha',
): TaskEngineState {
  return setActiveMainGoal(state, title, ['Schritt A', 'Schritt B', 'Schritt C']);
}

// ---------------------------------------------------------------------------
// REQ-REI-01 — Reiz-Steuerung
// ---------------------------------------------------------------------------
describe('REQ-REI-01 sensory mode', () => {
  it('startet im Default balanced', () => {
    expect(createInitialState().sensoryMode).toBe('balanced');
  });

  it('wechselt zwischen calm / balanced / vivid', () => {
    let state = createInitialState();
    state = setSensoryMode(state, 'calm');
    expect(state.sensoryMode).toBe('calm');
    state = setSensoryMode(state, 'vivid');
    expect(state.sensoryMode).toBe('vivid');
  });

  it('verweigert ungültige Modi', () => {
    const state = createInitialState();
    const before = state.sensoryMode;
    const after = setSensoryMode(state as unknown as TaskEngineState, 'loud' as never);
    expect(after.sensoryMode).toBe(before);
  });

  it('persistiert den Reiz-Modus (localStorage Round-trip)', () => {
    const storage = new MemoryStorage();
    persistState({ ...createInitialState(), sensoryMode: 'vivid' }, storage);
    const loaded = loadState('thesis', storage);
    expect(loaded.sensoryMode).toBe('vivid');
  });
});

// ---------------------------------------------------------------------------
// REQ-ZIEL-01 — ein aktives Hauptziel (default 1)
// ---------------------------------------------------------------------------
describe('REQ-ZIEL-01 active main goal', () => {
  it('aktiviert genau ein Hauptziel', () => {
    const state = threeStepGoal(createInitialState());
    expect(state.mainGoals.length).toBe(1);
    expect(getActiveMainGoal(state)!.title).toBe('Hauptziel Alpha');
    expect(state.mode).toBe('ready');
  });

  it('verweigert ein zweites aktives Hauptziel bei default 1', () => {
    let state = threeStepGoal(createInitialState(), 'Ziel Eins');
    state = setActiveMainGoal(state, 'Ziel Zwei', ['x']);
    expect(state.mainGoals.length).toBe(1);
    expect(getActiveMainGoal(state)!.title).toBe('Ziel Eins');
  });
});

// ---------------------------------------------------------------------------
// REQ-FOK-01 — Fokusmodus, exakt ein Schritt
// ---------------------------------------------------------------------------
describe('REQ-FOK-01 focus mode', () => {
  it('zeigt im Fokus exakt einen Schritt', () => {
    const focused = enterFocusMode(threeStepGoal(createInitialState()));
    expect(focused.focusMode).toBe(true);
    expect(focused.mode).toBe('focussing');
    expect(getVisibleStep(focused)).not.toBeNull();
    expect(getVisibleStep(focused)!.title).toBe('Schritt A');
  });

  it('rückt nach Abschluss zum nächsten Schritt vor', () => {
    let state = enterFocusMode(threeStepGoal(createInitialState()));
    state = completeActiveStep(state);
    expect(getVisibleStep(state)!.title).toBe('Schritt B');
  });

  it('beendet alle Schritte -> null Schritt, nicht completed-goal', () => {
    let state = enterFocusMode(threeStepGoal(createInitialState()));
    state = completeActiveStep(state);
    state = completeActiveStep(state);
    state = completeActiveStep(state);
    expect(getVisibleStep(state)).toBeNull();
    expect(getActiveMainGoal(state)!.completed).toBe(true);
  });

  it('beendet den Fokus und kehrt in ready zurück', () => {
    const state = exitFocusMode(enterFocusMode(threeStepGoal(createInitialState())));
    expect(state.focusMode).toBe(false);
    expect(state.mode).toBe('ready');
  });
});

// ---------------------------------------------------------------------------
// REQ-ERF-01 — reibungsfreie Brain-Dump-Erfassung
// ---------------------------------------------------------------------------
describe('REQ-ERF-01 brain dump', () => {
  it('erfasst ohne Pflichtfelder (nur Freitext)', () => {
    const state = captureBrainDump(createInitialState(), 'Gedankenfetzen ohne Felder');
    expect(state.brainDumpInbox.length).toBe(1);
    expect(state.brainDumpInbox[0].status).toBe('inbox');
    expect(state.brainDumpInbox[0].id).toBeTruthy();
    expect(typeof state.brainDumpInbox[0].created).toBe('number');
  });

  it('ignoriert leeren Text', () => {
    const state = captureBrainDump(createInitialState(), '   ');
    expect(state.brainDumpInbox.length).toBe(0);
  });

  it('akumuliert mehrere Einträge', () => {
    let state = createInitialState();
    state = captureBrainDump(state, 'eins');
    state = captureBrainDump(state, 'zwei');
    state = captureBrainDump(state, 'drei');
    expect(state.brainDumpInbox.length).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// REQ-NOT-01 — Notfallmodus, triviale 2-Min-Aufgabe
// ---------------------------------------------------------------------------
describe('REQ-NOT-01 emergency mode', () => {
  it('erzeugt genau eine 2-Minuten-Aufgabe', () => {
    const state = enterEmergencyMode(createInitialState());
    expect(state.emergencyMode).toBe(true);
    expect(state.mode).toBe('emergency');
    expect(state.emergencyTask?.durationMinutes).toBe(2);
  });

  it('kehrt nach Abschluss in ready/idle zurück', () => {
    const state = completeEmergencyTask(enterEmergencyMode(createInitialState()));
    expect(state.emergencyMode).toBe(false);
    expect(state.mode).toBe('idle');
  });

  it('beendet den Notfallmodus ohne Bestrafung', () => {
    const state = exitEmergencyMode(enterEmergencyMode(createInitialState()));
    expect(state.emergencyMode).toBe(false);
    expect(state.emergencyTask).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// REQ-BEL-03 — degressiver Ertrag, niemals null
// ---------------------------------------------------------------------------
describe('REQ-BEL-03 degressive reward', () => {
  it('gibt unter dem Start-Kontingent den vollen Ertrag', () => {
    expect(computeDegressiveReward(100, 0)).toBe(100);
    expect(computeDegressiveReward(100, 4)).toBe(100);
  });

  it('reduziert ab dem Kontingent abfallend', () => {
    expect(computeDegressiveReward(100, 5)).toBeCloseTo(85, 5);
  });

  it('hält den Floor (>= base * 0.25) und ist niemals null', () => {
    expect(computeDegressiveReward(100, 100)).toBeGreaterThanOrEqual(25);
    expect(computeDegressiveReward(100, 1000)).toBeGreaterThan(0);
    expect(computeDegressiveReward(0, 1000)).toBeGreaterThanOrEqual(0.0001);
  });
});

// ---------------------------------------------------------------------------
// Factory + Persistenz
// ---------------------------------------------------------------------------
describe('createTaskEngine + persist', () => {
  let storage: MemoryStorage;
  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it('persistiert Änderungen und lädt sie neu', () => {
    const engine = createTaskEngine('thesis', storage);
    engine.setSensoryMode('vivid');
    engine.setActiveMainGoal('Ziel', ['A', 'B']);
    engine.captureBrainDump('notiz');

    const reloaded = createTaskEngine('thesis', storage);
    const s = reloaded.getState();
    expect(s.sensoryMode).toBe('vivid');
    expect(s.mainGoals.length).toBe(1);
    expect(s.brainDumpInbox.length).toBe(1);
  });

  it('round-trips über persistState/loadState', () => {
    const engine = createTaskEngine('thesis', storage);
    engine.enterEmergencyMode();
    const persisted = JSON.parse(
      storage.getItem('nref.task-engine.v1') ?? '{}',
    ) as { emergencyMode: boolean };
    expect(persisted.emergencyMode).toBe(true);
  });
});
