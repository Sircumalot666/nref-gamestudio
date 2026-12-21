// grandGoal — Leitstern-Domaene (Phase 4B, W1/W2): reine Funktionen ueber
// den Zustand; jede Rueckgabe ist ein neuer State (NREF: straffrei, kein
// Verlust-Pfad). Genau EIN aktives Grossziel (WIP-Limit), 4-6 frei benann-
// bare Etappen, optionales Zieldatum REIN INFORMATIV (nie sanktioniert).
// Etappen-Abschluss ist ein bewusster 1-Klick und wirft ATOMAR die Etap-
// pen-Kiste: auf die Rampe, wenn frei, sonst FIFO ins Wartezimmer (mini-
// male Kisten-Queue der W2-Domain, Pad-Invariante unangetastet). Die
// Buchung erfolgt ERST beim Oeffnen (Klartext-Werte aus grandGoal.*) und
// ist per stage.crateBooked EXAKT-einmal-reloaded-fest. Sind ALLE Etappen
// fertig, schliesst der Leitstern in derselben Transaktion ab: Abschluss-
// Bonus, Banner-Key (via events.transitionEventKeys) und append-only
// Chronik-Eintrag. Pausieren friert ein, Wiederaufnahme setzt bitidentisch
// fort. Materialwahl deterministisch aus Save-Seed + Journal-Zaehler
// (hashInt, null neuer Zufallskanal). Phase 4A (Staffel B, additiv): die
// kostenlose Wochen-Versorgungskapsel reist als Sentinel-Halt (SUPPLY_
// CRATE_STAGE_ID) durch DIESELBE Rampe/FIFO/Oeffnungs-Zeremonie — eigener
// Buchungszweig mit den Kadenz-Inhalten, kein zweiter Kisten-Kanal.
// // @req REQ-GJ-87, REQ-GJ-88, REQ-GJ-86

import {
  cadence as cdParams,
  grandGoal as ggParams,
} from '../../config/jamParameters.ts';
import type {
  GrandGoal,
  GrandGoalChronicleEntry,
  GrandGoalStage,
  GoalCrateHold,
  MaterialId,
  VentureState,
} from '../ventureTypes.ts';
import { applyXpProgress } from './tasks.ts';
import { hashInt } from './hash.ts';

/** Laufende Id-Fabrik (session-lokal, Prefix macht sie eindeutig genug). */
let idSeq = 0;
function freshId(prefix: string, nowMs: number): string {
  idSeq += 1;
  return `${prefix}-${nowMs.toString(36)}-${idSeq.toString(36)}`;
}

/** Freundliche, typisierte Ablehnung — Klartext als Daten, kein UI-Code. */
export type GrandGoalRefusal =
  | { kind: 'emptyTitle'; text: string } // @req REQ-GJ-87
  | { kind: 'stagesTooFew'; count: number; minimum: number; text: string } // @req REQ-GJ-87
  | { kind: 'stagesTooMany'; count: number; maximum: number; text: string } // @req REQ-GJ-87
  | { kind: 'activeExists'; activeTitle: string; text: string } // @req REQ-GJ-87
  | { kind: 'unknownGoal'; text: string } // @req REQ-GJ-87
  | { kind: 'notPaused'; text: string } // @req REQ-GJ-87
  | { kind: 'anotherActive'; text: string } // @req REQ-GJ-87
  | { kind: 'unknownTask'; text: string } // @req REQ-GJ-87
  | { kind: 'assignmentNeedsPair'; text: string } // @req REQ-GJ-87
  | { kind: 'noActiveGoal'; text: string } // @req REQ-GJ-87
  | { kind: 'unknownStage'; text: string } // @req REQ-GJ-87
  | { kind: 'stageAlreadyDone'; text: string } // @req REQ-GJ-88
  | { kind: 'goalNotActive'; text: string }; // @req REQ-GJ-87

/** Ergebnis des Anlege-Versuchs (Ablehnung aendert den Zustand NICHT). */
export interface GrandGoalCreateOutcome {
  state: VentureState;
  accepted: boolean;
  goalId: string | null;
  refusal: GrandGoalRefusal | null;
}

/** Ergebnis von Pause/Resume (freundliche Ablehnung ohne Diff). */
export interface GoalTransitionOutcome {
  state: VentureState;
  changed: boolean;
  refusal: GrandGoalRefusal | null;
}

/** Ergebnis der Aufgaben-Zuordnung (Loeschen der Zuordnung immer erlaubt). */
export interface AssignmentOutcome {
  state: VentureState;
  assigned: boolean;
  refusal: GrandGoalRefusal | null;
}

/** Ergebnis des Etappen-Abschlusses (ATOMAR inkl. Kisten-Route). */
export interface StageCompletionOutcome {
  state: VentureState;
  completed: boolean;
  refusal: GrandGoalRefusal | null;
  /** Kisten-Route dieser Etappe (null bei Ablehnung). */
  crate: { placedOnPad: boolean; enqueued: boolean } | null;
  /** true, wenn in DIESEM Aufruf der Leitstern vollendet wurde. */
  finalized: boolean;
}

/** Ergebnis der Kisten-OEffnung (Doppel-OEffnen = No-Op). */
export interface GoalCrateOutcome {
  state: VentureState;
  opened: boolean;
  booked: { parts: number; stardust: number; materials: Partial<Record<MaterialId, number>> } | null;
}

/** Ergebnis der stillen Ramplenachrueck-Pruefung (idempotent). */
export interface ReleaseOutcome {
  state: VentureState;
  released: boolean;
}

/** Aktiver Leitstern oder null (WIP-Limit macht die Suche eindeutig). */
export function selectActiveGrandGoal(state: VentureState): GrandGoal | null {
  return state.grandGoals.find((g) => g.status === 'active') ?? null; // @req REQ-GJ-87
}

/** TopBar-Chip-Daten (ganzzahlig): abgeschlossene von Gesamt-Etappen. */
export function selectGrandGoalChip(
  state: VentureState,
): { done: number; total: number; title: string } | null {
  const goal = selectActiveGrandGoal(state); // @req REQ-GJ-87
  if (goal === null) return null;
  const done = goal.stages.filter((s) => s.done).length;
  return { done, total: goal.stages.length, title: goal.title }; // @req REQ-GJ-87
}

/**
 * Legt einen Leitstern an: Titel, 4-6 Etappen (gegen stagesMin/stagesMax
 * validiert, freundliche Ablehnung ausserhalb), optionales Zieldatum rein
 * informativ. Existiert bereits ein aktiver Leitstern, wird freundlich
 * abgelehnt — der BEWUSSTE Wechsel komponiert sich oben aus pause + create
 * (kein stiller Ruck, keine Strafe). // @req REQ-GJ-87
 */
export function createGrandGoal(
  state: VentureState,
  input: { title: string; stageTitles: string[]; targetDateMs: number | null },
  nowMs: number,
): GrandGoalCreateOutcome {
  const title = input.title.trim(); // @req REQ-GJ-87
  if (title === '') {
    return {
      state,
      accepted: false,
      goalId: null,
      refusal: { kind: 'emptyTitle', text: 'Der Leitstern braucht noch einen Namen.' }, // @req REQ-GJ-87
    };
  }
  const stageTitles = input.stageTitles
    .map((s) => s.trim())
    .filter((s) => s !== ''); // @req REQ-GJ-87
  if (stageTitles.length < ggParams.stagesMin) {
    return {
      state,
      accepted: false,
      goalId: null,
      refusal: {
        kind: 'stagesTooFew',
        count: stageTitles.length,
        minimum: ggParams.stagesMin,
        text: `Ein Leitstern trägt mindestens ${ggParams.stagesMin} Etappen — bisher ${stageTitles.length}. Du kannst auch erst morgen weiterbauen.`,
      }, // @req REQ-GJ-87
    };
  }
  if (stageTitles.length > ggParams.stagesMax) {
    return {
      state,
      accepted: false,
      goalId: null,
      refusal: {
        kind: 'stagesTooMany',
        count: stageTitles.length,
        maximum: ggParams.stagesMax,
        text: `Mehr als ${ggParams.stagesMax} Etappen passen nicht auf einen Leitstern (${stageTitles.length} genannt). Vielleicht sind es mehrere Sterne.`,
      }, // @req REQ-GJ-87
    };
  }
  const active = selectActiveGrandGoal(state); // @req REQ-GJ-87
  if (active !== null) {
    return {
      state,
      accepted: false,
      goalId: null,
      refusal: {
        kind: 'activeExists',
        activeTitle: active.title,
        text: `"${active.title}" leuchtet gerade. Lege ihn zuerst in den Hangar, dann startet dieser hier — nichts geht verloren.`,
      }, // @req REQ-GJ-87
    };
  }
  const stages: GrandGoalStage[] = stageTitles.map((stageTitle) => ({
    id: freshId('stage', nowMs), // @req REQ-GJ-87
    title: stageTitle, // @req REQ-GJ-87
    done: false, // @req REQ-GJ-88
    doneAtMs: null, // @req REQ-GJ-88
    crateClaimed: false, // @req REQ-GJ-88
    crateBooked: false, // @req REQ-GJ-88
  }));
  const goal: GrandGoal = {
    id: freshId('goal', nowMs), // @req REQ-GJ-87
    title, // @req REQ-GJ-87
    stages, // @req REQ-GJ-87
    status: 'active', // @req REQ-GJ-87
    targetDateMs: input.targetDateMs, // @req REQ-GJ-87 — rein informativ
    createdAtMs: nowMs, // @req REQ-GJ-87
    completedAtMs: null, // @req REQ-GJ-88
  };
  return {
    state: {
      ...state,
      grandGoals: [...state.grandGoals, goal], // @req REQ-GJ-87
      activeGrandGoalId: goal.id, // @req REQ-GJ-87
    },
    accepted: true,
    goalId: goal.id,
    refusal: null,
  };
}

/** Legt den aktiven Leitstern in den Hangar: Fortschritt eingefroren,
 * abgeschlossene Etappen bleiben abgeschlossen, kein Verlust-Codepfad. */
export function pauseGrandGoal(state: VentureState, goalId: string): GoalTransitionOutcome {
  const goal = state.grandGoals.find((g) => g.id === goalId) ?? null; // @req REQ-GJ-87
  if (goal === null || goal.status !== 'active') {
    return {
      state,
      changed: false,
      refusal: { kind: 'notPaused', text: 'Dieser Leitstern steckt gerade nicht im aktiven Slot.' }, // @req REQ-GJ-87
    };
  }
  const grandGoals = state.grandGoals.map((g) =>
    g.id === goalId ? { ...g, status: 'hangar' as const } : g, // @req REQ-GJ-87
  );
  return {
    state: { ...state, grandGoals, activeGrandGoalId: null }, // @req REQ-GJ-87
    changed: true,
    refusal: null,
  };
}

/** Holt einen Leitstern aus dem Hangar zurueck — unveraendert fortgesetzt
 * (bitidentische Etappen); nur möglich, wenn der aktive Slot frei ist. */
export function resumeGrandGoal(state: VentureState, goalId: string): GoalTransitionOutcome {
  const goal = state.grandGoals.find((g) => g.id === goalId) ?? null; // @req REQ-GJ-87
  if (goal === null) {
    return { state, changed: false, refusal: { kind: 'unknownGoal', text: 'Diesen Leitstern gibt es nicht (mehr).' } };
  }
  if (goal.status !== 'hangar') {
    return {
      state,
      changed: false,
      refusal: { kind: 'notPaused', text: 'Dieser Leitstern wartet nicht im Hangar.' }, // @req REQ-GJ-87
    };
  }
  if (selectActiveGrandGoal(state) !== null) {
    return {
      state,
      changed: false,
      refusal: {
        kind: 'anotherActive',
        text: 'Es leuchtet schon ein anderer Leitstern. Lege ihn zuerst in den Hangar.',
      }, // @req REQ-GJ-87
    };
  }
  const grandGoals = state.grandGoals.map((g) =>
    g.id === goalId ? { ...g, status: 'active' as const } : g, // @req REQ-GJ-87
  );
  return {
    state: { ...state, grandGoals, activeGrandGoalId: goalId }, // @req REQ-GJ-87
    changed: true,
    refusal: null,
  };
}

/**
 * Ordnet eine Aufgabe dem aktiven Leitstern UND genau einer seiner OFFENEN
 * Etappen zu (Paar-Zuordnung); Löschen der Zuordnung (beide null) ist
 * jederzeit erlaubt. Zuordnung ohne aktiven Leitstern unmoeglich.
 * // @req REQ-GJ-87
 */
export function assignTaskToStage(
  state: VentureState,
  taskId: string,
  goalId: string | null,
  stageId: string | null,
): AssignmentOutcome {
  const taskIdx = state.tasks.findIndex((t) => t.id === taskId); // @req REQ-GJ-87
  if (taskIdx < 0) {
    return { state, assigned: false, refusal: { kind: 'unknownTask', text: 'Diese Aufgabe existiert nicht (mehr).' } };
  }
  if (goalId === null && stageId === null) {
    // Bewusstes Entkoppeln — jederzeit, ohne Vorbehalt. // @req REQ-GJ-87
    const tasks = [...state.tasks];
    tasks[taskIdx] = { ...state.tasks[taskIdx], grandGoalId: null, stageId: null };
    return { state: { ...state, tasks }, assigned: true, refusal: null };
  }
  if (goalId === null || stageId === null) {
    return {
      state,
      assigned: false,
      refusal: { kind: 'assignmentNeedsPair', text: 'Zuordnung braucht Leitstern UND Etappe gemeinsam.' }, // @req REQ-GJ-87
    };
  }
  const active = selectActiveGrandGoal(state); // @req REQ-GJ-87
  if (active === null || active.id !== goalId) {
    return {
      state,
      assigned: false,
      refusal: { kind: 'noActiveGoal', text: 'Ohne aktiven Leitstern gibt es keine Etappen-Zuordnung.' }, // @req REQ-GJ-87
    };
  }
  const stage = active.stages.find((s) => s.id === stageId) ?? null; // @req REQ-GJ-87
  if (stage === null) {
    return { state, assigned: false, refusal: { kind: 'unknownStage', text: 'Diese Etappe gehört nicht zum aktiven Leitstern.' } };
  }
  if (stage.done) {
    return {
      state,
      assigned: false,
      refusal: { kind: 'stageAlreadyDone', text: 'Diese Etappe ist schon abgeschlossen — neue Aufgaben gehören auf eine offene.' }, // @req REQ-GJ-87
    };
  }
  const tasks = [...state.tasks]; // @req REQ-GJ-87
  tasks[taskIdx] = { ...state.tasks[taskIdx], grandGoalId: goalId, stageId }; // @req REQ-GJ-87
  return { state: { ...state, tasks }, assigned: true, refusal: null };
}

/** Ist das Kisten-Pad frei (keine Expeditions-Kiste, keine Etappen-Kiste)?
 * Die Pad-Invariante (exakt EINE Kiste) bleibt unangetastet. */
export function isGoalCratePadFree(state: VentureState): boolean {
  return state.goalCrateOnPad === null && state.expedition.status !== 'crateReady'; // @req REQ-GJ-88
}

/** Rueckt die NAECHSTE wartende Etappen-Kiste still auf das freie Pad
 * (FIFO, idempotent — im Tick und nach jeder Oeffnung angerufen). */
export function releaseNextGoalCrate(state: VentureState, nowMs: number): ReleaseOutcome {
  if (!isGoalCratePadFree(state) || state.goalCrates.length === 0) {
    return { state, released: false }; // @req REQ-GJ-88
  }
  const [head, ...rest] = state.goalCrates; // @req REQ-GJ-88
  const hold: GoalCrateHold = { ...head, queuedAtMs: head.queuedAtMs }; // @req REQ-GJ-88
  return {
    state: { ...state, goalCrates: rest, goalCrateOnPad: { ...hold, queuedAtMs: hold.queuedAtMs || nowMs } },
    released: true, // @req REQ-GJ-88
  };
}

/** Deterministische Materialwahl aus dem Etappen-Pool: gleicher Save-Seed
 * + gleiche Journal-Seq => gleiche Wahl (null neuer Zufallskanal). */
function pickPoolMaterial(state: VentureState): MaterialId {
  const pool = ggParams.stageCrateMaterialPool; // @req REQ-GJ-88
  const roll = hashInt(`${state.lastSeenMs}:${state.goalCrateSeq}:etappe`); // @req REQ-GJ-88
  return pool[roll % pool.length]; // @req REQ-GJ-88
}

/**
 * Ursprungs-Schluessel der kostenlosen Wochen-Versorgungskapsel (Phase 4A,
 * Staffel B): die Kapsel-Kiste reist als GoalCrateHold mit diesem Etappen-
 * Sentinel durch die BESTEHENDE Rampe/FIFO-Queue — kein zweiter Kisten-
 * kanal, Pad-Invariante unangetastet (Integrations-Anker 4). // @req REQ-GJ-86
 */
export const SUPPLY_CRATE_STAGE_ID = 'versorgung'; // @req REQ-GJ-86

/** Routing-Ergebnis der Kapsel-Kiste (Rampe sofort oder FIFO-Wartezimmer). */
export interface SupplyCrateRoute {
  placedOnPad: boolean; // @req REQ-GJ-86
  enqueued: boolean; // @req REQ-GJ-86
}

/**
 * Reiht die kostenlose Versorgungskapsel in die BESTEHENDE Kisten-Domain
 * ein: freies Pad => sofort auf die Rampe, sonst FIFO hinter die warten-
 den Etappen-Kisten (identische Route wie completeStage). Die Buchung des
 Inhalts erfolgt ERST beim Oeffnen (openGoalCrate, Versorgungszweig) —
 GENAU 1x je KW garantiert der capsuleWeeks-Ledger des Aufrufers.
 // @req REQ-GJ-86
 */
export function enqueueSupplyCrate(
  state: VentureState,
  nowMs: number,
): { state: VentureState; routed: SupplyCrateRoute } {
  const hold: GoalCrateHold = {
    goalId: '',
    stageId: SUPPLY_CRATE_STAGE_ID, // @req REQ-GJ-86
    queuedAtMs: nowMs, // @req REQ-GJ-86
  };
  if (isGoalCratePadFree(state)) {
    return {
      state: { ...state, goalCrateOnPad: hold }, // @req REQ-GJ-86
      routed: { placedOnPad: true, enqueued: false }, // @req REQ-GJ-86
    };
  }
  return {
    state: { ...state, goalCrates: [...state.goalCrates, hold] }, // @req REQ-GJ-86
    routed: { placedOnPad: false, enqueued: true }, // @req REQ-GJ-86
  };
}

/**
 * Schliesst eine Etappe BEWUSST ab (1-Klick, kein Auto-Abschluss, keine
 * Mindestaufgaben-Schwelle; offene Aufgaben bleiben unangetastet) und
 * routet ATOMAR die Etappen-Kiste: sofort aufs freie Pad, sonst FIFO in
 * das Wartezimmer. Ist es die LETZTE offene Etappe, vollendet dieselbe
 * Transaktion zusaetzlich den Leitstern: Abschluss-Bonus (completion-
 * Bonus), append-only Chronik-Eintrag; der Banner-Key `leitstern:{id}`
 * fliesst ueber transitionEventKeys in die bestehende FIFO-Bannerqueue.
 * Wiederholungsaufrufe sind No-Ops (stage.done-Guard). // @req REQ-GJ-88
 */
export function completeStage(
  state: VentureState,
  goalId: string,
  stageId: string,
  nowMs: number,
): StageCompletionOutcome {
  const goal = state.grandGoals.find((g) => g.id === goalId) ?? null; // @req REQ-GJ-88
  if (goal === null) {
    return {
      state,
      completed: false,
      refusal: { kind: 'unknownGoal', text: 'Diesen Leitstern gibt es nicht (mehr).' },
      crate: null,
      finalized: false,
    };
  }
  if (goal.status !== 'active') {
    return {
      state,
      completed: false,
      refusal: { kind: 'goalNotActive', text: 'Im Hangar ruht der Leitstern — hol ihn zurück, dann geht die Etappe weiter.' },
      crate: null,
      finalized: false, // @req REQ-GJ-88
    };
  }
  const stageIdx = goal.stages.findIndex((s) => s.id === stageId); // @req REQ-GJ-88
  if (stageIdx < 0) {
    return {
      state,
      completed: false,
      refusal: { kind: 'unknownStage', text: 'Diese Etappe gehört nicht zu diesem Leitstern.' },
      crate: null,
      finalized: false,
    };
  }
  const stage = goal.stages[stageIdx]; // @req REQ-GJ-88
  if (stage.done) {
    return {
      state,
      completed: false,
      refusal: { kind: 'stageAlreadyDone', text: 'Diese Etappe ist längst abgeschlossen — ihr Platz in der Chronik ist sicher.' },
      crate: null,
      finalized: false, // @req REQ-GJ-88
    };
  }
  // Etappe einfrieren (Chronik-Wahrheit) + Kisten-Intent setzen.
  const doneStage: GrandGoalStage = {
    ...stage,
    done: true, // @req REQ-GJ-88
    doneAtMs: nowMs, // @req REQ-GJ-88
    crateClaimed: true, // @req REQ-GJ-88
  };
  const stages = goal.stages.map((s, i) => (i === stageIdx ? doneStage : s)); // @req REQ-GJ-88
  let nextGoal: GrandGoal = { ...goal, stages }; // @req REQ-GJ-88

  // Kisten-Route: Pad frei => sofort hin; sonst FIFO-Wartezimmer.
  const placedOnPad = isGoalCratePadFree(state); // @req REQ-GJ-88
  const hold: GoalCrateHold = { goalId, stageId, queuedAtMs: nowMs }; // @req REQ-GJ-88
  let goalCrateOnPad = state.goalCrateOnPad; // @req REQ-GJ-88
  let goalCrates = state.goalCrates; // @req REQ-GJ-88
  if (placedOnPad) {
    goalCrateOnPad = hold; // @req REQ-GJ-88
  } else {
    goalCrates = [...state.goalCrates, hold]; // @req REQ-GJ-88
  }

  // ALLE Etappen fertig => Leitstern-Abschluss in EINER Transaktion:
  // Bonus + Chronik + Statuswechsel (Banner via Event-Extraktion).
  let finalized = false; // @req REQ-GJ-88
  let nextState: VentureState = {
    ...state,
    grandGoals: state.grandGoals.map((g) => (g.id === goalId ? nextGoal : g)), // @req REQ-GJ-88
    goalCrateOnPad, // @req REQ-GJ-88
    goalCrates, // @req REQ-GJ-88
  };
  if (stages.every((s) => s.done)) { // @req REQ-GJ-88
    finalized = true; // @req REQ-GJ-88
    const bonus = ggParams.completionBonus; // @req REQ-GJ-88
    const materials: Partial<Record<MaterialId, number>> = {}; // @req REQ-GJ-88
    for (let i = 0; i < bonus.materials; i += 1) { // @req REQ-GJ-88
      const materialId = pickPoolMaterial(nextState); // @req REQ-GJ-88
      materials[materialId] = (materials[materialId] ?? 0) + 1; // @req REQ-GJ-88
    }
    const inventory = { ...nextState.inventory }; // @req REQ-GJ-88
    for (const [materialId, amount] of Object.entries(materials)) { // @req REQ-GJ-88
      inventory[materialId as MaterialId] += amount; // @req REQ-GJ-88
    }
    const progressed = applyXpProgress(nextState, bonus.xp); // @req REQ-GJ-88
    const chronicleEntry: GrandGoalChronicleEntry = {
      goalId, // @req REQ-GJ-88
      title: goal.title, // @req REQ-GJ-88
      stageTitles: stages.map((s) => s.title), // @req REQ-GJ-88
      startedAtMs: goal.createdAtMs, // @req REQ-GJ-88
      completedAtMs: nowMs, // @req REQ-GJ-88
    };
    nextGoal = {
      ...nextGoal,
      status: 'completed', // @req REQ-GJ-88
      completedAtMs: nowMs, // @req REQ-GJ-88
    };
    nextState = {
      ...nextState,
      grandGoals: nextState.grandGoals.map((g) => (g.id === goalId ? nextGoal : g)), // @req REQ-GJ-88
      activeGrandGoalId: null, // @req REQ-GJ-88 — Slot frei für einen neuen Stern
      resources: {
        parts: nextState.resources.parts + bonus.parts, // @req REQ-GJ-88
        cells: nextState.resources.cells + bonus.cells, // @req REQ-GJ-88
        stardust: nextState.resources.stardust + bonus.stardust, // @req REQ-GJ-88
      },
      inventory, // @req REQ-GJ-88
      rank: progressed.rank, // @req REQ-GJ-88
      xp: progressed.xp, // @req REQ-GJ-88
      grandGoalChronicle: [...nextState.grandGoalChronicle, chronicleEntry], // @req REQ-GJ-88 — append-only
    };
  }
  return {
    state: nextState,
    completed: true,
    refusal: null,
    crate: { placedOnPad, enqueued: !placedOnPad }, // @req REQ-GJ-88
    finalized,
  };
}

/**
 * OEffnet die Etappen-Kiste ATOMAR und idempotent: feste, transparente
 * Werte aus grandGoal.stageCrate* (Bauteile, Sternenstaub, genau 1 Mate-
 * rial aus dem Klartext-Pool je 1/3), Buchung NUR hier (stage.crateBooked
 * als Exactly-once-Anker — auch ueber Reload), goalCrateSeq++ als Jour-
 * nal-Zaehler der deterministischen Wahl, Pad-Freigabe + stiller FIFO-
 * Nachruecker. // @req REQ-GJ-88
 */
export function openGoalCrate(state: VentureState, nowMs: number): GoalCrateOutcome {
  const hold = state.goalCrateOnPad; // @req REQ-GJ-88
  if (hold === null) return { state, opened: false, booked: null }; // @req REQ-GJ-88
  if (hold.stageId === SUPPLY_CRATE_STAGE_ID) {
    // Versorgungszweig (Phase 4A, Staffel B): feste, transparente Inhalte
    // aus dem Kadenz-Block (Bauteile/Zellen/Material), deterministische Ma-
    // terialwahl ueber DENSELben Journal-Zaehler, goalCrateSeq++ als Jour-
    // nal-Position, Pad-Freigabe + stiller FIFO-Nachrucker — identische Bu-
    // chungsstruktur, kein zweiter Kisten-Kanal. // @req REQ-GJ-86
    const materialId = pickPoolMaterial(state); // @req REQ-GJ-86
    const materials: Partial<Record<MaterialId, number>> = {
      [materialId]: cdParams.weeklyCapsule.capsuleMaterialCount, // @req REQ-GJ-86
    };
    const inventory = { ...state.inventory }; // @req REQ-GJ-86
    inventory[materialId] += cdParams.weeklyCapsule.capsuleMaterialCount; // @req REQ-GJ-86
    const freed: VentureState = {
      ...state,
      resources: {
        ...state.resources,
        parts: state.resources.parts + cdParams.weeklyCapsule.capsuleParts, // @req REQ-GJ-86
        cells: state.resources.cells + cdParams.weeklyCapsule.capsuleCells, // @req REQ-GJ-86
      },
      inventory, // @req REQ-GJ-86
      goalCrateOnPad: null, // @req REQ-GJ-86 — Pad frei
      goalCrateSeq: state.goalCrateSeq + 1, // @req REQ-GJ-86
    };
    const released = releaseNextGoalCrate(freed, nowMs); // @req REQ-GJ-86 — stiller FIFO-Nachrucker
    return {
      state: released.state, // @req REQ-GJ-86
      opened: true, // @req REQ-GJ-86
      booked: {
        parts: cdParams.weeklyCapsule.capsuleParts, // @req REQ-GJ-86
        stardust: 0, // @req REQ-GJ-86 — die Kapsel zahlt Zellen, keinen Staub
        materials, // @req REQ-GJ-86
      },
    };
  }
  const goal = state.grandGoals.find((g) => g.id === hold.goalId) ?? null; // @req REQ-GJ-88
  if (goal === null) return { state, opened: false, booked: null };
  const stage = goal.stages.find((s) => s.id === hold.stageId) ?? null; // @req REQ-GJ-88
  if (stage === null || !stage.crateClaimed || stage.crateBooked) {
    // Doppel-Oeffnen (auch nach Reload) ist ein friedlicher No-Op.
    return { state, opened: false, booked: null }; // @req REQ-GJ-88
  }
  const materialId = pickPoolMaterial(state); // @req REQ-GJ-88
  const materials: Partial<Record<MaterialId, number>> = { [materialId]: ggParams.stageCrateMaterialCount }; // @req REQ-GJ-88
  const inventory = { ...state.inventory }; // @req REQ-GJ-88
  inventory[materialId] += ggParams.stageCrateMaterialCount; // @req REQ-GJ-88
  const bookedStage: GrandGoalStage = { ...stage, crateBooked: true }; // @req REQ-GJ-88
  const bookedGoal: GrandGoal = {
    ...goal,
    stages: goal.stages.map((s) => (s.id === stage.id ? bookedStage : s)), // @req REQ-GJ-88
  };
  const freed: VentureState = {
    ...state,
    grandGoals: state.grandGoals.map((g) => (g.id === goal.id ? bookedGoal : g)), // @req REQ-GJ-88
    resources: {
      ...state.resources,
      parts: state.resources.parts + ggParams.stageCrateParts, // @req REQ-GJ-88
      stardust: state.resources.stardust + ggParams.stageCrateStardust, // @req REQ-GJ-88
    },
    inventory, // @req REQ-GJ-88
    goalCrateOnPad: null, // @req REQ-GJ-88 — Pad frei
    goalCrateSeq: state.goalCrateSeq + 1, // @req REQ-GJ-88
  };
  const released = releaseNextGoalCrate(freed, nowMs); // @req REQ-GJ-88 — stiller FIFO-Nachrucker
  return {
    state: released.state,
    opened: true,
    booked: {
      parts: ggParams.stageCrateParts, // @req REQ-GJ-88
      stardust: ggParams.stageCrateStardust, // @req REQ-GJ-88
      materials, // @req REQ-GJ-88
    },
  };
}
