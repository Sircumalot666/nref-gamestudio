// breakdown — Zerlege-Werkbank-Domaene (Phase 4B, W5/W6): reine Funktio-
// nen. Aus einem Grossen Brocken ODER einem Funken entstehen ueber die
// drei Leitfragen (Fertig-Kriterium, kleinster 5-Minuten-Handgriff, zwei
// Folgeschritte) VERKNUEPFTE Ketten aus 'small'-Aufgaben: Kette (chainId)
// mit unveraenderlichen Positionen, Anker = Ursprungsobjekt, Fertig-Krite-
// rium NUR am Anker (keine eigene Aufgabe). Ergaenzen bis maxStepsPerChain
// (freundliche Ablehnung darueber). Progressive Sichtbarkeit: max.
// maxVisibleChainSteps offene Schritte im Heute-Tab, Rest ruht verdeckt
// (chainResting) und rueckt nach jedem Abhaken nach; ruhende Schritte
// belasten die Tages-Stimmung nicht. Sind ALLE Schritte erledigt, schliesst
// der Anker AUTOMATISCH und zahlt den Brocken-Volllohn EXAKT einmal (identi-
// sche Oekonomie wie direktes Abhaken inkl. Rang-Faktor und Zyklus-Rhyth-
// mus — kein Doppelpfad) plus den einmaligen Ketten-Bonus (+Staub, +Mate-
// rial aus dem Etappen-Pool), guarded durch bonusPaid. // @req REQ-GJ-91, REQ-GJ-92

import { breakdown as bdParams, grandGoal as ggParams } from '../../config/jamParameters.ts';
import type {
  MaterialId,
  SparkEntry,
  TaskCategory,
  TaskItem,
  VentureState,
} from '../ventureTypes.ts';
import { completeTask, type TaskBooking } from './tasks.ts';
import { hashInt } from './hash.ts';

/** Laufende Id-Fabrik (session-lokal, Prefix trennt die Familien). */
let idSeq = 0;
function freshId(prefix: string, nowMs: number): string {
  idSeq += 1;
  return `${prefix}-${nowMs.toString(36)}-${idSeq.toString(36)}`;
}

/** Die drei Leitfragen-Antworten (strukturiert, UI mapped die Felder). */
export interface BreakdownAnswers {
  /** Leitfrage 1: Woran erkennst du, dass es fertig ist? (Anker-Kriterium) */
  doneCriterion: string; // @req REQ-GJ-91
  /** Leitfrage 2: Kleinster erster 5-Minuten-Handgriff. */
  firstStepTitle: string; // @req REQ-GJ-91
  /** Leitfrage 3: Die naechsten zwei Schritte danach (0..2 Eintraege). */
  nextStepTitles: string[]; // @req REQ-GJ-91
}

/** Freundliche, typisierte Ablehnung — Klartext als Daten. */
export type BreakdownRefusal =
  | { kind: 'emptyField'; text: string } // @req REQ-GJ-91
  | { kind: 'sourceMissing'; text: string } // @req REQ-GJ-91
  | { kind: 'alreadyChained'; text: string } // @req REQ-GJ-91
  | { kind: 'wrongWeight'; text: string } // @req REQ-GJ-91
  | { kind: 'tooManyNextSteps'; text: string } // @req REQ-GJ-91
  | { kind: 'chainFull'; count: number; maximum: number; text: string } // @req REQ-GJ-91
  | { kind: 'unknownChain'; text: string }; // @req REQ-GJ-91

/** Ergebnis der Ketten-Erstellung. */
export interface CreateChainOutcome {
  state: VentureState;
  accepted: boolean;
  chainId: string | null;
  stepIds: string[];
  refusal: BreakdownRefusal | null;
}

/** Ergebnis des Schritte-Ergaenzens (Kappengrenze freundlich). */
export interface AddStepOutcome {
  state: VentureState;
  accepted: boolean;
  stepId: string | null;
  refusal: BreakdownRefusal | null;
}

/** Ergebnis des Ketten-Abschluss-Checks (idempotent, exactly-once). */
export interface ChainCompletionOutcome {
  state: VentureState;
  completed: boolean;
  anchorClosed: boolean;
  bonusStardust: number;
  bonusMaterials: Partial<Record<MaterialId, number>>;
}

/** Ergebnis des Nachrueck-Sweeps (referenzstabil, wenn nichts aendert). */
export interface RefreshOutcome {
  state: VentureState;
  changed: boolean;
}

/** Alle Kettenschritte einer Kette (Insertion-Order der Tasks). */
export function chainStepsOf(state: VentureState, chainId: string): TaskItem[] {
  return state.tasks.filter((t) => t.chainLink !== null && t.chainLink !== undefined && t.chainLink.chainId === chainId); // @req REQ-GJ-91
}

/** Offene (noch nicht erledigte) Schritte einer Kette. */
export function openChainStepsOf(state: VentureState, chainId: string): TaskItem[] {
  return chainStepsOf(state, chainId).filter((t) => t.status !== 'done'); // @req REQ-GJ-92
}

/** Hat die Kette noch offene Schritte? (lokale Anker-Sperre in tasks.ts). */
export function chainHasOpenSteps(state: VentureState, chainId: string): boolean {
  return openChainStepsOf(state, chainId).length > 0; // @req REQ-GJ-91
}

/** Ketten-Fortschritt ganzzahlig: total, done, resting (dezente Anzeige). */
export function chainProgressOf(
  state: VentureState,
  chainId: string,
): { total: number; done: number; resting: number } {
  const steps = chainStepsOf(state, chainId); // @req REQ-GJ-92
  const done = steps.filter((t) => t.status === 'done').length; // @req REQ-GJ-92
  const resting = steps.filter(
    (t) => t.status !== 'done' && t.chainLink !== null && t.chainLink !== undefined && t.chainLink.resting,
  ).length; // @req REQ-GJ-92
  return { total: steps.length, done, resting }; // @req REQ-GJ-92
}

export interface ChainGroupView {
  chainId: string; // @req REQ-GJ-92
  visible: TaskItem[]; // exakt bis maxVisibleChainSteps offene Schritte // @req REQ-GJ-92
  restingCount: number; // dezente Zahl „N ruhen“ // @req REQ-GJ-92
  total: number; // @req REQ-GJ-92
  done: number; // @req REQ-GJ-92
}

/**
 * Gruppenansicht der offenen Ketten fuer den Heute-Tab: je Kette exakt die
 * ersten maxVisibleChainSteps OFFENEN Schritte (nach Position), der Rest
 * zaehlt als ruhend; ruhende erscheinen NIE sichtbar. Reine Ableitung —
 * die PERSISTENTE resting-Marke pflegt refreshChainResting.
 * // @req REQ-GJ-92
 */
export function selectVisibleChainGroups(state: VentureState): ChainGroupView[] {
  const groups: ChainGroupView[] = []; // @req REQ-GJ-92
  const seen = new Set<string>(); // @req REQ-GJ-92
  for (const task of state.tasks) { // @req REQ-GJ-92
    const link = task.chainLink; // @req REQ-GJ-92
    if (link === null || link === undefined || seen.has(link.chainId)) continue; // @req REQ-GJ-92
    seen.add(link.chainId); // @req REQ-GJ-92
    const open = openChainStepsOf(state, link.chainId).sort(
      (a, b) => (a.chainLink?.position ?? 0) - (b.chainLink?.position ?? 0),
    ); // @req REQ-GJ-92
    const visible = open.slice(0, bdParams.maxVisibleChainSteps); // @req REQ-GJ-92
    const progress = chainProgressOf(state, link.chainId); // @req REQ-GJ-92
    groups.push({
      chainId: link.chainId, // @req REQ-GJ-92
      visible, // @req REQ-GJ-92
      restingCount: open.length - visible.length, // @req REQ-GJ-92
      total: progress.total, // @req REQ-GJ-92
      done: progress.done, // @req REQ-GJ-92
    });
  }
  return groups; // @req REQ-GJ-92
}

/**
 * Pflegt die PERSISTENTE resting-Marke je Kettenschritt neu (Nachruecken
 * nach jedem Abhaken): die ersten maxVisibleChainSteps offenen Schritte
 * je Kette wachen, die übrigen ruhen; erledigte Schritte ruhen nie.
 * Referenzstabil, wenn nichts aendert (billige Tick-Aufrufe).
 * // @req REQ-GJ-92
 */
export function refreshChainResting(state: VentureState): RefreshOutcome {
  const chainIds = new Set<string>(); // @req REQ-GJ-92
  for (const task of state.tasks) { // @req REQ-GJ-92
    if (task.chainLink !== null && task.chainLink !== undefined) chainIds.add(task.chainLink.chainId); // @req REQ-GJ-92
  }
  if (chainIds.size === 0) return { state, changed: false }; // @req REQ-GJ-92
  const desiredResting = new Map<string, boolean>(); // @req REQ-GJ-92
  for (const chainId of chainIds) { // @req REQ-GJ-92
    const open = openChainStepsOf(state, chainId).sort(
      (a, b) => (a.chainLink?.position ?? 0) - (b.chainLink?.position ?? 0),
    ); // @req REQ-GJ-92
    open.forEach((task, wakeIndex) => { // @req REQ-GJ-92
      desiredResting.set(task.id, wakeIndex >= bdParams.maxVisibleChainSteps); // @req REQ-GJ-92
    });
  }
  let changed = false; // @req REQ-GJ-92
  const tasks = state.tasks.map((task) => { // @req REQ-GJ-92
    const link = task.chainLink; // @req REQ-GJ-92
    if (link === null || link === undefined) return task; // @req REQ-GJ-92
    const want = task.status === 'done' ? false : (desiredResting.get(task.id) ?? link.resting); // @req REQ-GJ-92
    if (want === link.resting) return task; // @req REQ-GJ-92
    changed = true; // @req REQ-GJ-92
    return { ...task, chainLink: { ...link, resting: want } }; // @req REQ-GJ-92
  });
  if (!changed) return { state, changed: false }; // @req REQ-GJ-92
  return { state: { ...state, tasks }, changed: true }; // @req REQ-GJ-92
}

/** Validiert die Leitfragen-Antworten (freundlich, null Diff bei Ablehnung). */
function validateAnswers(answers: BreakdownAnswers): BreakdownRefusal | null {
  if (answers.doneCriterion.trim() === '' || answers.firstStepTitle.trim() === '') {
    return {
      kind: 'emptyField',
      text: 'Fertig-Kriterium und erster Handgriff geben der Kette ihr Ziel — beide dürfen gerne kurz sein, aber nicht leer.',
    }; // @req REQ-GJ-91
  }
  const cleaned = answers.nextStepTitles.map((t) => t.trim()).filter((t) => t !== '');
  if (cleaned.length !== answers.nextStepTitles.filter((t) => t.trim() !== '').length) {
    return null; // Leer-Eintraege wurden still gefiltert (unten).
  }
  if (answers.nextStepTitles.length > 2) {
    return {
      kind: 'tooManyNextSteps',
      text: 'Zwei Folgeschritte reichen zum Start — die Kette waechst unterwegs weiter.',
    }; // @req REQ-GJ-91
  }
  return null;
}

/** Baut die Kettenschritte (klein, Heute-Fokus, Positionen aufsteigend). */
function buildChainTasks(
  chainId: string,
  titles: string[],
  category: TaskCategory,
  nowMs: number,
): TaskItem[] {
  return titles.map((title, position): TaskItem => ({
    id: freshId('step', nowMs), // @req REQ-GJ-91
    title, // @req REQ-GJ-91
    category, // @req REQ-GJ-91
    weight: 'small', // @req REQ-GJ-91
    status: 'focus', // @req REQ-GJ-91 — Heute-Fokus
    checklist: [], // @req REQ-GJ-91
    routine: false, // @req REQ-GJ-91
    createdAtMs: nowMs, // @req REQ-GJ-91
    doneAtMs: null, // @req REQ-GJ-91
    grandGoalId: null, // @req REQ-GJ-87
    stageId: null, // @req REQ-GJ-87
    chainLink: { chainId, position, resting: position >= bdParams.maxVisibleChainSteps }, // @req REQ-GJ-91, REQ-GJ-92
    chainAnchor: null, // @req REQ-GJ-91
  }));
}

/**
 * Zerlegt einen Grossen Brocken: Anker bleibt als Ketten-Kopf mit Fertig-
 * Kriterium sichtbar (NICHT mehr direkt abhakbar — Sperre in tasks.comp-
 * leteTask), die Antworten 2+3 erzeugen die vorbefuellten Kleiner-Schritt-
 * Aufgaben im Heute-Fokus. // @req REQ-GJ-91
 */
export function createChainFromBigTask(
  state: VentureState,
  taskId: string,
  answers: BreakdownAnswers,
  nowMs: number,
): CreateChainOutcome {
  const anchor = state.tasks.find((t) => t.id === taskId) ?? null; // @req REQ-GJ-91
  if (anchor === null || anchor.status === 'done') {
    return {
      state,
      accepted: false,
      chainId: null,
      stepIds: [],
      refusal: { kind: 'sourceMissing', text: 'Dieser Brocken existiert nicht (mehr).' }, // @req REQ-GJ-91
    };
  }
  if (anchor.weight !== 'big') {
    return {
      state,
      accepted: false,
      chainId: null,
      stepIds: [],
      refusal: { kind: 'wrongWeight', text: 'Die Zerlege-Werkbank arbeitet auf Grossen Brocken — dieser hier ist kleiner.' }, // @req REQ-GJ-91
    };
  }
  if (anchor.chainAnchor !== null && anchor.chainAnchor !== undefined) {
    return {
      state,
      accepted: false,
      chainId: null,
      stepIds: [],
      refusal: { kind: 'alreadyChained', text: 'Dieser Brocken ist bereits zerlegt — seine Kette läuft ja schon.' }, // @req REQ-GJ-91
    };
  }
  const refusal = validateAnswers(answers); // @req REQ-GJ-91
  if (refusal !== null) {
    return { state, accepted: false, chainId: null, stepIds: [], refusal };
  }
  const chainId = freshId('chain', nowMs); // @req REQ-GJ-91
  const titles = [answers.firstStepTitle.trim(), ...answers.nextStepTitles.map((t) => t.trim()).filter((t) => t !== '')];
  const steps = buildChainTasks(chainId, titles, anchor.category, nowMs); // @req REQ-GJ-91
  const anchored: TaskItem = {
    ...anchor,
    chainAnchor: { chainId, doneCriterion: answers.doneCriterion.trim(), bonusPaid: false }, // @req REQ-GJ-91
  };
  const tasks = state.tasks.map((t) => (t.id === taskId ? anchored : t)); // @req REQ-GJ-91
  return {
    state: { ...state, tasks: [...steps.reverse(), ...tasks] }, // Schritte vorne (Heute-Focus oben)
    accepted: true,
    chainId,
    stepIds: steps.map((s) => s.id), // @req REQ-GJ-91
    refusal: null,
  };
}

/**
 * Zerlegt einen Funken: die Kette haelt am Funken (chainId), der Funke
 * wird aktiv; bei vollstaendiger Kette bleibt das bewusste Verabschieden
 * dem Nutzer ueberlassen (straffrei). // @req REQ-GJ-91
 */
export function createChainFromSpark(
  state: VentureState,
  sparkId: string,
  answers: BreakdownAnswers,
  nowMs: number,
): CreateChainOutcome {
  const spark = state.sparks.find((s) => s.id === sparkId) ?? null; // @req REQ-GJ-91
  if (spark === null) {
    return {
      state,
      accepted: false,
      chainId: null,
      stepIds: [],
      refusal: { kind: 'sourceMissing', text: 'Dieser Funke existiert nicht (mehr).' }, // @req REQ-GJ-91
    };
  }
  if (spark.chainId !== null) {
    return {
      state,
      accepted: false,
      chainId: null,
      stepIds: [],
      refusal: { kind: 'alreadyChained', text: 'Dieser Funke hat schon eine Kette — sie trägt ihn ja schon.' }, // @req REQ-GJ-91
    };
  }
  const refusal = validateAnswers(answers); // @req REQ-GJ-91
  if (refusal !== null) {
    return { state, accepted: false, chainId: null, stepIds: [], refusal };
  }
  const chainId = freshId('chain', nowMs); // @req REQ-GJ-91
  const titles = [answers.firstStepTitle.trim(), ...answers.nextStepTitles.map((t) => t.trim()).filter((t) => t !== '')];
  const steps = buildChainTasks(chainId, titles, 'Projekt', nowMs); // @req REQ-GJ-91
  const linkedSpark: SparkEntry = { ...spark, chainId, status: 'aktiv' }; // @req REQ-GJ-91
  return {
    state: {
      ...state,
      tasks: [...steps.reverse(), ...state.tasks], // @req REQ-GJ-91
      sparks: state.sparks.map((s) => (s.id === sparkId ? linkedSpark : s)), // @req REQ-GJ-91
    },
    accepted: true,
    chainId,
    stepIds: steps.map((s) => s.id), // @req REQ-GJ-91
    refusal: null,
  };
}

/**
 * Ergaenzt einen Schritt am ENDE der Kette (beliebig ergaenzbar bis
 * maxStepsPerChain; darueber hinaus freundliche Ablehnung, null Diff).
 * Neue Schritte ruecken gemäss der Sichtbarkeits-Regel automatisch richtig ein
 * (refreshChainResting entscheidet wach/ruhend). // @req REQ-GJ-91
 */
export function addChainStep(
  state: VentureState,
  chainId: string,
  title: string,
  nowMs: number,
): AddStepOutcome {
  const clean = title.trim(); // @req REQ-GJ-91
  if (clean === '') {
    return {
      state,
      accepted: false,
      stepId: null,
      refusal: { kind: 'emptyField', text: 'Ein Schritt braucht eine Zeile — auch nur eine kurze.' }, // @req REQ-GJ-91
    };
  }
  const steps = chainStepsOf(state, chainId); // @req REQ-GJ-91
  if (steps.length === 0) {
    return {
      state,
      accepted: false,
      stepId: null,
      refusal: { kind: 'unknownChain', text: 'Diese Kette existiert nicht (mehr).' }, // @req REQ-GJ-91
    };
  }
  if (steps.length >= bdParams.maxStepsPerChain) {
    return {
      state,
      accepted: false,
      stepId: null,
      refusal: {
        kind: 'chainFull',
        count: steps.length,
        maximum: bdParams.maxStepsPerChain,
        text: `Eine Kette trägt höchstens ${bdParams.maxStepsPerChain} Schritte (${steps.length} stehen drin) — vielleicht zerlegst du den Rest besser als eigenen Brocken.`,
      }, // @req REQ-GJ-91
    };
  }
  const nextPosition = Math.max(...steps.map((s) => s.chainLink?.position ?? 0)) + 1; // @req STEP-POS // @req REQ-GJ-91
  const step: TaskItem = {
    id: freshId('step', nowMs), // @req REQ-GJ-91
    title: clean, // @req REQ-GJ-91
    category: steps[0].category, // @req REQ-GJ-91
    weight: 'small', // @req REQ-GJ-91
    status: 'focus', // @req REQ-GJ-91
    checklist: [], // @req REQ-GJ-91
    routine: false, // @req REQ-GJ-91
    createdAtMs: nowMs, // @req REQ-GJ-91
    doneAtMs: null, // @req REQ-GJ-91
    grandGoalId: null, // @req REQ-GJ-87
    stageId: null, // @req REQ-GJ-87
    chainLink: { chainId, position: nextPosition, resting: true }, // @req REQ-GJ-91 — refresh entscheidet
    chainAnchor: null, // @req REQ-GJ-91
  };
  return {
    state: { ...state, tasks: [step, ...state.tasks] }, // @req REQ-GJ-91
    accepted: true,
    stepId: step.id,
    refusal: null,
  };
}

/** Deterministische Materialwahl des Ketten-Bonus aus dem Etappen-Pool. */
function pickChainMaterial(state: VentureState, chainId: string): MaterialId {
  const pool = ggParams.stageCrateMaterialPool; // @req REQ-GJ-92
  const roll = hashInt(`${state.lastSeenMs}:kettenbonus:${chainId}`); // @req REQ-GJ-92
  return pool[roll % pool.length]; // @req REQ-GJ-92
}

/**
 * Prueft und vollzieht den Ketten-Abschluss EXAKT einmal: alle Schritte
 * erledigt => Anker schliesst automatisch (Brocken-Volllohn identisch dem
 * direkten Abhaken — kompletter Reuse von completeTask inkl. Rang-Faktor
 * und Zyklus-Rhythmus) und der Ketten-Bonus zahlt genau 1x (+Staub, +Mate-
 * rial), guarded durch bonusPaid am Anker (Reload-fest persistiert).
 * Partielle Ketten zahlen nichts, kein Verfall, keine Nachzahlung.
 * // @req REQ-GJ-92
 */
export function maybeCompleteChain(state: VentureState, chainId: string, nowMs: number): ChainCompletionOutcome {
  const steps = chainStepsOf(state, chainId); // @req REQ-GJ-92
  if (steps.length === 0) {
    return { state, completed: false, anchorClosed: false, bonusStardust: 0, bonusMaterials: {} };
  }
  if (steps.some((t) => t.status !== 'done')) {
    return { state, completed: false, anchorClosed: false, bonusStardust: 0, bonusMaterials: {} }; // @req REQ-GJ-92 — partiell zahlt 0
  }
  // Bonus-Double-Guard: irgendwo gezahlt bleibt gezahlt.
  const taskAnchor = state.tasks.find((t) => t.chainAnchor !== null && t.chainAnchor !== undefined && t.chainAnchor.chainId === chainId) ?? null; // @req REQ-GJ-91
  const sparkAnchor = state.sparks.find((s) => s.chainId === chainId) ?? null; // @req REQ-GJ-91
  const taskBonusAlreadyPaid = taskAnchor !== null && taskAnchor.chainAnchor !== null && taskAnchor.chainAnchor !== undefined && taskAnchor.chainAnchor.bonusPaid; // @req REQ-GJ-92
  const sparkBonusAlreadyPaid = sparkAnchor !== null && sparkAnchor.chainBonusPaid; // @req REQ-GJ-92
  if (taskBonusAlreadyPaid || sparkBonusAlreadyPaid) {
    return { state, completed: false, anchorClosed: false, bonusStardust: 0, bonusMaterials: {} }; // @req REQ-GJ-92 — exactly-once
  }
  if (taskAnchor === null && sparkAnchor === null) {
    return { state, completed: false, anchorClosed: false, bonusStardust: 0, bonusMaterials: {} };
  }
  let nextState = state; // @req REQ-GJ-92
  let anchorClosed = false; // @req REQ-GJ-92
  if (taskAnchor !== null && taskAnchor.status !== 'done') {
    // Anker-Abschluss mit IDENTISCHER Oekonomie des direkten Abhakens
    // (Volllohn, Rang-Faktor, Zyklus-Rhythmus) — kein Doppelpfad.
    const booking: TaskBooking = completeTask(nextState, taskAnchor.id, nowMs); // @req REQ-GJ-92
    nextState = booking.state; // @req REQ-GJ-92
    anchorClosed = true; // @req REQ-GJ-92
  }
  const materialId = pickChainMaterial(nextState, chainId); // @req REQ-GJ-92
  const bonusMaterials: Partial<Record<MaterialId, number>> = { [materialId]: bdParams.chainBonusMaterialCount }; // @req REQ-GJ-92
  const inventory = { ...nextState.inventory }; // @req REQ-GJ-92
  inventory[materialId] += bdParams.chainBonusMaterialCount; // @req REQ-GJ-92
  nextState = {
    ...nextState,
    resources: {
      ...nextState.resources,
      stardust: nextState.resources.stardust + bdParams.chainBonusStardust, // @req REQ-GJ-92
    },
    inventory, // @req REQ-GJ-92
  };
  if (taskAnchor !== null) {
    nextState = {
      ...nextState,
      tasks: nextState.tasks.map((t) =>
        t.id === taskAnchor.id && t.chainAnchor !== null && t.chainAnchor !== undefined
          ? { ...t, chainAnchor: { ...t.chainAnchor, bonusPaid: true } } // @req REQ-GJ-92
          : t,
      ),
    };
  }
  if (sparkAnchor !== null) {
    nextState = {
      ...nextState,
      sparks: nextState.sparks.map((s) =>
        s.id === sparkAnchor.id
          ? { ...s, chainBonusPaid: true, chainCompletedAtMs: nowMs } // @req REQ-GJ-92 — Funke bleibt aktiv
          : s,
      ),
    };
  }
  return {
    state: nextState,
    completed: true,
    anchorClosed,
    bonusStardust: bdParams.chainBonusStardust, // @req REQ-GJ-92
    bonusMaterials, // @req REQ-GJ-92
  };
}

/**
 * Nachfassen NACH einem Schritt-Abhaken: war der erledigte Task ein Ketten-
 * glied, prueft dies den Ketten-Abschluss (automatischer Anker + Bonus).
 * Von der Store-Schicht direkt nach completeTask aufzurufen.
 * // @req REQ-GJ-92
 */
export function applyChainProgressAfterStep(
  state: VentureState,
  completedTaskId: string,
  nowMs: number,
): ChainCompletionOutcome {
  const completed = state.tasks.find((t) => t.id === completedTaskId) ?? null; // @req REQ-GJ-92
  if (completed === null || completed.status !== 'done') {
    return { state, completed: false, anchorClosed: false, bonusStardust: 0, bonusMaterials: {} };
  }
  const link = completed.chainLink; // @req REQ-GJ-92
  if (link === null || link === undefined) {
    return { state, completed: false, anchorClosed: false, bonusStardust: 0, bonusMaterials: {} };
  }
  return maybeCompleteChain(state, link.chainId, nowMs); // @req REQ-GJ-92
}
