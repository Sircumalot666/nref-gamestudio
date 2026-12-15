// @req REQ-REI-01
// @req REQ-ZIEL-01
// @req REQ-FOK-01
// @req REQ-ERF-01
// @req REQ-NOT-01
import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createTaskEngine,
  getActiveMainGoal,
  getVisibleStep,
  getRewardTransparency,
  getOverdueInboxItems,
  getActivityFeed,
  getObservatoryCards,
  getAtlasView,
  getExpeditionView,
  getRouteOverview,
  getBaseYieldView,
  getOrbitDebris,
  getReactorOverview,
  getWelcomeYieldSummary,
  ACTIVITY_DISCLAIMER,
  type ActivitySample,
  type AtlasCard,
  type BaseYieldView,
  type ExpeditionMeter,
  type ObservatoryCard,
  type ReactorActivationResult,
  type ReactorView,
  type WelcomeYieldSummary,
  type RouteChip,
  type ChronicleEntry,
  type BrainDumpEntry,
  type EmergencyTask,
  type FocusSessionState,
  type MainGoal,
  type RewardEvent,
  type SensoryMode,
  type SessionEvaluation,
  type Step,
  type TaskEngine,
  type TaskEngineState,
  type TransparencySnapshot,
} from '../core/taskEngine.ts';
import { isAudioEnabled, setAudioEnabled } from '../core/gameSfx.ts';
import type { BuildMode } from '../config/designParameters.ts';

export interface SensoryProfile {
  mode: SensoryMode;
  backgroundAnimation: boolean;
  transitionDuration: number;
  progressDensity: 'reduced' | 'standard' | 'full';
  particleFeedback: boolean;
  rewardAccentAnimated: boolean;
  audio: 'none' | 'subtle' | 'active';
  contrast: 'reduced' | 'standard' | 'high';
}

// @req REQ-REI-01 — Konkrete Reiz-Stufen aus DESIGN_SYSTEM.md §Reiz-Stufen.
export function getSensoryProfile(mode: SensoryMode): SensoryProfile {
  switch (mode) {
    case 'calm':
      return {
        mode: 'calm',
        backgroundAnimation: false,
        transitionDuration: 0,
        progressDensity: 'reduced',
        particleFeedback: false,
        rewardAccentAnimated: false,
        audio: 'none',
        contrast: 'reduced',
      };
    case 'vivid':
      return {
        mode: 'vivid',
        backgroundAnimation: true,
        transitionDuration: 0.25,
        progressDensity: 'full',
        particleFeedback: true,
        rewardAccentAnimated: true,
        audio: 'active',
        contrast: 'high',
      };
    case 'balanced':
    default:
      return {
        mode: 'balanced',
        backgroundAnimation: false,
        transitionDuration: 0.25,
        progressDensity: 'standard',
        particleFeedback: false,
        rewardAccentAnimated: true,
        audio: 'subtle',
        contrast: 'standard',
      };
  }
}

interface SensoryContextValue {
  buildMode: BuildMode;
  sensoryMode: SensoryMode;
  profile: SensoryProfile;
  state: TaskEngineState;
  activeMainGoal: MainGoal | null;
  visibleStep: Step | null;
  brainDumpInbox: BrainDumpEntry[];
  focusMode: boolean;
  emergencyMode: boolean;
  emergencyTask: EmergencyTask | null;
  // @req REQ-BEL-01 / REQ-BEL-02
  points: number;
  lastReward: RewardEvent | null;
  rewardTransparency: TransparencySnapshot;
  transparencyOpen: boolean;
  openTransparency: () => void;
  closeTransparency: () => void;
  // @req REQ-ERF-02 — sanft wiedergekehrte Eintraege (Ruhe-Violett).
  overdueInbox: BrainDumpEntry[];
  adoptInbox: (id: string) => void;
  // @req REQ-ERF-03 — freiwilliger lokaler Beleg.
  recordEvidence: (note: string) => void;
  // @req REQ-FOK-02 — Sitzungssteuerung.
  focusSession: FocusSessionState | null;
  lastSessionEvaluation: SessionEvaluation | null;
  startTimedSession: (minutes: number, shield: boolean) => void;
  toggleShield: () => void;
  concludeSession: () => void;
  // @req REQ-SOZ-01 — asynchroner Aktivitaetsstrom (Samples).
  activityFeed: ActivitySample[];
  activityDisclaimer: string;
  // @req REQ-BEL-04 — Sternwarte (full).
  observatoryCards: ObservatoryCard[];
  upgradeObs: (moduleId: string) => void;
  // @req REQ-BEL-05 (full) — passiver Basis-Ertrag: Live-Snapshot + Sammeln.
  getBaseYieldSnapshot: (now?: number) => BaseYieldView;
  collectBaseYieldAction: () => number;
  // @req REQ-BEL-06 / REQ-BEL-07 (full) — Reaktor-Ritual, Kerne, Relikt-Sammlung.
  energyCores: number;
  reactorView: ReactorView;
  activateReactorAction: () => ReactorActivationResult;
  // @req REQ-ERF-05 (full) — Willkommens-Bericht ueber aufgelaufenen Ertrag.
  getWelcomeSummary: () => WelcomeYieldSummary;
  // @req REQ-ERF-04 (full) — Space Debris im Orbit.
  orbitDebris: BrainDumpEntry[];
  salvageDebrisAction: (id: string) => void;
  // @req REQ-ZIEL-01 (full) — eigene Etappenziele direkt an die Mission anhaengen.
  addStepAction: (title: string) => void;
  // @req REQ-REI-02 — Audio-Toggle (Standard AUS; calm strukturell stumm).
  audioEnabled: boolean;
  setAudioEnabledAction: (enabled: boolean) => void;
  // @req REQ-SOZ-02 — Sternenatlas & Expedition (full).
  atlasCards: AtlasCard[];
  expedition: ExpeditionMeter;
  discoverSectorAction: (sectorId: string) => void;
  depositExpeditionAction: () => void;
  // @req REQ-ZIEL-01 (full) — Sternen-Routen.
  routeChips: RouteChip[];
  activeGoalCompleted: boolean;
  createRouteAction: (name: string, stepsCsv: string) => void;
  switchRouteAction: (routeId: string) => void;
  archiveRouteAction: () => void;
  // @req REQ-ERF-03 (full) — Chronik & Backup.
  chronicleEntries: ChronicleEntry[];
  chronicleOpen: boolean;
  openChronicle: () => void;
  closeChronicle: () => void;
  exportSaveAction: () => string;
  importSaveAction: (raw: string) => { ok: boolean; message: string };
  setSensoryMode: (mode: SensoryMode) => void;
  setMainGoal: (title: string, steps: string[]) => void;
  enterFocusMode: () => void;
  exitFocusMode: () => void;
  completeActiveStep: () => void;
  captureBrainDump: (text: string) => void;
  enterEmergencyMode: () => void;
  completeEmergencyTask: () => void;
  exitEmergencyMode: () => void;
}

const SensoryContext = createContext<SensoryContextValue | null>(null);

const SAMPLE_GOAL = {
  title: 'Sprint 1 — Fundament & Core-Interface',
  steps: [
    'Spezifikation gefasst',
    'Core-Engine umgesetzt',
    'Atmosphärisches Interface gebaut',
    'E2E-Screenshots erstellt',
    'Sprint verankert',
  ],
};

export function SensoryProvider({ children }: { children: ReactNode }) {
  const buildMode: BuildMode =
    (import.meta.env.VITE_APP_MODE as BuildMode) || 'thesis';

  const engineRef = useRef<TaskEngine | null>(null);
  if (engineRef.current === null) {
    engineRef.current = createTaskEngine(buildMode);
  }
  const engine = engineRef.current;

  // @req REQ-REI-01 — synthetische Beispieldaten in thesis (kein leerer Zustand).
  // full: bewusst KEINE Dummy-Mission — Nutzer legen eigene Routen an.
  const [, forceRender] = useReducer((n: number) => n + 1, 0);
  const [transparencyOpen, setTransparencyOpen] = useState(false);
  const [chronicleOpen, setChronicleOpen] = useState(false);
  const [audioEnabled, setAudioEnabledState] = useState(() => isAudioEnabled());

  useEffect(() => {
    if (buildMode === 'thesis' && engine.getState().mainGoals.length === 0) {
      engine.setActiveMainGoal(SAMPLE_GOAL.title, SAMPLE_GOAL.steps);
      forceRender();
    }
  }, [engine, buildMode]);

  // Wert wird bei jedem (forced) Render frisch abgeleitet.
  const state = engine.getState();
  const value: SensoryContextValue = {
    buildMode,
    sensoryMode: state.sensoryMode,
    profile: getSensoryProfile(state.sensoryMode),
    state,
    activeMainGoal: getActiveMainGoal(state),
    visibleStep: getVisibleStep(state),
    brainDumpInbox: state.brainDumpInbox,
    focusMode: state.focusMode,
    emergencyMode: state.emergencyMode,
    emergencyTask: state.emergencyTask,
    // @req REQ-BEL-01 / REQ-BEL-02
    points: state.points,
    lastReward: state.lastReward,
    rewardTransparency: getRewardTransparency(state),
    transparencyOpen,
    openTransparency: () => setTransparencyOpen(true),
    closeTransparency: () => setTransparencyOpen(false),
    // @req REQ-ERF-02
    overdueInbox: getOverdueInboxItems(state, Date.now()),
    adoptInbox: (id) => {
      engine.adoptInboxItem(id);
      forceRender();
    },
    // @req REQ-ERF-03
    recordEvidence: (note) => {
      engine.recordEvidence(note);
      forceRender();
    },
    // @req REQ-FOK-02
    focusSession: state.focusSession,
    lastSessionEvaluation: state.lastSessionEvaluation,
    startTimedSession: (minutes, shield) => {
      engine.startTimedFocusSession(minutes, shield);
      forceRender();
    },
    toggleShield: () => {
      engine.toggleFocusShield();
      forceRender();
    },
    concludeSession: () => {
      engine.concludeFocusSession();
      forceRender();
    },
    // @req REQ-SOZ-01
    activityFeed: getActivityFeed(state),
    activityDisclaimer: ACTIVITY_DISCLAIMER,
    // @req REQ-BEL-04
    observatoryCards: getObservatoryCards(state),
    upgradeObs: (moduleId) => {
      engine.upgradeModule(moduleId);
      forceRender();
    },
    // @req REQ-BEL-05 (full) — Live-Snapshot ohne Seiteneffekt + additives Sammeln.
    getBaseYieldSnapshot: (now) => getBaseYieldView(engine.getState(), now ?? Date.now()),
    collectBaseYieldAction: () => {
      const granted = engine.collectBaseYield();
      forceRender();
      return granted;
    },
    // @req REQ-BEL-06 / REQ-BEL-07 (full) — Reaktor: Kern-Zaehler, offene Sicht, Ritual.
    energyCores: state.energyCores,
    reactorView: getReactorOverview(state),
    activateReactorAction: () => {
      const result = engine.activateReactor();
      forceRender();
      return result;
    },
    // @req REQ-ERF-05 (full) — straffreie Willkommens-Zusammenfassung.
    getWelcomeSummary: () => getWelcomeYieldSummary(engine.getState(), Date.now()),
    // @req REQ-ERF-04 (full)
    orbitDebris: getOrbitDebris(state),
    salvageDebrisAction: (id) => {
      engine.salvageDebris(id);
      forceRender();
    },
    // @req REQ-ZIEL-01 (full)
    addStepAction: (title) => {
      engine.addStepToActiveGoal(title);
      forceRender();
    },
    // @req REQ-REI-02 — Audio-Toggle lokal persistiert.
    audioEnabled,
    setAudioEnabledAction: (enabled) => {
      setAudioEnabled(enabled);
      setAudioEnabledState(enabled);
    },
    // @req REQ-SOZ-02
    atlasCards: getAtlasView(state),
    expedition: getExpeditionView(state),
    discoverSectorAction: (sectorId) => {
      engine.discoverSector(sectorId);
      forceRender();
    },
    depositExpeditionAction: () => {
      engine.depositExpedition();
      forceRender();
    },
    // @req REQ-ZIEL-01 (full)
    routeChips: getRouteOverview(state),
    activeGoalCompleted: getActiveMainGoal(state)?.completed ?? false,
    createRouteAction: (name, stepsCsv) => {
      engine.createRoute(name, stepsCsv.split(',').map((s) => s.trim()).filter(Boolean));
      forceRender();
    },
    switchRouteAction: (routeId) => {
      engine.switchRoute(routeId);
      forceRender();
    },
    archiveRouteAction: () => {
      engine.archiveActiveRoute();
      forceRender();
    },
    // @req REQ-ERF-03 (full)
    chronicleEntries: state.chronicle,
    chronicleOpen,
    openChronicle: () => setChronicleOpen(true),
    closeChronicle: () => setChronicleOpen(false),
    exportSaveAction: () => engine.exportSave(),
    importSaveAction: (raw) => {
      const result = engine.importSave(raw);
      if (result.ok) forceRender();
      return result;
    },
    setSensoryMode: (mode) => {
      engine.setSensoryMode(mode);
      forceRender();
    },
    setMainGoal: (title, steps) => {
      engine.setActiveMainGoal(title, steps);
      forceRender();
    },
    enterFocusMode: () => {
      engine.enterFocusMode();
      forceRender();
    },
    exitFocusMode: () => {
      engine.exitFocusMode();
      forceRender();
    },
    completeActiveStep: () => {
      engine.completeActiveStep();
      forceRender();
    },
    captureBrainDump: (text) => {
      engine.captureBrainDump(text);
      forceRender();
    },
    enterEmergencyMode: () => {
      engine.enterEmergencyMode();
      forceRender();
    },
    completeEmergencyTask: () => {
      engine.completeEmergencyTask();
      forceRender();
    },
    exitEmergencyMode: () => {
      engine.exitEmergencyMode();
      forceRender();
    },
  };

  return (
    <SensoryContext.Provider value={value}>{children}</SensoryContext.Provider>
  );
}

export function useSensory(): SensoryContextValue {
  const ctx = useContext(SensoryContext);
  if (!ctx) {
    throw new Error('useSensory muss innerhalb von <SensoryProvider> genutzt werden.');
  }
  return ctx;
}

export function useBuildMode(): BuildMode {
  return useContext(SensoryContext)!.buildMode;
}
