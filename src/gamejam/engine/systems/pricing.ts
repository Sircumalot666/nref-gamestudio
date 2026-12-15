// Preise, Eskalation und ehrliche Erschoepfung. // @req NJ-OPENTRANS

import {
  PRICE_EGGS_BASE,
  PRICE_EGGS_RATIO,
  PRICE_TETHER_BASE,
  PRICE_TETHER_RATIO,
  PRICE_MIRROR_BASE,
  PRICE_MIRROR_RATIO,
  IGNITION_COSTS,
  MAX_DRONES,
  CAPACITY_BASE,
  CAPACITY_STEP,
  TETHER_SPEED_FACTOR,
  TETHER_SPEED_FLOOR,
  MIRROR_VALUE_STEP,
} from '../../config/jamParameters.ts';
import type { UpgradeKind } from '../simTypes.ts';

export interface PriceQuote {
  level: number;
  cost: number;
  exhausted: boolean;
  reason: string | null;
}

export function upgradeQuote(kind: UpgradeKind, level: number): PriceQuote {
  if (kind === 'eggs') {
    if (level >= MAX_DRONES) {
      return {
        level,
        cost: 0,
        exhausted: true,
        reason: 'Bruttausraum voll — 6 Drohnen dienen auf der Kuppe.',
      };
    }
    return { level, cost: Math.ceil(PRICE_EGGS_BASE * Math.pow(PRICE_EGGS_RATIO, level)), exhausted: false, reason: null };
  }
  if (kind === 'tether') {
    return { level, cost: Math.ceil(PRICE_TETHER_BASE * Math.pow(PRICE_TETHER_RATIO, level)), exhausted: false, reason: null };
  }
  return { level, cost: Math.ceil(PRICE_MIRROR_BASE * Math.pow(PRICE_MIRROR_RATIO, level)), exhausted: false, reason: null };
}

/** Kosten der naechsten Ignitionsstufe in Funken; null wenn α-Ende erreicht. */
export function ignitionCost(stage: number): number | null {
  if (stage >= IGNITION_COSTS.length) return null;
  return IGNITION_COSTS[stage];
}

export function chargeCapacity(tetherLevel: number): number {
  return CAPACITY_BASE + CAPACITY_STEP * tetherLevel;
}

/** Multiplikator der Reisegeschwindigkeit (kleiner = schneller), mit Boden. */
export function travelTimeFactor(tetherLevel: number): number {
  return Math.max(TETHER_SPEED_FLOOR, Math.pow(TETHER_SPEED_FACTOR, tetherLevel));
}

export function mirrorMultiplier(mirrorLevel: number): number {
  return 1 + MIRROR_VALUE_STEP * mirrorLevel;
}
