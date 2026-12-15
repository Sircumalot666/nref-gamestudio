// Zentrale Tuning-Konstanten der Studio-Iteration 1 („NACHTWACHE α · Fundament").
// Bewusste, protokollierte Ausnahme von der Zentralregel (studio/ITERATIONS.md §3.4):
// Isolation schlaegt Zentralitaet — der thesis-Build bleibt byteidentisch unberuehrt.
// Jede Konstante traegt ihre Bezugs-ID.

import type { Sense } from '../engine/simTypes.ts';

// --- Buehne -----------------------------------------------------------------
export const VIEW_W = 1600;
export const VIEW_H = 900;
export const DPR_MAX = 2;

// --- Weltanker (virtuelle Koordinaten, ITERATIONS.md §6.3) --------------------
export const ANCHOR_CORE = { x: 800, y: 560, r: 46 } as const;
export const ANCHOR_HATCH = { x: 868, y: 520 } as const;
export const ANCHOR_LANTERN = { x: 1395, y: 380 } as const;
export const ANCHOR_MIRROR = { x: 655, y: 610 } as const;
export const ANCHOR_TOWER = { x: 190, y: 330 } as const;
export const ANCHOR_TELESCOPE = { x: 1245, y: 300 } as const;

export const DOME = { cx: 800, cy: 210, rx: 720, ry: 260 } as const;
export const ROT_PERIOD_MS = 8 * 60 * 1000; // Kuppelrotation ~8 min

// --- Oekonomie ----------------------------------------------------------------
export const STAR_RATE = 1.0; // Photonen/s je gezuentdetem Stern // @req NJ-STARRATE
export const STAGE_RATE_BONUS = 0.5; // +50 % je Ignitionsstufe // @req NJ-STAGEBONUS
export const MOTH_SHARE = 0.5; // effektiver Abfluss ohne Drohnen // @req NJ-MOTE
export const CHARGE_BASE_VALUE = 1; // Photonen je Ladung

export const DRONE_TRIP_MS = 6000; // Basis-Rundflug // @req NJ-TRIP
export const DRONE_JITTER = 0.1;
export const TRIP_OUT_SHARE = 0.42;
export const TRIP_RETURN_SHARE = 0.38;
export const HARVEST_MIN_MS = 1000;
export const HARVEST_MAX_MS = 3000;
export const TETHER_SPEED_FACTOR = 0.85; // Reisezeit pro Stufe // @req NJ-TETHER
export const TETHER_SPEED_FLOOR = 0.35;
export const CAPACITY_BASE = 5;
export const CAPACITY_STEP = 2;
export const MAX_DRONES = 6; // ehrliches Alpha-Limit // @req NJ-EGGSCAP
export const MIRROR_VALUE_STEP = 0.25; // Ladungswert +25 % je Stufe // @req NJ-MIRROR

export const TAP_WINDOW_MS = 12000; // gleitendes Fenster // @req NJ-DEGRESS
export const TAP_BASE = 3;
export const TAP_DECAY = 0.85;
export const TAP_FLOOR = 0.5; // Boden > 0 — nie Nullstellung

export const OVERDRIVE_MS = 20000; // @req NJ-OVERDRIVE
export const OVERDRIVE_SPEED_DIVISOR = 3;
export const OVERDRIVE_CAP_MULT = 2;
export const OVERDRIVE_CAPTURE = 1.5; // Ladungswert-Bonus bei Abflug im Fenster

export const COMBO_WINDOW_MS = 90000;
export const COMBO_MAX_STEP = 8;

export const SPARKS_PER_TASK = 1; // @req NJ-SPARK
export const SPARK_MILESTONE_EVERY = 5;
export const SPARK_MILESTONE_BONUS = 2;

export const PRICE_EGGS_BASE = 25;
export const PRICE_EGGS_RATIO = 1.6;
export const PRICE_TETHER_BASE = 40;
export const PRICE_TETHER_RATIO = 1.8;
export const PRICE_MIRROR_BASE = 60;
export const PRICE_MIRROR_RATIO = 1.9;

export const IGNITION_COSTS = [5, 15, 40] as const; // Funken je Stufe // @req NJ-IGNITE

export const OFFLINE_MIN_GAP_MS = 10 * 60 * 1000; // AC-U4
export const OFFLINE_EFFICIENCY = 0.6;
export const OFFLINE_CAP_MS = 8 * 60 * 60 * 1000;

// --- Rituale & Dramaturgie -----------------------------------------------------
export const MEDITATION_AFTER_MS = 300000; // 5 min ohne Echo // @req NJ-MEDITATE
export const DAMPER_REPEAT_LIMIT = 6; // Session-Daempfer: nur Show // @req NJ-DEGRESS
export const FOCUS_RESTORE_CAP_MS = 4 * 60 * 60 * 1000;
export const BEAT_ADVANCE_DELAY_MS = 1200;
export const NOTICE_TTL_MS = 6000;
export const RECENT_DONE_TTL_MS = 5000;

// --- Persistenz ------------------------------------------------------------------
export const SAVE_KEY = 'gamejam.nachtwache.v1';
export const SAVE_BACKUP_KEY = 'gamejam.nachtwache.v1.bak';
export const AUTOSAVE_DEBOUNCE_MS = 2000;

// --- Reiz-Matrix (ITERATIONS.md §8) -----------------------------------------------
export interface SenseProfile {
  readonly bgSpeed: number; // 0 = eingefroren
  readonly breatheDepth: number; // relativer Radius-Ausschlag
  readonly breathePeriodMs: number;
  readonly trailLen: number;
  readonly particleCap: number;
  readonly shakePx: number;
  readonly audioGain: number; // 0 = voellige Stille // @req NJ-SENSEGATE
  readonly floatStyle: 'static' | 'rise' | 'bounce';
  readonly twinkleShare: number;
  readonly moteVisRate: number;
}

export const SENSE_PROFILES: Record<Sense, SenseProfile> = {
  calm: {
    bgSpeed: 0,
    breatheDepth: 0.01,
    breathePeriodMs: 9000,
    trailLen: 0,
    particleCap: 0,
    shakePx: 0,
    audioGain: 0,
    floatStyle: 'static',
    twinkleShare: 0,
    moteVisRate: 0.15,
  },
  balanced: {
    bgSpeed: 0.25,
    breatheDepth: 0.02,
    breathePeriodMs: 4000,
    trailLen: 14,
    particleCap: 16,
    shakePx: 2,
    audioGain: 0.5,
    floatStyle: 'rise',
    twinkleShare: 0.35,
    moteVisRate: 0.6,
  },
  vivid: {
    bgSpeed: 1,
    breatheDepth: 0.03,
    breathePeriodMs: 4000,
    trailLen: 26,
    particleCap: 48,
    shakePx: 4,
    audioGain: 1,
    floatStyle: 'bounce',
    twinkleShare: 1,
    moteVisRate: 1,
  },
};

// Farben aus DESIGN_SYSTEM.md (lokale Duplikate — Isolation schlaegt DRY).
export const GW_COLORS = {
  bgDeep: '#0B0F17',
  bgVoid: '#070A10',
  card: '#121826',
  elevated: '#1A2234',
  textPrimary: '#F1F5F9',
  textSecondary: '#94A3B8',
  accent: '#38BDF8',
  reward: '#F59E0B',
  softHint: '#A78BFA',
  hairline: 'rgba(148, 163, 184, 0.12)',
} as const;
