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
  type BrainDumpEntry,
  type EmergencyTask,
  type MainGoal,
  type RewardEvent,
  type SensoryMode,
  type Step,
  type TaskEngine,
  type TaskEngineState,
  type TransparencySnapshot,
} from '../core/taskEngine.ts';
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
  const [, forceRender] = useReducer((n: number) => n + 1, 0);
  const [transparencyOpen, setTransparencyOpen] = useState(false);

  useEffect(() => {
    if (engine.getState().mainGoals.length === 0) {
      engine.setActiveMainGoal(SAMPLE_GOAL.title, SAMPLE_GOAL.steps);
      forceRender();
    }
  }, [engine]);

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
