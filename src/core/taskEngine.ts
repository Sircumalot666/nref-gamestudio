// @req REQ-REI-01
// @req REQ-ZIEL-01
// @req REQ-FOK-01
// @req REQ-ERF-01
// @req REQ-NOT-01
// @req REQ-BEL-03
//
// Pure TypeScript Zustandsautomat für das NREF-Gamestudio-Core-Interface (Sprint 1).
// KEIN React, KEIN DOM in den Übergängen; Persistenz über injizierbares StorageLike
// (falls kein localStorage vorhanden -> In-Memory-Stub, damit Unit-Tests in Node laufen).

import {
  DEFAULT_SENSORY_PROFILE,
  DEFAULT_MAX_ACTIVE_MAIN_GOALS,
  REWARD_DEGRESSIVE_START,
  REWARD_DEGRESSIVE_FLOOR,
  EMERGENCY_TASK_MINUTES,
  FOCUS_SESSION_MINUTES,
  clampNumeric,
  isValidSensoryMode,
  type BuildMode,
  type SensoryMode,
} from '../config/designParameters.ts';

// ---------------------------------------------------------------------------
// Typen
// ---------------------------------------------------------------------------

export interface Step {
  id: string;
  title: string;
  completed: boolean;
  estimateMinutes?: number;
}

export interface MainGoal {
  id: string;
  title: string;
  steps: Step[];
  activeStepId: string | null;
  completed: boolean;
}

export interface BrainDumpEntry {
  id: string;
  text: string;
  created: number;
  status: 'inbox' | 'triaged' | 'done';
}

export interface EmergencyTask {
  id: string;
  title: string;
  durationMinutes: number;
  completed: boolean;
}

/** Sichtbare Zustände des Kern-Automaten. */
export type EngineMode = 'idle' | 'ready' | 'focussing' | 'emergency';

export interface TaskEngineState {
  buildMode: BuildMode;
  sensoryMode: SensoryMode;
  // @req REQ-ZIEL-01
  mainGoals: MainGoal[];
  activeMainGoalId: string | null;
  // @req REQ-FOK-01
  focusMode: boolean;
  focusSessionMinutes: number;
  // @req REQ-ERF-01
  brainDumpInbox: BrainDumpEntry[];
  // @req REQ-NOT-01
  emergencyMode: boolean;
  emergencyTask: EmergencyTask | null;
  // @req REQ-BEL-03
  repeatedSmallTaskCount: number;
  mode: EngineMode;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const STORAGE_KEY = 'nref.task-engine.v1';

// ---------------------------------------------------------------------------
// Storage-Abstraktion (robust für Node-Tests und Browser)
// ---------------------------------------------------------------------------

function resolveStorage(): StorageLike {
  const g = globalThis as unknown as { localStorage?: StorageLike };
  if (g.localStorage) {
    return g.localStorage;
  }
  const memory = new Map<string, string>();
  return {
    getItem: (key) => (memory.has(key) ? (memory.get(key) as string) : null),
    setItem: (key, value) => {
      memory.set(key, value);
    },
    removeItem: (key) => {
      memory.delete(key);
    },
  };
}

let idCounter = 0;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}`;
}

// ---------------------------------------------------------------------------
// Initialisierung
// ---------------------------------------------------------------------------

export function createInitialState(buildMode: BuildMode = 'thesis'): TaskEngineState {
  return {
    buildMode,
    // @req REQ-REI-01 — Default aus den Design-Parametern (balanced).
    sensoryMode: DEFAULT_SENSORY_PROFILE.default,
    // @req REQ-ZIEL-01
    mainGoals: [],
    activeMainGoalId: null,
    // @req REQ-FOK-01
    focusMode: false,
    focusSessionMinutes: FOCUS_SESSION_MINUTES,
    // @req REQ-ERF-01
    brainDumpInbox: [],
    // @req REQ-NOT-01
    emergencyMode: false,
    emergencyTask: null,
    // @req REQ-BEL-03
    repeatedSmallTaskCount: 0,
    mode: 'idle',
  };
}

// ---------------------------------------------------------------------------
// Reiz-Steuerung  (REQ-REI-01)
// ---------------------------------------------------------------------------

/** Setzt den Reiz-Modus; verweigert ungültige Werte. */
export function setSensoryMode(
  state: TaskEngineState,
  mode: SensoryMode,
): TaskEngineState {
  if (!isValidSensoryMode(mode)) {
    return state;
  }
  return { ...state, sensoryMode: mode };
}

// ---------------------------------------------------------------------------
// Hauptziel (REQ-ZIEL-01) — Beschränkung auf aktives Hauptziel (default 1)
// ---------------------------------------------------------------------------

function buildGoal(title: string, rawSteps: (string | Step)[]): MainGoal {
  const steps: Step[] = rawSteps.map((s) =>
    typeof s === 'string'
      ? { id: nextId('step'), title: s, completed: false }
      : { ...s },
  );
  return {
    id: nextId('goal'),
    title,
    steps,
    activeStepId: steps.find((s) => !s.completed)?.id ?? null,
    completed: steps.length > 0 && steps.every((s) => s.completed),
  };
}

/**
 * @req REQ-ZIEL-01 — Aktiviert genau ein aktives Hauptziel.
 * Bei default=1 verweigert die Engine ein zweites aktives Hauptziel.
 */
export function setActiveMainGoal(
  state: TaskEngineState,
  title: string,
  rawSteps: (string | Step)[],
): TaskEngineState {
  const limit = DEFAULT_MAX_ACTIVE_MAIN_GOALS;
  // Bestrafungs-Verbot: kein Streak-/Belohnungsverlust, nur Ablehnung des 2. aktiven.
  const activeCount = state.mainGoals.filter((g) => !g.completed).length;
  if (state.activeMainGoalId !== null && activeCount + 1 > limit) {
    return state;
  }
  const goal = buildGoal(title, rawSteps);
  return {
    ...state,
    mainGoals: [...state.mainGoals, goal],
    activeMainGoalId: goal.id,
    mode: 'ready',
  };
}

export function getActiveMainGoal(state: TaskEngineState): MainGoal | null {
  return state.mainGoals.find((g) => g.id === state.activeMainGoalId) ?? null;
}

// ---------------------------------------------------------------------------
// Fokusmodus (REQ-FOK-01) — genau ein sichtbarer Schritt
// ---------------------------------------------------------------------------

/**
 * Liefern des genau einen sichtbaren nächsten Schritts.
 * Im Fokusmodus exakt 1; ausserhalb Fokus null (nur der erste offene Schritt).
 */
export function getVisibleStep(state: TaskEngineState): Step | null {
  if (state.emergencyMode && state.emergencyTask) {
    return null;
  }
  const goal = getActiveMainGoal(state);
  if (!goal || !goal.activeStepId) {
    return null;
  }
  return goal.steps.find((s) => s.id === goal.activeStepId) ?? null;
}

/** @req REQ-FOK-01 — Aktive Fokussitzung beginnt; ausserhalb der Invis. */
export function enterFocusMode(state: TaskEngineState): TaskEngineState {
  if (getActiveMainGoal(state) === null) {
    return { ...state, mode: 'idle' };
  }
  return { ...state, focusMode: true, mode: 'focussing' };
}

export function exitFocusMode(state: TaskEngineState): TaskEngineState {
  return { ...state, focusMode: false, mode: 'ready' };
}

/**
 * @req REQ-FOK-01 — Markiert den aktiven Schritt als abgeschlossen
 * und rückt zur nächsten offenen Position vor (Automaten-Übergang focussing -> ready).
 */
export function completeActiveStep(state: TaskEngineState): TaskEngineState {
  const goal = getActiveMainGoal(state);
  if (!goal) return state;
  const updatedSteps = goal.steps.map((s) =>
    s.id === goal.activeStepId ? { ...s, completed: true } : s,
  );
  const nextOpen = updatedSteps.find((s) => !s.completed) ?? null;
  const allDone = updatedSteps.length > 0 && updatedSteps.every((s) => s.completed);
  const updatedGoal: MainGoal = {
    ...goal,
    steps: updatedSteps,
    activeStepId: nextOpen ? nextOpen.id : null,
    completed: allDone,
  };
  return {
    ...state,
    mainGoals: state.mainGoals.map((g) => (g.id === goal.id ? updatedGoal : g)),
    mode: 'ready',
  };
}

// ---------------------------------------------------------------------------
// Brain-Dump (REQ-ERF-01) — reibungsfrei, keine Pflichtfelder
// ---------------------------------------------------------------------------

/**
 * @req REQ-ERF-01 — Reibungsfreie Erfassung: KEINE Pflichtfelder, KEINE Validierung.
 * Nur Freitext + Zeitstempel + Status 'inbox'.
 */
export function captureBrainDump(
  state: TaskEngineState,
  text: string,
): TaskEngineState {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return state;
  }
  const entry: BrainDumpEntry = {
    id: nextId('dump'),
    text: trimmed,
    created: Date.now(),
    status: 'inbox',
  };
  return { ...state, brainDumpInbox: [...state.brainDumpInbox, entry] };
}

/** Triage: 'inbox' -> 'triaged' (optional, keine Sanktion). */
export function triageBrainDump(
  state: TaskEngineState,
  id: string,
): TaskEngineState {
  return {
    ...state,
    brainDumpInbox: state.brainDumpInbox.map((e) =>
      e.id === id ? { ...e, status: 'triaged' as const } : e,
    ),
  };
}

// ---------------------------------------------------------------------------
// Notfallmodus (REQ-NOT-01) — genau eine triviale 2-Minuten-Aufgabe
// ---------------------------------------------------------------------------

/**
 * @req REQ-NOT-01 — Notfallmodus: genau EINE triviale 2-Minuten-Aufgabe;
 * KEIN Alarm-Rot, ruhiger Einstieg; keine Bestrafung.
 */
export function enterEmergencyMode(state: TaskEngineState): TaskEngineState {
  const task: EmergencyTask = {
    id: nextId('emergency'),
    title: 'Triviale Einstieg-Aufgabe (2 Min.)',
    durationMinutes: EMERGENCY_TASK_MINUTES,
    completed: false,
  };
  return {
    ...state,
    emergencyMode: true,
    emergencyTask: task,
    mode: 'emergency',
  };
}

/** @req REQ-NOT-01 — Abschluss der Notfall-Aufgabe; Rückkehr in ready, kein Datenverlust. */
export function completeEmergencyTask(state: TaskEngineState): TaskEngineState {
  if (!state.emergencyTask) return state;
  return {
    ...state,
    emergencyTask: { ...state.emergencyTask, completed: true },
    emergencyMode: false,
    mode: state.mainGoals.length > 0 ? 'ready' : 'idle',
  };
}

/** @req REQ-NOT-01 — Verlassen OHNE Abschluss: KEINE Bestrafung, kein Streak-Verlust. */
export function exitEmergencyMode(state: TaskEngineState): TaskEngineState {
  return {
    ...state,
    emergencyMode: false,
    emergencyTask: null,
    mode: state.mainGoals.length > 0 ? 'ready' : 'idle',
  };
}

// ---------------------------------------------------------------------------
// Belohnung (REQ-BEL-03) — degressive Ertragsbegrenzung, NIE Nullstellung
// ---------------------------------------------------------------------------

/**
 * @req REQ-BEL-03 — Degressiver Ertrag bei wiederholten Kleinaufgaben.
 * Abflachung statt Nullstellung: das Ergebnis geht niemals unter
 * base * degressiveFloorMultiplier und niemals auf 0.
 */
export function computeDegressiveReward(
  base: number,
  repeatedCount: number,
): number {
  const start = REWARD_DEGRESSIVE_START;
  const floor = REWARD_DEGRESSIVE_FLOOR;
  const beyond = Math.max(0, repeatedCount - start);
  // Geometrische Abflachung nach dem Start-Kontingent.
  const decay = Math.pow(0.85, beyond);
  const multiplier = Math.max(decay, floor); // niemals unter dem Floor
  // Niemals Nullstellung: untere Schranke epsilon > 0.
  const value = Math.max(multiplier * base, Math.max(0.0001, floor * base));
  return Number.isFinite(value) ? value : base;
}

// ---------------------------------------------------------------------------
// Persistenz (localStorage) — robust für Node-Tests
// ---------------------------------------------------------------------------

export function persistState(state: TaskEngineState, storage?: StorageLike): void {
  const store = storage ?? resolveStorage();
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* Persistenz ist nicht kritisch; schweigen bei Fehler. */
  }
}

export function loadState(
  buildMode: BuildMode = 'thesis',
  storage?: StorageLike,
): TaskEngineState {
  const store = storage ?? resolveStorage();
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return createInitialState(buildMode);
    const parsed = JSON.parse(raw) as Partial<TaskEngineState>;
    return { ...createInitialState(buildMode), ...parsed };
  } catch {
    return createInitialState(buildMode);
  }
}

// ---------------------------------------------------------------------------
// Factory: verbindet reine Übergänge mit Persistenz
// ---------------------------------------------------------------------------

export interface TaskEngine {
  getState(): TaskEngineState;
  setSensoryMode(mode: SensoryMode): void;
  setActiveMainGoal(title: string, rawSteps: (string | Step)[]): void;
  enterFocusMode(): void;
  exitFocusMode(): void;
  completeActiveStep(): void;
  captureBrainDump(text: string): void;
  triageBrainDump(id: string): void;
  enterEmergencyMode(): void;
  completeEmergencyTask(): void;
  exitEmergencyMode(): void;
}

/**
 * @req REQ-ZIEL-01 / REQ-FOK-01 / REQ-ERF-01 / REQ-NOT-01 —
 * Verdrahtung der reinen Übergänge mit lokaler Persistenz (localStorage).
 */
export function createTaskEngine(
  buildMode: BuildMode = 'thesis',
  storage?: StorageLike,
): TaskEngine {
  let state = loadState(buildMode, storage);
  const commit = (next: TaskEngineState) => {
    state = next;
    persistState(state, storage);
  };
  return {
    getState: () => state,
    setSensoryMode: (mode) => commit(setSensoryMode(state, mode)),
    setActiveMainGoal: (title, rawSteps) => commit(setActiveMainGoal(state, title, rawSteps)),
    enterFocusMode: () => commit(enterFocusMode(state)),
    exitFocusMode: () => commit(exitFocusMode(state)),
    completeActiveStep: () => commit(completeActiveStep(state)),
    captureBrainDump: (text) => commit(captureBrainDump(state, text)),
    triageBrainDump: (id) => commit(triageBrainDump(state, id)),
    enterEmergencyMode: () => commit(enterEmergencyMode(state)),
    completeEmergencyTask: () => commit(completeEmergencyTask(state)),
    exitEmergencyMode: () => commit(exitEmergencyMode(state)),
  };
}

// Validitätshelfer für UI / Tests
export { clampNumeric };
export type { SensoryMode, BuildMode };
