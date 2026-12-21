// venturePhase4aCadence — Abnahme der Kadenz-Schicht (Phase 4A, Staffel A):
// Tageslast-Mathematik (Gewichte 1/2/4, Blocker-Abzuege, Boden bei 0, Clamp
// 2..12, Leicht-Auto 4), Takt-Bonus und Kalibrierungs-Bonus streng idempo-
// tent je dayKey, Puffer-Zellen mit Cap 2 und Einloesung NUR an Leichten/
// Ruhe-Tagen bei konstantem Ertrag, Vortags-Uebernahme verlustfrei (mitneh-
// men/schieben/parken), Wochen-Kapsel GENAU 1x je KW mit natuerlichem
// Wochenwechsel-Reset, und die additive v4-Persistenz MIT vollstaendigen
// 4B-Daten (Roundtrip + neutrales Laden aelterer Staende).
// // @req REQ-GJ-79, REQ-GJ-80, REQ-GJ-81, REQ-GJ-83, REQ-GJ-84, REQ-GJ-85, REQ-GJ-86

import { describe, expect, it } from 'vitest';
import {
  applySchedule,
  cadenceDayKey,
  chargeBufferCell,
  claimCalibrationBonus,
  claimTaktBonus,
  computeDayLoad,
  dayLimit,
  effectiveDayMode,
  isOverloaded,
  markCapsuleWeek,
  openCarriedFromPrevDays,
  redeemBufferCell,
  registerBalancedDay,
  unassignTask,
  weekKeyOf,
  weeklyCapsuleCheck,
} from '../engine/venture/cadence.ts';
import { cadence as cdParams, dayLoad as dlParams } from '../config/jamParameters.ts';
import { serializeVentureState, parseVentureSave } from '../persistence/ventureSave.ts';
import { captureSpark } from '../engine/venture/sparkBank.ts';
import { createGrandGoal } from '../engine/venture/grandGoal.ts';
import { dayIsoOf } from '../engine/venture/tasks.ts';
import { freshState, ISO_TODAY, T_TODAY } from './ventureTestUtils.ts';
import type { DayConfig, TaskItem, TaskWeight, VentureState } from '../engine/ventureTypes.ts';

const ISO_PREV = '2026-12-16';
const ISO_EARLIER = '2026-12-15';
const ISO_NEXT_MONDAY = '2026-12-21';
const ISO_FUTURE = '2026-12-18';

/** Vollstaendige Test-Aufgabe mit optionalen Overrides. */
function mkTask(id: string, weight: TaskWeight, overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id,
    title: `Aufgabe ${id}`,
    category: 'Alltag',
    weight,
    status: 'focus',
    checklist: [{ id: `${id}-chk`, label: 'Unterpunkt', done: false }],
    routine: false,
    createdAtMs: T_TODAY,
    doneAtMs: null,
    ...overrides,
  };
}

function withTasks(state: VentureState, tasks: TaskItem[]): VentureState {
  return { ...state, tasks };
}

function withDayConfig(state: VentureState, dayKey: string, config: DayConfig): VentureState {
  return { ...state, dayConfigs: { ...state.dayConfigs, [dayKey]: config } };
}

describe('Tageslast-Mathematik (REQ-GJ-80, REQ-GJ-81)', () => {
  it('Gewichte 1/2/4 summieren sich nur ueber offene, geplante Aufgaben desselben Tags', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('a', 'small', { scheduledDate: ISO_TODAY }),
      mkTask('b', 'standard', { scheduledDate: ISO_TODAY }),
      mkTask('c', 'big', { scheduledDate: ISO_TODAY }),
      mkTask('d', 'big', { scheduledDate: ISO_TODAY, status: 'done', doneAtMs: T_TODAY }), // erledigt zaehlt nicht
      mkTask('e', 'big', { scheduledDate: null }), // ungeplant zaehlt nicht
      mkTask('f', 'big', { scheduledDate: ISO_PREV }), // anderer Tag zaehlt nicht
    ]);
    expect(computeDayLoad(state, ISO_TODAY)).toBe(1 + 2 + 4); // @req REQ-GJ-80
    expect(dlParams.loadWeights.small).toBe(1); // @req REQ-GJ-80
    expect(dlParams.loadWeights.standard).toBe(2); // @req REQ-GJ-80
    expect(dlParams.loadWeights.big).toBe(4); // @req REQ-GJ-80
  });

  it('Ruhende Kettenschritte belasten die Tageslast nicht (Kontinuitaet REQ-GJ-92)', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('wach', 'big', {
        scheduledDate: ISO_TODAY,
        chainLink: { chainId: 'k1', position: 0, resting: false },
      }),
      mkTask('ruhend', 'big', {
        scheduledDate: ISO_TODAY,
        chainLink: { chainId: 'k1', position: 1, resting: true },
      }),
    ]);
    expect(computeDayLoad(state, ISO_TODAY)).toBe(4); // @req REQ-GJ-80, REQ-GJ-92
  });

  it('Blocker ziehen ab, die Last bleibt aber hart bei 0 (nie negativ)', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [mkTask('a', 'small', { scheduledDate: ISO_TODAY })]);
    const blocked = withDayConfig(state, ISO_TODAY, { mode: 'normal', termin: true, voller: true });
    expect(blocked.dayConfigs[ISO_TODAY]).toBeDefined();
    expect(computeDayLoad(blocked, ISO_TODAY)).toBe(0); // 1 - 2 - 4 -> Boden 0 // @req REQ-GJ-81
    expect(dlParams.blockers.langerTermin).toBe(-2); // @req REQ-GJ-81
    expect(dlParams.blockers.vollerTag).toBe(-4); // @req REQ-GJ-81
    const richer = withTasks(freshState(T_TODAY), [
      mkTask('a', 'big', { scheduledDate: ISO_TODAY }),
      mkTask('b', 'standard', { scheduledDate: ISO_TODAY }),
    ]);
    const partlyBlocked = withDayConfig(richer, ISO_TODAY, { mode: 'normal', termin: true });
    expect(computeDayLoad(partlyBlocked, ISO_TODAY)).toBe(4); // 6 - 2 // @req REQ-GJ-81
  });

  it('Limits: normal 8, leicht 4, ruhe 2; Eigen-Clamp 2..12; Leicht-Auto 4 ohne Konfig', () => {
    expect(dayLimit(undefined, false)).toBe(dlParams.limits.normal); // 8 // @req REQ-GJ-79
    expect(dayLimit(undefined, true)).toBe(dlParams.limits.leicht); // AUTO bei Leichter Tag // @req REQ-GJ-79
    expect(dayLimit({ mode: 'leicht' }, false)).toBe(4); // @req REQ-GJ-79
    expect(dayLimit({ mode: 'ruhe' }, false)).toBe(2); // @req REQ-GJ-79
    expect(dayLimit({ mode: 'normal' }, true)).toBe(8); // explizite Konfig schlaegt Auto // @req REQ-GJ-79
    expect(dayLimit({ mode: 'eigen', customLimit: 20 }, false)).toBe(dlParams.customClampMax); // 12 // @req REQ-GJ-79
    expect(dayLimit({ mode: 'eigen', customLimit: 1 }, false)).toBe(dlParams.customClampMin); // 2 // @req REQ-GJ-79
    expect(dayLimit({ mode: 'eigen', customLimit: 7 }, false)).toBe(7); // innerhalb Clamp unangetastet // @req REQ-GJ-79
    expect(dayLimit({ mode: 'eigen' }, false)).toBe(8); // ohne Angabe: Normal-Grenze // @req REQ-GJ-79
    expect(effectiveDayMode(freshState(T_TODAY), ISO_TODAY)).toBe('normal'); // @req REQ-GJ-79
    expect(effectiveDayMode({ ...freshState(T_TODAY), lighterDay: true }, ISO_TODAY)).toBe('leicht'); // @req REQ-GJ-79
  });

  it('isOverloaded: Gleichheit Okay, erst Mehr-beladen ist ueberladen', () => {
    expect(isOverloaded(8, 8)).toBe(false); // @req REQ-GJ-80
    expect(isOverloaded(9, 8)).toBe(true); // @req REQ-GJ-80
  });
});

describe('Takt-Bonus: idempotent je dayKey (REQ-GJ-83)', () => {
  it('Erster Anspruch zahlt cells+stardust genau einmal, Wiederholung ist friedlicher No-Op', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [mkTask('brocken', 'big', { scheduledDate: ISO_TODAY })]);
    const plannedLoad = computeDayLoad(state, ISO_TODAY); // 4
    const limit = dayLimit(state.dayConfigs[ISO_TODAY], state.lighterDay); // 8
    const before = { cells: state.resources.cells, stardust: state.resources.stardust };
    const first = claimTaktBonus(state, ISO_TODAY, { anyPlannedDone: 1, plannedLoad, limit });
    expect(first.claimed).toBe(true); // @req REQ-GJ-83
    expect(first.cells).toBe(cdParams.taktBonus.cells); // 1 // @req REQ-GJ-83
    expect(first.stardust).toBe(cdParams.taktBonus.stardust); // 3 // @req REQ-GJ-83
    expect(first.state.resources.cells).toBe(before.cells + 1); // @req REQ-GJ-83
    expect(first.state.resources.stardust).toBe(before.stardust + 3); // @req REQ-GJ-83
    expect(first.state.bonusClaims.taktDays).toEqual([ISO_TODAY]); // @req REQ-GJ-83
    const second = claimTaktBonus(first.state, ISO_TODAY, { anyPlannedDone: 2, plannedLoad, limit });
    expect(second.claimed).toBe(false); // @req REQ-GJ-83 — idempotent
    expect(second.cells).toBe(0); // @req REQ-GJ-83
    expect(second.stardust).toBe(0); // @req REQ-GJ-83
    expect(second.state.resources.cells).toBe(first.state.resources.cells); // @req REQ-GJ-83
    expect(second.state.resources.stardust).toBe(first.state.resources.stardust); // @req REQ-GJ-83
    expect(second.state.bonusClaims.taktDays).toEqual([ISO_TODAY]); // @req REQ-GJ-83
  });

  it('Ohne erledigten Plan-Abschluss oder bei Ueberladung zahlt der Takt nicht', () => {
    const state = freshState(T_TODAY);
    const idle = claimTaktBonus(state, ISO_TODAY, { anyPlannedDone: 0, plannedLoad: 0, limit: 8 });
    expect(idle.claimed).toBe(false); // @req REQ-GJ-83
    expect(idle.state.bonusClaims.taktDays).toEqual([]); // @req REQ-GJ-83
    const stressed = claimTaktBonus(state, ISO_TODAY, { anyPlannedDone: 1, plannedLoad: 9, limit: 8 });
    expect(stressed.claimed).toBe(false); // @req REQ-GJ-83 — ueberladen zahlt nicht
    const prevDay = claimTaktBonus(idle.state, ISO_PREV, { anyPlannedDone: 1, plannedLoad: 0, limit: 8 });
    expect(prevDay.claimed).toBe(true); // @req REQ-GJ-83 — anderer dayKey zahlt erneut
  });
});

describe('Takt vereinfacht: JEDE erledigte, fuer-heute-geplante Quest qualifiziert (REQ-GJ-112)', () => {
  /** Spiegel des Store-Closures: Status done + Plan HEUTE + Abschluss HEUTE, OHNE Ebenen-Filter. // @req REQ-GJ-112 */
  function anyPlannedDoneOf(state: VentureState, today: string): number {
    let count = 0; // @req REQ-GJ-112
    for (const task of state.tasks) { // @req REQ-GJ-112
      if (task.status !== 'done') continue; // @req REQ-GJ-112
      if (task.scheduledDate !== today) continue; // @req REQ-GJ-112
      if (task.doneAtMs === null || dayIsoOf(task.doneAtMs) !== today) continue; // @req REQ-GJ-112
      count += 1; // @req REQ-GJ-112
    }
    return count; // @req REQ-GJ-112
  }

  function taktContextOf(state: VentureState): { anyPlannedDone: number; plannedLoad: number; limit: number } {
    return {
      anyPlannedDone: anyPlannedDoneOf(state, ISO_TODAY), // @req REQ-GJ-112
      plannedLoad: computeDayLoad(state, ISO_TODAY), // @req REQ-GJ-80
      limit: dayLimit(state.dayConfigs[ISO_TODAY], state.lighterDay), // @req REQ-GJ-79
    };
  }

  it('(a) Erledigte geplante Quest OHNE Ebenen-Zuordnung loest den Bonus aus', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('ohneEbene', 'small', { scheduledDate: ISO_TODAY, status: 'done', doneAtMs: T_TODAY }),
      mkTask('startGlied', 'standard', { scheduledDate: ISO_TODAY, status: 'done', doneAtMs: T_TODAY, layer: 'start' }),
    ]);
    const context = taktContextOf(state);
    expect(context.anyPlannedDone).toBe(2); // fehlende Ebene und 'start' zaehlen gleichermaßen // @req REQ-GJ-112
    const claim = claimTaktBonus(state, ISO_TODAY, context);
    expect(claim.claimed).toBe(true); // @req REQ-GJ-112
    expect(claim.cells).toBe(cdParams.taktBonus.cells); // @req REQ-GJ-112
    expect(claim.stardust).toBe(cdParams.taktBonus.stardust); // @req REQ-GJ-112
    expect(claim.state.bonusClaims.taktDays).toEqual([ISO_TODAY]); // @req REQ-GJ-112
  });

  it('(b) Klassischer kern-Fall gilt weiterhin', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('kern', 'standard', { scheduledDate: ISO_TODAY, status: 'done', doneAtMs: T_TODAY, layer: 'kern' }),
    ]);
    const claim = claimTaktBonus(state, ISO_TODAY, taktContextOf(state));
    expect(claim.claimed).toBe(true); // @req REQ-GJ-112 — Bestandsvertrag unangetastet
    expect(claim.state.bonusClaims.taktDays).toEqual([ISO_TODAY]); // @req REQ-GJ-112
  });

  it('(c) Erledigt, aber geplante Tageslast UEBER dem Limit => KEIN Bonus', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('erledigt', 'small', { scheduledDate: ISO_TODAY, status: 'done', doneAtMs: T_TODAY }),
      mkTask('gross1', 'big', { scheduledDate: ISO_TODAY }),
      mkTask('gross2', 'big', { scheduledDate: ISO_TODAY }),
      mkTask('extra', 'small', { scheduledDate: ISO_TODAY }),
    ]);
    const context = taktContextOf(state);
    expect(context.anyPlannedDone).toBe(1); // @req REQ-GJ-112 — Abschluss qualifiziert an sich
    expect(context.plannedLoad).toBe(9); // 4 + 4 + 1, erledigt traegt nichts // @req REQ-GJ-80
    expect(context.limit).toBe(8); // @req REQ-GJ-79
    const denied = claimTaktBonus(state, ISO_TODAY, context);
    expect(denied.claimed).toBe(false); // @req REQ-GJ-112 — Ueberladung hat Vorrang
    expect(denied.cells).toBe(0); // @req REQ-GJ-112
    expect(denied.stardust).toBe(0); // @req REQ-GJ-112
    expect(denied.state.bonusClaims.taktDays).toEqual([]); // @req REQ-GJ-112 — Ledger bleibt jungfraeulich
  });

  it('(d) Zweiter Claim am selben Tag bleibt friedlich abgewiesen (1x/Tag)', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('kern', 'small', { scheduledDate: ISO_TODAY, status: 'done', doneAtMs: T_TODAY }),
    ]);
    const context = taktContextOf(state);
    const first = claimTaktBonus(state, ISO_TODAY, context);
    expect(first.claimed).toBe(true); // @req REQ-GJ-112
    const second = claimTaktBonus(first.state, ISO_TODAY, { ...context, anyPlannedDone: context.anyPlannedDone + 1 });
    expect(second.claimed).toBe(false); // @req REQ-GJ-112 — taktDays-Guard bewacht 1x/Tag
    expect(second.cells).toBe(0); // @req REQ-GJ-112
    expect(second.stardust).toBe(0); // @req REQ-GJ-112
    expect(second.state.bonusClaims.taktDays).toEqual([ISO_TODAY]); // @req REQ-GJ-112
    expect(second.state.resources.cells).toBe(first.state.resources.cells); // null Diff // @req REQ-GJ-112
  });
});

describe('Kalibrierungs-Bonus: idempotent je dayKey (REQ-GJ-84)', () => {
  it('Erster Anspruch zahlt XP ueber den Rang-Uebertrag-Vertrag, Wiederholung ist No-Op', () => {
    const state = freshState(T_TODAY);
    const first = claimCalibrationBonus(state, ISO_TODAY);
    expect(first.claimed).toBe(true); // @req REQ-GJ-84
    expect(first.xp).toBe(cdParams.calibrationBonusXp); // 20 // @req REQ-GJ-84
    expect(first.state.xp).toBe(20); // @req REQ-GJ-84
    expect(first.state.rank).toBe(1); // @req REQ-GJ-84 — 20 XP reichen fuer keinen Rang
    expect(first.rankedUp).toBe(false); // @req REQ-GJ-84
    expect(first.state.bonusClaims.calibratedDays).toEqual([ISO_TODAY]); // @req REQ-GJ-84
    const second = claimCalibrationBonus(first.state, ISO_TODAY);
    expect(second.claimed).toBe(false); // @req REQ-GJ-84 — idempotent
    expect(second.xp).toBe(0); // @req REQ-GJ-84
    expect(second.state.xp).toBe(20); // @req REQ-GJ-84
    const otherDay = claimCalibrationBonus(first.state, ISO_PREV);
    expect(otherDay.claimed).toBe(true); // @req REQ-GJ-84 — neuer dayKey zahlt erneut
    expect(otherDay.state.bonusClaims.calibratedDays).toEqual([ISO_TODAY, ISO_PREV]); // @req REQ-GJ-84
  });
});

describe('Puffer-Zellen: Cap 2, Einloesung nur leicht/ruhe, konstanter Ertrag (REQ-GJ-85)', () => {
  it('Laden stoppt sanft am Cap 2', () => {
    let state = freshState(T_TODAY);
    const first = chargeBufferCell(state);
    expect(first).toMatchObject({ charged: true, charges: 1 }); // @req REQ-GJ-85
    state = first.state;
    const second = chargeBufferCell(state);
    expect(second).toMatchObject({ charged: true, charges: 2 }); // @req REQ-GJ-85
    state = second.state;
    const third = chargeBufferCell(state);
    expect(third.charged).toBe(false); // @req REQ-GJ-85 — Cap
    expect(third.charges).toBe(2); // @req REQ-GJ-85
    expect(third.state).toBe(state); // null Diff // @req REQ-GJ-85
  });

  it('Normale Tage sperren die Einloesung; Leicht- und Ruhe-Tage oeffnen sie', () => {
    let state = freshState(T_TODAY);
    state = chargeBufferCell(chargeBufferCell(state).state).state; // 2 Ladungen
    const locked = redeemBufferCell(withDayConfig(state, ISO_TODAY, { mode: 'normal' }), ISO_TODAY);
    expect(locked.redeemed).toBe(false); // @req REQ-GJ-85
    expect(locked.refusal).toBe('modeLocked'); // @req REQ-GJ-85
    expect(locked.chargesLeft).toBe(2); // @req REQ-GJ-85
    const lightState = withDayConfig(state, ISO_TODAY, { mode: 'leicht' });
    const lit = redeemBufferCell(lightState, ISO_TODAY);
    expect(lit.redeemed).toBe(true); // @req REQ-GJ-85
    expect(lit.cells).toBe(cdParams.bufferCell.redeemCells); // 1 // @req REQ-GJ-85
    expect(lit.parts).toBe(cdParams.bufferCell.redeemParts); // 40 // @req REQ-GJ-85
    expect(lit.chargesLeft).toBe(1); // @req REQ-GJ-85
    expect(lit.state.resources.cells).toBe(state.resources.cells + 1); // @req REQ-GJ-85
    expect(lit.state.resources.parts).toBe(state.resources.parts + 40); // @req REQ-GJ-85
    const restState = withDayConfig(state, ISO_PREV, { mode: 'ruhe' });
    const rested = redeemBufferCell(restState, ISO_PREV);
    expect(rested.redeemed).toBe(true); // @req REQ-GJ-85 — Ruhe-Tag oeffnet ebenfalls
    expect(rested.cells).toBe(1); // @req REQ-GJ-85
    expect(rested.parts).toBe(40); // @req REQ-GJ-85
    const drained = redeemBufferCell(lit.state, ISO_TODAY);
    expect(drained.redeemed).toBe(true); // zweite Ladung geht genauso
    const dry = redeemBufferCell(drained.state, ISO_TODAY);
    expect(dry.redeemed).toBe(false); // @req REQ-GJ-85 — leer
    expect(dry.refusal).toBe('empty'); // @req REQ-GJ-85
  });

  it('Auto-Leicht-Tag (globaler Schalter) oeffnet die Einloesung ebenfalls', () => {
    let state = { ...freshState(T_TODAY), lighterDay: true }; // @req REQ-GJ-85 — Auto bei Leichter Tag
    state = chargeBufferCell(state).state;
    const redeemed = redeemBufferCell(state, ISO_TODAY);
    expect(redeemed.redeemed).toBe(true); // @req REQ-GJ-85
    expect(effectiveDayMode(state, ISO_TODAY)).toBe('leicht'); // @req REQ-GJ-79
  });
});

describe('Vortags-Uebernahme: mitnehmen, schieben, parken — verlustfrei (REQ-GJ-79)', () => {
  function scenario(): VentureState {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('alt1', 'standard', { scheduledDate: ISO_EARLIER }),
      mkTask('alt2', 'big', { scheduledDate: ISO_PREV }),
      mkTask('fertig', 'small', { scheduledDate: ISO_PREV, status: 'done', doneAtMs: T_TODAY }),
      mkTask('heute', 'small', { scheduledDate: ISO_TODAY }),
      mkTask('spaeter', 'small', { scheduledDate: ISO_FUTURE }),
      mkTask('ungeplant', 'small'),
    ]);
    return state;
  }

  it('openCarriedFromPrevDays listet NUR offene Vortaegisge, aufsteigend nach Datum', () => {
    const carried = openCarriedFromPrevDays(scenario(), ISO_TODAY);
    expect(carried.map((t) => t.id)).toEqual(['alt1', 'alt2']); // @req REQ-GJ-79
  });

  it('Mitnehmen aufs Heute: Datum und Ebene gesetzt, alle uebrigen Felder intakt', () => {
    const state = scenario();
    const taken = applySchedule(state, 'alt2', ISO_TODAY, 'kern');
    expect(taken.accepted).toBe(true); // @req REQ-GJ-79
    const moved = taken.state.tasks.find((t) => t.id === 'alt2');
    expect(moved?.scheduledDate).toBe(ISO_TODAY); // @req REQ-GJ-79
    expect(moved?.layer).toBe('kern'); // @req REQ-GJ-79
    expect(moved).toMatchObject({
      title: 'Aufgabe alt2',
      weight: 'big',
      category: 'Alltag',
      routine: false,
      createdAtMs: T_TODAY,
      doneAtMs: null,
      checklist: [{ id: 'alt2-chk', label: 'Unterpunkt', done: false }],
    }); // verlustfrei // @req REQ-GJ-79
    expect(openCarriedFromPrevDays(taken.state, ISO_TODAY).map((t) => t.id)).toEqual(['alt1']); // @req REQ-GJ-79
  });

  it('Schieben auf anderes Datum erhaelt die bisherige Ebene', () => {
    const state = scenario();
    const layered = applySchedule(state, 'alt1', ISO_PREV, 'start');
    expect(layered.accepted).toBe(true);
    const shifted = applySchedule(layered.state, 'alt1', ISO_FUTURE);
    expect(shifted.accepted).toBe(true); // @req REQ-GJ-79
    const moved = shifted.state.tasks.find((t) => t.id === 'alt1');
    expect(moved?.scheduledDate).toBe(ISO_FUTURE); // @req REQ-GJ-79
    expect(moved?.layer).toBe('start'); // @req REQ-GJ-79 — Ebene bleibt beim Verschieben
  });

  it('Parken entfernt Datum und Ebene vollstaendig (Shape-Symmetrie, verlustfrei)', () => {
    const state = scenario();
    const layered = applySchedule(state, 'alt1', ISO_PREV, 'ausklang');
    const parked = unassignTask(layered.state, 'alt1');
    expect(parked.accepted).toBe(true); // @req REQ-GJ-79
    const cleared = parked.state.tasks.find((t) => t.id === 'alt1');
    expect(cleared).toBeDefined();
    expect('scheduledDate' in (cleared as TaskItem)).toBe(false); // @req REQ-GJ-79
    expect('layer' in (cleared as TaskItem)).toBe(false); // @req REQ-GJ-79
    expect(cleared).toMatchObject({ title: 'Aufgabe alt1', weight: 'standard' }); // Rest intakt // @req REQ-GJ-79
  });

  it('Freundliche Ablehnungen: unbekannt, erledigt, missfoermiges Datum (null Diff)', () => {
    const state = scenario();
    const unknown = applySchedule(state, 'geist', ISO_TODAY);
    expect(unknown).toMatchObject({ accepted: false, refusal: 'unknownTask', state }); // @req REQ-GJ-79
    const doneAttempt = applySchedule(state, 'fertig', ISO_TODAY);
    expect(doneAttempt).toMatchObject({ accepted: false, refusal: 'taskDone', state }); // @req REQ-GJ-79
    const malformed = applySchedule(state, 'alt1', '17.12.2026');
    expect(malformed).toMatchObject({ accepted: false, refusal: 'invalidDate', state }); // @req REQ-GJ-79
  });

  it('cadenceDayKey spiegelt dayIsoOf (gemeinsamer dayKey-Vertrag)', () => {
    expect(cadenceDayKey(T_TODAY)).toBe(ISO_TODAY); // @req REQ-GJ-79
  });
});

describe('Wochen-Kapsel: GENAU 1x je KW, Reset durch Wochenwechsel (REQ-GJ-86)', () => {
  it('ISO-Wochenkey gruppiert Montag..Sonntag und trennt Nachbarwochen', () => {
    expect(weekKeyOf(ISO_TODAY)).toBe(weekKeyOf('2026-12-14')); // Do und Mo gemeinsam // @req REQ-GJ-86
    expect(weekKeyOf(ISO_TODAY)).toBe(weekKeyOf('2026-12-20')); // Sonntag derselben KW // @req REQ-GJ-86
    expect(weekKeyOf(ISO_TODAY)).not.toBe(weekKeyOf(ISO_NEXT_MONDAY)); // KW-Wechsel // @req REQ-GJ-86
    expect(weekKeyOf(ISO_TODAY)).toMatch(/^\d{4}-KW\d{2}$/); // @req REQ-GJ-86
    expect(weekKeyOf('unsinn')).toBe(''); // Sentinel // @req REQ-GJ-86
  });

  it('3 ausgewogene Tage loesen GENAU EINEN Trigger aus; 4. Tag bringt keinen zweiten', () => {
    let state = freshState(T_TODAY);
    for (const day of ['2026-12-14', ISO_EARLIER, ISO_PREV]) {
      const registration = registerBalancedDay(state, day);
      expect(registration.added).toBe(true); // @req REQ-GJ-86
      state = registration.state;
    }
    const check = weeklyCapsuleCheck(state, ISO_TODAY);
    expect(check.triggered).toBe(true); // @req REQ-GJ-86
    expect(check.balancedDays).toBe(3); // @req REQ-GJ-86
    expect(check.reward).toEqual({
      parts: cdParams.weeklyCapsule.capsuleParts, // 60 // @req REQ-GJ-86
      cells: cdParams.weeklyCapsule.capsuleCells, // 2 // @req REQ-GJ-86
      materialCount: cdParams.weeklyCapsule.capsuleMaterialCount, // 1 // @req REQ-GJ-86
    });
    const delivered = markCapsuleWeek(state, check.weekKey);
    expect(delivered.capsuleWeeks).toEqual([check.weekKey]); // @req REQ-GJ-86
    const fourth = registerBalancedDay(delivered, ISO_TODAY);
    expect(fourth.added).toBe(true); // @req REQ-GJ-86
    const replay = weeklyCapsuleCheck(fourth.state, ISO_TODAY);
    expect(replay.triggered).toBe(false); // @req REQ-GJ-86 — keine zweite Kiste in derselben KW
    expect(replay.balancedDays).toBe(4); // @req REQ-GJ-86
    expect(markCapsuleWeek(delivered, check.weekKey)).toBe(delivered); // dedupliziert // @req REQ-GJ-86
  });

  it('Duplikat-Registrierung desselben Tages inflationiert den Zaehler nicht', () => {
    let state = freshState(T_TODAY);
    state = registerBalancedDay(state, ISO_PREV).state;
    const duplicate = registerBalancedDay(state, ISO_PREV);
    expect(duplicate.added).toBe(false); // @req REQ-GJ-86
    expect(duplicate.state).toBe(state); // null Diff // @req REQ-GJ-86
    state = registerBalancedDay(state, ISO_EARLIER).state;
    const probe = weeklyCapsuleCheck(state, ISO_TODAY);
    expect(probe.balancedDays).toBe(2); // @req REQ-GJ-86
    expect(probe.triggered).toBe(false); // unter der Schwelle // @req REQ-GJ-86
  });

  it('KW-Wechsel resettet: neue Woche sammelt neu und loest erneut aus', () => {
    let state = freshState(T_TODAY);
    for (const day of ['2026-12-14', ISO_EARLIER, ISO_PREV]) {
      state = registerBalancedDay(state, day).state;
    }
    state = markCapsuleWeek(state, weeklyCapsuleCheck(state, ISO_TODAY).weekKey);
    for (const day of [ISO_NEXT_MONDAY, '2026-12-22', '2026-12-23']) {
      state = registerBalancedDay(state, day).state;
    }
    const newWeek = weeklyCapsuleCheck(state, '2026-12-23');
    expect(newWeek.triggered).toBe(true); // @req REQ-GJ-86 — naturlicher Reset
    expect(newWeek.balancedDays).toBe(3); // @req REQ-GJ-86 — alte Woche zaehlt nicht hinueber
    expect(newWeek.weekKey).not.toBe(weekKeyOf(ISO_TODAY)); // @req REQ-GJ-86
  });
});

describe('v4-Persistenz: additive Kadenz-Felder MIT 4B-Daten (REQ-GJ-79..86)', () => {
  function enrichedState(): VentureState {
    let state = freshState(T_TODAY);
    const goal = createGrandGoal(
      state,
      { title: 'Atlas der Werkstatt', stageTitles: ['Skizze', 'Farben', 'Druck', 'Binden'], targetDateMs: null },
      T_TODAY,
    );
    expect(goal.accepted).toBe(true);
    state = goal.state;
    const sparked = captureSpark(state, 'Regal-Idee notieren', T_TODAY, -1);
    expect(sparked.accepted).toBe(true);
    state = sparked.state;
    // Shape-Paritaet fuer den Roundtrip: optionales Feld explizit null setzen,
    // damit Original und Parse-Resultat strukturgleich sind.
    state = { ...state, sparks: state.sparks.map((s) => ({ ...s, chainCompletedAtMs: s.chainCompletedAtMs ?? null })) };
    state = withTasks(state, [
      mkTask('geplant', 'standard', { scheduledDate: ISO_TODAY, layer: 'kern' }),
      mkTask('bloß', 'small'),
    ]);
    state = withDayConfig(state, ISO_TODAY, { mode: 'eigen', customLimit: 5, termin: true });
    state = withDayConfig(state, ISO_PREV, { mode: 'ruhe', voller: true });
    state = claimTaktBonus(state, ISO_TODAY, { anyPlannedDone: 1, plannedLoad: 2, limit: 5 }).state;
    state = claimCalibrationBonus(state, ISO_PREV).state;
    state = registerBalancedDay(state, ISO_EARLIER).state;
    state = chargeBufferCell(state).state;
    state = { ...state, capsuleWeeks: ['2026-KW50'] };
    return state;
  }

  it('Serialize/Parse-Roundtrip bleibt symmetrisch inklusive 4B- und Kadenz-Feldern', () => {
    const state = enrichedState();
    const parsed = parseVentureSave(serializeVentureState(state));
    expect(parsed).not.toBeNull();
    // Fokus-Felder sind bewusst EPHEMER (nicht Teil des v4-Saves) — der
    // RoundTrip vergleicht die persistierbare Projektion.
    const { focusActive, focusTaskId, ...persistable } = state;
    expect(parsed).toEqual(persistable); // verlustfrei in BEIDE Richtungen // @req REQ-GJ-79
    expect(parsed?.grandGoals).toHaveLength(1); // 4B-Daten ueberleben // @req REQ-GJ-87
    expect(parsed?.sparks).toHaveLength(1); // @req REQ-GJ-89
    expect(parsed?.tasks[0]?.scheduledDate).toBe(ISO_TODAY); // @req REQ-GJ-79
    expect(parsed?.tasks[0]?.layer).toBe('kern'); // @req REQ-GJ-79
    expect(parsed?.dayConfigs[ISO_PREV]).toEqual({ mode: 'ruhe', voller: true }); // @req REQ-GJ-79, REQ-GJ-81
    expect(parsed?.bufferCharges).toBe(1); // @req REQ-GJ-85
    expect(parsed?.capsuleWeeks).toEqual(['2026-KW50']); // @req REQ-GJ-86
  });

  it('Aeltere v4-Staende OHNE Kadenz-Felder laden neutral, 4B-Daten bleiben unangetastet', () => {
    const state = enrichedState();
    const raw = JSON.parse(serializeVentureState(state)) as Record<string, unknown>;
    delete raw.dayConfigs; // @req REQ-GJ-79
    delete raw.bonusClaims; // @req REQ-GJ-83, REQ-GJ-84, REQ-GJ-86
    delete raw.bufferCharges; // @req REQ-GJ-85
    delete raw.capsuleWeeks; // @req REQ-GJ-86
    const tasks = raw.tasks as Record<string, unknown>[];
    delete tasks[0]?.scheduledDate; // @req REQ-GJ-79 — auch Aufgaben-Ebene neutral
    delete tasks[0]?.layer; // @req REQ-GJ-79
    const parsed = parseVentureSave(JSON.stringify(raw));
    expect(parsed).not.toBeNull();
    expect(parsed?.grandGoals).toHaveLength(1); // 4B unangetastet // @req REQ-GJ-87
    expect(parsed?.sparks).toHaveLength(1); // @req REQ-GJ-89
    expect(parsed?.dayConfigs).toEqual({}); // Default // @req REQ-GJ-79
    expect(parsed?.bonusClaims).toEqual({ taktDays: [], calibratedDays: [], balancedDays: [] }); // Default // @req REQ-GJ-83
    expect(parsed?.bufferCharges).toBe(0); // Default // @req REQ-GJ-85
    expect(parsed?.capsuleWeeks).toEqual([]); // Default // @req REQ-GJ-86
    expect(parsed?.tasks[0]?.scheduledDate).toBeUndefined(); // neutral // @req REQ-GJ-79
  });

  it('Falsch belegte NEUE Felder verwerfen den GESAMTEN Stand (keine Legacy-Reste)', () => {
    const state = enrichedState();
    const corrupted = JSON.parse(serializeVentureState(state)) as Record<string, unknown>;
    corrupted.bufferCharges = 'zwei'; // Typbruch // @req REQ-GJ-85
    expect(parseVentureSave(JSON.stringify(corrupted))).toBeNull();
    const brokenLayers = JSON.parse(serializeVentureState(state)) as Record<string, unknown>;
    (brokenLayers.tasks as Record<string, unknown>[])[0]!.layer = 'mittag'; // unbekannte Ebene // @req REQ-GJ-79
    expect(parseVentureSave(JSON.stringify(brokenLayers))).toBeNull();
    const brokenModes = JSON.parse(serializeVentureState(state)) as Record<string, unknown>;
    (brokenModes.dayConfigs as Record<string, unknown>)[ISO_TODAY] = { mode: 'urlaub' }; // unbekannter Modus // @req REQ-GJ-79
    expect(parseVentureSave(JSON.stringify(brokenModes))).toBeNull();
  });
});
