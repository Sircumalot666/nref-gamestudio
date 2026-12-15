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
  DEBRIS_SALVAGE_BONUS,
  WELCOME_YIELD_MINIMUM_ENERGY,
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
import {
  startFocusSession,
  toggleShield,
  endFocusSession,
  evaluateSession,
  type FocusSessionState,
  type SessionEvaluation,
} from './focusSessionEngine.ts';
import {
  OBSERVATORY_MODULES,
  createObservatoryLevels,
  checkUpgrade,
  raiseLevel,
  getUpgradeCost,
  getMaxModuleLevel,
  getModuleDefinition,
  getPassiveYieldPerMinute,
  getModuleYieldPerMinute,
  settleBaseYield,
  type ObservatoryLevels,
  type ObservatoryModuleId,
} from './observatoryEngine.ts';
import {
  activateReactor,
  getReactorView,
  getRelicRateBonusPerMinute,
  type ReactorActivationResult,
  type ReactorView,
} from './reactorEngine.ts';
import {
  recordChronicle,
  serializeSave,
  parseSaveEnvelope,
  type ChronicleEntry,
} from './chronicleEngine.ts';
import {
  SKY_SECTORS,
  isSectorUnlocked,
  getAtlasCards,
  discoverInto,
  getExpeditionMeter,
  depositPendingCalculated,
  type SkySectorId,
  type AtlasCard,
  type ExpeditionMeter,
} from './expeditionEngine.ts';

// ---------------------------------------------------------------------------
// Typen
// ---------------------------------------------------------------------------

export interface Step {
  id: string;
  title: string;
  completed: boolean;
  estimateMinutes?: number;
  // @req REQ-ERF-03 — freiwilliger lokaler Beleg, ohne Bonuskopplung.
  evidenceNote?: string;
  evidenceRecordedAt?: number;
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
  status: 'inbox' | 'triaged' | 'adopted' | 'done';
  // @req REQ-ERF-02 — optionale Frist; Verstreichen fuehrt zu sanfter Wiederansicht.
  dueAt?: number;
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
  // @req REQ-FOK-02 — zeitgeschaetzte Sitzung mit freiwilligem Ablenkungsschild.
  focusSession: FocusSessionState | null;
  lastSessionEvaluation: SessionEvaluation | null;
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
  // @req REQ-BEL-04 — Sternwarten-Ausbau (nur full sichtbar, immer persistiert).
  observatoryLevels: ObservatoryLevels;
  // @req REQ-BEL-05 — Passiver Basis-Ertrag: angelaufener Betrag + letzter Settlement-Tick.
  baseYieldAccrued: number;
  baseYieldLastTickAt: number;
  // @req REQ-BEL-06 — Energie-Kerne: Treibstoff des Reaktors, kein Verfall, keine Degression.
  energyCores: number;
  // @req REQ-BEL-07 — Dauerhaft gesammelte Diorama-Relikte (IDs aus reactorEngine).
  relicCollection: string[];
  // @req REQ-SOZ-02 — permanenter Sternenatlas + kooperative Expedition.
  discoveredSectors: string[];
  expeditionPending: number;
  expeditionDeposited: number;
  // @req REQ-ZIEL-01 (full-Erweiterung) — geparkte/archivierte Sternen-Routen + Positiv-Chronik.
  parkedRoutes: ParkedRoute[];
  chronicle: ChronicleEntry[];
  mode: EngineMode;
}

export interface ParkedRoute {
  id: string;
  name: string;
  goal: MainGoal;
  archived: boolean;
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
    // @req REQ-FOK-02
    focusSession: null,
    lastSessionEvaluation: null,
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
    // @req REQ-BEL-04
    observatoryLevels: createObservatoryLevels(),
    // @req REQ-BEL-05 — lazy-Init: 0/0 bedeutet "noch kein Tick", erstes Settlement
    // rechnet nichts rueckwirkend an (kein Inflations-Sprung bei frischem Stand).
    baseYieldAccrued: 0,
    baseYieldLastTickAt: 0,
    // @req REQ-BEL-06 / REQ-BEL-07 — Reaktor-Zustand (nur full sichtbar).
    energyCores: 0,
    relicCollection: [],
    // @req REQ-SOZ-02
    discoveredSectors: [],
    expeditionPending: 0,
    expeditionDeposited: 0,
    // @req REQ-ZIEL-01 (full)
    parkedRoutes: [],
    chronicle: [],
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
// Sternen-Routen (REQ-ZIEL-01, full-Erweiterung) — immer GENAU EINE aktive Route
// ---------------------------------------------------------------------------

function parkActiveInternal(state: TaskEngineState): TaskEngineState {
  const goal = getActiveMainGoal(state);
  if (!goal) return state;
  return {
    ...state,
    parkedRoutes: [
      { id: goal.id, name: goal.title, goal, archived: false },
      ...state.parkedRoutes,
    ],
    mainGoals: state.mainGoals.filter((g) => g.id !== goal.id),
    activeMainGoalId: null,
  };
}

/**
 * @req REQ-ZIEL-01 — Neue Sternen-Route: bisherige Route wird INTAKT beiseitegelegt;
 * die Buehne traegt fortan genau diese eine Route mit genau ihrem naechsten Schritt.
 */
export function createRoute(
  state: TaskEngineState,
  name: string,
  steps: string[],
): TaskEngineState {
  const trimmed = name.trim();
  if (trimmed.length === 0 || steps.length === 0) return state;
  const vacated = parkActiveInternal(state);
  const goal = buildGoal(trimmed, steps);
  return {
    ...vacated,
    mainGoals: [...vacated.mainGoals, goal],
    activeMainGoalId: goal.id,
    mode: 'ready',
  };
}

/** @req REQ-ZIEL-01 — Wechsel: aktuelle Route parken, Zielroute exakt restaurieren. */
export function switchRoute(state: TaskEngineState, routeId: string): TaskEngineState {
  const target = state.parkedRoutes.find((r) => r.id === routeId);
  if (!target) return state;
  const vacated = parkActiveInternal(state);
  return {
    ...vacated,
    parkedRoutes: vacated.parkedRoutes.filter((r) => r.id !== routeId),
    mainGoals: [...vacated.mainGoals, target.goal],
    activeMainGoalId: target.goal.id,
    mode: 'ready',
  };
}

/** @req REQ-ZIEL-01 — Nur abgeschlossene Routen archivieren; Buehne wird ruhig leer. */
export function archiveActiveRoute(state: TaskEngineState): TaskEngineState {
  const goal = getActiveMainGoal(state);
  if (!goal || !goal.completed) return state;
  const archived: ParkedRoute = { id: goal.id, name: goal.title, goal, archived: true };
  return {
    ...state,
    parkedRoutes: [archived, ...state.parkedRoutes.filter((r) => r.id !== goal.id)],
    mainGoals: state.mainGoals.filter((g) => g.id !== goal.id),
    activeMainGoalId: null,
    mode: 'idle',
  };
}

export interface RouteChip {
  id: string;
  name: string;
  isActive: boolean;
  archived: boolean;
}

/** @req REQ-ZIEL-01 — Umschalter-Daten: aktive Route + geparkte/archivierte. */
export function getRouteOverview(state: TaskEngineState): RouteChip[] {
  const active = getActiveMainGoal(state);
  const chips: RouteChip[] = [];
  if (active) {
    chips.push({ id: active.id, name: active.title, isActive: true, archived: false });
  }
  for (const r of state.parkedRoutes) {
    chips.push({ id: r.id, name: r.name, isActive: false, archived: r.archived });
  }
  return chips;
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

// ---------------------------------------------------------------------------
// Zeitgeschaetzte Fokussitzung (REQ-FOK-02) — freiwilliges Schild, Bonus ohne Strafe
// ---------------------------------------------------------------------------

/** @req REQ-FOK-02 — Startet eine Sitzung mit Schaetzung; Schild sitzungsweise freiwillig. */
export function startTimedFocusSession(
  state: TaskEngineState,
  estimatedMinutes: number,
  shieldActive: boolean,
  now: number,
): TaskEngineState {
  if (getActiveMainGoal(state) === null) return state;
  return {
    ...state,
    focusMode: true,
    mode: 'focussing',
    focusSession: startFocusSession({ estimatedMinutes, shieldActive, now }),
  };
}

/** @req REQ-FOK-02 — Schild hin- und herschalten (nur laufende Sitzung). */
export function toggleFocusShield(state: TaskEngineState): TaskEngineState {
  if (!state.focusSession) return state;
  return { ...state, focusSession: toggleShield(state.focusSession) };
}

/**
 * @req REQ-FOK-02 — Ruhige Abschluss-Auswertung: Schaetzbonus additiv bei Treffsicherheit;
 * UEberschreitung fuehrt NIEMALS zu Abzug oder Sanktion (penalized ist strukturell false).
 */
export function concludeFocusSession(state: TaskEngineState, now: number): TaskEngineState {
  if (!state.focusSession) return state;
  const ended = endFocusSession(state.focusSession, now);
  const evaluation = evaluateSession(ended, now);
  return {
    ...state,
    focusSession: ended,
    lastSessionEvaluation: evaluation,
    points: state.points + evaluation.bonusPoints,
    focusMode: false,
    mode: 'ready',
  };
}

// ---------------------------------------------------------------------------
// Sternwarte (REQ-BEL-04) — Fokus-Energie in Basisaufbau, ohne Decay/Timer
// ---------------------------------------------------------------------------

/**
 * @req REQ-BEL-04 — Upgrade: validiert, zieht exakte Kosten ab, hebt Stufe um 1.
 * Bei Ablehnung (zu wenig Energie, Cap, unbekanntes Modul) bleibt ALLES unveraendert.
 * @req REQ-BEL-05 — AK-YIELD-06: vor dem Stufensprung wird der Ertrag mit der ALTEN
 * Rate korrekt angerechnet (Settlement), danach laeuft er mit der NEUEN Rate weiter.
 */
export function upgradeObservatoryModule(
  state: TaskEngineState,
  moduleId: string,
  now: number = Date.now(),
): TaskEngineState {
  const check = checkUpgrade(state.observatoryLevels, moduleId, state.points);
  if (!check.ok) return state;
  const settled = settleBaseYield(
    state.baseYieldAccrued,
    getPassiveYieldPerMinute(
      state.observatoryLevels,
      getRelicRateBonusPerMinute(state.relicCollection),
    ),
    state.baseYieldLastTickAt,
    now,
  );
  const raised = raiseLevel(state.observatoryLevels, moduleId as ObservatoryModuleId);
  const def = getModuleDefinition(moduleId as ObservatoryModuleId);
  // @req REQ-ERF-03 — Positiv-Chronik: Modul-Ausbau verzeichnen.
  return {
    ...state,
    points: state.points - check.cost,
    observatoryLevels: raised,
    baseYieldAccrued: settled.accrued,
    baseYieldLastTickAt: settled.lastTickAt,
    chronicle: recordChronicle(
      state.chronicle,
      'module_upgraded',
      `${def?.name ?? moduleId} Stufe ${(raised[moduleId as ObservatoryModuleId] ?? 0)}`,
      now,
    ),
  };
}

export interface ObservatoryCard {
  id: ObservatoryModuleId;
  name: string;
  blurb: string;
  level: number;
  maxLevel: number;
  nextCost: number;
  nextEffect: string;
}

/** @req REQ-BEL-04 — Einschbaar: Stufe, Naechstkosten und passiver Efekt vor dem Kauf. */
export function getObservatoryCards(state: TaskEngineState): ObservatoryCard[] {
  return OBSERVATORY_MODULES.map((def) => {
    const level = state.observatoryLevels[def.id] ?? 0;
    return {
      id: def.id,
      name: def.name,
      blurb: def.blurb,
      level,
      maxLevel: getMaxModuleLevel(),
      nextCost: getUpgradeCost(level),
      nextEffect: def.levelEffects[Math.min(level, def.levelEffects.length - 1)] ?? '',
    };
  });
}

// ---------------------------------------------------------------------------
// Passiver Basis-Ertrag (REQ-BEL-05) — einsammelbar, ohne Verfall, mit Kappe
// ---------------------------------------------------------------------------

export interface BaseYieldView {
  /** Aktuelle Gesamt-Rate in Energie/Minute (transparent im HUD sichtbar). */
  ratePerMinute: number;
  /** Angelaufener, einsammelbarer Betrag (bis `now` fortgerechnet). */
  accrued: number;
  /** Faire Speicher-Kappe (rate * maxStoreMinutes); Ertrag bleibt darueber stehen. */
  maxStore: number;
  /** Fuellstand 0..1 fuer den Sammel-Kern. */
  fillFraction: number;
  /** Beitrag dieses Modul-Stufen-Sprungs (UI-Kachel). */
  moduleYieldPerMinute: number;
}

/**
 * @req REQ-BEL-05 / REQ-BEL-07 — Sicht auf den passiven Ertrag OHNE Seiteneffekt
 * (reine Projection). Die Rate enthaelt den dauerhaften Relikt-Mini-Bonus.
 * UI und Tests sehen identische Werte; das Settlement bleibt rein.
 */
export function getBaseYieldView(state: TaskEngineState, now: number): BaseYieldView {
  const rate = getPassiveYieldPerMinute(
    state.observatoryLevels,
    getRelicRateBonusPerMinute(state.relicCollection),
  );
  const settled = settleBaseYield(state.baseYieldAccrued, rate, state.baseYieldLastTickAt, now);
  const capForFraction = Math.max(settled.maxStore, 1);
  return {
    ratePerMinute: rate,
    accrued: settled.accrued,
    maxStore: settled.maxStore,
    fillFraction: Math.min(1, settled.accrued / capForFraction),
    moduleYieldPerMinute: getModuleYieldPerMinute(1),
  };
}

function roundEnergy(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * @req REQ-BEL-05 — Ertrag einsammeln: reiner additiver Gutschrift-Vorgang.
 * Gibt den gutgeschriebenen Betrag zurueck (0 = harmloser No-Op, keine Strafe,
 * keine Chronik-Spam); `accrued` resetted, `lastTickAt` auf jetzt.
 */
export function collectBaseYield(
  state: TaskEngineState,
  now: number,
): { state: TaskEngineState; granted: number } {
  const rate = getPassiveYieldPerMinute(
    state.observatoryLevels,
    getRelicRateBonusPerMinute(state.relicCollection),
  );
  const settled = settleBaseYield(state.baseYieldAccrued, rate, state.baseYieldLastTickAt, now);
  const granted = roundEnergy(settled.accrued);
  if (granted <= 0) {
    return {
      state: { ...state, baseYieldAccrued: 0, baseYieldLastTickAt: now },
      granted: 0,
    };
  }
  return {
    state: {
      ...state,
      points: state.points + granted,
      baseYieldAccrued: 0,
      baseYieldLastTickAt: now,
      // @req REQ-ERF-03 — Positiv-Chronik: geborgener Ertrag (gerundet, deterministisch).
      chronicle: recordChronicle(
        state.chronicle,
        'base_yield_collected',
        `Basis-Reaktor: +${granted.toLocaleString('de-DE', { maximumFractionDigits: 2 })} Energie geborgen`,
        now,
      ),
    },
    granted,
  };
}

// ---------------------------------------------------------------------------
// Reaktor-Ritual & Relikte (REQ-BEL-06 / REQ-BEL-07, full) + Willkommens-Bericht
// ---------------------------------------------------------------------------

/** @req REQ-BEL-06 — Reaktor-Sicht (Kerne, offene Chancen, Sammlung, Duplikat-Energie). */
export function getReactorOverview(state: TaskEngineState): ReactorView {
  return getReactorView(state);
}

/**
 * @req REQ-BEL-06 — Reaktor ueber die Factory ausloesen: verbraucht exakt 1 Kern,
 * liefert nie eine Niete (neues Relikt ODER Duplikat-Energie) und schlaegt bei
 * 0 Kernen sauber fehl (Struktur bleibt unveraendert).
 */
export function triggerReactor(
  state: TaskEngineState,
  rng: () => number = Math.random,
  now: number = Date.now(),
): ReactorActivationResult {
  return activateReactor(state, rng, now);
}

export interface WelcomeYieldSummary {
  /** Aufgelaufener, abholbarer Ertrag bis `now`. */
  amount: number;
  /** Operator-Schwelle, ab der das Willkommens-Modal erscheint. */
  threshold: number;
  /** True, wenn der Bericht gezeigt werden soll (straffrei, keine Dringlichkeit). */
  eligible: boolean;
}

/**
 * @req REQ-ERF-05 — Willkommens-Bericht: rein lesende Zusammenfassung des
 * aufgelaufenen passiven Ertrags; KEIN Mahn- oder Dringlichkeitscharakter.
 */
export function getWelcomeYieldSummary(
  state: TaskEngineState,
  now: number,
): WelcomeYieldSummary {
  const view = getBaseYieldView(state, now);
  const amount = roundEnergy(view.accrued);
  return {
    amount,
    threshold: WELCOME_YIELD_MINIMUM_ENERGY,
    eligible: amount >= WELCOME_YIELD_MINIMUM_ENERGY,
  };
}

// ---------------------------------------------------------------------------
// Eigene Missions-Schritte (REQ-ZIEL-01, full-Erweiterung)
// ---------------------------------------------------------------------------

/**
 * @req REQ-ZIEL-01 (full) — Eigenen Schritt direkt an die AKTIVE Route anhaengen;
 * ohne aktive Route wirkungslos (keine implizite Neugruendung, keine Strafe).
 * Der neue Schritt ist offen und rueckt erst nach den bestehenden offen Schritten vor.
 */
export function addStepToActiveGoal(
  state: TaskEngineState,
  title: string,
): TaskEngineState {
  const goal = getActiveMainGoal(state);
  const trimmed = title.trim();
  if (!goal || trimmed.length === 0) return state;
  const step: Step = { id: nextId('step'), title: trimmed, completed: false };
  return {
    ...state,
    mainGoals: state.mainGoals.map((g) =>
      g.id !== goal.id
        ? g
        : {
            ...g,
            steps: [...g.steps, step],
            activeStepId: g.activeStepId ?? step.id,
            completed: false,
          },
    ),
  };
}

// ---------------------------------------------------------------------------
// Space Debris (REQ-ERF-04) — uebernehmen oder verwerten, nie bestrafend
// ---------------------------------------------------------------------------

/**
 * @req REQ-ERF-04 — Fragment als Schrott verwerten: verlaesst den Orbit als 'done',
 * ein kleiner fixer Token (debrisSalvageBonus) wird additiv gutgeschrieben.
 * Kein Zufall, keine Frist-Kopplung, keine Wegnahme irgendwo anders.
 */
export function salvageBrainDumpEntry(
  state: TaskEngineState,
  id: string,
  now: number = Date.now(),
): TaskEngineState {
  const entry = state.brainDumpInbox.find((e) => e.id === id);
  if (!entry || entry.status !== 'inbox') return state;
  const boxed = state.brainDumpInbox.map((e) =>
    e.id === id ? { ...e, status: 'done' as const } : e,
  );
  return {
    ...state,
    brainDumpInbox: boxed,
    points: state.points + DEBRIS_SALVAGE_BONUS,
    // @req REQ-ERF-03 — Positiv-Chronik: Verwertung verzeichnen.
    chronicle: recordChronicle(
      state.chronicle,
      'debris_salvaged',
      `Truemmer verwertet: ${entry.text}`,
      now,
    ),
  };
}

/** @req REQ-ERF-04 — Orbit-Besatzung: alle Inbox-Eintraege als schwebende Fragmente. */
export function getOrbitDebris(state: TaskEngineState): BrainDumpEntry[] {
  return state.brainDumpInbox.filter((e) => e.status === 'inbox');
}

// ---------------------------------------------------------------------------
// Sternenatlas & Expedition (REQ-SOZ-02) — permanent, straffrei, ohne Ranking
// ---------------------------------------------------------------------------

/**
 * @req REQ-SOZ-02 — Kartierung: nur entsperrte, unbekannte Sektoren; sonst Identitaet.
 * Entfernen ist strukturell unmoeglich (kein Pfad senkt discoveredSectors).
 */
export function discoverSkySector(state: TaskEngineState, sectorId: string): TaskEngineState {
  const sid = sectorId as SkySectorId;
  if (!SKY_SECTORS.some((s) => s.id === sid)) return state;
  if (state.discoveredSectors.includes(sid)) return state;
  if (!isSectorUnlocked(state.observatoryLevels, sid)) return state;
  const def = SKY_SECTORS.find((s) => s.id === sid);
  return {
    ...state,
    discoveredSectors: discoverInto(state.discoveredSectors, sid),
    // @req REQ-ERF-03 — Positiv-Chronik: Sektor kartiert.
    chronicle: recordChronicle(state.chronicle, 'sector_discovered', def?.name ?? sid, Date.now()),
  };
}

/** @req REQ-SOZ-02 — Freiwillige Einzahlung des ganzen Potentials; 0 bleibt harmlos. */
export function depositExpeditionContribution(state: TaskEngineState): TaskEngineState {
  const moved = depositPendingCalculated(state.expeditionDeposited, state.expeditionPending);
  if (moved.pending === state.expeditionPending && moved.deposited === state.expeditionDeposited) {
    return state;
  }
  const amount = moved.deposited - state.expeditionDeposited;
  return {
    ...state,
    expeditionDeposited: moved.deposited,
    expeditionPending: moved.pending,
    // @req REQ-ERF-03 — Positiv-Chronik: Beitrag eingebracht.
    chronicle: recordChronicle(
      state.chronicle,
      'expedition_deposited',
      `+${amount} Beitraege eingebracht`,
      Date.now(),
    ),
  };
}

/** @req REQ-SOZ-02 — Atlas-Ansicht (Sperrgruende sichtbar). */
export function getAtlasView(state: TaskEngineState): AtlasCard[] {
  return getAtlasCards(state.observatoryLevels, state.discoveredSectors);
}

/** @req REQ-SOZ-02 — Expeditions-Meter ohne Individual-Ranking. */
export function getExpeditionView(state: TaskEngineState): ExpeditionMeter {
  return getExpeditionMeter(state.expeditionDeposited, state.expeditionPending);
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
  const finishingStep = goal.steps.find((s) => s.id === goal.activeStepId) ?? null;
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
  const rewarded = applyStepReward(advanced, { isSmallTask: true, rng: opts.rng, now: opts.now });
  // @req REQ-BEL-06 — Mikro-Kick: Jeder Schritt vergibt exakt 1 physischen Energie-Kern
  // (fix, ohne Degression, ohne Verfall — Treibstoff fuer das Reaktor-Ritual).
  const cored: TaskEngineState = { ...rewarded, energyCores: rewarded.energyCores + 1 };
  // @req REQ-SOZ-02 — jeder Schritt erhoehrt das freiwillige Expeditions-Potential.
  // @req REQ-ERF-03 — Positiv-Chronik: Schritt-Abschluss verzeichnen.
  return {
    ...cored,
    expeditionPending: cored.expeditionPending + 1,
    chronicle: recordChronicle(
      cored.chronicle,
      'step_completed',
      finishingStep ? finishingStep.title : 'Schritt',
      opts.now ?? Date.now(),
    ),
  };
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
  opts: { dueAt?: number } = {},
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
    ...(opts.dueAt !== undefined ? { dueAt: opts.dueAt } : {}),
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
// Ueberfaelligkeit (REQ-ERF-02) — sanfte Wiederansicht, niemals Bestrafung
// ---------------------------------------------------------------------------

/**
 * @req REQ-ERF-02 — Inbox-Eintraege mit verstrichener Frist (aelteste zuerst).
 * Nur Status 'inbox' zaehlt; ohne dueAt/zukunftige Frist/anderer Status nie ueberfaellig.
 */
export function getOverdueInboxItems(state: TaskEngineState, now: number): BrainDumpEntry[] {
  return state.brainDumpInbox
    .filter((e) => e.status === 'inbox' && e.dueAt !== undefined && e.dueAt < now)
    .sort((a, b) => (a.dueAt as number) - (b.dueAt as number));
}

/**
 * @req REQ-ERF-02 — Ein-Klick-UEbernahme: wandert als naechsten offenen Schritt ins aktive
 * Hauptziel (oder begruendet ein neues); Originaltext bleibt erhalten, keine Strafe.
 */
export function adoptInboxItem(state: TaskEngineState, id: string): TaskEngineState {
  const entry = state.brainDumpInbox.find((e) => e.id === id);
  if (!entry || entry.status !== 'inbox') return state;
  const boxed = state.brainDumpInbox.map((e) =>
    e.id === id ? { ...e, status: 'adopted' as const } : e,
  );
  const goal = getActiveMainGoal(state);
  if (goal) {
    const step: Step = { id: nextId('step'), title: entry.text, completed: false };
    const steps = [...goal.steps, step];
    const updatedGoal: MainGoal = {
      ...goal,
      steps,
      activeStepId: goal.activeStepId ?? step.id,
      completed: false,
    };
    return {
      ...state,
      brainDumpInbox: boxed,
      mainGoals: state.mainGoals.map((g) => (g.id === goal.id ? updatedGoal : g)),
    };
  }
  return setActiveMainGoal({ ...state, brainDumpInbox: boxed }, entry.text, [entry.text]);
}

// ---------------------------------------------------------------------------
// Lokale Belege (REQ-ERF-03) — freiwillig, rein lokal, ohne Bonuskopplung
// ---------------------------------------------------------------------------

/**
 * @req REQ-ERF-03 — Freiwillige Belegnotiz am aktiven Schritt, rein lokal persistiert.
 * Explizit KEINE Punkte-Aenderung (weder Bonus noch Abzug); leere Notizen werden ignoriert.
 */
export function recordEvidenceOnActiveStep(
  state: TaskEngineState,
  note: string,
): TaskEngineState {
  const goal = getActiveMainGoal(state);
  if (!goal || !goal.activeStepId) return state;
  const trimmed = note.trim();
  if (trimmed.length === 0) return state;
  const stamp = Date.now();
  return {
    ...state,
    mainGoals: state.mainGoals.map((g) =>
      g.id !== goal.id
        ? g
        : {
            ...g,
            steps: g.steps.map((s) =>
              s.id === goal.activeStepId
                ? { ...s, evidenceNote: trimmed, evidenceRecordedAt: s.evidenceRecordedAt ?? stamp }
                : s,
            ),
          },
    ),
  };
}

// ---------------------------------------------------------------------------
// Asynchroner Aktivitaetsstrom (REQ-SOZ-01) — Body Doubling, geringe Mutualitaet
// ---------------------------------------------------------------------------

export interface ActivitySample {
  id: string;
  actor: string;
  verb: string;
  topic: string;
  agoHours: number;
  kind: 'sample';
}

export const ACTIVITY_DISCLAIMER = 'Observatoriums-Frequenz · Simulierte Gefährten-Signale';

/** @req REQ-SOZ-01 — Festgesetzte Beispieldaten; Praesenz ohne Leistungserwartung. */
export const SYNTHETIC_ACTIVITY_FEED: ActivitySample[] = [
  { id: 'feed_1', actor: 'Samira', verb: 'hat begonnen', topic: 'Literatur-Review', agoHours: 3, kind: 'sample' },
  { id: 'feed_2', actor: 'Ben', verb: 'ordnet nebenbei', topic: 'Versuchsdaten', agoHours: 7, kind: 'sample' },
  { id: 'feed_3', actor: 'Marlene', verb: 'bleibt bei', topic: 'Abstract-Feinschliff', agoHours: 11, kind: 'sample' },
  { id: 'feed_4', actor: 'Ilja', verb: 'notiert fuer später', topic: 'Diagrammfarben', agoHours: 26, kind: 'sample' },
];

/** @req REQ-SOZ-01 — thesis liefert Samples; full bleibt inhaltsleer (keine Fake-Daten). */
export function getActivityFeed(state: TaskEngineState): ActivitySample[] {
  return state.buildMode === 'thesis' ? SYNTHETIC_ACTIVITY_FEED : [];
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
  // @req REQ-FOK-02
  startTimedFocusSession(estimatedMinutes: number, shieldActive: boolean): void;
  toggleFocusShield(): void;
  concludeFocusSession(): void;
  completeActiveStep(): void;
  captureBrainDump(text: string): void;
  triageBrainDump(id: string): void;
  // @req REQ-ERF-02
  adoptInboxItem(id: string): void;
  // @req REQ-ERF-03
  recordEvidence(note: string): void;
  // @req REQ-BEL-04
  upgradeModule(moduleId: string): void;
  // @req REQ-BEL-05 (full) — passiven Basis-Ertrag einsammeln; Rueckgabe = Gutgeschriebenes.
  collectBaseYield(): number;
  // @req REQ-BEL-06 (full) — Reaktor ausloesen; Ergebnis nie eine Niete.
  activateReactor(): ReactorActivationResult;
  // @req REQ-ZIEL-01 (full) — eigenen Schritt an die aktive Route anhaengen.
  addStepToActiveGoal(title: string): void;
  // @req REQ-ERF-04 (full) — Debris-Fragment als Schrott verwerten.
  salvageDebris(id: string): void;
  // @req REQ-SOZ-02
  discoverSector(sectorId: string): void;
  depositExpedition(): void;
  // @req REQ-ZIEL-01 (full) — Kampagnen-Routing
  createRoute(name: string, steps: string[]): void;
  switchRoute(routeId: string): void;
  archiveActiveRoute(): void;
  // @req REQ-ERF-03 (full) — Spielstand-Sicherung
  exportSave(): string;
  importSave(raw: string): { ok: boolean; message: string };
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
    // @req REQ-FOK-02
    startTimedFocusSession: (minutes, shield) =>
      commit(startTimedFocusSession(state, minutes, shield, now())),
    toggleFocusShield: () => commit(toggleFocusShield(state)),
    concludeFocusSession: () => commit(concludeFocusSession(state, now())),
    completeActiveStep: () => commit(completeActiveStep(state, { rng, now: now() })),
    captureBrainDump: (text) => commit(captureBrainDump(state, text)),
    triageBrainDump: (id) => commit(triageBrainDump(state, id)),
    // @req REQ-ERF-02
    adoptInboxItem: (id) => commit(adoptInboxItem(state, id)),
    // @req REQ-ERF-03
    recordEvidence: (note) => commit(recordEvidenceOnActiveStep(state, note)),
    // @req REQ-BEL-04
    upgradeModule: (moduleId) => commit(upgradeObservatoryModule(state, moduleId, now())),
    // @req REQ-BEL-05 (full)
    collectBaseYield: () => {
      const result = collectBaseYield(state, now());
      commit(result.state);
      return result.granted;
    },
    // @req REQ-BEL-06 (full) — Reaktor-Ritual: nur bei Erfolg committen.
    activateReactor: () => {
      const result = triggerReactor(state, rng, now());
      if (result.ok) commit(result.state);
      return result;
    },
    // @req REQ-ZIEL-01 (full)
    addStepToActiveGoal: (title) => commit(addStepToActiveGoal(state, title)),
    // @req REQ-ERF-04 (full)
    salvageDebris: (id) => commit(salvageBrainDumpEntry(state, id, now())),
    // @req REQ-SOZ-02
    discoverSector: (sectorId) => commit(discoverSkySector(state, sectorId)),
    depositExpedition: () => commit(depositExpeditionContribution(state)),
    // @req REQ-ZIEL-01 (full)
    createRoute: (name, steps) => commit(createRoute(state, name, steps)),
    switchRoute: (routeId) => commit(switchRoute(state, routeId)),
    archiveActiveRoute: () => commit(archiveActiveRoute(state)),
    // @req REQ-ERF-03 (full)
    exportSave: () => serializeSave(state),
    importSave: (raw) => {
      const parsed = parseSaveEnvelope(raw);
      if (!parsed.ok) return { ok: false, message: parsed.reason };
      const normalized = {
        ...createInitialState(buildMode),
        ...(parsed.state as Partial<TaskEngineState>),
      } as TaskEngineState;
      normalized.buildMode = buildMode;
      commit(normalized);
      return { ok: true, message: 'ok' };
    },
    enterEmergencyMode: () => commit(enterEmergencyMode(state)),
    completeEmergencyTask: () => commit(completeEmergencyTask(state)),
    exitEmergencyMode: () => commit(exitEmergencyMode(state)),
  };
}

// Validitätshelfer für UI / Tests
export { clampNumeric };
export type {
  SensoryMode,
  BuildMode,
  TransparencySnapshot,
  FocusSessionState,
  SessionEvaluation,
  AtlasCard,
  ExpeditionMeter,
  ChronicleEntry,
};
export type {
  ReactorActivationResult,
  ReactorView,
  RelicRarity,
  DioramaRelicDef,
  RarityChance,
} from './reactorEngine.ts';
export { DIORAMA_RELICS, DIORAMA_RELIC_IDS, getRelicDef } from './reactorEngine.ts';
