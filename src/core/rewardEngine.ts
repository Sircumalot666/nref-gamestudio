// @req REQ-BEL-01
// @req REQ-BEL-02
// @req REQ-BEL-03
//
// Pure TypeScript Belohnungs-Engine (Sprint 2). KEIN React, KEIN DOM.
// - Deterministischer Basis-Ertrag (REQ-BEL-01)
// - Degressionskurve aus designParameters (REQ-BEL-03, NREF [KA]: Abflachung statt Nullstellung)
// - Injizierbarer Zufallsgenerator rng: () => number für reproduzierbare variable Verstärkung
// - Transparenz-Snapshot für das UI (REQ-BEL-02, Anti-Dark-Pattern)

import {
  REWARD_DEGRESSIVE_START,
  REWARD_DEGRESSIVE_FLOOR,
  BASE_REWARD_POINTS,
  VARIABLE_BONUS_PROBABILITY,
  VARIABLE_BONUS_MULTIPLIER,
} from '../config/designParameters.ts';

// ---------------------------------------------------------------------------
// Typen
// ---------------------------------------------------------------------------

export type TaskKind = 'smallTask' | 'largeTask';

/** Ergebnis eines Belohnungs-Ereignisses (transparent, siehe getTransparencySnapshot). */
export interface RewardResult {
  base: number;
  degressionStage: number;
  multiplier: number;
  core: number;
  bonusGranted: boolean;
  bonus: number;
  total: number;
  probability: number;
  wasPunitive: false;
}

export interface RewardInput {
  baseReward: number;
  isSmallTask: boolean;
  repeatedCount: number;
  bonusProbability: number;
  bonusMagnitude: number;
  rng?: () => number;
}

/** Transparenz-Snapshot für das UI (REQ-BEL-02). */
export interface TransparencySnapshot {
  baseReward: number;
  degressionStartCount: number;
  degressionFloor: number;
  degressionStage: number;
  currentMultiplier: number;
  expectedCore: number;
  variableBonusProbability: number;
  variableBonusMultiplier: number;
  isAtFloor: boolean;
}

// ---------------------------------------------------------------------------
// Zufallsgenerator (injizierbar, reproduzierbar)
// ---------------------------------------------------------------------------

/** Deterministischer Seed-RNG (mulberry32) für reproduzierbare Tests. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2d7ed9) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function defaultRng(): () => number {
  return Math.random;
}

// ---------------------------------------------------------------------------
// Basis & Degression (REQ-BEL-03)
// ---------------------------------------------------------------------------

/**
 * @req REQ-BEL-01 — Deterministischer Basis-Ertrag (kein Zufall).
 */
export function computeBaseReward(kind: TaskKind = 'smallTask'): number {
  return kind === 'smallTask' ? BASE_REWARD_POINTS : BASE_REWARD_POINTS;
}

/**
 * @req REQ-BEL-03 — Degressiver Multiplikator. Ab `degressiveRewardStartCount` flacht er
 * geometrisch bis auf `degressiveFloorMultiplier` ab. NIE unter dem Floor, NIE 0.
 */
export function computeDegressiveMultiplier(repeatedCount: number): number {
  const beyond = Math.max(0, repeatedCount - REWARD_DEGRESSIVE_START);
  const decay = Math.pow(0.85, beyond);
  return Math.max(decay, REWARD_DEGRESSIVE_FLOOR);
}

// ---------------------------------------------------------------------------
// Belohnung (REQ-BEL-01 variable Verstärkung; REQ-BEL-03 Degression)
// ---------------------------------------------------------------------------

/**
 * @req REQ-BEL-01 / REQ-BEL-03 — Reine Belohnungsberechnung.
 * core = base * degressiveMultiplier (nie 0),
 * bonus = mit Wahrscheinlichkeit `bonusProbability` (via rng) `base * (magnitude - 1)`.
 * total = core + bonus (additiv, nie bestrafend, nie 0 bei base > 0).
 */
export function computeReward(input: RewardInput): RewardResult {
  const { baseReward, isSmallTask, repeatedCount, bonusProbability, bonusMagnitude, rng } = input;
  const base = Math.max(0, baseReward);

  // @req REQ-BEL-03 — Degression nur für wiederholte Kleinaufgaben.
  const stage = isSmallTask ? repeatedCount : 0;
  const multiplier = computeDegressiveMultiplier(stage);
  const core = base * multiplier;

  // @req REQ-BEL-01 — Variable Verstärkung nur bei injiziertem rng (reproduzierbar).
  const probability = bonusProbability;
  const bonusGranted = rng ? rng() < bonusProbability : false;
  const bonus = bonusGranted ? Math.round(base * Math.max(0, bonusMagnitude - 1)) : 0;

  // @req REQ-BEL-03 — Niemals Nullstellung: untere Schranke epsilon > 0.
  const raw = core + bonus;
  const total =
    Number.isFinite(raw) && raw > 0 ? raw : Math.max(0.0001, core > 0 ? core : 0.0001);

  return {
    base,
    degressionStage: stage,
    multiplier,
    core,
    bonusGranted,
    bonus,
    total,
    probability,
    wasPunitive: false,
  };
}

// ---------------------------------------------------------------------------
// Transparenz (REQ-BEL-02)
// ---------------------------------------------------------------------------

/**
 * @req REQ-BEL-02 — Antid-Dark-Pattern: vollständige, zahlenmäßige Transparenz
 * über Basis-Ertrag, aktuelle Multiplikator/Degressionsstufe und Bonus-Wahrscheinlichkeiten.
 */
export function getTransparencySnapshot(repeatedCount: number): TransparencySnapshot {
  const multiplier = computeDegressiveMultiplier(repeatedCount);
  return {
    baseReward: BASE_REWARD_POINTS,
    degressionStartCount: REWARD_DEGRESSIVE_START,
    degressionFloor: REWARD_DEGRESSIVE_FLOOR,
    degressionStage: repeatedCount,
    currentMultiplier: multiplier,
    expectedCore: BASE_REWARD_POINTS * multiplier,
    variableBonusProbability: VARIABLE_BONUS_PROBABILITY,
    variableBonusMultiplier: VARIABLE_BONUS_MULTIPLIER,
    isAtFloor: Math.abs(multiplier - REWARD_DEGRESSIVE_FLOOR) < 1e-9,
  };
}
