// Single Source of Truth aller Spieltypen von NACHTWACHE α (Studio-Iteration 1).
// @req NJ-ISOLATION — Blattmodul: keine Imports aus bestehenden App-Modulen.

export type Sense = 'calm' | 'balanced' | 'vivid';
export type UpgradeKind = 'eggs' | 'tether' | 'mirror';
export type MoodTier = 'quiet' | 'attentive' | 'glowing';

export interface JamTask {
  id: string;
  label: string;
  createdAt: number;
  // @req NJ-NODEGRA — abgeschlossene Records frieren ein (doneAt gesetzt = immutabel).
  doneAt?: number;
  // @req NJ-NOSANCTION — Frist rein informativ (violett), nie sanktioniert.
  dueTs?: number;
  groupId?: string;
}

export interface JamStar {
  id: string;
  taskId: string;
  label: string;
  azDeg: number;
  alt01: number;
  litAt: number;
  hueShift: number;
  /** Laufzeitcache: projizierte Virtuell-Koordinate (je Tick neu rotiert). */
  rx: number;
  ry: number;
  /** Laufzeit-Flare nach Zeremonie-Pop (nicht serialisiert). */
  flareUntil?: number;
}

export type SavedStar = Omit<JamStar, 'rx' | 'ry' | 'flareUntil'>;

export interface JamSave {
  v: 1;
  createdAt: number;
  lastSeenAt: number;
  photons: number;
  sparks: number;
  lifetimePhotons: number;
  tasksDoneCount: number;
  tasks: JamTask[];
  stars: SavedStar[];
  upgrades: { eggs: number; tether: number; mirror: number };
  ignitionStage: number;
  focus: { taskId: string; startedAtEpoch: number } | null;
  onboardingBeat: number;
  settings: { sense?: Sense; muted?: boolean };
  // @req NJ-COPRES — Ko-Präsenz-Haken: bleibt 0, wird nie gerendert.
  reserved: { otherGuardiansOnline: number };
}

export function createFreshSave(now: number): JamSave {
  return {
    v: 1,
    createdAt: now,
    lastSeenAt: now,
    photons: 0,
    sparks: 0,
    lifetimePhotons: 0,
    tasksDoneCount: 0,
    tasks: [],
    stars: [],
    upgrades: { eggs: 0, tether: 0, mirror: 0 },
    ignitionStage: 0,
    focus: null,
    onboardingBeat: 1,
    settings: {},
    reserved: { otherGuardiansOnline: 0 },
  };
}

// --- Laufzeit-Objekte (nicht serialisiert) -------------------------------

export interface DroneRT {
  id: number;
  phase: 'emerge' | 'outbound' | 'harvest' | 'return' | 'linger';
  phaseUntil: number;
  x: number;
  y: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  targetStar: number;
  cargo: number;
  cargoValue: number;
  boostedDeparture: boolean;
  trail: number[];
  jitter: number;
  spawnAt: number;
  /** Dauer der aktiven Flugleg (fuer stabiles Lerping). */
  legDur: number;
  /** Quadratischer Bezier-Kontrollpunkt der aktiven Leg (gebogene Bahnen). */
  ctrlX?: number;
  ctrlY?: number;
  /** Phase fuer sanftes Schlingern entlang der Bahn (nur Show). */
  weavePhase?: number;
  /** Overdrive-Kick-Zeitstempel fuer seitlichen Impuls (nur Show). */
  scatterAt?: number;
}

export interface MoteRT {
  x: number;
  y: number;
  vy: number;
  drift: number;
  born: number;
  ttl: number;
  size: number;
}

export interface BeamRT {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  born: number;
  ttl: number;
  width: number;
  tone: 'ceremony' | 'ambient';
}

export interface FloatRT {
  text: string;
  x: number;
  y: number;
  born: number;
  ttl: number;
  tone: 'reward' | 'info';
}

export interface ShockwaveRT {
  x: number;
  y: number;
  born: number;
  ttl: number;
  r0: number;
  r1: number;
}

export interface CeremonyEvent {
  atMs: number;
  kind: 'audio' | 'squash' | 'beam' | 'pop' | 'kick' | 'float' | 'flag' | 'beatAdvance';
  cue?: string;
  note?: number;
  starIndex?: number;
  text?: string;
  tone?: 'reward' | 'info';
  flag?: 'overdrive';
  nextBeat?: number;
}

export interface CeremonyRT {
  events: CeremonyEvent[];
  cursor: number;
  startMs: number;
}

export interface SimView {
  scale: number;
  ox: number;
  oy: number;
  w: number;
  h: number;
}

export interface UpgradeView {
  kind: UpgradeKind;
  level: number;
  cost: number;
  exhausted: boolean;
  reason: string | null;
  affordable: boolean;
}

export interface JamSnapshot {
  photons: number;
  photonRatePerMin: number;
  sparks: number;
  stage: number;
  stageName: string;
  starsLit: number;
  drones: number;
  tasksDoneCount: number;
  capacityNext: number;
  speedFactor: number;
  mirrorMult: number;
  tasksOpen: JamTask[];
  tasksRecentlyDone: JamTask[];
  focus: null | { taskId: string; label: string; fill01: number };
  comboStep: number;
  overdriveActive: boolean;
  meditating: boolean;
  beat: number;
  upgrades: UpgradeView[];
  ignition: { cost: number | null; affordable: boolean; have: number };
  welcome: { amount: number; gapMin: number } | null;
  muted: boolean;
  storageOk: boolean;
  fps: number;
  view: SimView;
  notice: string | null;
}

export const STAGE_NAMES = ['Glimmen', 'Flackern', 'Flamme', 'Fernecho'] as const;

// --- Render-Vertrag (strukturelle Sicht auf den Simulationszustand) --------

import type { ParticlePool } from './render/layers/ParticlePool.ts';

export interface RenderState {
  nowMs: number;
  stars: JamStar[];
  drones: DroneRT[];
  motes: MoteRT[];
  beams: BeamRT[];
  shocks: ShockwaveRT[];
  pool: ParticlePool;
  rotDeg: number;
  squashT: number;
  shakeMag: number;
  ignitionStage: number;
  upgrades: { eggs: number; tether: number; mirror: number };
  focus: { taskId: string; startedAtEpoch: number } | null;
  focusElapsedMs: number;
  hover: UpgradeKind | null;
  meditating: boolean;
  sense: Sense;
  onboardingBeat: number;
  overdriveUntilMs: number;
  comboStep: number;
  lastCompletionMs: number;
  debugVisible: boolean;
  fps: number;
  view: SimView;
}
