// weekColumnsModel — REINE Hilfsfunktionen der Cockpit-Wochen-Spalten
// (Phase 6, UI-4): der Montag-verankerte 7-Tage-Spaltenrange, das Dual-
// Channel-Drag-Payload-Parsen (ABSCHRIFT der WeekGrid/QuestBoard-Sematik:
// dataTransfer-Kanal gewinnt, interner Fallback-Kanal rettet Safari-Drops,
// Leer-Results sind null) und die KW-Ziffernableitung aus dem Engine-
// Wochenkey. Kein JSX, keine Store-Beruehrung, keine Geschaeftslogik —
// die Last-, Modus- und Cascade-Oekonomie bleibt komplett in der Engine-
// bzw. Snapshot-Schicht. // @req REQ-GJ-110b

import { weekKeyOf } from '../../engine/venture/cadence.ts';

const MS_PER_DAY = 86_400_000; // @req REQ-GJ-110b — UTC-Anker, DST-frei

/** ISO-Tag eines UTC-Millisekundenwerts (jjjj-mm-tt, fest gepolstert). */
function isoOfUtc(ms: number): string {
  const date = new Date(ms);
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Die 7 Spaltentage der Woche, die `anchorIso` enthaelt: Montag-Start,
 * genau 7 aufeinanderfolgende ISO-Tage, UTC-verankert (keine Sommerzeit-
 * Knicke). Ungueltige Anker liefern eine LEERE Liste (friedlich, kein
 * Wurf) — die UI rendert dann still gar keine Spalte. // @req REQ-GJ-110b
 */
export function buildWeekColumns(anchorIso: string): string[] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(anchorIso); // @req REQ-GJ-110b
  if (match === null) return []; // @req REQ-GJ-110b — ungültig: leer, kein Exception
  const year = Number(match[1]); // @req REQ-GJ-110b
  const month = Number(match[2]); // @req REQ-GJ-110b
  const day = Number(match[3]); // @req REQ-GJ-110b
  // Bereichspruehung wie in der Engine (weekKeyOf): JS-rollt sonst still
  // Monate/Tage weiter (2026-13-99 würde gluecklich in April 2027 landen).
  // // @req REQ-GJ-110b
  if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) return []; // @req REQ-GJ-110b
  const anchorUtc = Date.UTC(year, month - 1, day); // @req REQ-GJ-110b
  const weekdayMonZero = (new Date(anchorUtc).getUTCDay() + 6) % 7; // Montag = 0 // @req REQ-GJ-110b
  const mondayUtc = anchorUtc - weekdayMonZero * MS_PER_DAY; // @req REQ-GJ-110b
  const columns: string[] = [];
  for (let index = 0; index < 7; index += 1) {
    columns.push(isoOfUtc(mondayUtc + index * MS_PER_DAY)); // @req REQ-GJ-110b
  }
  return columns;
}

/**
 * Dual-Channel-Payload-Parsen EXAKT nach WeekGrid/QuestBoard-Vorbild:
 * Kanal 1 ist der dataTransfer-Text ('text/plain' = Task-Id), Kanal 2 der
 * interne Drag-State als Fallback (Browser, die beim Drop den Transfer
 * leeren). Gewonnen hat stets der BESETZTE Kanal; beide leer => null
 * (bewusst kein erfundener Wert). // @req REQ-GJ-110b
 */
export function parseDraggedTaskId(payloadText: string, fallbackTaskId: string | null): string | null {
  const resolved = payloadText !== '' ? payloadText : fallbackTaskId; // @req REQ-GJ-110b — Dieselbedeutung wie `getData(...) || dragTaskId`
  return resolved !== null && resolved !== '' ? resolved : null; // @req REQ-GJ-110b
}

/**
 * Kalenderwochen-ZIFFER eines ISO-Tags (1..53) aus DEM Engine-Wochenkey
 * (Donnerstag-Regel, eine einzige Wahrheit in der Kadenz-Schicht) — keine
 * zweite KW-Rechnung im UI. Ohne gueltigen Key: null. // @req REQ-GJ-110b
 */
export function kwNumberOf(iso: string): number | null {
  const key = weekKeyOf(iso); // @req REQ-GJ-110b — Engine-Wahrheit, keine Duplikatrechnung
  const match = /(\d+)$/.exec(key); // @req REQ-GJ-110b — Endziffern des Formats "JJJJ-KWww"
  return match === null ? null : Number(match[1]); // @req REQ-GJ-110b
}
