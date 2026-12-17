// offline — Gutschrift abwesender Zeit beim Laden (Phase 1, W3).
// elapsedMs = now - lastSeenMs, Cap ueber deriveBonuses (Summen-Addition,
// NIE multiplikativ: 12 h + Quarz-Speicher +4 h + Messing-Uhrwerk +2 h +
// Forschung n4 +2 h), danach advance() in EINEM Schritt. Das Ergebnis
// landet als OfflineReport im State (Modal-Hook fuer Phase 2) — keine
// UI-Nebenwirkung, keine Strafe, nur Gabe. // @req REQ-GJ-57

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
