// offline — Gutschrift abwesender Zeit beim Laden (Phase 1, W3) plus
// sanfte Abholung des Offline-Berichts (Phase 2, W6). elapsedMs =
// now - lastSeenMs, Cap ueber deriveBonuses (Summen-Addition, NIE
// multiplikativ: 12 h + Quarz-Speicher +4 h + Messing-Uhrwerk +2 h +
// Forschung n4 +2 h), danach advance() in EINEM Schritt. Das Ergebnis
// landet als OfflineReport im State (Modal-Hook fuer Phase 2) — keine
// UI-Nebenwirkung, keine Strafe, nur Gabe. // @req REQ-GJ-57, REQ-GJ-68

import type { OfflineReport, VentureState } from '../ventureTypes.ts';
import { advance } from './tick.ts';

/** Millisekunden je Minute — mathematische Einheit, kein Schwellenwert. */
const MS_PER_MINUTE = 60_000;
/** Minuten je Stunde — mathematische Einheit, kein Schwellenwert. */
const MINUTES_PER_HOUR = 60;

/** Ergebnis des Offline-Schritts samt neuem Tick-Anker. // @req REQ-GJ-57 */
export interface OfflineOutcome {
  state: VentureState;
  report: OfflineReport;
  /** Naechster Runtime-Tick-Anker: bei Cap bewusst JETZT (ueberschuessige
   * Zeit verfaellt sang- und spurlos — Cap heisst Cap, keine Bank), sonst
   * lastSeenMs + angerechnete Zeit (Rest-Millisekunden bleiben erhalten). */
  nextTickMs: number;
}

/**
 * Reine Offline-Verarbeitung: Cap stutzen, Produktion in einem Schritt
 * gutschreiben, OfflineReport ablegen. `ratePerMin` und `capHours` kommen
 * vom Aufrufer aus deriveBonuses/tick (kein Boni-Rechnen ausserhalb von
 * derived.ts). // @req REQ-GJ-57
 */
export function applyOfflineProgress(
  state: VentureState,
  nowMs: number,
  ratePerMin: number,
  capHours: number,
): OfflineOutcome {
  const capMs = capHours * MINUTES_PER_HOUR * MS_PER_MINUTE;
  const elapsedMs = Math.max(0, nowMs - state.lastSeenMs);
  const isCapped = elapsedMs > capMs;
  const creditedMs = Math.min(elapsedMs, capMs);
  const advanced = advance(state, state.lastSeenMs, state.lastSeenMs + creditedMs, ratePerMin);
  const report: OfflineReport = {
    cappedMs: creditedMs,
    partsGained: advanced.partsGained,
    productionMinutes: Math.floor(creditedMs / MS_PER_MINUTE),
    isCapped,
  };
  return {
    state: { ...advanced.state, offlineReport: report },
    report,
    nextTickMs: isCapped ? nowMs : advanced.nextTickMs,
  };
}

// --- Sanfte Abholung (Phase 2, W6) --------------------------------------------------

/** Ergebnis der Offline-Abholung: Quittung + Berichtsdaten. // @req REQ-GJ-68 */
export interface OfflineCollectOutcome {
  state: VentureState;
  collected: boolean;
  report: OfflineReport | null;
}

/**
 * Abhol-Aktion des Offline-Berichts („Abholen"-Klick im Modal). Die
 * Bauteile selbst buchte applyOfflineProgress beim Laden atomar zusammen
 * mit dem Report (bestehende, testgebundene Basis) — collectOffline ist die
 * Quittung: sie leert den Report im selben Commit. Damit ist eine
 * Doppel-Buchung strukturell ausgeschlossen (Idempotenz: leerer oder
 * ertragsloser Report => No-Op; Doppel-Aufruf => No-Op). // @req REQ-GJ-68
 */
export function collectOffline(state: VentureState): OfflineCollectOutcome {
  const report = state.offlineReport;
  if (report === null || report.partsGained === 0) {
    return { state, collected: false, report: null };
  }
  return { state: { ...state, offlineReport: null }, collected: true, report }; // @req REQ-GJ-68
}

/**
 * Abwesenheitsdauer in Menschen-Worten als reine Funktion: „3 Std 12 Min"
 * (ganzzahlig gerundete Minuten, Std/Min), 0-gerecht — unter einer Minute:
 * „weniger als eine Minute". // @req REQ-GJ-68
 */
export function formatOfflineDuration(ms: number): string {
  if (ms < MS_PER_MINUTE) return 'weniger als eine Minute'; // @req REQ-GJ-68
  const totalMinutes = Math.floor(ms / MS_PER_MINUTE);
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  return `${hours} Std ${minutes} Min`; // @req REQ-GJ-68
}
