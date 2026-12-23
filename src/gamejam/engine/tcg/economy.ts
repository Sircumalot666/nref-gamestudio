// economy — Oekonomie-Bruecke Cockpit -> Marken/Staub (Stufe 1): reine
// Prev/Next-Extraktion ueber die commit()-Naht. JEDE Zahlung leitet sich
// aus ECHTEN Zustandskanten ab (Gearbeitete-Minuten-Ledger, Split-Gruppen,
// Leitstern-Etappen, Puffer-Einloesung) und ist ueber dayKey-Ledger
// idempotent — Reload zahlt nichts nach, Counter-Resets reviven nichts
// (Zero-Reset-Gesetz). // @req REQ-TCG-01, REQ-TCG-04

import { tcg } from '../../config/jamParameters.ts';
import type { TcgState } from './tcgTypes.ts';

/** Strukturblick auf die Gearbeitete-Minuten-Ledger (kein any). // @req REQ-TCG-01 */
export interface WorkedLedgerPair {
  prev?: Record<string, number> | null; // @req REQ-TCG-01
  next?: Record<string, number> | null; // @req REQ-TCG-01
}

/** Strukturblick auf Split-Mitglieder (Id, Gruppe, done). // @req REQ-TCG-01 */
export interface SplitMemberView {
  splitGroupId?: string | null; // @req REQ-TCG-01
  status: 'focus' | 'backlog' | 'done'; // @req REQ-TCG-01
}

/** Strukturblick auf Leitstern-Etappen (Kanten-Quelle). // @req REQ-TCG-01 */
export interface StageDoneView {
  goalId: string; // @req REQ-TCG-01
  stageId: string; // @req REQ-TCG-01
  done: boolean; // @req REQ-TCG-01
}

/** Injection-Callbacks des Store-Kontexts. // @req REQ-TCG-01 */
export interface TcgJudges {
  /** Ist der Kalendertag im Tageslastlimit (Pulse-Voraussetzung)? // @req REQ-TCG-01 */
  headroom(dayKey: string): boolean; // @req REQ-TCG-01
  /** Zaehlt der Kalendertag als Leichter Tag (Deckel 120 statt 240)? // @req REQ-TCG-01 */
  lightDay(dayKey: string): boolean; // @req REQ-TCG-01
}

/** Zahlgutschein einer Extraktion (ganzzahlig, NREF-diszipliniert). // @req REQ-TCG-01 */
export interface TcgEarnDelta {
  marks: number; // @req REQ-TCG-01
  dust: number; // @req REQ-TCG-01
  prismaticBoosters: number; // @req REQ-TCG-01
}

/** Internes Resultat: Delta + fortgeschriebene Ledger-Fragmente. // @req REQ-TCG-01 */
export interface TcgEarnResult extends TcgEarnDelta {
  quarterUnitsPaidByDay: Record<string, number>; // @req REQ-TCG-01
  overflowDustUnitsByDay: Record<string, number>; // @req REQ-TCG-01
  kickoffDays: string[]; // @req REQ-TCG-01
  pulseDays: string[]; // @req REQ-TCG-01
  splitDays: string[]; // @req REQ-TCG-01
}


/** Defensive Lesung eines Ledger-Werts (0-Default, floor). // @req REQ-TCG-01 */
function ledgerMinutes(map: Record<string, number> | null | undefined, dayKey: string): number {
  if (map === null || map === undefined) return 0; // @req REQ-TCG-01
  const value = map[dayKey]; // @req REQ-TCG-01
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0; // @req REQ-TCG-01
}

/** defensive Lesung eines Paid-Zaehlers. // @req REQ-TCG-01 */
function ledgerUnits(map: Record<string, number>, dayKey: string): number {
  const value = map[dayKey]; // @req REQ-TCG-01
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0; // @req REQ-TCG-01
}

/**
 * Extrahiert ALLE TCG-Ertraege einer Transition (prev -> next). Rein
 * funktional: der Input-TcgState bleibt unangetastet; das Resultat
 * enthaelt Delta UND die fortgeschriebenen Ledger-Fragmente zum Zusammen-
 * setzen durch den Aufrufer. // @req REQ-TCG-01
 */
export function extractTcgEarnings(args: {
  ledgers: WorkedLedgerPair; // @req REQ-TCG-01
  prevTasks: readonly SplitMemberView[]; // @req REQ-TCG-01
  nextTasks: readonly SplitMemberView[]; // @req REQ-TCG-01
  prevStages: readonly StageDoneView[]; // @req REQ-TCG-01
  nextStages: readonly StageDoneView[]; // @req REQ-TCG-01
  prevBufferCharges: number; // @req REQ-TCG-01
  nextBufferCharges: number; // @req REQ-TCG-01
  tcg: TcgState; // @req REQ-TCG-01 — AUTHORITATIVER Ledger-Stand (aus next)
  judges: TcgJudges; // @req REQ-TCG-01
}): TcgEarnResult {
  const earn = tcg.earn; // @req REQ-TCG-01
  const tcgL = args.tcg; // @req REQ-TCG-01
  const quarterPaid: Record<string, number> = { ...tcgL.quarterUnitsPaidByDay }; // @req REQ-TCG-01
  const overflowPaid: Record<string, number> = { ...tcgL.overflowDustUnitsByDay }; // @req REQ-TCG-01
  const kickoffDays = [...tcgL.kickoffDays]; // @req REQ-TCG-01
  const pulseDays = [...tcgL.pulseDays]; // @req REQ-TCG-01
  const splitDays = [...tcgL.splitDays]; // @req REQ-TCG-01

  let marks = 0; // @req REQ-TCG-01
  let dust = 0; // @req REQ-TCG-01
  let prismaticBoosters = 0; // @req REQ-TCG-01

  // 1) Gearbeitete Viertelstunden -> Marken (Vollraum) + Ueberlauf-Staub.
  const dayKeys = new Set<string>([
    ...Object.keys(args.ledgers.prev ?? {}), // @req REQ-TCG-01
    ...Object.keys(args.ledgers.next ?? {}), // @req REQ-TCG-01
  ]);
  const unitMin = Math.max(1, Math.floor(earn.quarterUnitMin)); // @req REQ-TCG-01
  const kickoffUnits = Math.floor(earn.kickoff.thresholdMin / unitMin); // @req REQ-TCG-01
  const pulseUnits = Math.floor(earn.pulse.thresholdMin / unitMin); // @req REQ-TCG-01
  for (const dayKey of dayKeys) {
    const prevMin = ledgerMinutes(args.ledgers.prev, dayKey); // @req REQ-TCG-01
    const nextMin = ledgerMinutes(args.ledgers.next, dayKey); // @req REQ-TCG-01
    if (nextMin <= prevMin) continue; // @req REQ-TCG-01 — nur echte Arbeit zahlt
    const capMin = args.judges.lightDay(dayKey) ? earn.ceiling.lightFullMin : earn.ceiling.normalFullMin; // @req REQ-TCG-01
    const capUnits = Math.floor(capMin / unitMin); // @req REQ-TCG-01
    const extraUnitsCap = Math.floor(earn.overflow.extraCapMin / unitMin); // @req REQ-TCG-01

    const prevTotalUnits = Math.floor(prevMin / unitMin); // @req REQ-TCG-01
    const nextTotalUnits = Math.floor(nextMin / unitMin); // @req REQ-TCG-01

    // Vollraum-Marken: Plateau-Ledger (absolut gezahlte Zone-Einheiten),
    // rückwärts geclampt, falls der Deckel sich unter den Plateau senkt
    // (Leichter-Tag-Wechsel mittags: kein Refund, kein Doppelpay).
    // // @req REQ-TCG-01
    const plateauPrev = Math.min(ledgerUnits(quarterPaid, dayKey), capUnits); // @req REQ-TCG-01
    const frontierPrev = Math.min(Math.max(prevTotalUnits, plateauPrev), capUnits); // @req REQ-TCG-01
    const frontierNext = Math.min(nextTotalUnits, capUnits); // @req REQ-TCG-01
    const payableMarks = Math.max(0, frontierNext - frontierPrev); // @req REQ-TCG-01
    if (payableMarks > 0) {
      quarterPaid[dayKey] = plateauPrev + payableMarks; // @req REQ-TCG-01
      marks += payableMarks * earn.marksPerQuarter; // @req REQ-TCG-01
    }

    // Ueberlauf-Staub: Zone jenseits des Deckels, bis extraUnitsCap.
    // // @req REQ-TCG-01
    const ovPrevPaid = Math.min(ledgerUnits(overflowPaid, dayKey), extraUnitsCap); // @req REQ-TCG-01
    const ovZonePrev = Math.min(Math.max(prevTotalUnits - capUnits, 0), extraUnitsCap); // @req REQ-TCG-01
    const ovZoneNext = Math.min(Math.max(nextTotalUnits - capUnits, 0), extraUnitsCap); // @req REQ-TCG-01
    const payableDust = Math.max(0, ovZoneNext - Math.max(ovZonePrev, ovPrevPaid)); // @req REQ-TCG-01
    if (payableDust > 0) {
      overflowPaid[dayKey] = ovPrevPaid + payableDust; // @req REQ-TCG-01
      dust += payableDust * earn.overflow.dustPerUnit; // @req REQ-TCG-01
    }

    // Tages-Auftakt (Endowed Progress): ab 15 Min, 1x/Tag.
    if (nextTotalUnits >= kickoffUnits && !kickoffDays.includes(dayKey)) {
      kickoffDays.push(dayKey); // @req REQ-TCG-01
      marks += earn.kickoff.marks; // @req REQ-TCG-01
    }
    // Takt-Bonus: ab 45 Min innerhalb des Tageslastlimits, 1x/Tag.
    if (nextTotalUnits >= pulseUnits && !pulseDays.includes(dayKey) && args.judges.headroom(dayKey)) {
      pulseDays.push(dayKey); // @req REQ-TCG-01
      marks += earn.pulse.marks; // @req REQ-TCG-01
      dust += earn.pulse.dust; // @req REQ-TCG-01
    }
  }

  // 2) Split-Abschluesse: Gruppen-Kante offen->vollstaendig, Ledger-Key bewacht.
  const prevDoneByGroup = countDoneByGroup(args.prevTasks); // @req REQ-TCG-01
  const nextDoneByGroup = countDoneByGroup(args.nextTasks); // @req REQ-TCG-01
  for (const [groupId, doneInfo] of nextDoneByGroup) {
    const before = prevDoneByGroup.get(groupId); // @req REQ-TCG-01
    const wasIncomplete = before === undefined || before.done < before.total; // @req REQ-TCG-01
    const ledgerKey = `split:${groupId}`; // @req REQ-TCG-01
    if (wasIncomplete && doneInfo.done >= doneInfo.total && !splitDays.includes(ledgerKey)) {
      splitDays.push(ledgerKey); // @req REQ-TCG-01
      marks += earn.splitFinish.marks; // @req REQ-TCG-01
      dust += earn.splitFinish.dust; // @req REQ-TCG-01
    }
  }

  // 3) Leitstern-Etappen: jede false->true-Kante zahlt genau einen Prismatic.
  const prevDoneStages = new Set(args.prevStages.filter((s) => s.done).map((s) => `${s.goalId}:${s.stageId}`)); // @req REQ-TCG-01
  for (const stage of args.nextStages) {
    const key = `${stage.goalId}:${stage.stageId}`; // @req REQ-TCG-01
    if (stage.done && !prevDoneStages.has(key)) {
      prismaticBoosters += earn.stagePrismaticBoosters; // @req REQ-TCG-01
    }
  }

  // 4) Puffer-Einloesung: Ladungs-Rueckgang zahlt Marken (nur bestehender Pfad).
  const redeemed = args.prevBufferCharges - args.nextBufferCharges; // @req REQ-TCG-01
  if (redeemed > 0) {
    marks += redeemed * earn.bufferRedeemMarks; // @req REQ-TCG-01
  }

  return { marks, dust, prismaticBoosters, quarterUnitsPaidByDay: quarterPaid, overflowDustUnitsByDay: overflowPaid, kickoffDays, pulseDays, splitDays }; // @req REQ-TCG-01
}

/** Done-Zaehler je Split-Gruppe. // @req REQ-TCG-01 */
function countDoneByGroup(tasks: readonly SplitMemberView[]): Map<string, { done: number; total: number }> {
  const map = new Map<string, { done: number; total: number }>(); // @req REQ-TCG-01
  for (const task of tasks) {
    const gid = task.splitGroupId; // @req REQ-TCG-01
    if (gid === null || gid === undefined || gid === '') continue; // @req REQ-TCG-01
    const entry = map.get(gid) ?? { done: 0, total: 0 }; // @req REQ-TCG-01
    entry.total += 1; // @req REQ-TCG-01
    if (task.status === 'done') entry.done += 1; // @req REQ-TCG-01
    map.set(gid, entry); // @req REQ-TCG-01
  }
  return map; // @req REQ-TCG-01
}

/** Kann das Einstiegs-Pack (55 Marken) heute gekauft werden? // @req REQ-TCG-01 */
export function canBuyIntroPack(tcgState: TcgState, dayKey: string, lighterDayActive: boolean): boolean {
  if (!lighterDayActive) return false; // @req REQ-TCG-01 — NUR an Leichten Tagen
  if (tcgState.introPackDays.includes(dayKey)) return false; // @req REQ-TCG-01 — genau 1x
  return true; // @req REQ-TCG-01
}
