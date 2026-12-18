// venturePhase4bBreakdown — Abnahme W5/W6 (REQ-GJ-91, REQ-GJ-92): Zerlege-
// Werkbank aus Grossem Brocken ODER Funken (3 Leitfragen), verknuepfte
// Kleiner-Schritt-Kette mit Positionen, Anker-Sperre (kein direkter Abhak),
// Kappengrenze maxStepsPerChain freundlich, progressive Sichtbarkeit (max
// 3 sichtbar, Nachruecken nach Abhaken, ruhende nie sichtbar), Ketten-
// Abschluss: Brockenvolllohn identisch previewTaskRewards + Bonus EXAKT
// 1x (auch nach Reload), Funken-Anker bleibt aktiv.
// // @req REQ-GJ-91, REQ-GJ-92

import { describe, expect, it } from 'vitest';
import {
  addChainStep,
  applyChainProgressAfterStep,
  chainProgressOf,
  createChainFromBigTask,
  createChainFromSpark,
  maybeCompleteChain,
  selectVisibleChainGroups,
} from '../engine/venture/breakdown.ts';
import { captureSpark } from '../engine/venture/sparkBank.ts';
import { completeTask, createTask, previewTaskRewards } from '../engine/venture/tasks.ts';
import { breakdown as bdParams, grandGoal as ggParams } from '../config/jamParameters.ts';
import { hashInt } from '../engine/venture/hash.ts';
import { parseVentureSave, serializeVentureState } from '../persistence/ventureSave.ts';
import { applyXpProgress } from '../engine/venture/tasks.ts';
import { freshState, T_TODAY } from './ventureTestUtils.ts';
import type { TaskItem, VentureState } from '../engine/ventureTypes.ts';

const ANSWERS = {
  doneCriterion: 'Wenn die Drehscheibe ohne Schlacken dreht',
  firstStepTitle: 'Werkbank freiraemen',
  nextStepTitles: ['Drehmaschine oelen', 'Probesschnitt fahren'],
};

function withBigTask(state: VentureState, title = 'Werkstattdrehmaschine instandsetzen'): { state: VentureState; taskId: string } {
  const next = createTask(
    state,
    { title, category: 'Arbeit', weight: 'big', checklist: [], routine: false },
    T_TODAY,
  );
  return { state: next, taskId: next.tasks[next.tasks.length - 1]!.id };
}

/** Store-Nachbildung: Schritt abhaken + Ketten-Nachfassung in EINEM Bild. */
function tickStep(state: VentureState, stepId: string, nowMs: number): VentureState {
  const booked = completeTask(state, stepId, nowMs);
  if (booked.state === state) return state;
  const followed = applyChainProgressAfterStep(booked.state, stepId, nowMs);
  return followed.state;
}

describe('Zerlege-Werkbank W5: Kette aus grossem Brocken (REQ-GJ-91)', () => {
  it('Drei Leitfragen erzeugen verknuepfte Kette: 3 small-Schritte, Kriterium nur am Anker', () => {
    const ctx = withBigTask(freshState(T_TODAY));
    const outcome = createChainFromBigTask(ctx.state, ctx.taskId, ANSWERS, T_TODAY + 100);
    expect(outcome.accepted).toBe(true);
    expect(outcome.stepIds).toHaveLength(3);
    const steps = outcome.state.tasks.filter((t) => outcome.stepIds.includes(t.id));
    expect(steps.every((t) => t.weight === 'small')).toBe(true);
    expect(steps.every((t) => t.status === 'focus')).toBe(true);
    expect(steps.map((t) => t.chainLink?.position)).toEqual([2, 1, 0]); // Vorne-insertiert, Positionen unveraenderlich
    expect(new Set(steps.map((t) => t.chainLink?.chainId))).toEqual(new Set([outcome.chainId]));
    const anchor = outcome.state.tasks.find((t) => t.id === ctx.taskId)!;
    expect(anchor.chainAnchor?.chainId).toBe(outcome.chainId);
    expect(anchor.chainAnchor?.doneCriterion).toBe(ANSWERS.doneCriterion);
    expect(anchor.chainAnchor?.bonusPaid).toBe(false);
    // Fertig-Kriterium ist KEINE eigene Aufgabe im Heute-Tab.
    expect(outcome.state.tasks.some((t) => t.title === ANSWERS.doneCriterion)).toBe(false);
  });

  it('Anker-Sperre: direkter Abhak des Brocken-Ankers ist friedlicher No-Op, solange Schritte offen sind', () => {
    const ctx = withBigTask(freshState(T_TODAY));
    const chained = createChainFromBigTask(ctx.state, ctx.taskId, ANSWERS, T_TODAY + 100);
    const attempted = completeTask(chained.state, ctx.taskId, T_TODAY + 200);
    expect(attempted.parts).toBe(0);
    expect(attempted.xp).toBe(0);
    expect(attempted.state).toBe(chained.state);
    const anchor = attempted.state.tasks.find((t) => t.id === ctx.taskId)!;
    expect(anchor.status).not.toBe('done');
  });

  it('Freundliche Ablehnungen: falsches Gewicht, Doppel-Zerlegung, leere Felder — null Diff', () => {
    let state = freshState(T_TODAY);
    const smallState = createTask(
      state,
      { title: 'Muell rausbringen', category: 'Alltag', weight: 'small', checklist: [], routine: false },
      T_TODAY,
    );
    const smallId = smallState.tasks[smallState.tasks.length - 1]!.id;
    state = smallState;
    const wrongWeight = createChainFromBigTask(state, smallId, ANSWERS, T_TODAY + 1);
    expect(wrongWeight.accepted).toBe(false);
    expect(wrongWeight.refusal?.kind).toBe('wrongWeight');
    expect(wrongWeight.state).toBe(state);
    const ctx = withBigTask(state);
    const chained = createChainFromBigTask(ctx.state, ctx.taskId, ANSWERS, T_TODAY + 2);
    expect(chained.accepted).toBe(true);
    const doubled = createChainFromBigTask(chained.state, ctx.taskId, ANSWERS, T_TODAY + 3);
    expect(doubled.accepted).toBe(false);
    expect(doubled.refusal?.kind).toBe('alreadyChained');
    expect(doubled.state).toBe(chained.state);
    // Leere Felder an einem NOCH NICHT verketteten grossen Brocken pruefen
    // (Quell-Pruefungen haben Vorrang vor Antwort-Pruefungen — beide freundlich).
    const secondCtx = withBigTask(chained.state, 'Zweiter grosser Brocken');
    const blank = createChainFromBigTask(
      secondCtx.state,
      secondCtx.taskId,
      { doneCriterion: '   ', firstStepTitle: 'x', nextStepTitles: [] },
      T_TODAY + 4,
    );
    expect(blank.accepted).toBe(false);
    expect(blank.refusal?.kind).toBe('emptyField');
    expect(blank.state).toBe(secondCtx.state);
  });

  it('Kappengrenze: Ergaenzen bis maxStepsPerChain ok, darueber freundlich abgelehnt (null Diff)', () => {
    const ctx = withBigTask(freshState(T_TODAY));
    let state = createChainFromBigTask(ctx.state, ctx.taskId, ANSWERS, T_TODAY + 100).state;
    const chainId = state.tasks.find((t) => t.chainAnchor !== null && t.chainAnchor !== undefined)!.chainAnchor!.chainId;
    while (chainProgressOf(state, chainId).total < bdParams.maxStepsPerChain) {
      const added = addChainStep(state, chainId, `Zusatzaufgabe ${chainProgressOf(state, chainId).total + 1}`, T_TODAY + 200);
      expect(added.accepted).toBe(true);
      state = added.state;
    }
    expect(chainProgressOf(state, chainId).total).toBe(bdParams.maxStepsPerChain);
    const overflow = addChainStep(state, chainId, 'Eine zu viel', T_TODAY + 300);
    expect(overflow.accepted).toBe(false);
    expect(overflow.refusal?.kind).toBe('chainFull');
    expect(overflow.state).toBe(state);
  });
});

describe('Progressive Sichtbarkeit W6 (REQ-GJ-92)', () => {
  it('5-Schritt-Kette: exakt 3 sichtbar, Nachruecken nach Abhaken, ruhende nie sichtbar', () => {
    const ctx = withBigTask(freshState(T_TODAY));
    const chained = createChainFromBigTask(ctx.state, ctx.taskId, ANSWERS, T_TODAY + 100);
    let state = chained.state;
    const chainId = chained.chainId!;
    const extra = addChainStep(addChainStep(state, chainId, 'Vierte Etappe', T_TODAY + 110).state, chainId, 'Fuenfte Etappe', T_TODAY + 120);
    state = extra.state;
    expect(extra.accepted).toBe(true);
    let groups = selectVisibleChainGroups(state);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.visible).toHaveLength(bdParams.maxVisibleChainSteps);
    expect(groups[0]?.restingCount).toBe(2);
    expect(groups[0]?.total).toBe(5);
    // Persistente Marken stimmen mit der Ableitung ueberein.
    const restingMarks = state.tasks.filter((t) => t.chainLink?.chainId === chainId && t.chainLink.resting);
    expect(restingMarks).toHaveLength(2);
    // Erster Abhaken: viertes Glied rueckt nach — weiterhin exakt 3 sichtbar.
    const firstVisible = groups[0]!.visible[0]!;
    state = tickStep(state, firstVisible.id, T_TODAY + 200);
    groups = selectVisibleChainGroups(state);
    expect(groups[0]?.visible).toHaveLength(bdParams.maxVisibleChainSteps);
    expect(groups[0]?.restingCount).toBe(1);
    expect(groups[0]?.done).toBe(1);
    expect(groups[0]?.visible.some((t) => t.id === firstVisible.id)).toBe(false);
  });
});

describe('Ketten-Abschluss W6: Volllohn + Bonus EXAKT 1x (REQ-GJ-92)', () => {
  it('Volle Kette schliesst Anker automatisch: Lohn === previewTaskRewards, Bonus +5 Staub +1 Material, kein Doppelpfad', () => {
    const ctx = withBigTask(freshState(T_TODAY));
    const chained = createChainFromBigTask(ctx.state, ctx.taskId, ANSWERS, T_TODAY + 100);
    let state = chained.state;
    const chainId = chained.chainId!;
    const stepIds = chained.stepIds;
    for (let i = 0; i < stepIds.length - 1; i += 1) {
      state = tickStep(state, stepIds[i]!, T_TODAY + 200 + i * 100);
      const progress = chainProgressOf(state, chainId);
      expect(progress.done).toBe(i + 1);
    }
    // Erwartung AM ABSCHLUSSMOMENT: der letzte Schritt kann den Rang heben,
    // deshalb bildet die Vorschau auf dem Zustand NACH dem Schritt (demsel-
    // ben Stand, an dem der Anker innen schliesst) — Identitaet der Formel.
    const lastBooking = completeTask(state, stepIds[stepIds.length - 1]!, T_TODAY + 500);
    const mid = lastBooking.state;
    const anchorMid = mid.tasks.find((t) => t.id === ctx.taskId)!;
    const expected = previewTaskRewards(mid, anchorMid);
    const followed = applyChainProgressAfterStep(mid, stepIds[stepIds.length - 1]!, T_TODAY + 500);
    state = followed.state;
    const before = mid;
    const anchor = state.tasks.find((t) => t.id === ctx.taskId)!;
    expect(anchor.status).toBe('done');
    expect(anchor.chainAnchor?.bonusPaid).toBe(true);
    // Volllohn identisch der Vorschau (Rang-Faktor eingerechnet).
    expect(state.resources.parts).toBe(before.resources.parts + expected.parts);
    expect(state.resources.cells).toBe(before.resources.cells + expected.cells);
    const progressed = applyXpProgress(before, expected.xp);
    expect(state.rank).toBe(progressed.rank);
    expect(state.xp).toBe(progressed.xp);
    // Ketten-Bonus: +5 Sternenstaub, +1 Material aus dem Etappen-Pool.
    expect(state.resources.stardust).toBe(before.resources.stardust + bdParams.chainBonusStardust);
    const roll = hashInt(`${before.lastSeenMs}:kettenbonus:${chainId}`);
    const expectedMaterial = ggParams.stageCrateMaterialPool[roll % ggParams.stageCrateMaterialPool.length];
    expect(state.inventory[expectedMaterial]).toBe(before.inventory[expectedMaterial] + bdParams.chainBonusMaterialCount);
    // Idempotenz: erneuter Aufruf (auch nach Reload) zahlt NICHT erneut.
    const replay = maybeCompleteChain(state, chainId, T_TODAY + 600);
    expect(replay.completed).toBe(false);
    expect(replay.state).toBe(state);
    const revived = parseVentureSave(serializeVentureState(state))!;
    const replayRevived = maybeCompleteChain(revived, chainId, T_TODAY + 700);
    expect(replayRevived.completed).toBe(false);
    expect(replayRevived.state.resources.stardust).toBe(revived.resources.stardust);
    expect(replayRevived.state.resources.parts).toBe(revived.resources.parts);
  });

  it('Partielle Kette zahlt 0; Zyklus-Rhythmus bleibt unangetastet (Schritte zaehlen als echte Abschluesse)', () => {
    const ctx = withBigTask(freshState(T_TODAY));
    const chained = createChainFromBigTask(ctx.state, ctx.taskId, ANSWERS, T_TODAY + 100);
    let state = chained.state;
    const chainId = chained.chainId!;
    const partial = maybeCompleteChain(state, chainId, T_TODAY + 200);
    expect(partial.completed).toBe(false);
    expect(partial.bonusStardust).toBe(0);
    expect(partial.state).toBe(state);
    // Zwei Schritte abhaken: Zyklus-Zaehler waechst mit JEDEM echten Abschluss.
    state = tickStep(state, chained.stepIds[0]!, T_TODAY + 300);
    expect(state.taskCellCycleCount).toBe(1);
    state = tickStep(state, chained.stepIds[1]!, T_TODAY + 400);
    expect(state.taskCellCycleCount).toBe(2);
  });

  it('Funken-Kette: Bonus landet am Funken EXAKT 1x, Funke bleibt aktiv, Revision erlaubt', () => {
    let state = freshState(T_TODAY);
    const parked = captureSpark(state, 'Archiv digitalisieren', T_TODAY, -1);
    state = parked.state;
    const sparkId = state.sparks[0]!.id;
    const chained = createChainFromSpark(state, sparkId, ANSWERS, T_TODAY + 100);
    expect(chained.accepted).toBe(true);
    state = chained.state;
    expect(state.sparks[0]?.chainId).toBe(chained.chainId);
    expect(state.sparks[0]?.status).toBe('aktiv');
    for (const stepId of chained.stepIds) {
      state = tickStep(state, stepId, T_TODAY + 200);
    }
    const spark = state.sparks.find((s) => s.id === sparkId)!;
    expect(spark.chainBonusPaid).toBe(true);
    expect(spark.chainCompletedAtMs).toBe(T_TODAY + 200);
    expect(spark.status).toBe('aktiv'); // bewusstes Verabschieden bleibt dem Nutzer ueberlassen
    expect(state.resources.stardust).toBe(chained.state.resources.stardust + bdParams.chainBonusStardust);
    const replay = maybeCompleteChain(state, chained.chainId!, T_TODAY + 300);
    expect(replay.completed).toBe(false);
    expect(replay.state).toBe(state);
  });

  it('Roundtrip: Kettenglieder und Anker ueberleben Serialize/Load symmetrisch', () => {
    const ctx = withBigTask(freshState(T_TODAY));
    const chained = createChainFromBigTask(ctx.state, ctx.taskId, ANSWERS, T_TODAY + 100);
    const raw = serializeVentureState(chained.state);
    const revived = parseVentureSave(raw)!;
    const anchor = revived.tasks.find((t) => t.id === ctx.taskId)!;
    expect(anchor.chainAnchor).toEqual({ chainId: chained.chainId, doneCriterion: ANSWERS.doneCriterion, bonusPaid: false });
    const step: TaskItem | undefined = revived.tasks.find((t) => chained.stepIds.includes(t.id));
    expect(step?.chainLink).toBeDefined();
    expect(serializeVentureState(revived)).toBe(raw);
  });
});
