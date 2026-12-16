// DIE WERKSTATT — reiner Zustandskern des 1-Raum-Vertikalschnitts (Iteration 5).
// Genau 1 aktive Aufgabe (nur manuelle Wahl), Baselines-Zaehler ab Alt-Saves
// bei 0, EIN persistenter Durchbruch, kalendertagsweiter „Leichter Tag".
// Rein fachlich: Zahlen, Kennungen, Phasen — null Darstellung.
// @req REQ-GJ-42..46

import { lightDay, werkstatt, weights } from '../../config/jamParameters.ts';
import type {
  JamTask,
  TaskWeight,
  WerkstattEasyDayPref,
  WerkstattPhase,
  WerkstattSave,
  WerkstattState,
} from '../simTypes.ts';

export type { WerkstattEasyDayPref, WerkstattPhase, WerkstattSave, WerkstattState };

/** Werkszustand: leer, kalt, ohne Preference, ohne Ertragsanwartschaft. @req REQ-GJ-42..47 */
export function createWerkstattState(): WerkstattState {
  return {
    activeTaskId: null,
    tasksCompletedSinceBaseline: 0,
    breakthroughAchieved: false,
    easyDay: null,
    ceremonyUntilMs: 0,
    yieldCarry: { parts: 0, charges: 0 },
  };
}

/** Persistenter Werks-Schnitt (OHNE Laufzeitfeld — Save bleibt kanonisch). */
function freshWerkstattSave(): WerkstattSave {
  return {
    activeTaskId: null,
    tasksCompletedSinceBaseline: 0,
    breakthroughAchieved: false,
    easyDay: null,
  };
}

/**
 * Defensives Übernehmen der optionalen Save-Sektion: fehlend/kaputt = Werks-
 * defaults; unbekannte Felder werden konstruktiv VERGESSEN (kanonische
 * Vier-Felder-Form garantiert byte-stabile Roundtrips). // @req REQ-GJ-41..46
 */
export function normalizeWerkstattSection(raw: unknown): WerkstattSave {
  if (typeof raw !== 'object' || raw === null) return freshWerkstattSave();
  const w = raw as Partial<WerkstattSave>;
  const easyRaw = (w.easyDay ?? null) as Partial<WerkstattEasyDayPref> | null;
  const easyDay: WerkstattEasyDayPref | null =
    easyRaw && typeof easyRaw.isoDatum === 'string' && typeof easyRaw.enabled === 'boolean'
      ? { enabled: easyRaw.enabled, isoDatum: easyRaw.isoDatum }
      : null;
  return {
    activeTaskId: typeof w.activeTaskId === 'string' ? w.activeTaskId : null,
    tasksCompletedSinceBaseline: Math.max(0, Math.floor(Number(w.tasksCompletedSinceBaseline) || 0)),
    breakthroughAchieved: w.breakthroughAchieved === true,
    easyDay,
  };
}

/** Lokales ISO-Kalenderdatum (YYYY-MM-DD) zu einem Epoch-ms-Wert. */
export function isoDayOf(epochMs: number): string {
  const d = new Date(epochMs);
  const mm = `${d.getMonth() + 1}`.padStart(2, '0');
  const dd = `${d.getDate()}`.padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/**
 * Wirksamkeit der Preference: NUR wenn aktiv UND das notierte ISO-Datum dem
 * aktuellen Kalendertag entspricht (kalendertagsweit, bis zum Tageswechsel). // @req REQ-GJ-44
 */
export function easyDayEffective(
  pref: WerkstattEasyDayPref | null,
  todayIso: string,
): boolean {
  return pref !== null && pref.enabled && pref.isoDatum === todayIso;
}

/**
 * Effektive Aufgabenhürde in ms: nominale Hürde mal dem Faktor aus den
 * Parametern — genau die Stelle, an der Schwierigkeit in die Abschluss-
 * bedingung des Vertikalschnitts eingeht. // @req REQ-GJ-44
 */
export function effectiveHurdleMs(
  pref: WerkstattEasyDayPref | null,
  todayIso: string,
): number {
  const factor = easyDayEffective(pref, todayIso) ? lightDay.hurdleFactor : 1;
  return Math.max(1, Math.round(werkstatt.nominalTaskHurdleMs * factor));
}

/**
 * Manuelle Wahl der EINEN aktiven Aufgabe: nur offene Tasks zulässig; kein
 * Auto-Nachschub, keine Warteschlange — die Engine wählt nie selbst.
 * `weight` (W1) prägt das Gewicht DEM Task-Objekt ein (persistiert); ohne
 * Angabe bleibt ein vorhandenes Gewicht bestehen, sonst 'small' — Alt-Saves
 * und alte Signaturen verhalten sich bedeutungsgleich weiter. // @req REQ-GJ-43, REQ-GJ-47
 */
export function chooseActiveTask(
  state: WerkstattState,
  taskId: string,
  tasks: readonly JamTask[],
  weight?: TaskWeight,
): boolean {
  const task = tasks.find((t) => t.id === taskId && t.doneAt === undefined);
  if (!task) return false;
  if (weight !== undefined) task.weight = weight;
  else if (task.weight !== 'big') task.weight = 'small';
  state.activeTaskId = taskId;
  return true;
}

/** Fokus freigeben (stills Leeren, kein Urteil). @req REQ-GJ-43 */
export function clearActiveTask(state: WerkstattState): void {
  state.activeTaskId = null;
}

/**
 * Ertragsauflösung EINES Abschlusses (W1): Grundwert = Aufgabengewicht,
 * multipliziert mit dem Tagesfaktor (Leichter Tag ⇒ lightDay.hurdleFactor).
 * BRUCHRESTE wandern als Teilbestand im `carry` weiter; NIE rundet auf Null —
 * liegt eine Währung unter 1, zahlt die Mindestgarantie genau 1 aus
 * (positiver Boden, NREF-Konstitution). // @req REQ-GJ-47
 */
export function computeCompletionYield(
  weight: TaskWeight,
  dayFactor: number,
  carry: { parts: number; charges: number },
): {
  parts: number;
  charges: number;
  carryAfter: { parts: number; charges: number };
} {
  const base = weights[weight] ?? weights.small;
  const factor = Number.isFinite(dayFactor) && dayFactor > 0 ? dayFactor : 1;
  const solve = (basis: number, angewartet: number): { grant: number; rest: number } => {
    const pool = angewartet + basis * factor;
    const grant = Math.floor(pool);
    if (grant < 1) return { grant: 1, rest: Math.max(0, pool - 1) }; // Mindestauszahlung 1
    return { grant, rest: pool - grant };
  };
  const p = solve(base.parts, carry.parts);
  const c = solve(base.charges, carry.charges);
  return {
    parts: p.grant,
    charges: c.grant,
    carryAfter: { parts: p.rest, charges: c.rest },
  };
}

export interface CompletionOpts {
  /** Gewicht NUR hier relevant, falls der Task selbst keins trägt (Alt-Pfad). */
  weight?: TaskWeight;
  /** Wirksamer Tagesfaktor (1 = normal, lightDay.hurdleFactor = Leichter Tag). */
  dayFactor?: number;
}

/**
 * Abschlussverbuchung: erhöht den Baselines-Zähler, blitzt bei JEDEM Abschluss
 * kurz warm auf (Mini-Zeremonie) und latcht den großen Durchbruch GENAU EINMAL
 * (persistentes Flag — Wiederholung feuert nie erneut). Zusätzlich (W1) der
 * Ressourcen-Yield {parts, charges}: Gewicht × Tagesfaktor, Bruchreste im
 * transienten Tragguthaben, Mindestauszahlung 1 je Währung — nie Nullstellung.
 * Alt-Signaturen (ohne opts) verhalten sich bedeutungsgleich weiter
 * ('small', Faktor 1). // @req REQ-GJ-45, REQ-GJ-46, REQ-GJ-47
 */
export function registerWerkstattCompletion(
  state: WerkstattState,
  taskId: string,
  nowMs: number,
  opts: CompletionOpts = {},
): { ordinal: number; breakthrough: boolean; yield: { parts: number; charges: number } } {
  state.tasksCompletedSinceBaseline += 1;
  const ordinal = state.tasksCompletedSinceBaseline;
  let breakthrough = false;
  if (!state.breakthroughAchieved && ordinal >= werkstatt.tasksToBreakthrough) {
    state.breakthroughAchieved = true;
    breakthrough = true;
  }
  // @req REQ-GJ-45 — warmes Sofort-Feedback bei JEDEM Abschluss: kurzes
  // Aufblitzen pro Aufgabe (miniCeremonyMs < warmFeedback.maxMs), während der
  // einmalige Durchbruch die lange Inszenierung (ceremonyMs) behält.
  state.ceremonyUntilMs = nowMs + (breakthrough ? werkstatt.ceremonyMs : werkstatt.miniCeremonyMs);

  // @req REQ-GJ-47 — Yield je Abschluss; Tragguthaben defensiv nachziehen
  // (alte Zustände ohne Feld starten still bei 0).
  if (!state.yieldCarry) state.yieldCarry = { parts: 0, charges: 0 };
  const weight: TaskWeight = opts.weight ?? 'small';
  const dayFactor = opts.dayFactor ?? 1;
  const y = computeCompletionYield(weight, dayFactor, state.yieldCarry);
  state.yieldCarry = y.carryAfter;

  void taskId;
  return { ordinal, breakthrough, yield: { parts: y.parts, charges: y.charges } };
}

/**
 * Phasenmaschine: Notstrom bis zum Durchbruch, danach DAUERHAFT warm; die
 * Zeremonie ist eine einmalige, zeitlich begrenzte Zwischenphase (Laufzeit
 * nur — nach einem Reload zeigt der Raum direkt den Warmzustand). // @req REQ-GJ-42
 */
export function phaseOf(state: WerkstattState, nowMs: number): WerkstattPhase {
  if (state.breakthroughAchieved) return 'warmHome';
  if (state.ceremonyUntilMs > nowMs) return 'ceremony';
  return 'coldEmergency';
}
