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
  REWARD_DEGRESSIVE_FLOOR,
  EMERGENCY_TASK_MINUTES,
  FOCUS_SESSION_MINUTES,
  BASE_REWARD_POINTS,
  VARIABLE_BONUS_PROBABILITY,
  VARIABLE_BONUS_MULTIPLIER,
  clampNumeric,
  isValidSensoryMode,
  type BuildMode,
  type SensoryMode,
} from '../config/designParameters.ts';
import {
  computeReward,
  computeDegressiveMultiplier,
  getTransparencySnapshot,
  type TransparencySnapshot,
} from './rewardEngine.ts';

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

export interface RewardEvent {
  id: string;
  at: number;
  base: number;
  multiplier: number;
  core: number;
  bonus: number;
  total: number;
  bonusGranted: boolean;
  probability: number;
  repeatedCount: number;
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
  // @req REQ-BEL-01 / REQ-BEL-02 / REQ-BEL-03
  points: number;
  repeatedSmallTaskCount: number;
  dailySmallTaskCount: number;
  activeDayKey: string;
  lastReward: RewardEvent | null;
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
    // @req REQ-BEL-01 / REQ-BEL-02 / REQ-BEL-03
    points: 0,
    repeatedSmallTaskCount: 0,
    dailySmallTaskCount: 0,
    activeDayKey: '',
    lastReward: null,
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

function dateKeyOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

// @req REQ-BEL-01 / REQ-BEL-02 / REQ-BEL-03 — Belohnung eines abgeschlossenen Schritts.
function applyStepReward(
  state: TaskEngineState,
  opts: { isSmallTask: boolean; rng?: () => number; now?: number },
): TaskEngineState {
  const now = opts.now ?? Date.now();
  const dayKey = dateKeyOf(now);
  const nextRepeated = state.repeatedSmallTaskCount + (opts.isSmallTask ? 1 : 0);
  const result = computeReward({
    baseReward: BASE_REWARD_POINTS,
    isSmallTask: opts.isSmallTask,
    repeatedCount: nextRepeated,
    bonusProbability: VARIABLE_BONUS_PROBABILITY,
    bonusMagnitude: VARIABLE_BONUS_MULTIPLIER,
    rng: opts.rng,
  });
  const sameDay = state.activeDayKey === dayKey;
  const daily = opts.isSmallTask
    ? sameDay
      ? state.dailySmallTaskCount + 1
      : 1
    : state.dailySmallTaskCount;
  const event: RewardEvent = {
    id: nextId('reward'),
    at: now,
    base: result.base,
    multiplier: result.multiplier,
    core: result.core,
    bonus: result.bonus,
    total: result.total,
    bonusGranted: result.bonusGranted,
    probability: result.probability,
    repeatedCount: nextRepeated,
  };
  return {
    ...state,
    points: state.points + result.total,
    repeatedSmallTaskCount: nextRepeated,
    dailySmallTaskCount: daily,
    activeDayKey: opts.isSmallTask ? dayKey : state.activeDayKey,
    lastReward: event,
  };
}

/**
 * @req REQ-BEL-01 / REQ-BEL-03 — Markiert den aktiven Schritt als abgeschlossen,
 * rückt vor und belohnt (additiv, nie bestrafend). Ohne injizierten `rng` deterministisch
 * (keine variabler Bonus) -> reproduzierbare Unit-Tests.
 */
export function completeActiveStep(
  state: TaskEngineState,
  opts: { rng?: () => number; now?: number } = {},
): TaskEngineState {
  const goal = getActiveMainGoal(state);
  // Bewusst keine Wiederholungs-Belohnung ohne offenen Schritt (kein Farming, keine Strafe).
  if (!goal || !goal.activeStepId) return state;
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
  const advanced: TaskEngineState = {
    ...state,
    mainGoals: state.mainGoals.map((g) => (g.id === goal.id ? updatedGoal : g)),
    mode: 'ready',
  };
  return applyStepReward(advanced, { isSmallTask: true, rng: opts.rng, now: opts.now });
}

/** @req REQ-BEL-02 — Antid-Dark-Pattern: Transparenz-Snapshot aus dem aktuellen Zustand. */
export function getRewardTransparency(state: TaskEngineState): TransparencySnapshot {
  return getTransparencySnapshot(state.repeatedSmallTaskCount);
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
 * Abflachung statt Nullstellung: Multiplikator aus rewardEngine (nie < Floor, nie 0);
 * zusätzlich epsilon-Schranke, damit auch base=0 niemals 0 liefert.
 */
export function computeDegressiveReward(
  base: number,
  repeatedCount: number,
): number {
  const multiplier = computeDegressiveMultiplier(repeatedCount);
  const value = Math.max(multiplier * base, Math.max(0.0001, REWARD_DEGRESSIVE_FLOOR * base));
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

export interface TaskEngineFactoryOptions {
  storage?: StorageLike;
  /** @req REQ-BEL-01 — injizierbarer rng für reproduzierbare variable Verstärkung. */
  rng?: () => number;
  now?: () => number;
}

/**
 * @req REQ-ZIEL-01 / REQ-FOK-01 / REQ-ERF-01 / REQ-NOT-01 / REQ-BEL-01 —
 * Verdrahtung der reinen Übergänge mit lokaler Persistenz (localStorage).
 * Ohne opt.rng gilt Math.random (echte variable Verstärkung zur Laufzeit).
 */
export function createTaskEngine(
  buildMode: BuildMode = 'thesis',
  opts: TaskEngineFactoryOptions = {},
): TaskEngine {
  const storage = opts.storage;
  const rng = opts.rng ?? Math.random;
  const now = opts.now ?? (() => Date.now());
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
    completeActiveStep: () => commit(completeActiveStep(state, { rng, now: now() })),
    captureBrainDump: (text) => commit(captureBrainDump(state, text)),
    triageBrainDump: (id) => commit(triageBrainDump(state, id)),
    enterEmergencyMode: () => commit(enterEmergencyMode(state)),
    completeEmergencyTask: () => commit(completeEmergencyTask(state)),
    exitEmergencyMode: () => commit(exitEmergencyMode(state)),
  };
}

// Validitätshelfer für UI / Tests
export { clampNumeric };
export type { SensoryMode, BuildMode, TransparencySnapshot };
