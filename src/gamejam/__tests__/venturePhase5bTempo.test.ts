// venturePhase5bTempo — Abnahme der Zeit-Oekonomie (Phase 5B, Mikro-Ticket
// ENG-2/Bergung): Quantisierung des Proportionallohns auf Viertelstunden-
// Einheiten, Tages-Ausbeute-Deckel mit Puffer-Umleitung (nie Nullung), Frueh-
// Cut mit Rest-Quest und Tracker-Buchung, ehrlich kleiner Sofort-Ertrag des
// nackten Abhakens, die deterministische Uhr-Bruecke (simClockIso gewinnt
// vor der Echtzeit), der Run-Lifecycle im Store (genau EIN Lauf, freundliche
// Blockung) und das Queuing der Buehnen-Events mit ganzzahligem Payload.
// // @req REQ-GJ-101, REQ-GJ-102, REQ-GJ-103, REQ-GJ-104, REQ-GJ-106

import { describe, expect, it } from 'vitest';
import {
  applyDailyYieldCeiling,
  computeEarnedReward,
  resolveNowMs,
  todayKeyOf,
  tomorrowKeyOf,
  type YieldCeilingCfg,
} from '../engine/venture/tempo.ts';
import { completeTask, cutMissionRunInState } from '../engine/venture/tasks.ts';
import {
  createVentureStore,
  type VentureStore,
} from '../state/useVentureSnapshot.ts';
import { parseVentureSave, serializeVentureState } from '../persistence/ventureSave.ts';
import { freshState, ISO_TODAY, memoryStorage, T_TODAY } from './ventureTestUtils.ts';
import type { TaskItem, TaskWeight, VentureState } from '../engine/ventureTypes.ts';

const ISO_TOMORROW = '2026-12-18'; // Folgetag von ISO_TODAY (2026-12-17)

/** Basis-Loot des Gewichts 'standard' (Konfiguration: 75/2/40). */
const STD_BASE = { parts: 75, cells: 2, xp: 40 };

/** Werks-Cfg des Deckels, explizit hingeschrieben (Lesbarkeit der Mathe). */
const CEILING_CFG: YieldCeilingCfg = {
  dailyFullYieldMinutes: 240, // @req REQ-GJ-102
  unitMin: 15, // @req REQ-GJ-102
  chargePerOverflowUnit: 1, // @req REQ-GJ-102
  bonusXpPerOverflowUnit: 5, // @req REQ-GJ-102
  bufferCap: 2, // @req REQ-GJ-102 — cadence.bufferCell.cap
};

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

/** Store mit fixer Realzeit (die Bridge regiert sowieso, sobald gesetzt). */
function makeStore(): VentureStore {
  return createVentureStore({ now: () => T_TODAY, storage: memoryStorage(), attachWindow: false });
}

/** ISO-Zeitstempel T_TODAY + Offset in Minuten (Bridge-Futter). */
function isoPlus(minutes: number): string {
  return new Date(T_TODAY + minutes * 60_000).toISOString();
}

describe('Quantisierung: computeEarnedReward zahlt nur ganze Viertelstunden (REQ-GJ-101)', () => {
  it('15 von 60 geplanten Minuten: 1 Einheit skaliert 75/2/40 auf 18/0/10', () => {
    const paid = computeEarnedReward(STD_BASE, 15, 60, 15);
    expect(paid).toEqual({ parts: 18, cells: 0, xp: 10 }); // floor(75*15/60) usw. // @req REQ-GJ-101
  });

  it('Volle Planung zahlt EXAKT die Basis (letzte Einheit, keine Kraemmchen)', () => {
    const paid = computeEarnedReward(STD_BASE, 60, 60, 15);
    expect(paid).toEqual({ parts: 75, cells: 2, xp: 40 }); // @req REQ-GJ-101
    expect(computeEarnedReward(STD_BASE, 90, 60, 15)).toEqual(STD_BASE); // Ueberlauf geclippte Semantik bleibt identisch // @req REQ-GJ-101
  });

  it('7 Minuten: 0 ganze Einheiten zahlen ehrlich 0 Ertrag (kein Retro-Zuschlag)', () => {
    const paid = computeEarnedReward(STD_BASE, 7, 60, 15);
    expect(paid).toEqual({ parts: 0, cells: 0, xp: 0 }); // @req REQ-GJ-101
  });

  it('Optionales Stardust wandert mit und skaliert denselben Floor-Weg', () => {
    const dusted = { ...STD_BASE, stardust: 10 };
    expect(computeEarnedReward(dusted, 30, 60, 15)).toEqual({ parts: 37, cells: 1, xp: 20, stardust: 5 }); // @req REQ-GJ-101
    expect(computeEarnedReward(dusted, 60, 60, 15)).toEqual({ parts: 75, cells: 2, xp: 40, stardust: 10 }); // @req REQ-GJ-101
  });

  it('Entartete Eingaben (Planung/Einheit <= 0) zahlen friedlich null', () => {
    expect(computeEarnedReward(STD_BASE, 30, 0, 15)).toEqual({ parts: 0, cells: 0, xp: 0 }); // @req REQ-GJ-101
    expect(computeEarnedReward(STD_BASE, 30, 60, 0)).toEqual({ parts: 0, cells: 0, xp: 0 }); // @req REQ-GJ-101
  });
});

describe('Tages-Ausbeute-Deckel: Redirect statt Vernichtung (REQ-GJ-102)', () => {
  it('200 gearbeitet, 100 gewuenscht: 40 Vollraum, 60 Ueberschuss = 4 Einheiten', () => {
    const result = applyDailyYieldCeiling(
      { alreadyWorkedMin: 200, wantedFullMin: 100, bufferChargesUsed: 0 },
      CEILING_CFG,
    );
    expect(result.fullPaidMin).toBe(40); // 240 - 200 // @req REQ-GJ-102
    expect(result.overflowUnits).toBe(4); // 60 / 15 // @req REQ-GJ-102
    expect(result.bufferChargesGranted).toBe(2); // Cap 2 begrenzt die 4 gewuenschten Ladungen // @req REQ-GJ-102
    expect(result.bonusXp).toBe(20); // 4 * 5 — unabhaengig vom Ladungs-Cap // @req REQ-GJ-102
  });

  it('Volles Puffer-Cap (2 genutzt): 0 neue Ladungen, Bonus-XP bleibt trotzdem', () => {
    const result = applyDailyYieldCeiling(
      { alreadyWorkedMin: 200, wantedFullMin: 100, bufferChargesUsed: 2 },
      CEILING_CFG,
    );
    expect(result.bufferChargesGranted).toBe(0); // @req REQ-GJ-102 — Bestand unangetastet
    expect(result.bonusXp).toBe(20); // @req REQ-GJ-102 — nie vernichtet
    expect(result.fullPaidMin).toBe(40); // @req REQ-GJ-102
  });

  it('Eine freie Ladungskapazitaet: genau 1 neue Ladung, XP unberuehrt', () => {
    const result = applyDailyYieldCeiling(
      { alreadyWorkedMin: 200, wantedFullMin: 100, bufferChargesUsed: 1 },
      CEILING_CFG,
    );
    expect(result.bufferChargesGranted).toBe(1); // @req REQ-GJ-102
    expect(result.bonusXp).toBe(20); // @req REQ-GJ-102
  });

  it('Innerhalb des Vollraums gibt es weder Ueberschuss noch Redirect', () => {
    const result = applyDailyYieldCeiling(
      { alreadyWorkedMin: 0, wantedFullMin: 100, bufferChargesUsed: 0 },
      CEILING_CFG,
    );
    expect(result).toEqual({ fullPaidMin: 100, overflowUnits: 0, bufferChargesGranted: 0, bonusXp: 0 }); // @req REQ-GJ-102
  });
});

describe('Frueh-Cut: proportionaler Loot, Rest-Quest, Tracker (REQ-GJ-103, REQ-GJ-104)', () => {
  function cutScenario(): VentureState {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('mis', 'standard', { estimatedMinutes: 300, scheduledDate: ISO_TODAY }),
    ]);
    return {
      ...state,
      activeRun: { taskId: 'mis', startedAtMs: T_TODAY, plannedMinutes: 300 }, // @req REQ-GJ-103
    };
  }

  it('Cut nach 120 von 300 Minuten: Loot-Anteil 2/5 = 30/0/16, Tracker +120, Rest-Quest 180 morgen', () => {
    const state = cutScenario();
    const outcome = cutMissionRunInState(state, 'mis', 120, ISO_TOMORROW, T_TODAY + 120 * 60_000);
    expect(outcome.accepted).toBe(true); // @req REQ-GJ-103
    expect(outcome.refusal).toBeNull(); // @req REQ-GJ-103
    expect(outcome.parts).toBe(30); // floor(75 * 120/300) — 8 Einheiten * 15 = 120 exakt // @req REQ-GJ-101
    expect(outcome.cells).toBe(0); // floor(2 * 120/300) // @req REQ-GJ-101
    expect(outcome.xp).toBe(16); // floor(40 * 120/300) — Kern-XP ohne Deckel-Bonus // @req REQ-GJ-101
    expect(outcome.bonusXp).toBe(0); // kein Ueberschuss unterhalb des Deckels // @req REQ-GJ-102
    expect(outcome.bufferChargesGranted).toBe(0); // @req REQ-GJ-102
    expect(outcome.workedMinutes).toBe(120); // @req REQ-GJ-103
    expect(outcome.plannedMinutes).toBe(300); // @req REQ-GJ-103
    expect(outcome.restTaskId).toBe('mis-r'); // @req REQ-GJ-103
    expect(outcome.remainderMovedTo).toBe(ISO_TOMORROW); // @req REQ-GJ-103
    const next = outcome.state;
    expect(next.activeRun).toBeNull(); // Run raeumt sich auf // @req REQ-GJ-103
    expect(next.dailyWorkedMinutesByDate?.[ISO_TODAY]).toBe(120); // Tracker +gearbeitete Minuten // @req REQ-GJ-104
    expect(next.resources.parts).toBe(30); // @req REQ-GJ-101
    expect(next.resources.cells).toBe(3); // 3 Startzellen + 0 // @req REQ-GJ-101
    expect(next.xp).toBe(16); // @req REQ-GJ-101
    const parent = next.tasks.find((t) => t.id === 'mis');
    expect(parent?.status).toBe('focus'); // ein Cut ist KEIN Abschluss // @req REQ-GJ-103
    const rest = next.tasks.find((t) => t.id === 'mis-r');
    expect(rest).toBeDefined(); // @req REQ-GJ-103
    expect(rest?.title).toBe('Aufgabe mis (Rest)'); // Titelanhang // @req REQ-GJ-103
    expect(rest?.estimatedMinutes).toBe(180); // @req REQ-GJ-103
    expect(rest?.scheduledDate).toBe(ISO_TOMORROW); // aufFolgetag // @req REQ-GJ-103
    expect(rest?.status).toBe('focus'); // @req REQ-GJ-103
    expect(rest?.splitGroupId).toBeNull(); // saubere Non-Split-Lineage // @req REQ-GJ-103
    expect(rest?.startMinute ?? null).toBeNull(); // ohne Wunsch offen // @req REQ-GJ-103
  });

  it('Cut nach 290 von 300 Minuten: Rest 10 < 15 entfaellt, Tracker +300 (voll gearbeitet)', () => {
    const state = cutScenario();
    const outcome = cutMissionRunInState(state, 'mis', 290, ISO_TOMORROW, T_TODAY + 290 * 60_000);
    expect(outcome.accepted).toBe(true); // @req REQ-GJ-103
    expect(outcome.restTaskId).toBeNull(); // unter einer Einheit: kein Rest-Task // @req REQ-GJ-103
    expect(outcome.remainderMovedTo).toBeNull(); // @req REQ-GJ-103
    expect(outcome.state.dailyWorkedMinutesByDate?.[ISO_TODAY]).toBe(300); // fair zum Marathon // @req REQ-GJ-104
    // Loot folgt dem Tagesdeckel: 240 Vollraum-Minuten zahlen proportional
    // (60/1/32), die 50 Ueberschuss-Minuten redirecten in 2 Ladungen (Cap)
    // und 15 Bonus-XP — nichts wird vernichtet. // @req REQ-GJ-102
    expect(outcome.parts).toBe(60); // floor(75 * 240/300) // @req REQ-GJ-101
    expect(outcome.cells).toBe(1); // floor(2 * 240/300) // @req REQ-GJ-101
    expect(outcome.xp).toBe(32); // floor(40 * 240/300) // @req REQ-GJ-101
    expect(outcome.bonusXp).toBe(15); // 3 Ueberschuss-Einheiten * 5 // @req REQ-GJ-102
    expect(outcome.bufferChargesGranted).toBe(2); // Cap 2 // @req REQ-GJ-102
    expect(outcome.state.bufferCharges).toBe(2); // @req REQ-GJ-102
    expect(outcome.state.activeRun).toBeNull(); // @req REQ-GJ-103
    expect(outcome.state.tasks.some((t) => t.id.endsWith('-r'))).toBe(false); // @req REQ-GJ-103
  });

  it('Freundliche Verweigerungen: kein Run, schlechte Minuten, schlechtes Datum (null Diff)', () => {
    const state = cutScenario();
    const stranger = cutMissionRunInState(state, 'anderer', 120, ISO_TOMORROW, T_TODAY);
    expect(stranger).toMatchObject({ accepted: false, refusal: 'noRun', parts: 0, cells: 0, xp: 0 }); // @req REQ-GJ-103
    expect(stranger.state).toBe(state); // Referenzidentitaet // @req REQ-GJ-103
    const zero = cutMissionRunInState(state, 'mis', 0, ISO_TOMORROW, T_TODAY);
    expect(zero).toMatchObject({ accepted: false, refusal: 'badMinutes' }); // @req REQ-GJ-103
    const overkill = cutMissionRunInState(state, 'mis', 300, ISO_TOMORROW, T_TODAY);
    expect(overkill).toMatchObject({ accepted: false, refusal: 'badMinutes' }); // >= planned ist kein CUT // @req REQ-GJ-103
    const malformed = cutMissionRunInState(state, 'mis', 120, '17.12.2026', T_TODAY);
    expect(malformed).toMatchObject({ accepted: false, refusal: 'badDate' }); // @req REQ-GJ-103
    expect(malformed.state).toBe(state); // @req REQ-GJ-103
  });
});

describe('Sofort-Abhaken ohne Run: ehrlich kleiner Ertrag + Tracker (REQ-GJ-101, REQ-GJ-104)', () => {
  it('Geschätzter Standard-Task (60 Min): 18/0/10, Tracker +15, kein runSummary', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [mkTask('sofort', 'standard', { estimatedMinutes: 60 })]);
    const booking = completeTask(state, 'sofort', T_TODAY);
    expect(booking.parts).toBe(18); // floor(75 * 15/60) — Cap 1 Einheit // @req REQ-GJ-101
    expect(booking.cells).toBe(0); // floor(2 * 15/60) // @req REQ-GJ-101
    expect(booking.xp).toBe(10); // floor(40 * 15/60) // @req REQ-GJ-101
    expect(booking.runSummary).toBeUndefined(); // klassisches Abhaken ist kein Run // @req REQ-GJ-103
    expect(booking.state.dailyWorkedMinutesByDate?.[ISO_TODAY]).toBe(15); // bezahlte Arbeit ist echte Arbeit // @req REQ-GJ-104
    expect(booking.state.activeRun ?? null).toBeNull(); // @req REQ-GJ-103
  });

  it('Alt-Bestand ohne Schaetzung zahlt den historischen Voll-Satz und erfindet keine Minuten', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [mkTask('alte', 'standard')]);
    const booking = completeTask(state, 'alte', T_TODAY);
    expect(booking.parts).toBe(75); // @req REQ-GJ-101 — historischer Satz unangetastet
    expect(booking.cells).toBe(2); // @req REQ-GJ-101
    expect(booking.xp).toBe(40); // @req REQ-GJ-101
    expect(booking.state.dailyWorkedMinutesByDate).toBeUndefined(); // kein messbarer Zeitbeitrag // @req REQ-GJ-104
  });
});

describe('Uhren-Bridge: simClockIso gewinnt vor der Echtzeit (REQ-GJ-106)', () => {
  it('Gesetzte Bridge spiegelt sich in resolveNowMs/todayKeyOf/tomorrowKeyOf', () => {
    const bridged = { simClockIso: '2026-12-25T10:00:00Z' };
    const nowMs = resolveNowMs(bridged);
    expect(nowMs).toBe(Date.parse('2026-12-25T10:00:00Z')); // @req REQ-GJ-106
    expect(todayKeyOf(nowMs)).toBe('2026-12-25'); // @req REQ-GJ-106
    expect(tomorrowKeyOf(nowMs)).toBe('2026-12-26'); // @req REQ-GJ-106
  });

  it('Fehlende, leere und unschoene Bridges fallen still auf die echte Uhr zurueck', () => {
    for (const source of [{}, { simClockIso: null }, { simClockIso: '' }, { simClockIso: '   ' }, { simClockIso: 'Unsinn' }]) {
      const before = Date.now(); // @req REQ-GJ-106
      const nowMs = resolveNowMs(source);
      const after = Date.now(); // @req REQ-GJ-106
      expect(nowMs).toBeGreaterThanOrEqual(before); // echter Uhr-Pfad // @req REQ-GJ-106
      expect(nowMs).toBeLessThanOrEqual(after); // @req REQ-GJ-106
    }
  });

  it('Store-Aktion setSimClock schreibt, verweigert Missformat und raeumt mit null auf', () => {
    const store = makeStore();
    store.actions.setSimClock('2026-12-25T10:00:00Z');
    expect(store.getSnapshot().simClockIso).toBe('2026-12-25T10:00:00Z'); // @req REQ-GJ-106
    store.actions.setSimClock('   ');
    expect(store.getSnapshot().simClockIso).toBe('2026-12-25T10:00:00Z'); // Missformat: still // @req REQ-GJ-106
    store.actions.setSimClock('nicht-eine-uhr');
    expect(store.getSnapshot().simClockIso).toBe('2026-12-25T10:00:00Z'); // @req REQ-GJ-106
    store.actions.setSimClock(null);
    expect(store.getSnapshot().simClockIso).toBeNull(); // Rueckkehr zur echten Uhr // @req REQ-GJ-106
    store.actions.setSimClock(null);
    expect(store.getSnapshot().simClockIso).toBeNull(); // idempotent // @req REQ-GJ-106
  });

  it('5B-Felder ueberleben den Serialize/Parse-Roundtrip; falsch belegte verwerfen den Stand', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [mkTask('mis', 'standard', { estimatedMinutes: 300 })]);
    state = {
      ...state,
      activeRun: { taskId: 'mis', startedAtMs: T_TODAY, plannedMinutes: 300 }, // @req REQ-GJ-103
      dailyWorkedMinutesByDate: { [ISO_TODAY]: 120, '2026-12-16': 45 }, // @req REQ-GJ-104
      pendingConstruction: {
        kind: 'station', // @req REQ-GJ-105
        refId: 'generator', // @req REQ-GJ-105
        targetLevel: 2, // @req REQ-GJ-105
        bookedAtDayKey: ISO_TODAY, // @req REQ-GJ-105
        readyAtDate: ISO_TOMORROW, // @req REQ-GJ-105
      },
      simClockIso: '2026-12-25T10:00:00Z', // @req REQ-GJ-106
    };
    const parsed = parseVentureSave(serializeVentureState(state));
    expect(parsed).not.toBeNull();
    expect(parsed?.activeRun).toEqual({ taskId: 'mis', startedAtMs: T_TODAY, plannedMinutes: 300 }); // @req REQ-GJ-103
    expect(parsed?.dailyWorkedMinutesByDate).toEqual({ [ISO_TODAY]: 120, '2026-12-16': 45 }); // @req REQ-GJ-104
    expect(parsed?.pendingConstruction).toEqual(state.pendingConstruction); // @req REQ-GJ-105
    expect(parsed?.simClockIso).toBe('2026-12-25T10:00:00Z'); // @req REQ-GJ-106
    const brokenClock = JSON.parse(serializeVentureState(state)) as Record<string, unknown>;
    brokenClock.simClockIso = 25; // Typbruch // @req REQ-GJ-106
    expect(parseVentureSave(JSON.stringify(brokenClock))).toBeNull(); // @req REQ-GJ-106
    const brokenLedger = JSON.parse(serializeVentureState(state)) as Record<string, unknown>;
    (brokenLedger.dailyWorkedMinutesByDate as Record<string, unknown>)[ISO_TODAY] = 'viel'; // Typbruch // @req REQ-GJ-104
    expect(parseVentureSave(JSON.stringify(brokenLedger))).toBeNull(); // @req REQ-GJ-104
    const brokenRun = JSON.parse(serializeVentureState(state)) as Record<string, unknown>;
    (brokenRun.activeRun as Record<string, unknown>).plannedMinutes = 0; // unplausible Planung // @req REQ-GJ-103
    expect(parseVentureSave(JSON.stringify(brokenRun))).toBeNull(); // @req REQ-GJ-103
  });
});

describe('Run-Lifecycle im Store: genau EIN Lauf, freundliche Blockung (REQ-GJ-103)', () => {
  function seededStore(): { store: VentureStore; idA: string; idB: string } {
    const store = makeStore();
    const idA = store.actions.createTask(
      { title: 'Mission Alpha', category: 'Alltag', weight: 'standard', checklist: [], routine: false },
      300,
    ).id; // @req REQ-GJ-94
    const idB = store.actions.createTask(
      { title: 'Mission Beta', category: 'Alltag', weight: 'standard', checklist: [], routine: false },
      60,
    ).id; // @req REQ-GJ-94
    return { store, idA, idB };
  }

  it('Start setzt activeRun mit plannedMinutes = effektiver Schaetzung', () => {
    const { store, idA } = seededStore();
    const start = store.actions.startMissionRun(idA);
    expect(start.accepted).toBe(true); // @req REQ-GJ-103
    expect(start.refusal).toBeNull(); // @req REQ-GJ-103
    expect(start.plannedMinutes).toBe(300); // @req REQ-GJ-103
    expect(start.startedAtMs).toBe(T_TODAY); // deps.now ohne Bridge // @req REQ-GJ-103
    expect(store.getSnapshot().activeRun).toEqual({ taskId: idA, startedAtMs: T_TODAY, plannedMinutes: 300 }); // @req REQ-GJ-103
  });

  it('Zweiter Start blockt freundlich: State referenzidentisch, refusal busy', () => {
    const { store, idA, idB } = seededStore();
    store.actions.startMissionRun(idA);
    const snapshot = store.getSnapshot();
    const blocked = store.actions.startMissionRun(idB);
    expect(blocked.accepted).toBe(false); // @req REQ-GJ-103
    expect(blocked.refusal).toBe('busy'); // @req REQ-GJ-103
    expect(blocked.state).toBe(snapshot); // null Diff // @req REQ-GJ-103
    expect(store.getSnapshot().activeRun?.taskId).toBe(idA); // laufender Run unangetastet // @req REQ-GJ-103
  });

  it('Unbekannte und erledigte Aufgaben verweigern den Start ohne jeden Diff', () => {
    const { store, idA } = seededStore();
    store.actions.completeTask(idA); // erledigt
    const snapshotUnknown = store.getSnapshot();
    const ghost = store.actions.startMissionRun('geist-id');
    expect(ghost).toMatchObject({ accepted: false, refusal: 'unknownTask' }); // @req REQ-GJ-103
    expect(ghost.state).toBe(snapshotUnknown); // @req REQ-GJ-103
    const doneTry = store.actions.startMissionRun(idA);
    expect(doneTry).toMatchObject({ accepted: false, refusal: 'taskDone' }); // @req REQ-GJ-103
    expect(doneTry.state).toBe(snapshotUnknown); // @req REQ-GJ-103
  });

  it('Die Bridge regiert auch den Lifecycle: Start- und Abschluss-Minuten folgen simClockIso', () => {
    const { store, idB } = seededStore();
    store.actions.setSimClock(isoPlus(0)); // Start-Moment // @req REQ-GJ-106
    const start = store.actions.startMissionRun(idB);
    expect(start.startedAtMs).toBe(Date.parse(isoPlus(0))); // @req REQ-GJ-106
    store.actions.setSimClock(isoPlus(20)); // 20 Minuten simuliert vergehen // @req REQ-GJ-106
    const booking = store.actions.completeMissionRun(idB);
    expect(booking.runSummary).toMatchObject({
      wasRun: true, // @req REQ-GJ-103
      workedMinutes: 20, // @req REQ-GJ-103
      plannedMinutes: 60, // @req REQ-GJ-103
    });
    expect(booking.parts).toBe(18); // 1 ganze Einheit von 4 // @req REQ-GJ-101
    expect(booking.cells).toBe(0); // @req REQ-GJ-101
    expect(booking.xp).toBe(10); // @req REQ-GJ-101
    expect(store.getSnapshot().activeRun).toBeNull(); // Abrechnung leert den Run // @req REQ-GJ-103
    expect(store.getSnapshot().dailyWorkedMinutesByDate?.[ISO_TODAY]).toBe(20); // Tracker fuehrt ECHTE gearbeitete Minuten; der Loot quantisiert darauf // @req REQ-GJ-104
  });
});

describe('Buehnen-Events: Queued mit ganzzahligem Payload (REQ-GJ-103)', () => {
  it('missionCompleted landet nach der Run-Abrechnung in der Queue — exakt ein Event', () => {
    const store = makeStore();
    const id = store.actions.createTask(
      { title: 'Mission Gamma', category: 'Alltag', weight: 'standard', checklist: [], routine: false },
      60,
    ).id; // @req REQ-GJ-94
    store.actions.setSimClock(isoPlus(0));
    store.actions.startMissionRun(id);
    store.actions.setSimClock(isoPlus(20));
    const booking = store.actions.completeMissionRun(id);
    const events = store.drainStageEvents();
    expect(events).toHaveLength(1); // @req REQ-GJ-103
    expect(events[0]).toEqual({
      key: 'missionCompleted', // @req REQ-GJ-103
      taskId: id, // @req REQ-GJ-103
      parts: booking.parts, // ganzzahlig // @req REQ-GJ-103
      cells: booking.cells, // @req REQ-GJ-103
      xp: booking.xp, // @req REQ-GJ-103
    });
    for (const value of [events[0].parts, events[0].cells, events[0].xp]) {
      expect(Number.isInteger(value)).toBe(true); // @req REQ-GJ-103
    }
    expect(store.drainStageEvents()).toEqual([]); // Verbrauch entleert // @req REQ-GJ-103
  });

  it('missionCutShort landet nach akzeptiertem Frueh-Cut; Verweigerungen queuen nichts', () => {
    const store = makeStore();
    const id = store.actions.createTask(
      { title: 'Mission Delta', category: 'Alltag', weight: 'standard', checklist: [], routine: false },
      300,
    ).id; // @req REQ-GJ-94
    store.actions.setSimClock(isoPlus(0));
    store.actions.startMissionRun(id);
    const outcome = store.actions.cutMissionRun(id, 120, ISO_TOMORROW);
    expect(outcome.accepted).toBe(true); // @req REQ-GJ-103
    const events = store.drainStageEvents();
    expect(events).toHaveLength(1); // @req REQ-GJ-103
    expect(events[0]).toEqual({ key: 'missionCutShort', taskId: id, parts: 30, cells: 0, xp: 16 }); // @req REQ-GJ-103
    const refused = store.actions.cutMissionRun(id, 0, ISO_TOMORROW); // Run ist schon weg
    expect(refused.accepted).toBe(false); // @req REQ-GJ-103
    expect(store.drainStageEvents()).toEqual([]); // kein Event fuer Verweigerungen // @req REQ-GJ-103
  });

  it('Klassisches Abhaken (ohne Run) bleibt absolut still', () => {
    const store = makeStore();
    const id = store.actions.createTask(
      { title: 'Handarbeit', category: 'Alltag', weight: 'standard', checklist: [], routine: false },
      60,
    ).id; // @req REQ-GJ-94
    store.actions.completeTask(id);
    expect(store.drainStageEvents()).toEqual([]); // kein Missions-Moment // @req REQ-GJ-103
  });
});
