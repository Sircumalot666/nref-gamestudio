// tick — GANZZAHLIGE passive Generator-Produktion (Phase 1, W3).
// Akkumulator-Muster: partsAcc zaehlt Produktions-Einheiten ueber 60
// (60 Einheiten = 1 Bauteil); je abgelaufener ganzer Sekunde waechst der
// Zaehler um R (Bauteile/Minute als Integer). NIE Float — die einzige
// Rundung des Kanals sitzt in generatorRatePerMin (LEKTION P3: Faktoren
// bleiben intern Float, EINE Rundungsstelle an der Buchungsgrenze).
// Keine O(seconds)-Schleife: geschlossene Formel
//   partsGained = floor((partsAcc + R * s) / 60)
//   partsAcc'   = (partsAcc + R * s) % 60
// deren Aequivalenz zur Sekunden-Schleife in ventureTick.test.ts fuer die
// Stufen 0/1/3/7/10 ueber 1000 s und 604800 s bewiesen wird.
// // @req REQ-GJ-57

import { generatorPartsPerMin } from '../../config/jamParameters.ts';
import type { DerivedBoni } from './derived.ts';
import type { VentureState } from '../ventureTypes.ts';

/** Einheiten je Bauteil im Akkumulator (Definition "pro Minute": 60 s). // @req REQ-GJ-57 */
const UNITS_PER_PART = 60;
/** Millisekunden je Sekunde — mathematische Einheit, kein Schwellenwert. */
const MS_PER_SECOND = 1000;

/**
 * Effektive Generator-Rate in Bauteilen/Minute als INTEGER. Das Relikt
 * "Kleines Pflanzenterrarium" arbeitet unabhaengig vom Generator-Niveau
 * und wird flach addiert. EINZIGE Rundungsstelle des Generator-Kanals
 * (LEKTION P3). // @req REQ-GJ-57, REQ-GJ-58
 */
export function generatorRatePerMin(boni: DerivedBoni, generatorLevel: number): number {
  const base = generatorPartsPerMin(generatorLevel); // @req REQ-GJ-55
  return Math.floor(base * boni.generatorOutputFactor) + boni.flatPartsPerMin;
}

/** Ergebnis eines advance-Schritts. `changed` (partsGained > 0) ist das
 * Dirty-Kriterium der Snapshot-Schicht; reine partsAcc-Drift bleibt
 * un-dirty (replay-exakt ueber lastSeenMs, siehe ventureSave.ts). */
export interface AdvanceOutcome {
  state: VentureState;
  partsGained: number;
  consumedMs: number;
  nextTickMs: number;
}

/**
 * Verarbeitet beliebig viele vergangene Sekunden in einem Schritt.
 * nextTickMs rueckt NUR um ganze Sekunden vor (Rest-Millisekunden bleiben
 * fuer den naechsten Tick erhalten); auch bei Rate 0 — sonst wuerde ein
 * spaeteres Upgrade Zeit kreditieren, in der noch kein Generator lief.
 * // @req REQ-GJ-57
 */
export function advance(
  state: VentureState,
  lastTickMs: number,
  nowMs: number,
  ratePerMin: number,
): AdvanceOutcome {
  const elapsedMs = Math.max(0, nowMs - lastTickMs);
  const wholeSeconds = Math.floor(elapsedMs / MS_PER_SECOND);
  if (wholeSeconds <= 0) {
    return { state, partsGained: 0, consumedMs: 0, nextTickMs: lastTickMs };
  }
  const units = state.partsAcc + ratePerMin * wholeSeconds;
  const partsGained = Math.floor(units / UNITS_PER_PART);
  const partsAcc = units % UNITS_PER_PART;
  if (partsGained === 0 && partsAcc === state.partsAcc) {
    return {
      state,
      partsGained: 0,
      consumedMs: wholeSeconds * MS_PER_SECOND,
      nextTickMs: lastTickMs + wholeSeconds * MS_PER_SECOND,
    };
  }
  return {
    state: {
      ...state,
      resources: { ...state.resources, parts: state.resources.parts + partsGained },
      partsAcc,
    },
    partsGained,
    consumedMs: wholeSeconds * MS_PER_SECOND,
    nextTickMs: lastTickMs + wholeSeconds * MS_PER_SECOND,
  };
}
