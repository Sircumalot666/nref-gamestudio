// tasks — Aufgaben-Domaene des Planers (Phase 1, W7/W8): reine Funktionen
// ueber den Zustand; jede Rueckgabe ist ein neuer State (NREF: keine
// Strafe, kein Streak, kein Verfall). Ein un-finish existiert bewusst
// NICHT (keine Rueckabnahme bereits gebuchter Ertraege). Erledgt-Log
// chronologisch, neueste zuerst. Phase 3 (W4, additiv): completeTask
// pflegt den persistenten Aufgaben-Zykluszahler und zahlt an jedem
// modulo-teilbaren Abschluss eine Bonus-Energiezelle — das bestaende
// Buchungsverhalten bleibt unangetastet. // @req REQ-GJ-61, REQ-GJ-62, REQ-GJ-74

import {
  checklistYield,
  rank as rankParams,
  research as researchParams,
  taskWeights,
  xpForNextRank,
} from '../../config/jamParameters.ts';
import type {
  ChecklistItem,
  TaskCategory,
  TaskItem,
  TaskStatus,
  TaskWeight,
  VentureState,
} from '../ventureTypes.ts';
import { deriveBonuses } from './derived.ts';

/** Eingabe fuer createTask; `status` defaultet auf 'focus' (Heute im Fokus). // @req REQ-GJ-61 */
export interface TaskInput {
  title: string;
  category: TaskCategory;
  weight: TaskWeight;
  checklist: string[];
  routine: boolean;
  status?: TaskStatus;
}

/** Bearbeitungs-Patch fuer offene Aufgaben; `checklistLabels` ersetzt die
 * Checkliste komplett (Haken bewusst zurueckgesetzt — bereits gebuchte
 * Unterpunkt-Ertraege bleiben unberuehrt, neue Items sind ungeprueft). // @req REQ-GJ-61 */
export interface TaskEditPatch {
  title?: string;
  category?: TaskCategory;
  weight?: TaskWeight;
  routine?: boolean;
  checklistLabels?: string[];
}

/** Sofort buchender Ertrag eines Abschlusses/Unterpunkts (Phase-2-Feedback). // @req REQ-GJ-62 */
export interface TaskBooking {
  state: VentureState;
  parts: number;
  cells: number;
  xp: number;
  rankedUp: boolean;
  /**
   * Bonus-Energiezelle des Aufgaben-Zyklus (W4): 1 an jedem mit
   * research.taskCellEvery teilbaren ECHTEN Abschluss, sonst 0. Bewusst
   * GETRENNT von `cells` — die Vorschau-Paritaet (Buchung liest ihre
   * Kernwerte aus previewWeightRewards) bleibt unangetastet; die Zelle
   * ist ein zusaetzlicher, eigener Posten. Unterpunkt-Haken zaehlen NICHT
   * als Abschluss und verschieben den Zyklus daher nie.
   * // @req REQ-GJ-74
   */
  cycleBonusCell: number;
}

let idSeq = 0;
function freshId(prefix: string, nowMs: number): string {
  idSeq += 1;
  return `${prefix}-${nowMs.toString(36)}-${idSeq.toString(36)}`;
}

function findTask(state: VentureState, taskId: string): TaskItem | null {
  return state.tasks.find((t) => t.id === taskId) ?? null;
}

/** Rang-Fortschritt mit Uebertrag (keine XP-Vernichtung); Maximum Rang 20.
 * EXPORT ab Phase 3: die Schmiede bucht Craft-XP mit DEMSELBEN Uebertrag-
 * Vertrag (Identitaet der Buchungssemantik, keine Doppelimplementierung).
 * // @req REQ-GJ-62, REQ-GJ-71 */
export function applyXpProgress(state: VentureState, xpGain: number): { rank: number; xp: number } {
  let rank = state.rank;
  let xp = state.xp + xpGain;
  while (rank < rankParams.max && xp >= xpForNextRank(rank)) {
    xp -= xpForNextRank(rank);
    rank += 1;
  }
  return { rank, xp };
}

function bookResources(
  state: VentureState,
  booking: { parts: number; cells: number; xp: number },
): VentureState {
  const progressed = applyXpProgress(state, booking.xp);
  return {
    ...state,
    resources: {
      parts: state.resources.parts + booking.parts,
      cells: state.resources.cells + booking.cells,
      stardust: state.resources.stardust,
    },
    rank: progressed.rank,
    xp: progressed.xp,
  };
}

/** Legt eine neue Aufgabe an (an das Ende der jeweiligen Liste). // @req REQ-GJ-61 */
export function createTask(state: VentureState, input: TaskInput, nowMs: number): VentureState {
  const task: TaskItem = {
    id: freshId('task', nowMs),
    title: input.title,
    category: input.category,
    weight: input.weight,
    status: input.status ?? 'focus',
    checklist: input.checklist.map(
      (label): ChecklistItem => ({ id: freshId('chk', nowMs), label, done: false }),
    ),
    routine: input.routine,
    createdAtMs: nowMs,
    doneAtMs: null,
  };
  return { ...state, tasks: [...state.tasks, task] };
}

/** Bearbeitet eine offene Aufgabe; Erledigt-Log-Eintraege sind unveraenderlich. // @req REQ-GJ-61 */
export function editTask(
  state: VentureState,
  taskId: string,
  patch: TaskEditPatch,
  nowMs: number,
): VentureState {
  const idx = state.tasks.findIndex((t) => t.id === taskId);
  if (idx < 0) return state;
  const task = state.tasks[idx];
  if (task.status === 'done') return state;
  const next: TaskItem = { ...task };
  if (patch.title !== undefined) next.title = patch.title;
  if (patch.category !== undefined) next.category = patch.category;
  if (patch.weight !== undefined) next.weight = patch.weight;
  if (patch.routine !== undefined) next.routine = patch.routine;
  if (patch.checklistLabels !== undefined) {
    next.checklist = patch.checklistLabels.map(
      (label): ChecklistItem => ({ id: freshId('chk', nowMs), label, done: false }),
    );
  }
  const tasks = [...state.tasks];
  tasks[idx] = next;
  return { ...state, tasks };
}

/** Loescht NUR offene Aufgaben (focus/backlog); das Erledigt-Log bleibt. // @req REQ-GJ-61 */
export function deleteTask(state: VentureState, taskId: string): VentureState {
  const task = findTask(state, taskId);
  if (task === null || task.status === 'done') return state;
  return { ...state, tasks: state.tasks.filter((t) => t.id !== taskId) };
}

/** Tauscht eine focus-Aufgabe mit ihrer Vorgaengerin in der Heute-Liste. // @req REQ-GJ-61 */
export function moveTaskUp(state: VentureState, taskId: string): VentureState {
  return moveTaskWithinFocus(state, taskId, -1);
}

/** Tauscht eine focus-Aufgabe mit ihrer Nachfolgerin in der Heute-Liste. // @req REQ-GJ-61 */
export function moveTaskDown(state: VentureState, taskId: string): VentureState {
  return moveTaskWithinFocus(state, taskId, 1);
}

function moveTaskWithinFocus(state: VentureState, taskId: string, dir: -1 | 1): VentureState {
  const task = findTask(state, taskId);
  if (task === null || task.status !== 'focus') return state;
  const focusIdx: number[] = [];
  state.tasks.forEach((t, i) => {
    if (t.status === 'focus') focusIdx.push(i);
  });
  const pos = focusIdx.indexOf(state.tasks.findIndex((t) => t.id === taskId));
  const target = pos + dir;
  if (pos < 0 || target < 0 || target >= focusIdx.length) return state;
  const tasks = [...state.tasks];
  const a = focusIdx[pos];
  const b = focusIdx[target];
  [tasks[a], tasks[b]] = [tasks[b], tasks[a]];
  return { ...state, tasks };
}

/** Vorrat -> Heute mit EINEM Klick, ans Ende der Heute-Liste. // @req REQ-GJ-61 */
export function promoteBacklog(state: VentureState, taskId: string): VentureState {
  const task = findTask(state, taskId);
  if (task === null || task.status !== 'backlog') return state;
  const others = state.tasks.filter((t) => t.id !== taskId);
  let insertAt = others.length;
  for (let i = others.length - 1; i >= 0; i -= 1) {
    if (others[i].status === 'focus') {
      insertAt = i + 1;
      break;
    }
  }
  const promoted: TaskItem = { ...task, status: 'focus' };
  const tasks = [...others.slice(0, insertAt), promoted, ...others.slice(insertAt)];
  return { ...state, tasks };
}

/** Exakte Vorschau einer Aufgaben-Buchung: identische Formel und identische
 * Floor-Stelle wie completeTask (Vorschau = spaetere Buchung, NIEMALS
 * Basiswerte, wenn Faktoren wirken). // @req REQ-GJ-61, REQ-GJ-62 */
export interface TaskRewardPreview {
  parts: number; // @req REQ-GJ-61
  cells: number; // @req REQ-GJ-61
  xp: number; // @req REQ-GJ-61
}

/** Vorschau nach Gewicht (Live-Vorschau im Formular ueber aktuelle Boni). // @req REQ-GJ-61 */
export function previewWeightRewards(state: VentureState, weight: TaskWeight): TaskRewardPreview {
  const entry = taskWeights[weight];
  const boni = deriveBonuses(state);
  return {
    parts: Math.floor(entry.parts * boni.taskPartsFactor),
    cells: entry.cells,
    xp: Math.floor(entry.xp * boni.xpFactor),
  };
}

/** Vorschau fuer eine konkrete Aufgabe (Kartenvorschau im Planer). // @req REQ-GJ-61 */
export function previewTaskRewards(state: VentureState, task: TaskItem): TaskRewardPreview {
  return previewWeightRewards(state, task.weight);
}

/**
 * Abschluss: Bauteile floor(Basis x taskPartsFactor), Energiezellen GANZ
 * (keine Multiplikation — NREF), XP floor(Basis x xpFactor); Aufgabe wandert
 * mit Zeitstempel an den ANFANG des Arrays (Erledigt-Log, neueste zuerst).
 * Die Buchung liest ihre Werte aus previewWeightRewards — Vorschau und
 * Buchung koennen darum nie auseinanderlaufen. // @req REQ-GJ-62
 */
export function completeTask(state: VentureState, taskId: string, nowMs: number): TaskBooking {
  const idx = state.tasks.findIndex((t) => t.id === taskId);
  const task = idx >= 0 ? state.tasks[idx] : null;
  if (task === null || task.status === 'done') {
    return { state, parts: 0, cells: 0, xp: 0, rankedUp: false, cycleBonusCell: 0 }; // @req REQ-GJ-62
  }
  // Zerlege-Anker-Sperre (Phase 4B): ein Brocken mit Kette ist NICHT mehr
  // direkt abhakbar — er schliesst AUTOMATISCH mit der vollendeten Kette
  // (breakdown.maybeCompleteChain) und zahlt dann seinen Volllohn genau
  // einmal. Solange die Kette offene Schritte hat: friedlicher No-Op.
  // // @req REQ-GJ-91
  const anchor = task.chainAnchor; // @req REQ-GJ-91
  if (anchor !== null && anchor !== undefined) {
    const chainStillOpen = state.tasks.some(
      (t) =>
        t.chainLink !== null &&
        t.chainLink !== undefined &&
        t.chainLink.chainId === anchor.chainId &&
        t.status !== 'done',
    ); // @req REQ-GJ-91
    if (chainStillOpen) {
      return { state, parts: 0, cells: 0, xp: 0, rankedUp: false, cycleBonusCell: 0 }; // @req REQ-GJ-91
    }
  }
  const preview = previewWeightRewards(state, task.weight);
  const done: TaskItem = { ...task, status: 'done', doneAtMs: nowMs };
  const booked = bookResources(state, { parts: preview.parts, cells: preview.cells, xp: preview.xp });
  // W4-Sondermechanik (additiv, bestehendes Verhalten unangetastet): der
  // persistente, monotone Aufgaben-Zaehler wächst bei JEDEM echten
  // Abschluss; an jedem durch research.taskCellEvery teilbaren Stand zahlt
  // der Abschluss zusaetzlich research.taskCellBonus Bonus-Energiezellen.
  // Kein Pfad setzt den Zaehler jemals zurueck (Reload-fest, modulo-Rhyth-
  // mus). // @req REQ-GJ-74
  const taskCellCycleCount = state.taskCellCycleCount + 1; // @req REQ-GJ-74
  const cycleBonusCell =
    taskCellCycleCount % researchParams.taskCellEvery === 0 ? researchParams.taskCellBonus : 0; // @req REQ-GJ-74
  const cycled: VentureState = {
    ...booked,
    taskCellCycleCount, // @req REQ-GJ-74
    resources: { ...booked.resources, cells: booked.resources.cells + cycleBonusCell }, // @req REQ-GJ-74
  };
  return {
    state: { ...cycled, tasks: [done, ...state.tasks.filter((t) => t.id !== taskId)] },
    parts: preview.parts,
    cells: preview.cells,
    xp: preview.xp,
    rankedUp: booked.rank > state.rank,
    cycleBonusCell, // @req REQ-GJ-74
  };
}

/**
 * Unterpunkt abhaken: +10 Bauteile und +5 XP (Basiswerte aus der Konfi-
 * guration), mit derselben Aufgaben-Blockung (floor an der Buchungs-
 * grenze). Doppeltes Abhaken ist ein No-Op; zuruecknehmen gibt es nicht.
 * // @req REQ-GJ-62
 */
export function checkSubItem(
  state: VentureState,
  taskId: string,
  itemId: string,
): TaskBooking {
  const task = findTask(state, taskId);
  if (task === null || task.status === 'done') {
    return { state, parts: 0, cells: 0, xp: 0, rankedUp: false, cycleBonusCell: 0 }; // @req REQ-GJ-62
  }
  const itemIdx = task.checklist.findIndex((c) => c.id === itemId);
  if (itemIdx < 0 || task.checklist[itemIdx].done) {
    return { state, parts: 0, cells: 0, xp: 0, rankedUp: false, cycleBonusCell: 0 }; // @req REQ-GJ-62
  }
  const boni = deriveBonuses(state);
  const partsGain = Math.floor(checklistYield.parts * boni.taskPartsFactor);
  const xpGain = Math.floor(checklistYield.xp * boni.xpFactor);
  const checked: ChecklistItem = { ...task.checklist[itemIdx], done: true };
  const updated: TaskItem = {
    ...task,
    checklist: task.checklist.map((c) => (c.id === itemId ? checked : c)),
  };
  const booked = bookResources(state, { parts: partsGain, cells: 0, xp: xpGain });
  return {
    state: { ...booked, tasks: booked.tasks.map((t) => (t.id === taskId ? updated : t)) },
    parts: partsGain,
    cells: 0,
    xp: xpGain,
    rankedUp: booked.rank > state.rank,
    cycleBonusCell: 0, // Unterpunkt-Haken ist KEIN Aufgaben-Abschluss // @req REQ-GJ-74
  };
}

/** Kalendertag (UTC) einer Millisekunden-Zeit als ISO-Datum. // @req REQ-GJ-61 */
export function dayIsoOf(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** Ergebnis des Routine-Rollovers. // @req REQ-GJ-61 */
export interface RolloverOutcome {
  state: VentureState;
  changed: boolean;
}

/**
 * Routine-Rollover: unvollstaendige Routine-Aufgaben kehren beim ersten
 * State-Zugriff des neuen Kalendertags still in den Vorrat zurueck — KEINE
 * Strafe, KEINE Streak-Logik, erledigte bleiben im Log. Injizierbares
 * todayIso fuer Tests; idempotent (Rueckgabe behaelt die Referenz, wenn
 * sich nichts aendert). // @req REQ-GJ-61
 */
export function rolloverRoutines(state: VentureState, todayIso: string): RolloverOutcome {
  let changed = false;
  const tasks = state.tasks.map((t) => {
    if (t.routine && t.status === 'focus' && dayIsoOf(t.createdAtMs) !== todayIso) {
      changed = true;
      return { ...t, status: 'backlog' as const };
    }
    return t;
  });
  if (!changed) return { state, changed };
  return { state: { ...state, tasks }, changed };
}
