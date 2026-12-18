// sparkBank — Funken-Speicher-Domaene (Phase 4B, W3/W4): reine Funktionen.
// 1-Zeilen-Capture (nur Titel, null Pflichtfelder), vier frei reversible
// Lebensphasen (funke|reifung|aktiv|verabschiedet — „Verabschieden" ist
// sauberer Abschluss, kein Verlust), Umwandlungs-Pfade (Leitstern/Aufgabe/
// Zerlegung setzen den Funken auf aktiv) und der Park-Bonus: die ERSTE
// Park-Aktion je Kalendertag zahlt sparkBank.parkBonusXp plus einen warmen
// Okafor-Spruch ohne Sofort-Repeat (Rotation); idempotent ueber den persis-
// tierten dayIsoOf-DayKey (Reload-fest), ein neuer Kalendertag stellt den
// Bonus still wieder her — keine Meldung, kein Rueckstand, NREF-straffrei.
// // @req REQ-GJ-89, REQ-GJ-90

import { sparkBank as sbParams } from '../../config/jamParameters.ts';
import type {
  SparkEntry,
  SparkStatus,
  VentureState,
} from '../ventureTypes.ts';
import { applyXpProgress, createTask, dayIsoOf } from './tasks.ts';

/** Laufende Id-Fabrik (session-lokal, Prefix trennt die Familien). */
let idSeq = 0;
function freshId(prefix: string, nowMs: number): string {
  idSeq += 1;
  return `${prefix}-${nowMs.toString(36)}-${idSeq.toString(36)}`;
}

/** Freundliche Ablehnung — Klartext als Daten. */
export type SparkRefusal = { kind: 'emptyTitle'; text: string }; // @req REQ-GJ-89

/** Ergebnis des Park-Versuchs. */
export interface CaptureSparkOutcome {
  state: VentureState;
  accepted: boolean;
  sparkId: string | null;
  /** XP des Park-Bonus (0, wenn heute schon geparkt wurde). */
  bonusXp: number;
  /** true, wenn DIESE Park-Aktion den Tagesbonus zahlte. */
  bonusPaid: boolean;
  /** Index + Text des Okafor-Spruchs (null, wenn kein Bonus fiel). */
  sayingIndex: number | null;
  saying: string | null;
  refusal: SparkRefusal | null;
}

/** Ergebnis eines Statuswechsels (alle vier Phasen frei reversibel). */
export interface SparkStatusOutcome {
  state: VentureState;
  changed: boolean;
  refusal: SparkRefusal | null;
}

/** Ergebnis der Funke-zu-Aufgabe-Umwandlung. */
export interface SparkConversionOutcome {
  state: VentureState;
  converted: boolean;
  taskId: string | null;
  refusal: SparkRefusal | null;
}

/** Park-Bonus-DayKey-Reader (Test- und Selektor-Lesehilfe). */
export function selectParkBonusPaidToday(state: VentureState, nowMs: number): boolean {
  return state.sparkParkBonusDayKey === dayIsoOf(nowMs); // @req REQ-GJ-90
}

/**
 * Waehlt den naechsten Okafor-Spruch ROTATIONSMODELL: niemals der unmittel-
 * bar vorherige (kein Sofort-Repeat, Analog okaforHintVariantMin); der
 * letzte Index bleibt Sitzungs-Gedaechnis des Aufrufers (wie Forge-Hints,
 * bewusst NICHT im Save). // @req REQ-GJ-90
 */
export function pickParkSaying(previousIndex: number): { index: number; text: string } {
  const variants = sbParams.okaforParkSayings; // @req REQ-GJ-90
  const next = (previousIndex + 1) % variants.length; // @req REQ-GJ-90
  return { index: next, text: variants[next] }; // @req REQ-GJ-90
}

/**
 * Parkt einen Funken: nur Titel, Enter; ESC ist Sache der UI (ohne Aufruf
 * kein Diff). Zahlt den Tages-Park-Bonus EXAKT einmal (sparkParkBonusDayKey
 * als persistenter Idempotenz-Anker), bucht XP durch den bestehenden Rang-
 * Pfad (Rang-Banner-Moeglichkeit bleibt intakt) und liefert den warmen
 * Spruch. Weitere Parks am selben Tag parken still ohne Bonus.
 * // @req REQ-GJ-89, REQ-GJ-90
 */
export function captureSpark(
  state: VentureState,
  title: string,
  nowMs: number,
  previousSayingIndex: number = -1,
): CaptureSparkOutcome {
  const clean = title.trim(); // @req REQ-GJ-89
  if (clean === '') {
    return {
      state,
      accepted: false,
      sparkId: null,
      bonusXp: 0,
      bonusPaid: false,
      sayingIndex: null,
      saying: null,
      refusal: { kind: 'emptyTitle', text: 'Ein Funke braucht wenig — aber einen Gedanken doch.' }, // @req REQ-GJ-89
    };
  }
  const spark: SparkEntry = {
    id: freshId('spark', nowMs), // @req REQ-GJ-89
    title: clean, // @req REQ-GJ-89
    status: 'funke', // @req REQ-GJ-89
    createdAtMs: nowMs, // @req REQ-GJ-89
    chainId: null, // @req REQ-GJ-91
    chainBonusPaid: false, // @req REQ-GJ-92
    chainCompletedAtMs: null, // @req REQ-GJ-92
  };
  let nextState: VentureState = {
    ...state,
    sparks: [...state.sparks, spark], // @req REQ-GJ-89
  };
  // Park-Bonus: erster Park DES Kalendertags zahlt; gleicher Tag nie dop-
  // pelt (auch nicht nach Reload), neuer Tag stellt still wieder her.
  const dayKey = dayIsoOf(nowMs); // @req REQ-GJ-90
  let bonusXp = 0; // @req REQ-GJ-90
  let bonusPaid = false; // @req REQ-GJ-90
  let sayingIndex: number | null = null; // @req REQ-GJ-90
  let saying: string | null = null; // @req REQ-GJ-90
  if (state.sparkParkBonusDayKey !== dayKey) { // @req REQ-GJ-90
    bonusPaid = true; // @req REQ-GJ-90
    bonusXp = sbParams.parkBonusXp; // @req REQ-GJ-90
    const picked = pickParkSaying(previousSayingIndex); // @req REQ-GJ-90
    sayingIndex = picked.index; // @req REQ-GJ-90
    saying = picked.text; // @req REQ-GJ-90
    const progressed = applyXpProgress(nextState, bonusXp); // @req REQ-GJ-90
    nextState = {
      ...nextState,
      rank: progressed.rank, // @req REQ-GJ-90
      xp: progressed.xp, // @req REQ-GJ-90
      sparkParkBonusDayKey: dayKey, // @req REQ-GJ-90
    };
  }
  return {
    state: nextState,
    accepted: true,
    sparkId: spark.id,
    bonusXp,
    bonusPaid,
    sayingIndex,
    saying,
    refusal: null,
  };
}

/**
 * Setzt die Lebensphase eines Funkens: alle vier Status frei erreichbar
 * und reversibel, ohne Begruendungspflicht, ohne Sanktion. Unbekannte
 * Funken sind stiller No-Op. // @req REQ-GJ-89
 */
export function setSparkStatus(state: VentureState, sparkId: string, status: SparkStatus): SparkStatusOutcome {
  const spark = state.sparks.find((s) => s.id === sparkId) ?? null; // @req REQ-GJ-89
  if (spark === null) {
    return { state, changed: false, refusal: null }; // @req REQ-GJ-89
  }
  if (spark.status === status) {
    return { state, changed: false, refusal: null }; // @req REQ-GJ-89 — idempotent
  }
  return {
    state: {
      ...state,
      sparks: state.sparks.map((s) => (s.id === sparkId ? { ...s, status } : s)), // @req REQ-GJ-89
    },
    changed: true,
    refusal: null,
  };
}

/**
 * Wandelt einen Funken in eine STANDARD-Aufgabe im Vorrat um (Titel vorbe-
 * fuellt, Gewicht 'standard', Kategorie 'Projekt') und setzt den Funken
 * auf aktiv. // @req REQ-GJ-89
 */
export function convertSparkToTask(state: VentureState, sparkId: string, nowMs: number): SparkConversionOutcome {
  const spark = state.sparks.find((s) => s.id === sparkId) ?? null; // @req REQ-GJ-89
  if (spark === null) {
    return { state, converted: false, taskId: null, refusal: null }; // @req REQ-GJ-89
  }
  const withTask = createTask(
    state,
    { title: spark.title, category: 'Projekt', weight: 'standard', checklist: [], routine: false, status: 'backlog' },
    nowMs,
  ); // @req REQ-GJ-89
  const created = withTask.tasks[withTask.tasks.length - 1]; // @req REQ-GJ-89 — createTask haengt ans Ende
  const activated: SparkStatusOutcome = setSparkStatus(withTask, sparkId, 'aktiv'); // @req REQ-GJ-89
  return {
    state: activated.state,
    converted: true,
    taskId: created.id,
    refusal: null,
  };
}
