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
  modules,
} from '../../config/jamParameters.ts';
import type { ModuleId, UpgradeKind } from '../simTypes.ts';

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

// --- Stationsmodule (REQ-GJ-23) --------------------------------------------------

/**
 * Kontinuierlich degressiver Preis: jede weitere Kopie faktorisieren, CEIL
 * rundet fein koernig — keine Rabatt-Stufenklaenge (keine Cliffs). Boden:
 * maximal 1 und der Katalog-Bodensatz, niemals Nullpreis.
 */
export function degressiveFloorPrice(
  basePrice: number,
  degressionFactor: number,
  builtCount: number,
  floorPrice: number,
): number {
  const n = Math.max(0, Math.floor(builtCount));
  const factor = Math.min(1, Math.max(0.05, degressionFactor)); // Sanity-Band
  const raw = basePrice * Math.pow(factor, n);
  return Math.max(1, Math.max(floorPrice, Math.ceil(raw)));
}

/** Preis des naechsten Exemplars eines Katalogmoduls (Basis = gedockte Stückzahl). */
export function modulePrice(moduleId: ModuleId, dockedCount: number): number {
  const entry = modules.catalog[moduleId];
  return degressiveFloorPrice(entry.basePrice, entry.degressionFactor, dockedCount, entry.floorPrice);
}
