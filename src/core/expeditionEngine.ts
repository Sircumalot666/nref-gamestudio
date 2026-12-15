// @req REQ-SOZ-02
//
// Pure TypeScript Expeditions-Engine (Sprint 6, Target B `full`).
//  - Vier Himmelssektoren, entsperrt anhand der Sternwarten-Ausbaustufen.
//  - Einmal entdeckt = PERMANENT verzeichnet (keine Senk-/Verlustfunktion existiert).
//  - Kooperativer Meilenstein: simulierter Basisanteil + freiwillige Einzahlungen;
//    kein Ranking, keine Inaktivitaets-Sichtbarkeit, keine Strafe bei Verfehlen.

import {
  EXPEDITION_COMMUNITY_TARGET,
  EXPEDITION_SIMULATED_COMMUNITY_BASE,
} from '../config/designParameters.ts';
import type { ObservatoryLevels } from './observatoryEngine.ts';

export type SkySectorId = 'orion_nebula' | 'lyra_veil' | 'cygnus_band' | 'draco_depth';

export interface SkySectorDef {
  id: SkySectorId;
  name: string;
  requirementText: string;
  /** SVG-Punkte (viewBox 0 0 100 60) der Konstellation. */
  stars: Array<[number, number]>;
  unlock: (levels: ObservatoryLevels) => boolean;
}

const sumLevels = (levels: ObservatoryLevels): number =>
  (Object.values(levels) as number[]).reduce((a, b) => a + b, 0);

export const SKY_SECTORS: SkySectorDef[] = [
  {
    id: 'orion_nebula',
    name: 'Orion-Nebel',
    requirementText: 'Fernrohr Stufe 1',
    stars: [[18, 42], [34, 30], [50, 34], [58, 20], [76, 28]],
    unlock: (lv) => (lv.telescope ?? 0) >= 1,
  },
  {
    id: 'lyra_veil',
    name: 'Lyra-Schleier',
    requirementText: 'Astrolabium Stufe 2',
    stars: [[30, 18], [46, 16], [60, 26], [50, 42], [34, 38]],
    unlock: (lv) => (lv.astrolabe ?? 0) >= 2,
  },
  {
    id: 'cygnus_band',
    name: 'Cygnus-Band',
    requirementText: 'Relaisstation Stufe 2',
    stars: [[50, 10], [50, 50], [26, 30], [74, 30]],
    unlock: (lv) => (lv.relay ?? 0) >= 2,
  },
  {
    id: 'draco_depth',
    name: 'Draco-Tiefe',
    requirementText: 'Gesamtausbau Stufe 4',
    stars: [[14, 46], [30, 30], [46, 40], [62, 22], [80, 32], [90, 12]],
    unlock: (lv) => sumLevels(lv) >= 4,
  },
];

export const SKY_SECTOR_IDS = SKY_SECTORS.map((s) => s.id);

// ---------------------------------------------------------------------------
// Atlas: Entsperren & PERMANENTE Kartierung
// ---------------------------------------------------------------------------

export function isSectorUnlocked(
  levels: ObservatoryLevels,
  sectorId: SkySectorId,
): boolean {
  const sector = SKY_SECTORS.find((s) => s.id === sectorId);
  return sector ? sector.unlock(levels) : false;
}

export interface AtlasCard {
  id: SkySectorId;
  name: string;
  requirementText: string;
  stars: Array<[number, number]>;
  unlocked: boolean;
  discovered: boolean;
}

/** @req REQ-SOZ-02 — Kartenansicht: Sperrgrund sichtbar, Zustand ehrlich. */
export function getAtlasCards(
  levels: ObservatoryLevels,
  discovered: string[],
): AtlasCard[] {
  return SKY_SECTORS.map((sector) => ({
    id: sector.id,
    name: sector.name,
    requirementText: sector.requirementText,
    stars: sector.stars,
    unlocked: sector.unlock(levels),
    discovered: discovered.includes(sector.id),
  }));
}

/**
 * @req REQ-SOZ-02 — Kartierung: additiv + dedupe; gesperrte/bekannte Sektoren
 * fuehren zur IDENTITAET (keine Mutation). Entfernen ist strukturell unmoeglich.
 */
export function discoverInto(discovered: string[], sectorId: SkySectorId): string[] {
  if (discovered.includes(sectorId)) return discovered;
  return [...discovered, sectorId];
}

// ---------------------------------------------------------------------------
// Gemeinschaftsexpedition
// ---------------------------------------------------------------------------

export interface ExpeditionMeter {
  target: number;
  communityBase: number;
  deposited: number;
  pending: number;
  combined: number;
  percent: number;
  complete: boolean;
}

/** @req REQ-SOZ-02 — Meter ohne Rankingleisten; combined ist angezeigt, nicht bewertet. */
export function getExpeditionMeter(deposited: number, pending: number): ExpeditionMeter {
  const combined = EXPEDITION_SIMULATED_COMMUNITY_BASE + deposited;
  const percent = Math.min(100, Math.round((combined / EXPEDITION_COMMUNITY_TARGET) * 100));
  return {
    target: EXPEDITION_COMMUNITY_TARGET,
    communityBase: EXPEDITION_SIMULATED_COMMUNITY_BASE,
    deposited,
    pending,
    combined,
    percent,
    complete: combined >= EXPEDITION_COMMUNITY_TARGET,
  };
}

/**
 * @req REQ-SOZ-02 — Freiwillige Einzahlung: gesamtes Potential wandert in den Stand.
 * Straffreiu: auch 0-Potential ist harmlos (Identitaet).
 */
export function depositPendingCalculated(
  deposited: number,
  pending: number,
): { deposited: number; pending: number } {
  if (pending <= 0) return { deposited, pending };
  return { deposited: deposited + pending, pending: 0 };
}

export type { ObservatoryLevels };
