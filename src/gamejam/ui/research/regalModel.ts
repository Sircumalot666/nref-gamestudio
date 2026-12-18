// regalModel — reine Praesentation-Shapes des Relikt-Regals (Phase 3, W5):
// feste Anzeige-Reihenfolge der sechs Sammelrelikte, Herkunftszeile aus der
// reservierten Affinitaetszuordnung (relicHomeSector) samt publizierter
// Fund-Chance des Heimatsektors (NREF-Transparenz: die Quoten stehen im UI,
// kein verdeckter Drop). Hier wird NUR gegliedert und formatiert — Bestaende
// kommen aus dem Store, Effekttexte aus jamParameters.relics.
// // @req REQ-GJ-75

import {
  relics as relicConfigs,
  relicHomeSector,
  sectors as sectorConfigs,
} from '../../config/jamParameters.ts';
import type { RelicId, SectorId } from '../../engine/ventureTypes.ts';

/**
 * Anzeige-Reihenfolge der Regal-Plaetze: erst die drei Relais-Turm-Funde
 * (S3), dann die drei Tiefraum-Observatorium-Funde (S4) — das Ehren-Relikt
 * ist bewusst ABWESEND (kein Beuteweg, ausschliesslich Kapitel-5-Verleih).
 * // @req REQ-GJ-75
 */
export const SHELF_ORDER: readonly Exclude<RelicId, 'ehrenRelikt'>[] = [
  'kupferKompass',
  'bernsteinPrisma',
  'pflanzenterrarium',
  'sternenkarte',
  'uhrwerk',
  'plaid',
];

export interface ShelfPlate {
  relicId: Exclude<RelicId, 'ehrenRelikt'>; // @req REQ-GJ-75
  name: string; // Anzeigename // @req REQ-GJ-75
  effect: string; // Klartext-Effekt // @req REQ-GJ-75
  homeSectorName: string; // Fundort-Zeile // @req REQ-GJ-75
  chancePct: number; // publizierte Relikt-Chance des Heimatsektors // @req REQ-GJ-75
}

/** Fundort-Name eines Sektors aus der reservierten Sektoren-Tabelle. */
function sectorName(sectorId: SectorId): string {
  return sectorConfigs.find((sector) => sector.id === sectorId)?.name ?? sectorId;
}

/** Publizierte Relikt-Chance eines Sektors (Prozent, Ganzzahl). */
function sectorRelicChancePct(sectorId: SectorId): number {
  return sectorConfigs.find((sector) => sector.id === sectorId)?.relicChancePct ?? 0;
}

/**
 * Die sechs Regal-Plaetze in fester Ordnung — Name, Effekt, Fundort und
 * Chance kommen jeweils aus den RESERVIerten Konfigurationswerten, nichts
 * wird hier neu erfunden. // @req REQ-GJ-75
 */
export function shelfPlates(): ShelfPlate[] {
  return SHELF_ORDER.map((relicId) => {
    const cfg = relicConfigs[relicId];
    const home = relicHomeSector[relicId];
    return {
      relicId,
      name: cfg.name,
      effect: cfg.effect,
      homeSectorName: sectorName(home),
      chancePct: sectorRelicChancePct(home),
    };
  });
}

/** Fundort-Zeile eines Plate-Platzes: "Relais-Turm · Chance 10 %". // @req REQ-GJ-75 */
export function plateOriginLine(plate: ShelfPlate): string {
  return `${plate.homeSectorName} · Chance ${plate.chancePct} %`;
}
