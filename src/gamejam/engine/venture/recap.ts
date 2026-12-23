// recap — Rueckblick-Statistik (Phase 4B, W7 + Phase 4A, W8/Staffel B):
// reine Zaehler-Funktionen. computeRecapStats zaehlt AUSSCHLIESSLICH
// positive Abschluesse (null Defizit-Zaehler, null Vorwurf bei leeren
// Tagen — NREF): abgeschlossene Leitstern-Etappen, verewigte (durchzo-
// gene) Leitsterne (Laenge der append-only Chronik), geparkte Funken
// (Status 'funke') und komplett durchgezogene Zerlege-Ketten (abgeschlos-
// sene Anker). Optionales Zeitraum-Fenster filtert ueber vorhandene Zeit-
// stempel; ohne Fenster gehen die Totale.
//
// Phase 4A (Staffel B, ERWEITERT — nicht umgebaut): dieselbe EINE Fil-
// ter-Pipeline zaehlt nun zusätzlich die 4A-Abschluesse — erledigte Aufga-
// ben (doneAtMs), erledigte Unterpunkte (Checklisten-Eintraege erledigter
// Aufgaben; ohne eigenen Zeitstempel am Elternaufgaben-Moment verankert,
// kein Rueckrechnen), abgeschlossene Grosse Brocken (big-Aufgaben inkl.
// zerlegter Ketten-Anker, doneAtMs), Takt-Tage und Entlastungen/Kalibrie-
// rungen (dayKey-Ledgers im Tagesfenster), geoeffnete Kisten (Loot-Jour-
// nal-Summe: Expedition + gebuchte Etappen-Kisten + ausgelieferte Kapsel-
// wochen — das Journal traegt keine Oeffnungs-Zeitstempel, der Zaehler
// bleibt deshalb ehrlich die Gesamtsumme in jedem Fenster, kein Zurueck-
// rechnen), Module (Fertigungs-Evidenz ohne Zeitstempel — dito Gesamt-)
// ta). computeRecapStatsForPeriod bietet den Perioden-Vertrag
// 'today' | 'week' | 'all' (KW = Montag..Sonntag im dayKey-Raum); der
// 4B-Vertrag computeRecapStats(state, range?) bleibt unveraendert beste-
// hen (Default 'all'-Semantik fuer die Tages-Ledgers). computeWeeksRevi-
// ewState liefert den KW-Fortschritt 0..Schwelle fuer die Wochen-Rueck-
// blick-Karte. // @req REQ-GJ-93, REQ-GJ-86

import { cadence as cdParams } from '../../config/jamParameters.ts';
import type { RecapPeriod, VentureState } from '../ventureTypes.ts';
import { weekKeyOf } from './cadence.ts';
import { dayIsoOf } from './tasks.ts';
import { isWave2Unlocked, totalSetSize, uniqueOwnedCount } from '../tcg/collection.ts'; // @req REQ-TCG-22

/** Optionales Zeitraum-Fenster (Bounds inklusiv; null = unbegrenzt). */
export interface RecapRange {
  fromMs?: number | null; // @req REQ-GJ-93
  toMs?: number | null; // @req REQ-GJ-93
}

/** Die 4B-Zaehler (unangetastet) plus die 4A-Zaehler (alle ganzzahlig). */
export interface VentureRecapStats {
  /** Abgeschlossene Leitstern-Etappen (doneAtMs im Fenster). */
  stagesCompleted: number; // @req REQ-GJ-93
  /** Verewigte Leitsterne (Chronik-Eintraege mit completedAtMs im Fenster). */
  goalsImmortalized: number; // @req REQ-GJ-93
  /** Geparkte Funken (Status 'funke', createdAtMs im Fenster). */
  sparksParked: number; // @req REQ-GJ-93
  /** Komplett durchgezogene Zerlege-Ketten (Anker-Abschluss im Fenster). */
  chainsCompleted: number; // @req REQ-GJ-93
  /** Erledigte Aufgaben (doneAtMs im Fenster). // @req REQ-GJ-86 */
  tasksCompleted: number; // @req REQ-GJ-86
  /** Erledigte Unterpunkte der im Fenster abgeschlossenen Aufgaben. // @req REQ-GJ-86 */
  checklistDone: number; // @req REQ-GJ-86
  /** Abgeschlossene Grosse Brocken (big-Aufgaben inkl. Ketten-Anker). // @req REQ-GJ-86 */
  brockenCompleted: number; // @req REQ-GJ-86
  /** Takt-Tage im Tagesfenster (dayKey-Ledger). // @req REQ-GJ-83, REQ-GJ-86 */
  taktDays: number; // @req REQ-GJ-83, REQ-GJ-86
  /** Entlastungen/Kalibrierungen im Tagesfenster (dayKey-Ledger). // @req REQ-GJ-84, REQ-GJ-86 */
  calibrations: number; // @req REQ-GJ-84, REQ-GJ-86
  /**
   * Geoeffnete Kisten gesamt (Expeditions-Journal + gebuchte Etappen-Kisten
   * + ausgelieferte Kapsel-Wochen). Das Journal fuehrt keine Oeffnungs-
   * Zeitstempel — der Zaehler bleibt in jedem Fenster die ehrliche Ge-
   * samtsumme (kein Zurueckrechnen erfundener Daten). // @req REQ-GJ-86
   */
  cratesCollected: number; // @req REQ-GJ-86
  /** Geschmiedete Module (Evidenz ohne Fertigungs-Zeitstempel: Gesamt). // @req REQ-GJ-86 */
  modulesForged: number; // @req REQ-GJ-86
  /** Aktueller Rang (Zustandsanzeige, kein Zeitraum-Delta). // @req REQ-GJ-86 */
  currentRank: number; // @req REQ-GJ-86
  /** TCG: geoeffnete Booster-Packs (Kumulativ). // @req REQ-TCG-22 */
  tcgPacksOpened: number; // @req REQ-TCG-22
  /** TCG: einzigartige Karten / Set-Groesse (Kumulativ). // @req REQ-TCG-22 */
  tcgCollectionUnique: number; // @req REQ-TCG-22
  tcgCollectionTotal: number; // @req REQ-TCG-22
  /** TCG: besiegte Bosse (Kumulativ). // @req REQ-TCG-22 */
  tcgBossesDefeated: number; // @req REQ-TCG-22
  /** TCG: gewonnene Herausforderungs-Siegel (Kumulativ). // @req REQ-TCG-22 */
  tcgSealsWon: number; // @req REQ-TCG-22
}

/** Internes Doppelfenster: ms-Bounds fuer Zeitstempel, dayKey-Bounds fuer Ledgers. */
interface RecapWindows {
  fromMs: number | null; // @req REQ-GJ-86
  toMs: number | null; // @req REQ-GJ-86
  fromDay: string | null; // @req REQ-GJ-86
  toDay: string | null; // @req REQ-GJ-86
}

/** Zeitstempel im ms-Fenster? (Bounds inklusiv; fehlender Bound = offen). */
function inMs(win: RecapWindows, ms: number | null): boolean {
  if (ms === null) return false; // @req REQ-GJ-93
  if (win.fromMs !== null && ms < win.fromMs) return false; // @req REQ-GJ-93
  if (win.toMs !== null && ms > win.toMs) return false; // @req REQ-GJ-93
  return true; // @req REQ-GJ-93
}

/** dayKey im Tagesfenster? (inklusiv, lexikographisch == chronologisch). */
function inDay(win: RecapWindows, dayKey: string): boolean {
  if (win.fromDay !== null && dayKey < win.fromDay) return false; // @req REQ-GJ-86
  if (win.toDay !== null && dayKey > win.toDay) return false; // @req REQ-GJ-86
  return true; // @req REQ-GJ-86
}

/** UTC-Grenzen eines ISO-Tags (start inklusiv, ende exklusiv). */
function dayBoundsUtc(dayIso: string): { start: number; endExclusive: number } {
  const probe = new Date(`${dayIso}T00:00:00.000Z`); // @req REQ-GJ-86
  const start = probe.getTime(); // @req REQ-GJ-86
  return { start, endExclusive: start + 24 * 60 * 60 * 1000 }; // @req REQ-GJ-86
}

/**
 * Perioden-Fenster: 'today' = der heutige Kalendertag, 'week' = Montag..
 * Sonntag der KW des heutigen Tags (im dayKey-Raum abgeleitet), 'all' =
 * unbegrenzt. // @req REQ-GJ-86
 */
function windowsForPeriod(period: RecapPeriod, nowMs: number): RecapWindows {
  if (period === 'all') {
    return { fromMs: null, toMs: null, fromDay: null, toDay: null }; // @req REQ-GJ-86
  }
  const todayKey = dayIsoOf(nowMs); // @req REQ-GJ-86
  if (period === 'today') {
    const bounds = dayBoundsUtc(todayKey); // @req REQ-GJ-86
    return {
      fromMs: bounds.start, // @req REQ-GJ-86
      toMs: bounds.endExclusive - 1, // @req REQ-GJ-86
      fromDay: todayKey, // @req REQ-GJ-86
      toDay: todayKey, // @req REQ-GJ-86
    };
  }
  // 'week': Montag..Sonntag der KW des heutigen Tags (donnerstagsfreie,
  // einfache Montags-Woche im dayKey-Raum — konsistent zur Kapsel-Domain).
  const probe = new Date(`${todayKey}T00:00:00.000Z`); // @req REQ-GJ-86
  const weekday = (probe.getUTCDay() + 6) % 7; // Montag = 0 // @req REQ-GJ-86
  const mondayStart = probe.getTime() - weekday * 24 * 60 * 60 * 1000; // @req REQ-GJ-86
  const sundayEnd = mondayStart + 7 * 24 * 60 * 60 * 1000 - 1; // @req REQ-GJ-86
  const mondayKey = dayIsoOf(mondayStart); // @req REQ-GJ-86
  const sundayKey = dayIsoOf(mondayStart + 6 * 24 * 60 * 60 * 1000); // @req REQ-GJ-86
  return { fromMs: mondayStart, toMs: sundayEnd, fromDay: mondayKey, toDay: sundayKey }; // @req REQ-GJ-86
}

/**
 * EINE Zaehl-Pipeline fuer ALLE Fenster: die 4B-Zaehler mit ihrem ur-
 * spruenglichen Predicate, die 4A-Zaehler daneben — kein zweiter Filter-
 * pfad. // @req REQ-GJ-93, REQ-GJ-86
 */
function collectStats(state: VentureState, win: RecapWindows): VentureRecapStats {
  let stagesCompleted = 0; // @req REQ-GJ-93
  for (const goal of state.grandGoals) { // @req REQ-GJ-93
    for (const stage of goal.stages) { // @req REQ-GJ-93
      if (stage.done && inMs(win, stage.doneAtMs)) stagesCompleted += 1; // @req REQ-GJ-93
    }
  }
  const goalsImmortalized = state.grandGoalChronicle.filter((entry) =>
    inMs(win, entry.completedAtMs),
  ).length; // @req REQ-GJ-93 — Chronik-Laenge ist die Wahrheit
  const sparksParked = state.sparks.filter(
    (spark) => spark.status === 'funke' && inMs(win, spark.createdAtMs),
  ).length; // @req REQ-GJ-93
  // Durchgezogene Ketten: Aufgaben-Anker (doneAtMs) und Funken-Anker
  // (chainCompletedAtMs) — jeweils nur MIT gezahltem Bonus (Wahrheit).
  let chainsCompleted = 0; // @req REQ-GJ-93
  for (const task of state.tasks) { // @req REQ-GJ-93
    const anchor = task.chainAnchor; // @req REQ-GJ-93
    if (anchor === null || anchor === undefined || !anchor.bonusPaid) continue; // @req REQ-GJ-93
    if (task.status === 'done' && inMs(win, task.doneAtMs)) chainsCompleted += 1; // @req REQ-GJ-93
  }
  for (const spark of state.sparks) { // @req REQ-GJ-93
    if (!spark.chainBonusPaid) continue; // @req REQ-GJ-93
    if (inMs(win, spark.chainCompletedAtMs ?? null)) chainsCompleted += 1; // @req REQ-GJ-93
  }

  // 4A-Zaehler (Staffel B): Aufgaben, Unterpunkte, Brocken in EINEM Pass
  // ueber die Aufgaben-Liste (Eltern-Aufgaben-Moment verankert die Check-
  // listen — kein Rueckrechnen, kein Verlust). // @req REQ-GJ-86
  let tasksCompleted = 0; // @req REQ-GJ-86
  let checklistDone = 0; // @req REQ-GJ-86
  let brockenCompleted = 0; // @req REQ-GJ-86
  for (const task of state.tasks) { // @req REQ-GJ-86
    if (task.status !== 'done') continue; // @req REQ-GJ-86
    if (!inMs(win, task.doneAtMs)) continue; // @req REQ-GJ-86
    tasksCompleted += 1; // @req REQ-GJ-86
    if (task.weight === 'big') brockenCompleted += 1; // @req REQ-GJ-86
    for (const item of task.checklist) { // @req REQ-GJ-86
      if (item.done) checklistDone += 1; // @req REQ-GJ-86
    }
  }
  const claims = state.bonusClaims; // @req REQ-GJ-86
  const taktDays = (claims?.taktDays ?? []).filter((day) => inDay(win, day)).length; // @req REQ-GJ-83, REQ-GJ-86
  const calibrations = (claims?.calibratedDays ?? []).filter((day) => inDay(win, day)).length; // @req REQ-GJ-84, REQ-GJ-86
  // Kisten-Summe: Expeditions-Journal + gebuchte Etappen-Kisten + ausge-
  // lieferte Kapsel-Wochen (ohne Oeffnungs-Zeitstempel: Gesamtsumme in
  // jedem Fenster). // @req REQ-GJ-86
  let bookedStageCrates = 0; // @req REQ-GJ-86
  for (const goal of state.grandGoals) { // @req REQ-GJ-86
    for (const stage of goal.stages) { // @req REQ-GJ-86
      if (stage.crateBooked) bookedStageCrates += 1; // @req REQ-GJ-86
    }
  }
  const cratesCollected =
    state.chapterEvidence.cratesOpened + bookedStageCrates + state.capsuleWeeks.length; // @req REQ-GJ-86
  const modulesForged = state.chapterEvidence.modulesForged; // @req REQ-GJ-86
  const currentRank = state.rank; // @req REQ-GJ-86
  // TCG-Erfolge (Stufe 3, Kumulativa — der Zeitraum-Schalter laesst sie
  // bewusst unangetastet, ehrliche Gesamtsummen ohne Rueckrechnung).
  // // @req REQ-TCG-22
  const wave2 = isWave2Unlocked(state.tcg.bossVictories); // @req REQ-TCG-22
  const tcgPacksOpened = state.tcg.packsOpened; // @req REQ-TCG-22
  const tcgCollectionUnique = uniqueOwnedCount(state.tcg, wave2); // @req REQ-TCG-22
  const tcgCollectionTotal = totalSetSize(wave2); // @req REQ-TCG-22
  const tcgBossesDefeated = state.tcg.bossVictories.filter((key) => key.startsWith('boss:')).length; // @req REQ-TCG-22
  const tcgSealsWon = state.tcg.sealsWon.length; // @req REQ-TCG-22

  return {
    stagesCompleted, // @req REQ-GJ-93
    goalsImmortalized, // @req REQ-GJ-93
    sparksParked, // @req REQ-GJ-93
    chainsCompleted, // @req REQ-GJ-93
    tasksCompleted, // @req REQ-GJ-86
    checklistDone, // @req REQ-GJ-86
    brockenCompleted, // @req REQ-GJ-86
    taktDays, // @req REQ-GJ-86
    calibrations, // @req REQ-GJ-86
    cratesCollected, // @req REQ-GJ-86
    modulesForged, // @req REQ-GJ-86
    currentRank, // @req REQ-GJ-86
    tcgPacksOpened, // @req REQ-TCG-22
    tcgCollectionUnique, // @req REQ-TCG-22
    tcgCollectionTotal, // @req REQ-TCG-22
    tcgBossesDefeated, // @req REQ-TCG-22
    tcgSealsWon, // @req REQ-TCG-22
  };
}

/**
 * Berechnet die Rueckblick-Zaehler rein funktional aus dem Zustand —
 * nur echte Abschluesse zaehlen (unsichtbarer Fortschritt frustriert,
 * sichtbarer traegt). 4B-Vertrag unveraendert: ms-Fenster, Tages-Ledgers
 * laufen ohne Tagesfenster (Default 'all'). // @req REQ-GJ-93
 */
export function computeRecapStats(state: VentureState, range?: RecapRange): VentureRecapStats {
  const win: RecapWindows = {
    fromMs: range?.fromMs ?? null, // @req REQ-GJ-93
    toMs: range?.toMs ?? null, // @req REQ-GJ-93
    fromDay: null, // @req REQ-GJ-93
    toDay: null, // @req REQ-GJ-93
  };
  return collectStats(state, win); // @req REQ-GJ-93
}

/**
 * Perioden-Vertrag der 4A-Rueckblicks (Staffel B): 'today' | 'week' |
 * 'all' — dieselbe Pipeline, Fenster aus dem heutigen dayKey abgeleitet.
 * // @req REQ-GJ-86
 */
export function computeRecapStatsForPeriod(
  state: VentureState,
  period: RecapPeriod,
  nowMs: number,
): VentureRecapStats {
  return collectStats(state, windowsForPeriod(period, nowMs)); // @req REQ-GJ-86
}

/**
 * KW-Fortschritt der Wochen-Rueckblick-Karte: registrierte ausgewogene
 * Tage der laufenden KW, ganzzahlig 0..Schwelle (bei Erreichen gedeckelt
 * — keine Ueberschussformulierung). // @req REQ-GJ-86
 */
export function computeWeeksReviewState(state: VentureState, nowMs: number): number {
  const weekKey = weekKeyOf(dayIsoOf(nowMs)); // @req REQ-GJ-86
  const threshold = cdParams.weeklyCapsule.thresholdBalancedDays; // @req REQ-GJ-86
  const balanced = (state.bonusClaims?.balancedDays ?? []).filter(
    (day) => weekKeyOf(day) === weekKey,
  ).length; // @req REQ-GJ-86
  return Math.min(Math.max(0, Math.floor(balanced)), threshold); // @req REQ-GJ-86
}
