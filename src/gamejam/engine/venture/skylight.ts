// skylight — Dachfenster-Signale W5 (Phase 2): reine Opt-in-Lichtblicke —
// Ignorieren hat null Nachteil, kein Verfall, kein Nachziehen (NREF).
// Der Scheduler plant deterministisch: Basis-Intervall 6 min (Startwert
// signalIntervalBaseMin), Verkuerzung 8 % je Sternenprojektor-Stufe
// (bestehender Key stations.starProjector.signalIntervalReductionPerLevelPct),
// Minimum 40 % der Basis (bestehender Key minSignalFactor) — EXAKT und ohne
// Jitter: die Intervall-Mathe laeuft in Ganzzahl-Einheiten, keine echte
// Zufaelligkeit noetig. Signale laufen nur bei sichtbarem Tab: Die Engine
// liefert Due-Berechnung, atomare Abholung (collectSignal) und die stille
// Sichtbarkeitsregel (onVisibilityChange) — verpasste Signale verschwinden
// und werden erst bei Wiederkehr/Load frisch geplant, NIE mehrfach
// gleichzeitig. Die Bauteil-Ziehung [12..24] laeuft deterministisch aus
// hashInt(nextSignalAtMs); Sternenstaub ab Sternenprojektor-Stufe 2:
// (Stufe - 1) · signalStardustPerProjectorLevel — bewusst flach, ohne
// weitere Ertrags-Multiplikatoren. // @req REQ-GJ-67

import {
  signalBasePartsMax,
  signalBasePartsMin,
  signalIntervalBaseMin,
  signalStardustPerProjectorLevel,
  stations,
} from '../../config/jamParameters.ts';
import { ACTIVE_SIGNAL_WINDOW_MS, type VentureState } from '../ventureTypes.ts';
import { hashInt } from './hash.ts';

/** Millisekunden je Minute — mathematische Einheit, kein Schwellenwert. */
const MS_PER_MINUTE = 60_000;
/** Prozent-Einheiten: 100 % = Faktor 1 (Ganzzahl-Rechnung ohne Float-Drift). */
const FULL_PERCENT = 100;

/**
 * Effektives Signal-Intervall in Millisekunden: Basis · max(minSignalFactor,
 * 1 − Verkuerzung · Stufe), in Ganzzahl-Prozent-Einheiten gerechnet — die
 * EINE Rundungsstelle sitzt an der Intervallgrenze (floor). Beispiel
 * Sternenprojektor-Stufe 3: 6 min · max(0,4; 1 − 0,08 · 3) = 6 · 0,76 =
 * 4,56 min = 273 600 ms exakt. Projektoren-Stufen kuerzen bis zum Minimum,
 * nie darunter. // @req REQ-GJ-67
 */
export function signalIntervalMs(state: VentureState): number {
  const baseMs = signalIntervalBaseMin * MS_PER_MINUTE; // @req REQ-GJ-67
  const level = state.stations.starProjector.level;
  const percent = Math.max(
    Math.round(stations.starProjector.minSignalFactor * FULL_PERCENT),
    FULL_PERCENT - stations.starProjector.signalIntervalReductionPerLevelPct * level,
  );
  return Math.floor((baseMs * percent) / FULL_PERCENT); // @req REQ-GJ-67
}

/** Faelligkeit: geplante Signal-Zeit erreicht oder ueberschritten. // @req REQ-GJ-67 */
export function signalDue(state: VentureState, nowMs: number): boolean {
  return nowMs >= state.nextSignalAtMs; // @req REQ-GJ-67
}

/** Effektive Fenstergroesse des aktiven Signals (neutral fuer alte Staende). // @req REQ-GJ-67 */
function signalWindowMsOf(state: VentureState): number {
  return state.activeSignalWindowMs ?? ACTIVE_SIGNAL_WINDOW_MS; // @req REQ-GJ-67
}

/** Frische Planung: naechstes Signal ab jetzt + effektives Intervall. Ein
 * eventuell laufendes Fenster-Start-Feld wird mit abgeraeumt. // @req REQ-GJ-67 */
export function planNextSignal(state: VentureState, nowMs: number): VentureState {
  return {
    ...state,
    nextSignalAtMs: nowMs + signalIntervalMs(state), // @req REQ-GJ-67
    activeSignalStartedAtMs: null, // @req REQ-GJ-67
  };
}

/**
 * Sichtbarkeit des aktiven Transit-Fensters (UI rendert den Streifen nur
 * hierin): Das Signal ist faellig, sein Fensterstart ist gesetzt und now
 * liegt vor dem Fensterende. Frisch faellige Signale ohne Fensterstart
 * werden erst im Tick-Pfad armiert (stepSignalWindow) — bis dahin laeuft
 * kein Fenster. // @req REQ-GJ-67
 */
export function signalWindowActive(state: VentureState, nowMs: number): boolean {
  if (!signalDue(state, nowMs)) return false; // @req REQ-GJ-67
  const startedAtMs = state.activeSignalStartedAtMs ?? null; // @req REQ-GJ-67
  if (startedAtMs === null) return false; // @req REQ-GJ-67
  return nowMs < startedAtMs + signalWindowMsOf(state); // @req REQ-GJ-67
}

/**
 * Fortschritt des aktiven Fensters [0..1] (Animation-Sync und Audits);
 * ohne aktives Fenster 0. // @req REQ-GJ-67
 */
export function signalWindowProgress01(state: VentureState, nowMs: number): number {
  const startedAtMs = state.activeSignalStartedAtMs ?? null; // @req REQ-GJ-67
  if (!signalWindowActive(state, nowMs) || startedAtMs === null) return 0; // @req REQ-GJ-67
  const windowMs = signalWindowMsOf(state);
  return Math.min(1, Math.max(0, (nowMs - startedAtMs) / windowMs)); // @req REQ-GJ-67
}

/** Ergebnis des Fenster-Schritts im Tick-Pfad (Referenz-stabil ohne Kante). // @req REQ-GJ-67 */
export interface SignalWindowStep {
  state: VentureState; // @req REQ-GJ-67
  changed: boolean; // @req REQ-GJ-67
}

/**
 * Tick-Schritt des aktiven Fensters (Store ruft je Tick bei sichtbarem
 * Tab): Ein frisch faelliges Signal wird GENAU EINMAL armiert (Fensterstart
 * = jetzt); nach Ablauf verschwindet es still und der Plan beginnt frisch
 * ab jetzt + Intervall (verpasst = verpasst, null Nachteil, kein Zaehler,
 * kein Nachzug, NIE mehrfach gleichzeitig). Nicht faellige Plaene und
 * laufende Fenster bleiben unberuehrt. // @req REQ-GJ-67
 */
export function stepSignalWindow(state: VentureState, nowMs: number): SignalWindowStep {
  if (!signalDue(state, nowMs)) {
    if (state.activeSignalStartedAtMs != null) {
      // Restfenster ohne Wirkung still abrulen (Abholung/Neuplanung
      // raeumen selbst ab; hier bleibt nur ein toter Anker).
      return { state: { ...state, activeSignalStartedAtMs: null }, changed: true }; // @req REQ-GJ-67
    }
    return { state, changed: false };
  }
  const startedAtMs = state.activeSignalStartedAtMs ?? null; // @req REQ-GJ-67
  if (startedAtMs === null) {
    return { state: { ...state, activeSignalStartedAtMs: nowMs }, changed: true }; // @req REQ-GJ-67
  }
  if (nowMs >= startedAtMs + signalWindowMsOf(state)) {
    const replanned = planNextSignal({ ...state, activeSignalStartedAtMs: null }, nowMs); // @req REQ-GJ-67
    return { state: replanned, changed: true };
  }
  return { state, changed: false };
}

/**
 * DEV-TEST-HAKEN (?signalForceDue=1, Playwright-Abnahmen): Erzwingt ein
 * sofort faelliges Signal MIT scharf gestelltem Fenster (armiert ab jetzt).
 * Der Hook existiert ausschliesslich hinter dem Query-Parameter und hat
 * ohne ihn keinen Produktions-Einfluss. // @req REQ-GJ-67 testhook
 */
export function forceSignalDue(state: VentureState, nowMs: number): VentureState {
  return {
    ...state,
    nextSignalAtMs: nowMs, // @req REQ-GJ-67 testhook
    activeSignalStartedAtMs: nowMs, // @req REQ-GJ-67 testhook
  };
}

/** Ergebnis der Signal-Abholung (Buchung atomar). // @req REQ-GJ-67 */
export interface SignalOutcome {
  state: VentureState;
  collected: boolean;
  parts: number;
  stardust: number;
}

/**
 * Holt das fällige Dachfenster-Signal ab — ATOMAR in EINEM Commit: Bauteile
 * ganzzahlig aus [signalBasePartsMin..signalBasePartsMax] (deterministisch
 * aus hashInt(nextSignalAtMs) — gleiche Planung => gleiche Ziehung, kein
 * Zufall), Sternenstaub ab Sternenprojektor-Stufe 2 als (Stufe − 1) ·
 * signalStardustPerProjectorLevel (bewusst flach, ohne weitere Ertrags-
 * multiplikatoren), danach Neuplanung ab Abhol-Moment + Intervall. Nicht
 * faellig => No-Op (Referenz-Stabilitaet). // @req REQ-GJ-67
 */
export function collectSignal(state: VentureState, nowMs: number): SignalOutcome {
  if (!signalDue(state, nowMs)) {
    return { state, collected: false, parts: 0, stardust: 0 };
  }
  const roll = hashInt(state.nextSignalAtMs); // @req REQ-GJ-67
  const parts = signalBasePartsMin + (roll % (signalBasePartsMax - signalBasePartsMin + 1)); // @req REQ-GJ-67
  const projectorLevel = state.stations.starProjector.level;
  const stardust =
    projectorLevel >= 2 ? (projectorLevel - 1) * signalStardustPerProjectorLevel : 0; // @req REQ-GJ-67
  const next: VentureState = {
    ...state,
    resources: {
      ...state.resources,
      parts: state.resources.parts + parts,
      stardust: state.resources.stardust + stardust,
    },
    nextSignalAtMs: nowMs + signalIntervalMs(state), // @req REQ-GJ-67
    activeSignalStartedAtMs: null, // @req REQ-GJ-67 — Fenster endet mit der Abholung
  };
  return { state: next, collected: true, parts, stardust };
}

/**
 * Stille Sichtbarkeitsregel (Opt-in, null Nachteil): Ist ein Signal fällig
 * — es "laeuft" gerade beim Verbergen oder wurde waehrend der Abwesenheit
 * geplant — verschwindet es ohne jeden Nachteil und der Plan beginnt frisch
 * ab jetzt + Intervall. Zukuenftige Plaene bleiben unangetastet: Nichts
 * verfaellt, nichts eilt, NIE mehrfach gleichzeitig (KEIN Nachziehen
 * abwesender Signale — verpasst = verpasst). // @req REQ-GJ-67
 */
export function onVisibilityChange(
  state: VentureState,
  _visible: boolean,
  nowMs: number,
): VentureState {
  return signalDue(state, nowMs) ? planNextSignal(state, nowMs) : state; // @req REQ-GJ-67
}
