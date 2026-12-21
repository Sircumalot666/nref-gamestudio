// cadence — Kadenz-Domaene (Phase 4A): reine, testbare Funktionen ohne
// React. Vier Themenkreise: (1) Tageslast — offene GEPLANTE Aufgaben summie-
// ren sich nach Last-Gewicht (klein 1 / standard 2 / gross 4), Blocker
// ent-lasten, das Ergebnis bleibt ganzzahlig und nie negativ; Tagesgrenzen
// kommen aus den Modi (normal/leicht/ruhe/eigen mit Clamp), wobei die
// Leicht-Grenze AUTO gilt, solange der globale Leichte-Tag-Schalter an ist.
// (2) Plan-Bewegungen — vormerken auf ISO-Tage mit Ebene (start/kern/
// ausklang), mitnehmen (Verschiebung auf heute), schieben (anderes Datum),
// parken (Entplanung) — immer verlustfrei, alte Felder bleiben intakt.
// (3) Bonus-Ledgers — Takt-Bonus und Kalibrierungs-Bonus sind IDEMPOTENT je
// dayKey (double-guard ueber bonusClaims), Puffer-Zellen laden bis Cap 2
// und loesen sich NUR an Leichten/Ruhe-Tagen mit konstantem Ertrag ein.
// (4) Wochen-Kapsel — ausgewogene Tage registrieren sich dedupliziert je
// dayKey; erreicht eine Kalenderwoche die Schwelle, meldet weeklyCapsuleCheck
// GENAU EINEN Trigger je KW (Reset durch den natuerlichen Wochenwechsel);
// die Kiste selbst bucht die Queue-Schicht (Staffel B) ueber markCapsuleWeek.
// ALLE Parameter ausschliesslich aus config/jamParameters.ts.
// // @req REQ-GJ-79, REQ-GJ-80, REQ-GJ-81, REQ-GJ-82, REQ-GJ-83, REQ-GJ-84, REQ-GJ-85, REQ-GJ-86

import { cadence as cdParams, dayLoad as dlParams } from '../../config/jamParameters.ts';
import type {
  DayConfig,
  DayMode,
  Layer,
  TaskItem,
  TaskWeight,
  VentureState,
} from '../ventureTypes.ts';
import { applyXpProgress, dayIsoOf } from './tasks.ts';

/** Gueltige Tagesebenen (Whitelist fuer Defensive-Lesen). // @req REQ-GJ-79 */
const LAYER_VALUES: readonly Layer[] = ['start', 'kern', 'ausklang']; // @req REQ-GJ-79

/** Striktes ISO-Kalendertag-Muster (yyyy-mm-dd) mit Jahr/Monat/Tag-Gruppen. // @req REQ-GJ-79 */
const ISO_DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/; // @req REQ-GJ-79

/** Ist der String ein wohlgeformtes ISO-Datum (yyyy-mm-dd)? // @req REQ-GJ-79 */
export function isIsoDay(value: string): boolean {
  return ISO_DAY_PATTERN.test(value); // @req REQ-GJ-79
}

/**
 * ISO-Kalenderwochen-Key eines Tages (Donnerstag-Regel, ohne Bibliothek):
 * "JJJJ-KWww" — deterministisch, ganzzahlig, Reload-fest. Ungueltige
 * Eingaben liefern den leeren Sentinel '' (gleicht nie einer bezahlten
 * Woche, löst also nie eine Kapsel aus).
 * // @req REQ-GJ-86
 */
export function weekKeyOf(dateIso: string): string {
  const match = ISO_DAY_PATTERN.exec(dateIso); // @req REQ-GJ-86
  if (match === null) return ''; // @req REQ-GJ-86
  const year = Number(match[1]); // @req REQ-GJ-86
  const month = Number(match[2]); // @req REQ-GJ-86
  const day = Number(match[3]); // @req REQ-GJ-86
  if (!(month >= 1 && month <= 12 && day >= 1 && day <= 31)) return ''; // @req REQ-GJ-86
  const probe = new Date(Date.UTC(year, month - 1, day)); // @req REQ-GJ-86
  const weekday = (probe.getUTCDay() + 6) % 7; // Montag = 0 // @req REQ-GJ-86
  probe.setUTCDate(probe.getUTCDate() - weekday + 3); // Donnerstag der ISO-Woche // @req REQ-GJ-86
  const january4 = new Date(Date.UTC(probe.getUTCFullYear(), 0, 4)); // @req REQ-GJ-86
  const january4Weekday = (january4.getUTCDay() + 6) % 7; // @req REQ-GJ-86
  january4.setUTCDate(january4.getUTCDate() - january4Weekday + 3); // erster Donnerstag // @req REQ-GJ-86
  const week = 1 + Math.round((probe.getTime() - january4.getTime()) / (7 * 24 * 60 * 60 * 1000)); // @req REQ-GJ-86
  return `${probe.getUTCFullYear()}-KW${String(week).padStart(2, '0')}`; // @req REQ-GJ-86
}

// --- Tageslast (REQ-GJ-80, REQ-GJ-81) ---------------------------------------

/** Lastpunkte eines Aufgabengewichts (Konfigurations-Lookup, ganzzahlig). // @req REQ-GJ-80 */
export function taskLoadPoints(weight: TaskWeight): number {
  return dlParams.loadWeights[weight]; // @req REQ-GJ-80
}

/** Wirkt der Blocker "langer Termin" an diesem Tag? // @req REQ-GJ-81 */
export function hasLongTermBlocker(config: DayConfig | undefined): boolean {
  return config?.termin === true; // @req REQ-GJ-81
}

/** Wirkt der Blocker "voller Tag" an diesem Tag? // @req REQ-GJ-81 */
export function hasFullDayBlocker(config: DayConfig | undefined): boolean {
  return config?.voller === true; // @req REQ-GJ-81
}

/** Blocker-Summe eines Tages (negativ oder 0, ganzzahlig). // @req REQ-GJ-81 */
export function blockerDelta(config: DayConfig | undefined): number {
  let delta = 0; // @req REQ-GJ-81
  if (hasLongTermBlocker(config)) delta += dlParams.blockers.langerTermin; // @req REQ-GJ-81
  if (hasFullDayBlocker(config)) delta += dlParams.blockers.vollerTag; // @req REQ-GJ-81
  return delta; // @req REQ-GJ-81
}

/**
 * Effektiver Tagesmodus: explizite Tageskonfiguration gewinnt; OHNE Konfig
 * gilt automatisch 'leicht', solange der globale Leichte-Tag-Schalter an
 * ist, sonst 'normal'.
 * // @req REQ-GJ-79
 */
export function effectiveDayMode(state: VentureState, dateIso: string): DayMode {
  const config = state.dayConfigs[dateIso]; // @req REQ-GJ-79
  if (config !== undefined) return config.mode; // @req REQ-GJ-79
  return state.lighterDay ? 'leicht' : 'normal'; // @req REQ-GJ-79 — Auto bei Leichter Tag
}

/**
 * Tagesgrenze: Eigen-Modus clampt die Selbsteinschaetzung auf
 * customClampMin..customClampMax (fehlende Angabe laeuft auf der Normal-
 * grenze); leicht/ruhe/normal lesen ihre Grenze direkt. Ohne Konfig gilt
 * die Auto-Regel des Leichten Tags.
 * // @req REQ-GJ-79
 */
export function dayLimit(config: DayConfig | undefined, isLighterDay: boolean): number {
  const mode: DayMode = config?.mode ?? (isLighterDay ? 'leicht' : 'normal'); // @req REQ-GJ-79
  if (mode === 'eigen') {
    const raw = Math.floor(config?.customLimit ?? dlParams.limits.normal); // @req REQ-GJ-79
    return Math.min(dlParams.customClampMax, Math.max(dlParams.customClampMin, raw)); // @req REQ-GJ-79
  }
  if (mode === 'leicht') return dlParams.limits.leicht; // @req REQ-GJ-79
  if (mode === 'ruhe') return dlParams.limits.ruhe; // @req REQ-GJ-79
  return dlParams.limits.normal; // @req REQ-GJ-79
}

/**
 * Offene, geplante Aufgaben eines Tages (ruhende Kettenschritte ruhen
 * bewusst ausnahmslos und belasten nicht — Kontinuitaet zu REQ-GJ-92).
 * // @req REQ-GJ-80
 */
export function openScheduledTasksOnDay(state: VentureState, dateIso: string): TaskItem[] {
  return state.tasks.filter((task) => {
    if (task.status === 'done') return false; // @req REQ-GJ-80
    if (task.scheduledDate !== dateIso) return false; // @req REQ-GJ-80
    const link = task.chainLink; // @req REQ-GJ-80
    if (link !== null && link !== undefined && link.resting) return false; // @req REQ-GJ-80, REQ-GJ-92
    return true; // @req REQ-GJ-80
  }); // @req REQ-GJ-80
}

/**
 * Tageslast eines Datums: Summe der Lastpunkte aller offenen geplanten
 * Aufgaben plus Blocker-Abzuege, unten hart bei 0 (nie negativ, ganzzah-
 * lig). Erledigte, ungeplante und ruhende Aufgaben tragen nichts.
 * // @req REQ-GJ-80, REQ-GJ-81
 */
export function computeDayLoad(state: VentureState, dateIso: string): number {
  const open = openScheduledTasksOnDay(state, dateIso); // @req REQ-GJ-80
  let load = 0; // @req REQ-GJ-80
  for (const task of open) load += taskLoadPoints(task.weight); // @req REQ-GJ-80
  load += blockerDelta(state.dayConfigs[dateIso]); // @req REQ-GJ-81
  return Math.max(0, load); // @req REQ-GJ-80 — nie negativ
}

/** Ist der Tag ueberladen? (strikt groesser, Gleichheit ist okay) // @req REQ-GJ-80 */
export function isOverloaded(load: number, limit: number): boolean {
  return Math.floor(load) > Math.floor(limit); // @req REQ-GJ-80
}

// --- Plan-Bewegungen (REQ-GJ-79) ----------------------------------------------

/** Freundliche Ablehnungsgruende der Plan-Bewegungen. // @req REQ-GJ-79 */
export type ScheduleRefusal = 'unknownTask' | 'taskDone' | 'invalidDate'; // @req REQ-GJ-79

/** Ergebnis einer Plan-Bewegung (null Diff bei Ablehnung). // @req REQ-GJ-79 */
export interface ScheduleOutcome {
  state: VentureState; // @req REQ-GJ-79
  accepted: boolean; // @req REQ-GJ-79
  refusal: ScheduleRefusal | null; // @req REQ-GJ-79
}

function scheduleAccepted(state: VentureState, tasks: TaskItem[]): ScheduleOutcome {
  return { state: { ...state, tasks }, accepted: true, refusal: null }; // @req REQ-GJ-79
}

function scheduleRefused(state: VentureState, refusal: ScheduleRefusal): ScheduleOutcome {
  return { state, accepted: false, refusal }; // @req REQ-GJ-79
}

/**
 * Vormerken/Schieben/Mitnehmen: setzt geplantes Datum (ISO) und optionale
 * Ebene; ALLE uebrigen Aufgabenfelder bleiben unangetastet (verlustfrei).
 * datum null entplant (parken) und raeumt zugleich die Ebene auf. Unbekann-
 * te Aufgaben, erledigte Aufgaben und missfoermige Datumsangaben werden
 * freundlich abgelehnt (null Diff).
 * // @req REQ-GJ-79
 */
export function applySchedule(
  state: VentureState,
  taskId: string,
  dateIso: string | null,
  layer?: Layer,
): ScheduleOutcome {
  const task = state.tasks.find((candidate) => candidate.id === taskId) ?? null; // @req REQ-GJ-79
  if (task === null) return scheduleRefused(state, 'unknownTask'); // @req REQ-GJ-79
  if (task.status === 'done') return scheduleRefused(state, 'taskDone'); // @req REQ-GJ-79
  if (dateIso !== null && !isIsoDay(dateIso)) return scheduleRefused(state, 'invalidDate'); // @req REQ-GJ-79
  const cleanLayer = layer !== undefined && LAYER_VALUES.includes(layer) ? layer : undefined; // @req REQ-GJ-79
  if (dateIso === null) {
    // Parken: Datum und Ebene verlassen das Objekt vollstaendig (Shape-
    // Symmetrie mit aelteren v4-Staenden ohne Plan-Felder).
    const parked: TaskItem = { ...task }; // @req REQ-GJ-79
    delete parked.scheduledDate; // @req REQ-GJ-79
    delete parked.layer; // @req REQ-GJ-79
    return scheduleAccepted(state, state.tasks.map((t) => (t.id === taskId ? parked : t))); // @req REQ-GJ-79
  }
  const scheduled: TaskItem = { ...task, scheduledDate: dateIso }; // @req REQ-GJ-79 — Shift erhaelt die bisherige Ebene
  if (cleanLayer !== undefined) {
    scheduled.layer = cleanLayer; // @req REQ-GJ-79 — explizite Auswahl gewinnt
  }
  return scheduleAccepted(state, state.tasks.map((t) => (t.id === taskId ? scheduled : t))); // @req REQ-GJ-79
}

/**
 * Parken: nimmt die Aufgabe aus der Tagesplanung heraus (Zurück in den
 * ungeplanten Raum) — straffrei, verlustfrei, keine Frist-Sanktion (NREF).
 * // @req REQ-GJ-79
 */
export function unassignTask(state: VentureState, taskId: string): ScheduleOutcome {
  return applySchedule(state, taskId, null); // @req REQ-GJ-79
}

/**
 * Offene Aufgaben, deren geplantes Datum VOR heute liegt (Vortags-Ueber-
 * nahmekandidaten): aufsteigend nach Datum sortiert, erledigte und unge-
 * plante ausgenommen. Die Weiterverarbeitung (mitnehmen/schieben/parken)
 * bleibt der UI-Schicht ueberlassen — hier nur die wahre Liste.
 * // @req REQ-GJ-79
 */
export function openCarriedFromPrevDays(state: VentureState, todayIso: string): TaskItem[] {
  return state.tasks
    .filter(
      (task) =>
        task.status !== 'done' &&
        task.scheduledDate !== null &&
        task.scheduledDate !== undefined &&
        task.scheduledDate < todayIso, // lexikographisch == chronologisch (ISO)
    )
    .sort((a, b) => (a.scheduledDate ?? '').localeCompare(b.scheduledDate ?? '')); // @req REQ-GJ-79
}

// --- Takt-Bonus (REQ-GJ-83) ----------------------------------------------------

/** Kontext des Takt-Claims: erledigte FUER-HEUTE-GEPLANTE Abschluesse (jede/fehlende Ebene), geplante Last, Grenze. // @req REQ-GJ-83, REQ-GJ-112 */
export interface TaktContext {
  anyPlannedDone: number; // @req REQ-GJ-83, REQ-GJ-112
  plannedLoad: number; // @req REQ-GJ-83
  limit: number; // @req REQ-GJ-83
}

/** Ergebnis des Takt-Claims (idempotent je dayKey). // @req REQ-GJ-83 */
export interface TaktClaimOutcome {
  state: VentureState; // @req REQ-GJ-83
  claimed: boolean; // @req REQ-GJ-83
  cells: number; // @req REQ-GJ-83
  stardust: number; // @req REQ-GJ-83
}

/**
 * Takt-BONUS: mind. EINE erledigte, FUER-HEUTE-GEPLANTE Quest (jede oder
 * fehlende Ebene) UND die geplante Last blieb innerhalb der Tagesgrenze —
 * genau EINmal je Kalendertag, guarded durch bonusClaims.taktDays
 * (Reload-fest). Wiederholte Calls am selben Tag sind friedliche No-Ops;
 * der Resonanz-Anteil (resonancePct) liest die Derived-Schicht (Staffel B)
 * direkt aus der Konfiguration.
 * // @req REQ-GJ-83, REQ-GJ-112
 */
export function claimTaktBonus(
  state: VentureState,
  todayIso: string,
  context: TaktContext,
): TaktClaimOutcome {
  if (state.bonusClaims.taktDays.includes(todayIso)) {
    return { state, claimed: false, cells: 0, stardust: 0 }; // @req REQ-GJ-83 — bereits gezahlt
  }
  const anyPlannedDone = Math.floor(context.anyPlannedDone); // @req REQ-GJ-83, REQ-GJ-112
  const plannedLoad = Math.floor(context.plannedLoad); // @req REQ-GJ-83
  const limit = Math.floor(context.limit); // @req REQ-GJ-83
  if (anyPlannedDone < 1 || plannedLoad > limit) {
    return { state, claimed: false, cells: 0, stardust: 0 }; // @req REQ-GJ-83, REQ-GJ-112 — Bedingungen offen
  }
  const cells = cdParams.taktBonus.cells; // @req REQ-GJ-83
  const stardust = cdParams.taktBonus.stardust; // @req REQ-GJ-83
  return {
    state: {
      ...state,
      resources: {
        ...state.resources,
        cells: state.resources.cells + cells, // @req REQ-GJ-83
        stardust: state.resources.stardust + stardust, // @req REQ-GJ-83
      },
      bonusClaims: {
        ...state.bonusClaims,
        taktDays: [...state.bonusClaims.taktDays, todayIso], // @req REQ-GJ-83
      },
    },
    claimed: true,
    cells,
    stardust,
  };
}

// --- Kalibrierungs-Bonus (REQ-GJ-84) -------------------------------------------

/** Ergebnis des Kalibrierungs-Claims (idempotent je dayKey). // @req REQ-GJ-84 */
export interface CalibrationClaimOutcome {
  state: VentureState; // @req REQ-GJ-84
  claimed: boolean; // @req REQ-GJ-84
  xp: number; // @req REQ-GJ-84
  rankedUp: boolean; // @req REQ-GJ-84
}

/**
 * Kalibrierungs-BONus: Ausdruck guter Planhygiene — eine Aufgabe auf einen
 * freien Tag verschoben ODER der Tag ueber die bestehende Entlastungs-Kette
 * (breakdown) erleichtert. Die Funktion ist der reine BUCHUNGS-HOOK (Vorbe-
 * reitung); die Verkabelung der Ausloesanlaesse erfolgt in Staffel B. Genau
 * EINmal je Kalendertag, guarded durch bonusClaims.calibratedDays; XP fliesst
 * ueber DENSELBEN Rang-Uebertrag-Vertrag wie alle anderen Buchungen.
 * // @req REQ-GJ-84
 */
export function claimCalibrationBonus(state: VentureState, todayIso: string): CalibrationClaimOutcome {
  if (state.bonusClaims.calibratedDays.includes(todayIso)) {
    return { state, claimed: false, xp: 0, rankedUp: false }; // @req REQ-GJ-84 — bereits gezahlt
  }
  const xp = cdParams.calibrationBonusXp; // @req REQ-GJ-84
  const progressed = applyXpProgress(state, xp); // @req REQ-GJ-84 — identischer Uebertrag-Vertrag
  return {
    state: {
      ...state,
      rank: progressed.rank, // @req REQ-GJ-84
      xp: progressed.xp, // @req REQ-GJ-84
      bonusClaims: {
        ...state.bonusClaims,
        calibratedDays: [...state.bonusClaims.calibratedDays, todayIso], // @req REQ-GJ-84
      },
    },
    claimed: true,
    xp,
    rankedUp: progressed.rank > state.rank, // @req REQ-GJ-84
  };
}

// --- Puffer-Zellen (REQ-GJ-85) ---------------------------------------------------

/** Ergebnis des Ladens einer Puffer-Zelle (Cap-begrenzt). // @req REQ-GJ-85 */
export interface BufferChargeOutcome {
  state: VentureState; // @req REQ-GJ-85
  charged: boolean; // @req REQ-GJ-85
  charges: number; // @req REQ-GJ-85
}

/**
 * Puffer-Zelle LADEN: gute Tage speichern bis zu Cap 2 Ladungen; ueber das
 * Cap hinaus ist Laden ein friedlicher No-Op (kein Verlust, kein Overflow).
 * // @req REQ-GJ-85
 */
export function chargeBufferCell(state: VentureState): BufferChargeOutcome {
  if (state.bufferCharges >= cdParams.bufferCell.cap) {
    return { state, charged: false, charges: state.bufferCharges }; // @req REQ-GJ-85 — Cap erreicht
  }
  const charges = state.bufferCharges + 1; // @req REQ-GJ-85
  return { state: { ...state, bufferCharges: charges }, charged: true, charges }; // @req REQ-GJ-85
}

/** Gruende, warum eine Einloesung friedlich verweigert wird. // @req REQ-GJ-85 */
export type BufferRedeemRefusal = 'modeLocked' | 'empty'; // @req REQ-GJ-85

/** Ergebnis der Einloesung (Ertrag pro Zelle konstant). // @req REQ-GJ-85 */
export interface BufferRedeemOutcome {
  state: VentureState; // @req REQ-GJ-85
  redeemed: boolean; // @req REQ-GJ-85
  refusal: BufferRedeemRefusal | null; // @req REQ-GJ-85
  cells: number; // @req REQ-GJ-85
  parts: number; // @req REQ-GJ-85
  chargesLeft: number; // @req REQ-GJ-85
}

/**
 * Puffer-Zelle EINLOESEN: NUR an Leichten Tagen oder Ruhe-Tagen (der
 * normale Tag bekommt die Kraft NICHT — sie ist fuer die schweren Momente
 * reserviert). Ertrag PRO Zelle konstant: redeemCells Energiezellen +
 * redeemParts Bauteile; die Ladung wird verbraucht, nichts verfaellt.
 * // @req REQ-GJ-85
 */
export function redeemBufferCell(state: VentureState, todayIso: string): BufferRedeemOutcome {
  const mode = effectiveDayMode(state, todayIso); // @req REQ-GJ-85
  if (mode !== 'leicht' && mode !== 'ruhe') {
    return { state, redeemed: false, refusal: 'modeLocked', cells: 0, parts: 0, chargesLeft: state.bufferCharges }; // @req REQ-GJ-85
  }
  if (state.bufferCharges <= 0) {
    return { state, redeemed: false, refusal: 'empty', cells: 0, parts: 0, chargesLeft: 0 }; // @req REQ-GJ-85
  }
  const chargesLeft = state.bufferCharges - 1; // @req REQ-GJ-85
  const cells = cdParams.bufferCell.redeemCells; // @req REQ-GJ-85
  const parts = cdParams.bufferCell.redeemParts; // @req REQ-GJ-85
  return {
    state: {
      ...state,
      bufferCharges: chargesLeft, // @req REQ-GJ-85
      resources: {
        ...state.resources,
        cells: state.resources.cells + cells, // @req REQ-GJ-85
        parts: state.resources.parts + parts, // @req REQ-GJ-85
      },
    },
    redeemed: true,
    refusal: null,
    cells,
    parts,
    chargesLeft,
  };
}

// --- Wochen-Kapsel (REQ-GJ-86) ----------------------------------------------------

/** Ergebnis der Registrierung eines ausgewogenen Tages. // @req REQ-GJ-86 */
export interface BalancedDayRegistration {
  state: VentureState; // @req REQ-GJ-86
  added: boolean; // @req REQ-GJ-86
  weekKey: string; // @req REQ-GJ-86
}

/**
 * Ausgewogenen Tag REGISTRIEREN: dedupliziert je dayKey (ein Tag zaehlt
 * HOECHSTENS einmal, egal wie oft gemeldet); die KW-Zugehoerigkeit bestimmt
 * den Zaehlerkontext der Kapsel.
 * // @req REQ-GJ-86
 */
export function registerBalancedDay(state: VentureState, dateIso: string): BalancedDayRegistration {
  const weekKey = weekKeyOf(dateIso); // @req REQ-GJ-86
  if (weekKey === '' || !isIsoDay(dateIso)) {
    return { state, added: false, weekKey }; // @req REQ-GJ-86 — ungueltige Tage zaehlen nie
  }
  if (state.bonusClaims.balancedDays.includes(dateIso)) {
    return { state, added: false, weekKey }; // @req REQ-GJ-86 — Duplikat zaehlt nicht
  }
  return {
    state: {
      ...state,
      bonusClaims: {
        ...state.bonusClaims,
        balancedDays: [...state.bonusClaims.balancedDays, dateIso], // @req REQ-GJ-86
      },
    },
    added: true,
    weekKey,
  };
}

/** Kisten-Inhalts-Snapshot der Kapsel (fuer die Queue-Buchung Staffel B). // @req REQ-GJ-86 */
export interface WeeklyCapsuleReward {
  parts: number; // @req REQ-GJ-86
  cells: number; // @req REQ-GJ-86
  materialCount: number; // @req REQ-GJ-86
}

/** Trigger-Information der Wochen-Kapsel (rein lesend, keine Buchung). // @req REQ-GJ-86 */
export interface WeeklyCapsuleCheck {
  triggered: boolean; // @req REQ-GJ-86
  weekKey: string; // @req REQ-GJ-86
  balancedDays: number; // @req REQ-GJ-86
  reward: WeeklyCapsuleReward; // @req REQ-GJ-86
}

const EMPTY_CAPSULE_REWARD: WeeklyCapsuleReward = { parts: 0, cells: 0, materialCount: 0 };

/**
 * Kapsel-PRUEFUNG: die Kalenderwoche des Datums zaehlt ihre registrierten
 * ausgewogenen Tage; ab Schwelle loest sie GENAU EINMAL aus — danach
 * (Wochenkey im Ledger capsuleWeeks) meldet dieselbe KW keinen zweiten
 * Trigger mehr. Ein neuer Wochenkey startet bei null (natuerlicher Reset).
 * Rein LESEND: die Kiste selbst bucht die Queue-Schicht (Staffel B) nach
 * markCapsuleWeek.
 * // @req REQ-GJ-86
 */
export function weeklyCapsuleCheck(state: VentureState, dateIso: string): WeeklyCapsuleCheck {
  const weekKey = weekKeyOf(dateIso); // @req REQ-GJ-86
  const balancedDays = state.bonusClaims.balancedDays.filter(
    (day) => weekKeyOf(day) === weekKey,
  ).length; // @req REQ-GJ-86
  const alreadyDelivered = state.capsuleWeeks.includes(weekKey); // @req REQ-GJ-86
  const triggered =
    weekKey !== '' && !alreadyDelivered && balancedDays >= cdParams.weeklyCapsule.thresholdBalancedDays; // @req REQ-GJ-86
  return {
    triggered,
    weekKey,
    balancedDays,
    reward: triggered
      ? {
          parts: cdParams.weeklyCapsule.capsuleParts, // @req REQ-GJ-86
          cells: cdParams.weeklyCapsule.capsuleCells, // @req REQ-GJ-86
          materialCount: cdParams.weeklyCapsule.capsuleMaterialCount, // @req REQ-GJ-86
        }
      : EMPTY_CAPSULE_REWARD, // @req REQ-GJ-86
  };
}

/**
 * Wochenkey ALS AUSGELIEFERT vermerken (Aufruf durch die Queue-Schicht
 * NACH erfolgreicher Kisten-Buchung): dedupliziert, Reload-fest — zusam-
 * men mit weeklyCapsuleCheck garantiert das GENAU EINE Kapsel-Kiste je KW.
 * // @req REQ-GJ-86
 */
export function markCapsuleWeek(state: VentureState, weekKey: string): VentureState {
  if (weekKey === '' || state.capsuleWeeks.includes(weekKey)) return state; // @req REQ-GJ-86
  return { ...state, capsuleWeeks: [...state.capsuleWeeks, weekKey] }; // @req REQ-GJ-86
}

/** Convenience: aktueller dayKey einer Millisekunden-Zeit (Reuse tasks.ts). // @req REQ-GJ-79 */
export function cadenceDayKey(nowMs: number): string {
  return dayIsoOf(nowMs); // @req REQ-GJ-79
}
