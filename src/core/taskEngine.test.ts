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
  getRewardTransparency,
  getOverdueInboxItems,
  adoptInboxItem,
  recordEvidenceOnActiveStep,
  getActivityFeed,
  SYNTHETIC_ACTIVITY_FEED,
  startTimedFocusSession,
  toggleFocusShield,
  concludeFocusSession,
  type TaskEngineState,
} from './taskEngine';
import {
  REWARD_DEGRESSIVE_START,
  REWARD_DEGRESSIVE_FLOOR,
  BASE_REWARD_POINTS,
  ESTIMATION_ACCURACY_BONUS_POINTS,
} from '../config/designParameters.ts';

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
    const engine = createTaskEngine('thesis', { storage });
    engine.setSensoryMode('vivid');
    engine.setActiveMainGoal('Ziel', ['A', 'B']);
    engine.captureBrainDump('notiz');

    const reloaded = createTaskEngine('thesis', { storage });
    const s = reloaded.getState();
    expect(s.sensoryMode).toBe('vivid');
    expect(s.mainGoals.length).toBe(1);
    expect(s.brainDumpInbox.length).toBe(1);
  });

  it('round-trips über persistState/loadState', () => {
    const engine = createTaskEngine('thesis', { storage });
    engine.enterEmergencyMode();
    const persisted = JSON.parse(
      storage.getItem('nref.task-engine.v1') ?? '{}',
    ) as { emergencyMode: boolean };
    expect(persisted.emergencyMode).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// REQ-BEL-01 / REQ-BEL-02 / REQ-BEL-03 — Integration (Belohnung im Automaten)
// ---------------------------------------------------------------------------
describe('REQ-BEL integration in taskEngine', () => {
  const DAY_MS = 86400000;
  const T_SAME_DAY = Date.UTC(2026, 0, 1, 12, 0, 0);
  const T_NEXT_DAYS = T_SAME_DAY + 2 * DAY_MS;

  function sixStepGoal(state: TaskEngineState): TaskEngineState {
    return setActiveMainGoal(
      state,
      'Langlauf-Ziel',
      Array.from({ length: 6 }, (_, i) => `Schritt ${i + 1}`),
    );
  }

  it('belohnt jeden Schritt additiv und nie bestrafend', () => {
    let state = sixStepGoal(createInitialState());
    let previous = state.points;
    for (let i = 0; i < 6; i += 1) {
      state = completeActiveStep(state);
      expect(state.lastReward).not.toBeNull();
      expect(state.points).toBeGreaterThan(previous);
      previous = state.points;
    }
    expect(state.repeatedSmallTaskCount).toBe(6);
  });

  it('variiert den Bonus über den injizierten rng', () => {
    let state = sixStepGoal(createInitialState());
    state = completeActiveStep(state, { rng: () => 0.1 });
    expect(state.lastReward!.bonusGranted).toBe(true);
    expect(state.lastReward!.bonus).toBe(BASE_REWARD_POINTS);
    expect(state.points).toBe(2 * BASE_REWARD_POINTS);

    let plain = sixStepGoal(createInitialState());
    plain = completeActiveStep(plain, { rng: () => 0.9 });
    expect(plain.lastReward!.bonusGranted).toBe(false);
    expect(plain.points).toBe(BASE_REWARD_POINTS);
  });

  it('flacht nach degressiveRewardStartCount degressiv ab (nie unter Floor)', () => {
    let state = sixStepGoal(createInitialState());
    const seen: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      state = completeActiveStep(state);
      seen.push(state.lastReward!.multiplier);
    }
    for (let i = 0; i < REWARD_DEGRESSIVE_START; i += 1) {
      expect(seen[i]).toBe(1);
    }
    expect(seen[REWARD_DEGRESSIVE_START]).toBeLessThan(1);
    for (const m of seen) {
      expect(m).toBeGreaterThanOrEqual(REWARD_DEGRESSIVE_FLOOR);
      expect(m).toBeGreaterThan(0);
    }
  });

  it('resetet den Tages-Zähler an einem neuen Tag', () => {
    let state = sixStepGoal(createInitialState());
    state = completeActiveStep(state, { now: T_SAME_DAY });
    state = completeActiveStep(state, { now: T_SAME_DAY });
    expect(state.dailySmallTaskCount).toBe(2);
    state = completeActiveStep(state, { now: T_NEXT_DAYS });
    expect(state.dailySmallTaskCount).toBe(1);
  });

  it('spiegelt die Degressionsstufe in der Transparenz', () => {
    let state = sixStepGoal(createInitialState());
    state = completeActiveStep(state);
    state = completeActiveStep(state);
    const snap = getRewardTransparency(state);
    expect(snap.degressionStage).toBe(2);
    expect(snap.currentMultiplier).toBe(1);
    expect(snap.expectedCore).toBe(BASE_REWARD_POINTS);
  });
});

// ---------------------------------------------------------------------------
// Sprint 3 — REQ-FOK-02 / REQ-ERF-02 / REQ-ERF-03 / REQ-SOZ-01
// ---------------------------------------------------------------------------
describe('Sprint 3 integration', () => {
  const T0 = Date.UTC(2026, 5, 1, 9, 0, 0);
  const MIN = 60000;

  function goalState(): TaskEngineState {
    return setActiveMainGoal(createInitialState(), 'Ziel', ['A']);
  }

  function boxState(): TaskEngineState {
    const base = goalState();
    const mk = (id: string, text: string, dueAt?: number, status: 'inbox' | 'triaged' = 'inbox') => ({
      id,
      text,
      created: T0 - 3600000,
      status,
      ...(dueAt !== undefined ? { dueAt } : {}),
    });
    return {
      ...base,
      brainDumpInbox: [
        mk('old', 'Alter Gedanke', T0 - 90 * MIN),
        mk('mid', 'Mittlerer Gedanke', T0 - 30 * MIN),
        mk('future', 'ZukuENFTIGER Gedanke', T0 + 30 * MIN),
        mk('nofirst', 'Gedanke ohne Frist'),
        mk('tri', 'Bearbeiteter Gedanke', T0 - 60 * MIN, 'triaged'),
      ],
    };
  }

  it('filtert Ueberfaellige sauber und sortiert aelteste zuerst', () => {
    const items = getOverdueInboxItems(boxState(), T0);
    expect(items.map((e) => e.text)).toEqual(['Alter Gedanke', 'Mittlerer Gedanke']);
  });

  it('nimmt Ueberfaellige per Ein-Klick ins aktive Ziel auf', () => {
    const state = boxState();
    const adopted = adoptInboxItem(state, 'mid');
    expect(adopted.brainDumpInbox.find((e) => e.id === 'mid')!.status).toBe('adopted');
    const goal = getActiveMainGoal(adopted)!;
    expect(goal.steps.some((s) => s.title === 'Mittlerer Gedanke')).toBe(true);
    expect(getVisibleStep(adopted)!.title).toBe('A');
  });

  it('begruendet ohne aktives Ziel ein neues (kein Zwang, keine Strafe)', () => {
    const bare = adoptInboxItem(createInitialState(), 'irgendwas');
    expect(bare.mainGoals.length).toBe(0);
    const seeded = { ...createInitialState(), brainDumpInbox: boxState().brainDumpInbox };
    const adopted = adoptInboxItem({ ...seeded, activeMainGoalId: null, mainGoals: [] }, 'old');
    expect(adopted.mainGoals.length).toBe(1);
    expect(adopted.mainGoals[0].title).toBe('Alter Gedanke');
  });

  it('speichert Belege rein lokal und beruehrt Punkte nicht', () => {
    const state = goalState();
    const before = state.points;
    const withProof = recordEvidenceOnActiveStep(state, 'Screenshot in Ablage');
    const step = getActiveMainGoal(withProof)!.steps[0];
    expect(step.evidenceNote).toBe('Screenshot in Ablage');
    expect(step.evidenceRecordedAt).toBeTruthy();
    expect(withProof.points).toBe(before);
    expect(recordEvidenceOnActiveStep(state, '   ')).toBe(state);
  });

  it('liefert klar gekennzeichnete Beispiel-Daten nur im Thesis-Modus', () => {
    const feed = getActivityFeed(createInitialState('thesis'));
    expect(feed.length).toBe(SYNTHETIC_ACTIVITY_FEED.length);
    expect(feed.every((f) => f.kind === 'sample')).toBe(true);
    expect(getActivityFeed(createInitialState('full'))).toEqual([]);
  });

  it('gutschriftet Schaetzbonus additiv bei Treffsicherheit', () => {
    let state = goalState();
    state = startTimedFocusSession(state, 25, true, T0);
    expect(state.focusMode).toBe(true);
    expect(state.focusSession!.shieldActive).toBe(true);
    state = concludeFocusSession(state, T0 + 24 * MIN);
    expect(state.lastSessionEvaluation!.estimateAccurate).toBe(true);
    expect(state.points).toBe(ESTIMATION_ACCURACY_BONUS_POINTS);
    expect(state.focusMode).toBe(false);
  });

  it('belohnt UEberschreitung nicht, bestraft sie aber ebenso wenig', () => {
    let state = goalState();
    state = startTimedFocusSession(state, 25, false, T0);
    state = toggleFocusShield(state);
    expect(state.focusSession!.shieldActive).toBe(true);
    state = concludeFocusSession(state, T0 + 40 * MIN);
    const ev = state.lastSessionEvaluation!;
    expect(ev.deltaMinutes).toBeGreaterThan(0);
    expect(ev.estimateAccurate).toBe(false);
    expect(ev.bonusPoints).toBe(0);
    expect(ev.penalized).toBe(false);
    expect(state.points).toBe(0);
  });
});
