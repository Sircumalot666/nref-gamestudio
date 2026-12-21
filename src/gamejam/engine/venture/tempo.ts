// tempo — Tages-Pacing-Domaene (Phase 5B): reine, testbare Hilfsfunktionen
// ohne React. Dieses Mikro-Ticket legt die Uhren-Quelle und die Zeit-Oeko-
// nomie-Primitive: resolveNowMs liest simClockIso VOR Date.now (Test-
// Bruecke, deterministische Uhr), todayKeyOf/tomorrowKeyOf bilden Kalen-
// dertag-Keys, quarterUnitsOf quantisiert gearbeitete Minuten auf Vier-
// telstunden-Einheiten und workedMinutesForDate liest den transparenten
// Tages-Arbeits-Tracker mit 0-Default (unbekannte Tage = 0, nie Strafe).
//
// dayKey-Konvention ENTSCHIEDEN: WIEDERVERWENDUNG von dayIsoOf (tasks.ts,
// UTC-Kalendertag) statt lokalem yyyy-mm-dd. Konsistenz mit ALLEN beste-
// henden dayKey-Vergleichen (scheduledDate, bonusClaims, Rollover) hat
// Vorrang vor regionationaler Reinheit — ein zweites Zeitzonen-Regime
// waere eine Quiet-Hour-Falle fuer Tageswechsel-Buchungen.
// // @req REQ-GJ-101, REQ-GJ-104, REQ-GJ-105, REQ-GJ-106

import { cadence as cdParams, pacing, timeblocks } from '../../config/jamParameters.ts'; // @req REQ-GJ-101
import { dayIsoOf } from './tasks.ts'; // @req REQ-GJ-106
import type { TaskItem, VentureState } from '../ventureTypes.ts'; // @req REQ-GJ-103, REQ-GJ-105

/** Strukturierter Blick auf die Uhren-Bridge des Spielstands (kein any). // @req REQ-GJ-106 */
export interface ClockBridgeSource {
  simClockIso?: string | null; // @req REQ-GJ-106
}

/** Strukturierter Blick auf den Tages-Arbeits-Tracker (kein any). // @req REQ-GJ-104 */
export interface WorkLedgerSource {
  dailyWorkedMinutesByDate?: Record<string, number> | null; // @req REQ-GJ-104
}

/** Millisekunden eines Kalendertags (ganzzahlig, lokale Konstante). */
const MILLIS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * "Jetzt" der Engine: simClockIso (Test-Bridge) gewinnt VOR Date.now();
 * leere und ungueltige Bridges fallen still auf die echte Uhr zurueck —
 * Produktion bleibt unbeeindruckt, Tests teilen EINE Quelle.
 * // @req REQ-GJ-106
 */
export function resolveNowMs(source: ClockBridgeSource): number {
  const iso = source.simClockIso; // @req REQ-GJ-106
  if (typeof iso === 'string' && iso.trim() !== '') {
    const parsed = Date.parse(iso); // @req REQ-GJ-106
    if (!Number.isNaN(parsed)) return parsed; // @req REQ-GJ-106
  }
  return Date.now(); // @req REQ-GJ-106
}

/** dayKey (ISO-Kalendertag, UTC-Konvention wie alle Vergleiche) der Zeit. // @req REQ-GJ-105 */
export function todayKeyOf(ms: number): string {
  return dayIsoOf(ms); // @req REQ-GJ-105
}

/** dayKey des FOLGETAGES (datumsbasierte Reifung, kein Tick-Server). // @req REQ-GJ-105 */
export function tomorrowKeyOf(ms: number): string {
  return dayIsoOf(ms + MILLIS_PER_DAY); // @req REQ-GJ-105
}

/** Gearbeitete Minuten in Viertelstunden-Einheiten (floor, Minimum 0). // @req REQ-GJ-101 */
export function quarterUnitsOf(minutes: number): number {
  return Math.max(0, Math.floor(minutes / pacing.quarterHourUnitMin)); // @req REQ-GJ-101
}

/**
 * Gearbeitete Minuten eines dayKey aus dem transparenten Tracker; unbe-
 * kannte Tage, fehlendes Feld und unschoene Werte zaehlen friedlich 0
 * (additives Ledger, nie eine Bewertung, nie eine Strafe).
 * // @req REQ-GJ-104
 */
export function workedMinutesForDate(source: WorkLedgerSource, dayKey: string): number {
  const ledger = source.dailyWorkedMinutesByDate; // @req REQ-GJ-104
  if (ledger === undefined || ledger === null) return 0; // @req REQ-GJ-104
  const value = ledger[dayKey]; // @req REQ-GJ-104
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0; // @req REQ-GJ-104
  return Math.max(0, Math.floor(value)); // @req REQ-GJ-104
}

// --- Zeit-Oekonomie-Kern (Phase 5B, Mikro-Ticket ENG-2) ------------------------------

/** Ertragskanaelle der Quantisierung (stardust optional, Ganzzahl-Disziplin). // @req REQ-GJ-101 */
export interface RewardChannels {
  parts: number; // @req REQ-GJ-101
  cells: number; // @req REQ-GJ-101
  xp: number; // @req REQ-GJ-101
  stardust?: number; // @req REQ-GJ-101
}

/**
 * Proportionaler Ertrag QUANTISIERT auf Viertelstunden-Einheiten: effektiv
 * gearbeitete Einheiten u = floor(workedMinutes/unitMin) (Minimum 0) skalie-
 * ren die Basis mit u*unitMin/plannedMinutes, JEDES Feld floor(Base * Anteil)
 * — ganzzahlig, kein Cent-Handel. HARMONIE MIT splitRewardsFor (bewusst KEINE
 * zweite Kurve): dieselbe lineare Proportion-mit-Floor-Familie, nur eben
 * zeitbasiert statt teilbasiert; wer splittet und wer arbeitet, zahlt aus
 * derselben Waehrungsmoral. Die Rest-Korrektur greift NUR, wenn u die letz-
 * te Einheit erreicht (workedMinutes >= plannedMinutes => exakt die Basis) —
 * zwischendrin bleibt der floor-Verzicht ehrlich (kein Retro-Zuschlag).
 * Entartete Eingaben (geplante Minuten <= 0, Einheit <= 0) zahlen friedlich
 * null — nichts Beweisbares wird erfunden. // @req REQ-GJ-101
 */
export function computeEarnedReward<R extends RewardChannels>(
  baseReward: R,
  workedMinutes: number,
  plannedMinutes: number,
  unitMin: number,
): R {
  const planned = Math.floor(Number.isFinite(plannedMinutes) ? plannedMinutes : 0); // @req REQ-GJ-101
  const unit = Math.floor(Number.isFinite(unitMin) ? unitMin : 0); // @req REQ-GJ-101
  const worked = Math.max(0, Math.floor(Number.isFinite(workedMinutes) ? workedMinutes : 0)); // @req REQ-GJ-101
  const zeroed: R = { ...baseReward, parts: 0, cells: 0, xp: 0 }; // @req REQ-GJ-101
  if (planned <= 0 || unit <= 0) return zeroed; // @req REQ-GJ-101 — entartet: nichts zahlbar
  if (worked >= planned) return { ...baseReward }; // @req REQ-GJ-101 — letzte Einheit: exakt
  const units = Math.floor(worked / unit); // @req REQ-GJ-101 — Minimum 0 implizit (worked >= 0)
  const scaledMinutes = units * unit; // @req REQ-GJ-101 — effektiv gezahlte Minuten
  const scaled = (value: number): number => Math.floor((value * scaledMinutes) / planned); // @req REQ-GJ-101
  const result: R = {
    ...baseReward, // @req REQ-GJ-101 — optionale Zusatzfelder wandern unverletzt mit
    parts: scaled(baseReward.parts), // @req REQ-GJ-101
    cells: scaled(baseReward.cells), // @req REQ-GJ-101
    xp: scaled(baseReward.xp), // @req REQ-GJ-101
  };
  if (typeof baseReward.stardust === 'number') {
    (result as RewardChannels).stardust = scaled(baseReward.stardust); // @req REQ-GJ-101 — nur wenn vorhanden
  }
  return result; // @req REQ-GJ-101
}

/** Konfigurations-Schnitt des Tages-Ausbeute-Deckels (rein injizierbar). // @req REQ-GJ-102 */
export interface YieldCeilingCfg {
  dailyFullYieldMinutes: number; // @req REQ-GJ-102
  unitMin: number; // @req REQ-GJ-102
  chargePerOverflowUnit: number; // @req REQ-GJ-102
  bonusXpPerOverflowUnit: number; // @req REQ-GJ-102
  bufferCap: number; // @req REQ-GJ-102 — Cap 2 aus cadence.bufferCell
}

/** Werks-Cfg aus jamParameters (pacing + cadence.bufferCell.cap). // @req REQ-GJ-102 */
export function defaultYieldCeilingCfg(): YieldCeilingCfg {
  return {
    dailyFullYieldMinutes: pacing.dailyFullYieldMinutes, // @req REQ-GJ-102
    unitMin: pacing.quarterHourUnitMin, // @req REQ-GJ-102
    chargePerOverflowUnit: pacing.overflowRedirect.bufferChargePerOverflowUnit, // @req REQ-GJ-102
    bonusXpPerOverflowUnit: pacing.overflowRedirect.bonusXpPerOverflowUnit, // @req REQ-GJ-102
    bufferCap: cdParams.bufferCell.cap, // @req REQ-GJ-102
  };
}

/** Antrag an den Tages-Ausbeute-Deckel (alles ganzzahlig, defensiv gelesen). // @req REQ-GJ-102 */
export interface YieldCeilingRequest {
  alreadyWorkedMin: number; // @req REQ-GJ-102 — Tracker-Stand des Tages VOR dieser Arbeit
  wantedFullMin: number; // @req REQ-GJ-102 — beantragte volle Arbeitsminuten
  bufferChargesUsed: number; // @req REQ-GJ-102 — bereits belegte Puffer-Ladungen
}

/** Ergebnis des Deckels (nur neue Ladungen werden gestutzt, nie Bestand). // @req REQ-GJ-102 */
export interface YieldCeilingResult {
  fullPaidMin: number; // @req REQ-GJ-102 — Minuten, die VOLLEN Ertrag fahren
  overflowUnits: number; // @req REQ-GJ-102 — Ueberschuss in Viertelstunden-Einheiten
  bufferChargesGranted: number; // @req REQ-GJ-102 — tatsaechlich geladene Puffer-Zellen
  bonusXp: number; // @req REQ-GJ-102 — ruhige Bonus-XP des Ueberschusses
}

/**
 * Tages-Ausbeute-Deckel: Minuten bis dailyFullYieldMinutes zahlen VOLL; der
 * Ueberschuss wird in quarterHourUnitMin-Einheiten gemessen und REDIREKTET —
 * Puffer-Ladungen (im Rahmen des bestehenden Caps, NUR freie Restkapazitaet
 * zaehlt: volle Ladungen bleiben vollkommen unangetastet, es wird nichts
 * entzogen) und ruhige Bonus-XP (unabhaengig davon, ob Ladungskraft frei
 * war). KEIN Verbot, KEINE Nullung, KEINE Strafe — Arbeit jenseits des
 * Deckels wird in andere Waehrung umgebaut, nie vernichtet. // @req REQ-GJ-102
 */
export function applyDailyYieldCeiling(
  request: YieldCeilingRequest,
  cfg: YieldCeilingCfg,
): YieldCeilingResult {
  const nonNegInt = (value: number): number =>
    Math.max(0, Math.floor(Number.isFinite(value) ? value : 0)); // @req REQ-GJ-102
  const already = nonNegInt(request.alreadyWorkedMin); // @req REQ-GJ-102
  const wanted = nonNegInt(request.wantedFullMin); // @req REQ-GJ-102
  const used = nonNegInt(request.bufferChargesUsed); // @req REQ-GJ-102
  const cap = nonNegInt(cfg.dailyFullYieldMinutes); // @req REQ-GJ-102
  const unit = Math.max(1, nonNegInt(cfg.unitMin)); // @req REQ-GJ-102 — Divisions-Garde
  const room = Math.max(0, cap - already); // @req REQ-GJ-102 — verbleibender Vollraum
  const fullPaidMin = Math.min(wanted, room); // @req REQ-GJ-102
  const overflowMin = Math.max(0, wanted - fullPaidMin); // @req REQ-GJ-102
  const overflowUnits = Math.floor(overflowMin / unit); // @req REQ-GJ-102
  const freeCapacity = Math.max(0, nonNegInt(cfg.bufferCap) - used); // @req REQ-GJ-102 — NIEMALS negativ
  const desired = overflowUnits * nonNegInt(cfg.chargePerOverflowUnit); // @req REQ-GJ-102
  const bufferChargesGranted = Math.min(desired, freeCapacity); // @req REQ-GJ-102 — nur neue gestutzt
  const bonusXp = overflowUnits * nonNegInt(cfg.bonusXpPerOverflowUnit); // @req REQ-GJ-102 — trotz vollem Cap
  return { fullPaidMin, overflowUnits, bufferChargesGranted, bonusXp }; // @req REQ-GJ-102
}

/** Strukturblick fuer canStartRun (kein Voll-State nötig, kein any). // @req REQ-GJ-103 */
export interface RunEligibilitySource {
  tasks: ReadonlyArray<Pick<TaskItem, 'id' | 'status'>>; // @req REQ-GJ-103
  activeRun?: { taskId: string } | null; // @req REQ-GJ-103
}

/**
 * Darf ein Mission-Run starten? Task muss existieren und offen sein; es
 * laeuft bewusst GENAU EIN Run gleichzeitig (ein bestehender blockiert
 * freundlich). Reine Lesefrage — der Start selbst bucht später. // @req REQ-GJ-103
 */
export function canStartRun(state: RunEligibilitySource, taskId: string): boolean {
  const task = state.tasks.find((candidate) => candidate.id === taskId); // @req REQ-GJ-103
  if (task === undefined) return false; // @req REQ-GJ-103 — unbekannt
  if (task.status === 'done') return false; // @req REQ-GJ-103 — erledigt
  const run = state.activeRun; // @req REQ-GJ-103
  if (run !== null && run !== undefined) return false; // @req REQ-GJ-103 — bereits ein Run
  return true; // @req REQ-GJ-103
}

/**
 * Lokales Raster-Snapping der Rest-Startminute (Idiom aus schedule.norma-
 * lizeStartMinute, hier klein nachgebaut, weil jene Helferin bewusst priva-
 * tes Domänen-Inventar bleibt): Abrunden aufs Slot-Raster, Rahmen 06:00..
 * 22:00, Dauer passt vor Tagesende — niemals bricht etwas raus. // @req REQ-GJ-103
 */
function snapRestStartMinute(requested: number | undefined, durationMin: number): number | null {
  if (requested === undefined || !Number.isFinite(requested)) return null; // @req REQ-GJ-103
  const gran = Math.max(1, Math.floor(timeblocks.slotGranularityMin)); // @req REQ-GJ-103
  const earliest = Math.floor(timeblocks.dayStartMinute); // @req REQ-GJ-103 (06:00)
  const latest = Math.floor(timeblocks.dayEndMinute); // @req REQ-GJ-103 (22:00)
  const duration = Math.max(1, Math.ceil(Number.isFinite(durationMin) ? durationMin : 1)); // @req REQ-GJ-103
  const snapped = Math.floor(Math.max(0, Math.floor(requested)) / gran) * gran; // @req REQ-GJ-103
  const latestFit = Math.floor((latest - duration) / gran) * gran; // @req REQ-GJ-103
  const upper = Math.max(earliest, latestFit); // @req REQ-GJ-103
  return Math.min(Math.max(snapped, earliest), upper); // @req REQ-GJ-103
}

/**
 * Rest-Quest-Factory eines Frueh-Cuts (analog der Split-Teil-Erzeugung):
 * erbt Kategorie/Gewicht/Checkliste/Anker des Eltern-Tasks, traegt aber
 * SAUBERE Split-Felder (null — sie ist keine Split-Lineage) und heisst
 * "<Titel> (Rest)" mit Id "<parentId>-r". scheduledDate = Ziel-Tag; die
 * Startminute wird optional sanft aufs Brett-Raster gesnappt (ohne Wunsch
 * bleibt sie offen). // @req REQ-GJ-103
 */
export function buildRestTask(
  parent: TaskItem,
  restMinutes: number,
  toDateKey: string,
  startMinute?: number,
): TaskItem {
  const rest = Math.max(0, Math.floor(Number.isFinite(restMinutes) ? restMinutes : 0)); // @req REQ-GJ-103
  const snapped = snapRestStartMinute(startMinute, rest); // @req REQ-GJ-103
  const restTask: TaskItem = {
    ...parent, // @req REQ-GJ-103 — Erbgut wie beim Split (Anker, Ebene, Co.)
    id: `${parent.id}-r`, // @req REQ-GJ-103
    title: `${parent.title} (Rest)`, // @req REQ-GJ-103
    estimatedMinutes: rest, // @req REQ-GJ-103
    splitGroupId: null, // @req REQ-GJ-103 — sauber: keine Split-Lineage
    splitIndex: null, // @req REQ-GJ-103
    splitTotalParts: null, // @req REQ-GJ-103
    splitTotalMinutes: null, // @req REQ-GJ-103
    scheduledDate: toDateKey, // @req REQ-GJ-103
    status: 'focus', // @req REQ-GJ-103
    doneAtMs: null, // @req REQ-GJ-103
    startMinute: snapped, // @req REQ-GJ-103 — gesnappt oder offen (null)
  };
  return restTask; // @req REQ-GJ-103
}

// --- Ueber-Nacht-Ausbau (Phase 5B, Mikro-Ticket ENG-3) --------------------------------

/** Art eines Gross-Ausbaus: Stations-Stufe oder Forschungs-Knoten. // @req REQ-GJ-105 */
export type PurchaseKind = 'station' | 'research'; // @req REQ-GJ-105

/** Zeit-Verdict eines Kaufs: sofort, ueber Nacht gereift oder freundlich geblockt. // @req REQ-GJ-105 */
export type PurchaseTiming = 'instant' | 'blocked-busy' | 'overnight'; // @req REQ-GJ-105

/** Skalen-Argumente des Timings (jede Route kennt ihre eigene Groesse). // @req REQ-GJ-105 */
export interface PurchaseTimingOptions {
  targetLevel: number; // @req REQ-GJ-105 — Stations-Zielstufe (research liest sie nicht)
  rank: number; // @req REQ-GJ-105 — Forschungs-Rang (station liest ihn nicht)
  busy: boolean; // @req REQ-GJ-105 — Bauplatz belegt (pendingConstruction besetzt)?
}

/**
 * Kauf-Timing der Ausbau-Reifung (W5): der Bauplatz regiert ZUERST — ist
 * pendingConstruction besetzt, antwortet die Baustelle freundlich 'blo-
 * cked-busy' (VORRANG, bevor irgendeine Skala fragt). Sonst entscheidet
 * die Skala: Stations-Stufen bis instantUntilStationLevel und Forschungs-
 * Raenge bis instantUntilRank erfolgen SOFORT, alles darueber reift ueber
 * Nacht (readyAt = Folgetag). Reine Lesefrage — buchen tut die Route.
 * // @req REQ-GJ-105
 */
export function evaluatePurchaseTiming(
  kind: PurchaseKind,
  opts: PurchaseTimingOptions,
): PurchaseTiming {
  if (opts.busy) return 'blocked-busy'; // @req REQ-GJ-105 — VORRANG: genau EIN Gross-Ausbau
  const threshold = kind === 'station'
    ? pacing.construction.instantUntilStationLevel // @req REQ-GJ-105
    : pacing.construction.instantUntilRank; // @req REQ-GJ-105
  const scale = kind === 'station' ? opts.targetLevel : opts.rank; // @req REQ-GJ-105
  return scale <= threshold ? 'instant' : 'overnight'; // @req REQ-GJ-105
}

/** Nicht-null-Sicht auf den Schema-Slot (Identitaet zur ventureTypes-Union). // @req REQ-GJ-105 */
export type PendingConstructionSlot = NonNullable<VentureState['pendingConstruction']>; // @req REQ-GJ-105

/**
 * Frischer Bauposten (W5): bookedAtDayKey = Heute, readyAtDate = MORGEN —
 * datumsbasierte Reifung ueber die Uhr-Bridge (resolveNowMs gewinnt vor
 * Date.now()), kein Tick-Server, kein Countdown-Stress. // @req REQ-GJ-105
 */
export function buildPendingConstruction(
  clockSource: ClockBridgeSource,
  kind: PurchaseKind,
  refId: string,
  targetLevel: number,
): PendingConstructionSlot {
  const nowMs = resolveNowMs(clockSource); // @req REQ-GJ-105, REQ-GJ-106
  return {
    kind, // @req REQ-GJ-105
    refId, // @req REQ-GJ-105
    targetLevel, // @req REQ-GJ-105
    bookedAtDayKey: todayKeyOf(nowMs), // @req REQ-GJ-105
    readyAtDate: tomorrowKeyOf(nowMs), // @req REQ-GJ-105
  };
}
