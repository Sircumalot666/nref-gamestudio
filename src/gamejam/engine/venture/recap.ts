// recap — Rueckblick-Statistik (Phase 4B, W7): reine Zaehler-Funktion.
// computeRecapStats zaehlt AUSSCHLIESSLICH positive Abschluesse (null
// Defizit-Zaehler, null Vorwurf bei leeren Tagen — NREF): abgeschlossene
// Leitstern-Etappen, verewigte (durchgezogene) Leitsterne (Laenge der
// append-only Chronik), geparkte Funken (Status 'funke') und komplett
// durchgezogene Zerlege-Ketten (abgeschlossene Anker). Optionales Zeit-
// raum-Fenster filtert ueber vorhandene Zeitstempel; ohne Fenster gaeben
// die Totale. // @req REQ-GJ-93

import type { VentureState } from '../ventureTypes.ts';

/** Optionales Zeitraum-Fenster (Bounds inklusiv; null = unbegrenzt). */
export interface RecapRange {
  fromMs?: number | null; // @req REQ-GJ-93
  toMs?: number | null; // @req REQ-GJ-93
}

/** Die vier positiven 4B-Zaehler (alle ganzzahlig). */
export interface VentureRecapStats {
  /** Abgeschlossene Leitstern-Etappen (doneAtMs im Fenster). */
  stagesCompleted: number; // @req REQ-GJ-93
  /** Verewigte Leitsterne (Chronik-Eintraege mit completedAtMs im Fenster). */
  goalsImmortalized: number; // @req REQ-GJ-93
  /** Geparkte Funken (Status 'funke', createdAtMs im Fenster). */
  sparksParked: number; // @req REQ-GJ-93
  /** Komplett durchgezogene Zerlege-Ketten (Anker-Abschluss im Fenster). */
  chainsCompleted: number; // @req REQ-GJ-93
}

/** Zeitstempel im Fenster? (Bounds inklusiv; fehlender Bound = offen). */
function inRange(range: RecapRange | undefined, ms: number | null): boolean {
  if (ms === null) return false; // @req REQ-GJ-93
  const from = range?.fromMs ?? null; // @req REQ-GJ-93
  const to = range?.toMs ?? null; // @req REQ-GJ-93
  if (from !== null && ms < from) return false; // @req REQ-GJ-93
  if (to !== null && ms > to) return false; // @req REQ-GJ-93
  return true; // @req REQ-GJ-93
}

/**
 * Berechnet die Rueckblick-Zaehler rein funktional aus dem Zustand —
 * nur echte Abschluesse zaehlen (unsichtbarer Fortschritt frustriert,
 * sichtbarer traegt). // @req REQ-GJ-93
 */
export function computeRecapStats(state: VentureState, range?: RecapRange): VentureRecapStats {
  let stagesCompleted = 0; // @req REQ-GJ-93
  for (const goal of state.grandGoals) { // @req REQ-GJ-93
    for (const stage of goal.stages) { // @req REQ-GJ-93
      if (stage.done && inRange(range, stage.doneAtMs)) stagesCompleted += 1; // @req REQ-GJ-93
    }
  }
  const goalsImmortalized = state.grandGoalChronicle.filter((entry) =>
    inRange(range, entry.completedAtMs),
  ).length; // @req REQ-GJ-93 — Chronik-Laenge ist die Wahrheit
  const sparksParked = state.sparks.filter(
    (spark) => spark.status === 'funke' && inRange(range, spark.createdAtMs),
  ).length; // @req REQ-GJ-93
  // Durchgezogene Ketten: Aufgaben-Anker (doneAtMs) und Funken-Anker
  // (chainCompletedAtMs) — jeweils nur MIT gezahltem Bonus (Wahrheit).
  let chainsCompleted = 0; // @req REQ-GJ-93
  for (const task of state.tasks) { // @req REQ-GJ-93
    const anchor = task.chainAnchor; // @req REQ-GJ-93
    if (anchor === null || anchor === undefined || !anchor.bonusPaid) continue; // @req REQ-GJ-93
    if (task.status === 'done' && inRange(range, task.doneAtMs)) chainsCompleted += 1; // @req REQ-GJ-93
  }
  for (const spark of state.sparks) { // @req REQ-GJ-93
    if (!spark.chainBonusPaid) continue; // @req REQ-GJ-93
    if (inRange(range, spark.chainCompletedAtMs ?? null)) chainsCompleted += 1; // @req REQ-GJ-93
  }
  return { stagesCompleted, goalsImmortalized, sparksParked, chainsCompleted }; // @req REQ-GJ-93
}
