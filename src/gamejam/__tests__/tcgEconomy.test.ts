// tcgEconomy.test — Oekonomie-Bruecke (Stufe 1): Viertelstunden-Marken,
// Tages-Auftakt, Takt-Bonus, Split-Abschluss, Leitstern-Prismatic,
// Ueberlauf-Staub, Leicht-Tag-Deckel, Puffer-Einloesung, Idempotenz,
// Reload-No-Doppelpay und Zero-Reset-Schutz.
// // @req REQ-TCG-01

import { describe, expect, it } from 'vitest';
import { extractTcgEarnings, canBuyIntroPack, type TcgJudges } from '../engine/tcg/economy.ts';
import { createFreshTcgState } from '../engine/tcg/tcgTypes.ts';
import { tcg } from '../config/jamParameters.ts';

const STARTER = tcg.starterDeck as readonly string[];

/** Richter-Stub: Tag im Limit, kein Leichter Tag. // @req REQ-TCG-01 */
const LENIENT_JUDGES: TcgJudges = { headroom: () => true, lightDay: () => false }; // @req REQ-TCG-01
/** Richter-Stub: Tag UEBERLADEN (Pulse blockiert), kein Leichter Tag. // @req REQ-TCG-01 */
const STRICT_HEADROOM: TcgJudges = { headroom: () => false, lightDay: () => false }; // @req REQ-TCG-01
/** Richter-Stub: Leichter Tag (Deckel 120). // @req REQ-TCG-01 */
const LIGHT_JUDGES: TcgJudges = { headroom: () => true, lightDay: () => true }; // @req REQ-TCG-01

function blankTcg(): ReturnType<typeof createFreshTcgState> {
  return createFreshTcgState(1, STARTER); // @req REQ-TCG-01
}

function runExtract(args: Partial<Parameters<typeof extractTcgEarnings>[0]> & { tcg?: ReturnType<typeof createFreshTcgState> }) {
  return extractTcgEarnings({
    ledgers: { prev: {}, next: {} }, // @req REQ-TCG-01
    prevTasks: [], // @req REQ-TCG-01
    nextTasks: [], // @req REQ-TCG-01
    prevStages: [], // @req REQ-TCG-01
    nextStages: [], // @req REQ-TCG-01
    prevBufferCharges: 0, // @req REQ-TCG-01
    nextBufferCharges: 0, // @req REQ-TCG-01
    tcg: args.tcg ?? blankTcg(), // @req REQ-TCG-01
    judges: LENIENT_JUDGES, // @req REQ-TCG-01
    ...args,
  });
}

describe('Viertelstunden-Marken (REQ-TCG-01)', () => {
  it('zahlt 20 Marken je neuer voller Viertelstunde (inkl. Auftakt)', () => {
    const result = runExtract({
      ledgers: { prev: { '2026-12-17': 0 }, next: { '2026-12-17': 30 } }, // @req REQ-TCG-01
    });
    expect(result.marks).toBe(2 * tcg.earn.marksPerQuarter + tcg.earn.kickoff.marks); // @req REQ-TCG-01 — 2 Einheiten + Auftakt
  });

  it('bricht unvollstaendige Viertelstunden ehrlich ab (floor)', () => {
    const result = runExtract({
      ledgers: { prev: { '2026-12-17': 0 }, next: { '2026-12-17': 29 } }, // @req REQ-TCG-01
    });
    expect(result.marks).toBe(tcg.earn.marksPerQuarter + tcg.earn.kickoff.marks); // @req REQ-TCG-01 — 1 volle Einheit + Auftakt
  });

  it('Tages-Auftakt +20 genau einmal (ab 15 Min)', () => {
    const first = runExtract({
      ledgers: { prev: { '2026-12-17': 0 }, next: { '2026-12-17': 15 } }, // @req REQ-TCG-01
    });
    expect(first.marks).toBe(tcg.earn.marksPerQuarter + tcg.earn.kickoff.marks); // @req REQ-TCG-01
    expect(first.kickoffDays).toContain('2026-12-17'); // @req REQ-TCG-01
    // Reload-Simulation: derselbe Ledger-Stand nochmals extrahieren => 0.
    const carried: ReturnType<typeof createFreshTcgState> = {
      ...blankTcg(), // @req REQ-TCG-01
      quarterUnitsPaidByDay: first.quarterUnitsPaidByDay, // @req REQ-TCG-01
      kickoffDays: first.kickoffDays, // @req REQ-TCG-01
    };
    const replay = runExtract({
      ledgers: { prev: { '2026-12-17': 15 }, next: { '2026-12-17': 15 } }, // @req REQ-TCG-01
      tcg: carried, // @req REQ-TCG-01
    });
    expect(replay.marks).toBe(0); // @req REQ-TCG-01 — kein Doppelpay
  });

  it('Takt-Bonus +20/+15 ab 45 Min NUR im Tageslastlimit', () => {
    const loose = runExtract({
      ledgers: { prev: {}, next: { '2026-12-17': 45 } }, // @req REQ-TCG-01
      judges: LENIENT_JUDGES, // @req REQ-TCG-01
    });
    expect(loose.marks).toBe(3 * 20 + tcg.earn.kickoff.marks + tcg.earn.pulse.marks); // @req REQ-TCG-01
    expect(loose.dust).toBe(tcg.earn.pulse.dust); // @req REQ-TCG-01
    const cramped = runExtract({
      ledgers: { prev: {}, next: { '2026-12-17': 45 } }, // @req REQ-TCG-01
      judges: STRICT_HEADROOM, // @req REQ-TCG-01
    });
    expect(cramped.marks).toBe(3 * 20 + tcg.earn.kickoff.marks); // @req REQ-TCG-01 — Pulse blockiert
    expect(cramped.dust).toBe(0); // @req REQ-TCG-01
  });

  it('240-Min-Deckel: 16 Einheiten Marken, danach Staub bis +60 Min', () => {
    const result = runExtract({
      ledgers: { prev: {}, next: { '2026-12-17': 300 } }, // @req REQ-TCG-01 — 20 Einheiten
    });
    const capUnits = tcg.earn.ceiling.normalFullMin / 15; // 16 // @req REQ-TCG-01
    const extraUnits = Math.min(20 - capUnits, tcg.earn.overflow.extraCapMin / 15); // 4 // @req REQ-TCG-01
    expect(result.marks).toBe(capUnits * 20 + tcg.earn.kickoff.marks + tcg.earn.pulse.marks); // @req REQ-TCG-01
    expect(result.dust).toBe(extraUnits * tcg.earn.overflow.dustPerUnit + tcg.earn.pulse.dust); // @req REQ-TCG-01
  });

  it('Leichter Tag senkt den Deckel auf 120 Min', () => {
    const result = runExtract({
      ledgers: { prev: {}, next: { '2026-12-17': 240 } }, // @req REQ-TCG-01
      judges: LIGHT_JUDGES, // @req REQ-TCG-01
    });
    const capUnits = tcg.earn.ceiling.lightFullMin / 15; // 8 // @req REQ-TCG-01
    expect(result.marks).toBe(capUnits * 20 + tcg.earn.kickoff.marks + tcg.earn.pulse.marks); // @req REQ-TCG-01
  });

  it('Zero-Reset-Schutz: voll bezahltes Plateau reviving Tracker zahlt NICHT erneut', () => {
    const progressed = runExtract({
      ledgers: { prev: {}, next: { '2026-12-17': 60 } }, // @req REQ-TCG-01
    });
    const carried: ReturnType<typeof createFreshTcgState> = {
      ...blankTcg(), // @req REQ-TCG-01
      quarterUnitsPaidByDay: progressed.quarterUnitsPaidByDay, // @req REQ-TCG-01 — Plateau = 4 Einheiten
      kickoffDays: progressed.kickoffDays, // @req REQ-TCG-01
      pulseDays: progressed.pulseDays, // @req REQ-TCG-01
    };
    // Manipulation: Tracker faellt auf 0 und waechst zurueck auf 60 — das
    // bezahlte Plateau verweigert jede Wiederholung (kein Revival-Gewinn).
    const tampered = runExtract({
      ledgers: { prev: { '2026-12-17': 0 }, next: { '2026-12-17': 60 } }, // @req REQ-TCG-01
      tcg: carried, // @req REQ-TCG-01
    });
    expect(tampered.marks).toBe(0); // @req REQ-TCG-01 — Plateau bewacht
    expect(tampered.dust).toBe(0); // @req REQ-TCG-01
  });
});

describe('Split/Etappe/Puffer-Kanten (REQ-TCG-01)', () => {
  it('Split-Abschluss zahlt +30/+10 genau einmal je Gruppe', () => {
    const members = (done: number): Array<{ splitGroupId: string; status: 'focus' | 'done' }> => [
      { splitGroupId: 'grp-1', status: done > 0 ? 'done' : 'focus' }, // @req REQ-TCG-01
      { splitGroupId: 'grp-1', status: done > 1 ? 'done' : 'focus' }, // @req REQ-TCG-01
    ];
    const result = runExtract({
      prevTasks: members(0), // @req REQ-TCG-01
      nextTasks: members(2), // @req REQ-TCG-01
    });
    expect(result.marks).toBe(tcg.earn.splitFinish.marks); // @req REQ-TCG-01
    expect(result.dust).toBe(tcg.earn.splitFinish.dust); // @req REQ-TCG-01
    expect(result.splitDays).toContain('split:grp-1'); // @req REQ-TCG-01
    const carried: ReturnType<typeof createFreshTcgState> = { ...blankTcg(), splitDays: result.splitDays }; // @req REQ-TCG-01
    const replay = runExtract({
      prevTasks: members(2), // @req REQ-TCG-01
      nextTasks: members(2), // @req REQ-TCG-01
      tcg: carried, // @req REQ-TCG-01
    });
    expect(replay.marks).toBe(0); // @req REQ-TCG-01
  });

  it('Leitstern-Etappen-Kante zahlt 1 Prismatic, frozen danach', () => {
    const stages = (done: boolean) => [{ goalId: 'g1', stageId: 's1', done }]; // @req REQ-TCG-01
    const result = runExtract({
      prevStages: stages(false), // @req REQ-TCG-01
      nextStages: stages(true), // @req REQ-TCG-01
    });
    expect(result.prismaticBoosters).toBe(tcg.earn.stagePrismaticBoosters); // @req REQ-TCG-01
    const replay = runExtract({
      prevStages: stages(true), // @req REQ-TCG-01
      nextStages: stages(true), // @req REQ-TCG-01
    });
    expect(replay.prismaticBoosters).toBe(0); // @req REQ-TCG-01
  });

  it('Puffer-Einloesung zahlt +60 Marken je Ladung', () => {
    const result = runExtract({ prevBufferCharges: 2, nextBufferCharges: 1 }); // @req REQ-TCG-01
    expect(result.marks).toBe(tcg.earn.bufferRedeemMarks); // @req REQ-TCG-01
  });
});

describe('Einstiegs-Pack-Gate (REQ-TCG-01)', () => {
  it('nur an Leichten Tagen und nur 1x je dayKey', () => {
    const tcgState = blankTcg(); // @req REQ-TCG-01
    expect(canBuyIntroPack(tcgState, '2026-12-17', false)).toBe(false); // @req REQ-TCG-01
    expect(canBuyIntroPack(tcgState, '2026-12-17', true)).toBe(true); // @req REQ-TCG-01
    const spent: ReturnType<typeof createFreshTcgState> = { ...tcgState, introPackDays: ['2026-12-17'] }; // @req REQ-TCG-01
    expect(canBuyIntroPack(spent, '2026-12-17', true)).toBe(false); // @req REQ-TCG-01
    expect(canBuyIntroPack(spent, '2026-12-18', true)).toBe(true); // @req REQ-TCG-01
  });
});
