// events — Ui-Event-Emission der Engine (Phase 3, W7 Engine-Seite): reine
// Transition-Funktion, die aus einem Vorher/Nachher-Zustandspaar die
// Banner-Trigger-Keys ableitet — Rang-Aufstieg (XP-Buchung ueberschreitet
// die UNVERAENDERTE Schwelle xpForNextRank(r) = floor(100 · r^1.5); Key
// `rang:<neuerRang>`) und Kapitelabschluss (Achievement-Kante; Key
// `kapitel:<id>`). DEDUP-REGEL: Keys, die bereits in bannerDismissedKeys
// persistiert sind, werden NIE erneut emittiert (derselbe Key poppt nie
// wieder, auch nicht nach Reload); Mehrfach-Rang-Spruenge in EINER Transac-
// tion emittieren je Stufe genau einen Key. Die QUEUE selbst lebt in der
// Snapshot-Schicht (useVentureSnapshot) — hier nur die reine Extraktion.
// // @req REQ-GJ-77

import type { VentureState } from '../ventureTypes.ts';

/** Praefix eines Rang-Banners (Key `rang:<neuerRang>`). // @req REQ-GJ-77 */
export const EVENT_KEY_PREFIX_RANK = 'rang:';
/** Praefix eines Kapitel-Banners (Key `kapitel:<id>`). // @req REQ-GJ-77 */
export const EVENT_KEY_PREFIX_CHAPTER = 'kapitel:';
/** Praefix eines Leitstern-Abschluss-Banners (Key `leitstern:<goalId>`).
 * Laeuft ueber denselben FIFO-Queue-Mechanismus wie Rang/Kapitel.
 * // @req REQ-GJ-88 */
export const EVENT_KEY_PREFIX_GRAND_GOAL = 'leitstern:';

/** Banner-Trigger-Key fuer einen Rang-Aufstieg auf `rank`. // @req REQ-GJ-77 */
export function rankEventKey(newRank: number): string {
  return `${EVENT_KEY_PREFIX_RANK}${newRank}`; // @req REQ-GJ-77
}

/** Banner-Trigger-Key fuer einen Kapitelabschluss. // @req REQ-GJ-77 */
export function chapterEventKey(chapterId: number): string {
  return `${EVENT_KEY_PREFIX_CHAPTER}${chapterId}`; // @req REQ-GJ-77
}

/** Banner-Trigger-Key fuer die Verewigung eines Leitsterns. // @req REQ-GJ-88 */
export function grandGoalEventKey(goalId: string): string {
  return `${EVENT_KEY_PREFIX_GRAND_GOAL}${goalId}`; // @req REQ-GJ-88
}

/**
 * Extrahiert sämtliche NEU ausgeloesten Banner-Keys einer Transition
 * (Vorher -> Nachher), dedupliziert gegen bannerDismissedKeys UND inner-
 * halb der Transition selbst — reine Funktion ohne Seiteneffekte, determi-
 * nistisch, Referenz-unabhaengig. // @req REQ-GJ-77
 */
export function transitionEventKeys(prev: VentureState, next: VentureState): string[] {
  const suppressed = new Set(next.bannerDismissedKeys); // @req REQ-GJ-77
  const keys: string[] = [];

  // Rang-Aufstiege: JE ueberschrittene Stufe zwischen prev.rank und
  // next.rank erzeugt genau ihren eigenen Key (Mehrstufige Spruenge
  // queuern nacheinander — je ein ruhiger Blick, kein Stapel-Pop).
  for (let rank = prev.rank + 1; rank <= next.rank; rank += 1) { // @req REQ-GJ-77
    const key = rankEventKey(rank); // @req REQ-GJ-77
    if (!suppressed.has(key)) keys.push(key); // @req REQ-GJ-77
  }

  // Kapitelabschluesse: exakt die Achievement-Kanten (vorher offen, nachher
  // erreicht) — einmalige Ereignisse natuerlich dedupliziert.
  const prevAchieved = new Set(prev.chapters.filter((c) => c.achieved).map((c) => c.chapter)); // @req REQ-GJ-77
  for (const progress of next.chapters) { // @req REQ-GJ-77
    if (!progress.achieved || prevAchieved.has(progress.chapter)) continue; // @req REQ-GJ-77
    const key = chapterEventKey(progress.chapter); // @req REQ-GJ-77
    if (!suppressed.has(key)) keys.push(key); // @req REQ-GJ-77
  }

  // Leitstern-Verewigungen (Phase 4B): exakt die Abschluss-Kanten je Goal
  // (vorher nicht completed, nachher completed) — Key `leitstern:{id}`,
  // dedupliziert gegen dismissals und Transition-intern. // @req REQ-GJ-88
  const prevCompleted = new Set(
    prev.grandGoals.filter((g) => g.status === 'completed').map((g) => g.id),
  ); // @req REQ-GJ-88
  for (const goal of next.grandGoals) { // @req REQ-GJ-88
    if (goal.status !== 'completed' || prevCompleted.has(goal.id)) continue; // @req REQ-GJ-88
    const key = grandGoalEventKey(goal.id); // @req REQ-GJ-88
    if (!suppressed.has(key)) keys.push(key); // @req REQ-GJ-88
  }

  return keys; // @req REQ-GJ-77
}
