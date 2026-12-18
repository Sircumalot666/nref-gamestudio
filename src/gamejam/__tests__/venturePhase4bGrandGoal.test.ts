// venturePhase4bGrandGoal — Abnahme W1/W2 (REQ-GJ-87, REQ-GJ-88): WIP-Limit
// 1 mit bewusstem Hangar-Wechsel (straffrei, verlustfrei), Etappen-Bounds
// 4..6 mit freundlicher Ablehnung, Paar-Zuordnung Aufgabe/Etappe, Etappen-
// Kiste exactly-once (auch nach Reload), FIFO-Wartezimmer hinter belegtem
// Pad, Leitstern-Abschluss in EINER Transaktion (Bonus + Chronik + Banner-
// Key genau 1x) sowie v4-Additivitaet des Saves.
// // @req REQ-GJ-87, REQ-GJ-88

import { describe, expect, it } from 'vitest';
import {
  assignTaskToStage,
  completeStage,
  createGrandGoal,
  openGoalCrate,
  pauseGrandGoal,
  releaseNextGoalCrate,
  resumeGrandGoal,
  selectActiveGrandGoal,
  selectGrandGoalChip,
} from '../engine/venture/grandGoal.ts';
import { transitionEventKeys } from '../engine/venture/events.ts';
import { grandGoal as ggParams } from '../config/jamParameters.ts';
import { hashInt } from '../engine/venture/hash.ts';
import {
  loadVentureState,
  parseVentureSave,
  serializeVentureState,
  VENTURE_SAVE_KEY,
} from '../persistence/ventureSave.ts';
import { freshState, memoryStorage, T_TODAY } from './ventureTestUtils.ts';
import type { VentureState } from '../engine/ventureTypes.ts';

const FOUR_STAGES = ['Fundamente giessen', 'Antenne richten', 'Empfaenger kalibrieren', 'Erste Signale hoeren'];

function createStateWithGoal(nowMs: number = T_TODAY): { state: VentureState; goalId: string; stageIds: string[] } {
  const base = freshState(nowMs);
  const outcome = createGrandGoal(base, { title: 'Orbital-Relais', stageTitles: FOUR_STAGES, targetDateMs: null }, nowMs);
  expect(outcome.accepted).toBe(true);
  const goal = selectActiveGrandGoal(outcome.state);
  expect(goal).not.toBeNull();
  return {
    state: outcome.state,
    goalId: goal!.id,
    stageIds: goal!.stages.map((s) => s.id),
  };
}

describe('Leitstern W1: WIP-Limit, Bounds, Hangar (REQ-GJ-87)', () => {
  it('WIP-Limit 1: zweiter aktiver Leitstern wird freundlich abgelehnt, null Diff', () => {
    const { state } = createStateWithGoal();
    const before = state;
    const second = createGrandGoal(state, { title: 'Fern-Sonde', stageTitles: FOUR_STAGES, targetDateMs: null }, T_TODAY + 1);
    expect(second.accepted).toBe(false);
    expect(second.refusal?.kind).toBe('activeExists');
    expect(second.state).toBe(before);
  });

  it('Etappen ausserhalb 4..6 werden abgelehnt, null Diff; 4 und 6 gehen durch', () => {
    const base = freshState(T_TODAY);
    for (const count of [3, 7]) {
      const outcome = createGrandGoal(
        base,
        { title: 'Teststern', stageTitles: Array.from({ length: count }, (_, i) => `Etappe ${i + 1}`), targetDateMs: null },
        T_TODAY,
      );
      expect(outcome.accepted).toBe(false);
      expect(['stagesTooFew', 'stagesTooMany']).toContain(outcome.refusal?.kind);
      expect(outcome.state).toBe(base);
    }
    for (const count of [4, 6]) {
      const outcome = createGrandGoal(
        base,
        { title: 'Teststern', stageTitles: Array.from({ length: count }, (_, i) => `Etappe ${i + 1}`), targetDateMs: null },
        T_TODAY,
      );
      expect(outcome.accepted).toBe(true);
    }
  });

  it('Straffreier Wechsel: Pause -> neuer Leitstern -> alter bleibt verlustfrei im Hangar', () => {
    const { state, goalId } = createStateWithGoal();
    const paused = pauseGrandGoal(state, goalId);
    expect(paused.changed).toBe(true);
    expect(selectActiveGrandGoal(paused.state)).toBeNull();
    const switched = createGrandGoal(paused.state, { title: 'Fern-Sonde', stageTitles: FOUR_STAGES, targetDateMs: null }, T_TODAY + 2);
    expect(switched.accepted).toBe(true);
    // Alter Stern: Etappen bitidentisch eingefroren (kein Verlust-Codepfad).
    const oldGoal = switched.state.grandGoals.find((g) => g.id === goalId);
    const origGoal = state.grandGoals.find((g) => g.id === goalId);
    expect(oldGoal?.status).toBe('hangar');
    expect(oldGoal?.stages).toEqual(origGoal?.stages);
    // Hangar-Stern kann nicht resumed werden, solange ein anderer aktiv ist.
    const clash = resumeGrandGoal(switched.state, goalId);
    expect(clash.changed).toBe(false);
    expect(clash.refusal?.kind).toBe('anotherActive');
    // Und nach Pause des neuen funktioniert die Rueckgabe verlustfrei.
    const pausedAgain = pauseGrandGoal(switched.state, switched.goalId!);
    const resumed = resumeGrandGoal(pausedAgain.state, goalId);
    expect(resumed.changed).toBe(true);
    expect(resumed.state.grandGoals.find((g) => g.id === goalId)?.stages).toEqual(origGoal?.stages);
  });

  it('Zuordnung: Paarregel, nur offene Etappen, Entkoppeln jederzeit frei', () => {
    const ctx = createStateWithGoal();
    const withTask = { ...ctx.state };
    // Aufgabe anlegen (direkt ueber den State, tasks-Domaene ist separat getestet).
    const task = {
      id: 'task-fix-1',
      title: 'Giessform bauen',
      category: 'Projekt' as const,
      weight: 'standard' as const,
      status: 'focus' as const,
      checklist: [],
      routine: false,
      createdAtMs: T_TODAY,
      doneAtMs: null,
      grandGoalId: null,
      stageId: null,
      chainLink: null,
      chainAnchor: null,
    };
    const stateWithTask: VentureState = { ...withTask, tasks: [task] };
    const half = assignTaskToStage(stateWithTask, task.id, ctx.goalId, null);
    expect(half.assigned).toBe(false);
    expect(half.refusal?.kind).toBe('assignmentNeedsPair');
    const paired = assignTaskToStage(stateWithTask, task.id, ctx.goalId, ctx.stageIds[0]);
    expect(paired.assigned).toBe(true);
    expect(paired.state.tasks[0].grandGoalId).toBe(ctx.goalId);
    expect(paired.state.tasks[0].stageId).toBe(ctx.stageIds[0]);
    // Geschlossene Etappe lehnt neue Zuordnung ab.
    const staged = completeStage(paired.state, ctx.goalId, ctx.stageIds[0], T_TODAY + 1000);
    expect(staged.completed).toBe(true);
    const lateBind = assignTaskToStage(staged.state, task.id, ctx.goalId, ctx.stageIds[0]);
    expect(lateBind.assigned).toBe(false);
    expect(lateBind.refusal?.kind).toBe('stageAlreadyDone');
    // Entkoppeln geht immer.
    const detached = assignTaskToStage(staged.state, task.id, null, null);
    expect(detached.assigned).toBe(true);
    expect(detached.state.tasks[0].grandGoalId).toBeNull();
    expect(detached.state.tasks[0].stageId).toBeNull();
  });

  it('TopBar-Chip: ganzzahlig x/y, ohne aktiven Leitstern null', () => {
    const ctx = createStateWithGoal();
    expect(selectGrandGoalChip(ctx.state)).toEqual({ done: 0, total: 4, title: 'Orbital-Relais' });
    const paused = pauseGrandGoal(ctx.state, ctx.goalId);
    expect(selectGrandGoalChip(paused.state)).toBeNull();
  });
});

describe('Leitstern W2: Etappen-Kiste exactly-once, FIFO, Abschluss (REQ-GJ-88)', () => {
  it('Etappen-Kiste bucht feste Werte GENAU einmal; Doppel-Oeffnen ist No-Op', () => {
    const ctx = createStateWithGoal();
    const done = completeStage(ctx.state, ctx.goalId, ctx.stageIds[0], T_TODAY + 500);
    expect(done.completed).toBe(true);
    expect(done.finalized).toBe(false);
    expect(done.crate).toEqual({ placedOnPad: true, enqueued: false });
    // Deterministische Materialwahl reproduzieren (gleicher Seed + Seq).
    const roll = hashInt(`${ctx.state.lastSeenMs}:${ctx.state.goalCrateSeq}:etappe`);
    const expectedMaterial = ggParams.stageCrateMaterialPool[roll % ggParams.stageCrateMaterialPool.length];
    const opened = openGoalCrate(done.state, T_TODAY + 600);
    expect(opened.opened).toBe(true);
    expect(opened.booked?.parts).toBe(ggParams.stageCrateParts);
    expect(opened.booked?.stardust).toBe(ggParams.stageCrateStardust);
    expect(opened.booked?.materials).toEqual({ [expectedMaterial]: ggParams.stageCrateMaterialCount });
    expect(opened.state.resources.parts).toBe(done.state.resources.parts + ggParams.stageCrateParts);
    expect(opened.state.goalCrateOnPad).toBeNull();
    expect(opened.state.goalCrateSeq).toBe(ctx.state.goalCrateSeq + 1);
    // Doppel-Oeffnen: friedlicher No-Op.
    const again = openGoalCrate(opened.state, T_TODAY + 700);
    expect(again.opened).toBe(false);
    expect(again.state).toBe(opened.state);
    // Auch nach Reload bleibt es ein No-Op (crateBooked-Anker persistiert).
    const raw = serializeVentureState(opened.state);
    const revived = parseVentureSave(raw);
    expect(revived).not.toBeNull();
    const reopened = openGoalCrate(revived!, T_TODAY + 800);
    expect(reopened.opened).toBe(false);
    expect(reopened.state).toBe(revived);
  });

  it('Pad belegt (Expedition) => FIFO-Wartezimmer; nach Freigabe rueckt die Kiste nach', () => {
    const ctx = createStateWithGoal();
    const busy: VentureState = {
      ...ctx.state,
      expedition: { ...ctx.state.expedition, status: 'crateReady' },
    };
    const done = completeStage(busy, ctx.goalId, ctx.stageIds[0], T_TODAY + 500);
    expect(done.crate).toEqual({ placedOnPad: false, enqueued: true });
    expect(done.state.goalCrates).toHaveLength(1);
    expect(done.state.goalCrateOnPad).toBeNull();
    // Zweite Etappe reiht sich ebenfalls hinten ein (Warteschlange waechst FIFO).
    const done2 = completeStage(done.state, ctx.goalId, ctx.stageIds[1], T_TODAY + 600);
    expect(done2.state.goalCrates).toHaveLength(2);
    // Freigabe: Expedition-Kiste weg, Pad frei -> Kopf rückt nach (FIFO).
    const freed: VentureState = { ...done2.state, expedition: { ...done2.state.expedition, status: 'idle' } };
    const released = releaseNextGoalCrate(freed, T_TODAY + 700);
    expect(released.released).toBe(true);
    expect(released.state.goalCrateOnPad?.stageId).toBe(ctx.stageIds[0]); // Reihenfolge wahr
    expect(released.state.goalCrates).toHaveLength(1);
    // Idempotenz: erneuter Release tut nichts (Pad nun belegt).
    const repeat = releaseNextGoalCrate(released.state, T_TODAY + 800);
    expect(repeat.released).toBe(false);
  });

  it('Alle Etappen fertig: Abschluss in EINER Transaktion — Bonus, Chronik, Banner genau 1x', () => {
    const ctx = createStateWithGoal();
    const prev = ctx.state;
    let state = ctx.state;
    for (let i = 0; i < FOUR_STAGES.length; i += 1) {
      const outcome = completeStage(state, ctx.goalId, ctx.stageIds[i], T_TODAY + 1000 + i);
      expect(outcome.completed).toBe(true);
      state = outcome.state;
      if (i < FOUR_STAGES.length - 1) expect(outcome.finalized).toBe(false);
    }
    const goal = state.grandGoals.find((g) => g.id === ctx.goalId);
    expect(goal?.status).toBe('completed');
    expect(goal?.completedAtMs).toBe(T_TODAY + 1000 + FOUR_STAGES.length - 1);
    expect(state.activeGrandGoalId).toBeNull();
    // Abschluss-Bonus exakt einmal: Werte === Parameter (Kisten der anderen
    // Etappen waren nur geroutet, nie gebucht — Baseline bleibt rein).
    const bonus = ggParams.completionBonus;
    const baselineParts = ctx.state.resources.parts;
    const baselineStardust = ctx.state.resources.stardust;
    const baselineCells = ctx.state.resources.cells;
    expect(state.resources.parts).toBe(baselineParts + bonus.parts);
    expect(state.resources.stardust).toBe(baselineStardust + bonus.stardust);
    expect(state.resources.cells).toBe(baselineCells + bonus.cells);
    // Chronik: append-only, genau EIN Eintrag mit den Etappen-Namen.
    expect(state.grandGoalChronicle).toHaveLength(1);
    expect(state.grandGoalChronicle[0]?.goalId).toBe(ctx.goalId);
    expect(state.grandGoalChronicle[0]?.stageTitles).toEqual(FOUR_STAGES);
    // Banner-Keys ueber die Event-Extraktion: `leitstern:{id}` GENAU 1x;
    // der parallele Rang-Banner (150 XP ueberschreiten die Rang-1-Schwelle)
    // dokumentiert die FIFO-Koeexistenz beider Trigger-Familien.
    const keys = transitionEventKeys(prev, state);
    expect(keys.filter((k) => k === `leitstern:${ctx.goalId}`)).toHaveLength(1);
    expect(keys).toContain('rang:2');
    // Wiederholungsaufrufe jeglicher Etappen sind No-Ops (keine zweite Kiste/Bonus).
    const replay = completeStage(state, ctx.goalId, ctx.stageIds[0], T_TODAY + 9999);
    expect(replay.completed).toBe(false);
    expect(replay.state).toBe(state);
    expect(state.grandGoalChronicle).toHaveLength(1);
    const keysAgain = transitionEventKeys(state, replay.state);
    expect(keysAgain).toEqual([]);
  });
});

describe('v4-Additivitaet (Phase 4B Felder)', () => {
  it('Alter v4-Stand ohne neue Felder laedt neutral mit Defaults (kein Verlust)', () => {
    const legacyBlob = JSON.stringify({
      v: 4,
      tasks: [],
      stations: {
        generator: { level: 0 },
        droneDock: { level: 0 },
        workbench: { level: 0 },
        starProjector: { level: 0 },
      },
      resources: { parts: 12, cells: 3, stardust: 1 },
      rank: 2,
      xp: 40,
      partsAcc: 7,
      chapters: [1, 2, 3, 4, 5].map((c) => ({ chapter: c, achieved: false, achievedAtMs: null })),
      chapterEvidence: { expeditionsCompleted: 0, cratesOpened: 0, sectorsFlown: [], modulesForged: 0 },
      chapterGrants: [],
      inventory: { kupferspule: 0, messingRitzel: 0, quarzKern: 0, sternenglas: 0, aetherLinse: 0 },
      modules: [],
      relics: [],
      research: { 1: { unlocked: false }, 2: { unlocked: false }, 3: { unlocked: false }, 4: { unlocked: false }, 5: { unlocked: false }, 6: { unlocked: false } },
      offlineReport: null,
      sensory: 'balanced',
      muted: false,
      lighterDay: false,
      lastSeenMs: T_TODAY,
    });
    const loaded = parseVentureSave(legacyBlob);
    expect(loaded).not.toBeNull();
    expect(loaded?.grandGoals).toEqual([]);
    expect(loaded?.activeGrandGoalId).toBeNull();
    expect(loaded?.sparks).toEqual([]);
    expect(loaded?.grandGoalChronicle).toEqual([]);
    expect(loaded?.sparkParkBonusDayKey).toBeNull();
    expect(loaded?.goalCrateOnPad).toBeNull();
    expect(loaded?.goalCrates).toEqual([]);
    expect(loaded?.goalCrateSeq).toBe(0);
    // Alte Substanz unangetastet (NREF: kein Verlust).
    expect(loaded?.resources).toEqual({ parts: 12, cells: 3, stardust: 1 });
    expect(loaded?.rank).toBe(2);
    expect(loadVentureState(memoryStorage({ [VENTURE_SAVE_KEY]: legacyBlob }), T_TODAY)?.rank).toBe(2);
  });

  it('Roundtrip: Leitstern-Felder ueberleben Serialize/Load symmetrisch', () => {
    const ctx = createStateWithGoal();
    const staged = completeStage(ctx.state, ctx.goalId, ctx.stageIds[0], T_TODAY + 100);
    const raw = serializeVentureState(staged.state);
    const revived = parseVentureSave(raw);
    expect(revived).not.toBeNull();
    const goal = revived!.grandGoals.find((g) => g.id === ctx.goalId);
    expect(goal?.stages[0]).toMatchObject({ done: true, crateClaimed: true, crateBooked: false });
    expect(revived?.goalCrateOnPad?.stageId).toBe(ctx.stageIds[0]);
    // Roundtrip-Symmetrie: nochmals serialisieren liefert denselben Blob.
    expect(serializeVentureState(revived!)).toBe(raw);
  });
});
