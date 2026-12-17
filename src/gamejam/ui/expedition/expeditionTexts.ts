// expeditionTexts — reine Klartext-Ableitungen der Expeditions-UI (UI-B
// W3): Flugdauer in Menschenworten, Restzeit ganzzahlig absteigend
// (Math.floor, nie negativ), Flug-Fortschritt und die ALLGEMEINE Beute-
// Beschreibung aus der oeffentlichen Sektortabelle. NREF-Disziplin: Nur das
// KONKRETE Kistenergebnis ist Spoiler-verboten — Spannen und Moeglichkeiten
// sind oeffentliche Daten (REQ-GJ-65). Kein React, keine Seiteneffekte.
// // @req REQ-GJ-65, REQ-GJ-66

import { materials as materialConfigs, type SectorConfig } from '../../config/jamParameters.ts';

/** Ganzzahl-Singular/Plural: 1 Minute, 2 Minuten. */
function unit(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Ganzzahl-Sekunden in Menschenworte: 90 -> "1 Minute 30 Sekunden". */
function secondsText(totalSeconds: number): string {
  if (totalSeconds <= 0) return unit(0, 'Sekunde', 'Sekunden'); // @req REQ-GJ-65
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const minuteText = minutes === 0 ? '' : unit(minutes, 'Minute', 'Minuten');
  const secondText = seconds === 0 ? '' : unit(seconds, 'Sekunde', 'Sekunden');
  if (minuteText === '') return secondText;
  if (secondText === '') return minuteText;
  return `${minuteText} ${secondText}`;
}

/**
 * Flugdauer in Menschenworten: "20 Sekunden", "45 Sekunden",
 * "1 Minute 30 Sekunden", "3 Minuten" — strikt ganzzahlig.
 * // @req REQ-GJ-65
 */
export function formatFlightDuration(durationSec: number): string {
  return secondsText(Math.max(0, Math.floor(durationSec))); // @req REQ-GJ-65
}

/**
 * Restzeit des laufenden Flugs in Menschenworten: ganzzahlig absteigend via
 * Math.floor, nie negativ, nie Dezimal ("43 Sekunden", "1 Minute 12 Sekunden").
 * // @req REQ-GJ-65
 */
export function formatRestzeit(restzeitMs: number): string {
  return secondsText(Math.floor(Math.max(0, restzeitMs) / 1000)); // @req REQ-GJ-65
}

/**
 * Fortschritt eines laufenden Flugs [0..1] (Fuellung des Rampen-Saums und
 * des Drawer-Balkens): verstrichene Zeit gegen die Zeitstempel-Spanne,
 * geclampt; ohne Zeitstempel 0, bei nicht-positiver Spanne 1.
 * // @req REQ-GJ-65
 */
export function flightProgress01(
  launchedAtMs: number | null,
  etaMs: number | null,
  nowMs: number,
): number {
  if (launchedAtMs === null || etaMs === null) return 0; // @req REQ-GJ-65
  const total = etaMs - launchedAtMs;
  if (total <= 0) return 1; // @req REQ-GJ-65
  return Math.min(1, Math.max(0, (nowMs - launchedAtMs) / total)); // @req REQ-GJ-65
}

/**
 * ALLGEMEINE Beute-Beschreibung eines Sektors aus der oeffentlichen
 * jamParameters-Sektortabelle: Bauteil-Spanne, Material-Moeglichkeiten,
 * Sternenstaub-Spanne, Relikt-Hinweis — ohne Chancen-Prosa und OHNE jedes
 * konkrete Kistenergebnis. // @req REQ-GJ-65
 */
export function sectorLootText(sector: SectorConfig): string {
  const parts = `Bauteile ${sector.parts[0]} bis ${sector.parts[1]}`; // @req REQ-GJ-65
  const materialNames = sector.materials.map((drop) => materialConfigs[drop.material].name);
  const materials = materialNames.length === 0 ? '' : `, dazu ${materialNames.join(' oder ')}`; // @req REQ-GJ-65
  const stardust =
    sector.stardust === null ? '' : `, Sternenstaub ${sector.stardust[0]} bis ${sector.stardust[1]}`; // @req REQ-GJ-65
  const relic = sector.relicChancePct <= 0 ? '' : ', gelegentlich ein Relikt'; // @req REQ-GJ-65
  return `${parts}${materials}${stardust}${relic}`;
}
