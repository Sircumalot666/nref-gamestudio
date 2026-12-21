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
  pacing,
  rank as rankParams,
  research as researchParams,
  taskWeights,
  timeblocks,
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
import { effectiveEstimateMin } from './schedule.ts';
import {
  applyDailyYieldCeiling,
  buildRestTask,
  computeEarnedReward,
  defaultYieldCeilingCfg,
  workedMinutesForDate,
} from './tempo.ts'; // @req REQ-GJ-101, REQ-GJ-102, REQ-GJ-103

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
  /**
   * Split-Finish-Bonus (Phase 5A, additiv): Sternenstaub-Anteil des
   * Gruppen-Abschluss-Bonus — nur am ERSTEN Ausloesmoment gesetzt (dem
   * Abschluss des letzten offenen Mitglieds), sonst 0.
   * // @req REQ-GJ-99
   */
  finishBonusStardust?: number; // @req REQ-GJ-99
  /** XP-Anteil desselben Finish-Bonus (denselber Uebertrag-Vertrag). // @req REQ-GJ-99 */
  finishBonusXp?: number; // @req REQ-GJ-99
  /**
   * Ledger-Key der Finish-Buchung im Kadenz-Idiom (`split:<splitGroupId>`);
   * null ohne Split-Gruppe. Als Buchungsnachweis fuer UI/Logs — die dau-
   * erhafte Exactly-once-Garantie selbst bewachen die unverrueckerlichen
   * done-Statusse der Gruppe (siehe completeTask-Kommentar).
   * // @req REQ-GJ-99
   */
  splitLedgerKey?: string | null; // @req REQ-GJ-99
  /**
   * Zeit-Oekonomie-Nachweis (Phase 5B, additiv): nur gesetzt, wenn dieser
   * Abschluss einen AKTIVEN Mission-Run abgerechnet hat — gearbeitete/ge-
   * plannte Minuten, Deckel-Zerlegung (volldragende Minuten, Ueberschuss-
   * Einheiten, geladene Puffer-Ladungen, Bonus-XP). Klassische Abhaken
   * (mit oder ohne Schaetzung) setzen das Feld bewusst NICHT.
   * // @req REQ-GJ-101, REQ-GJ-102
   */
  runSummary?: {
    wasRun: boolean; // @req REQ-GJ-103
    workedMinutes: number; // @req REQ-GJ-103
    plannedMinutes: number; // @req REQ-GJ-103
    fullPaidMin: number; // @req REQ-GJ-102
    overflowUnits: number; // @req REQ-GJ-102
    bufferChargesGranted: number; // @req REQ-GJ-102
    bonusXp: number; // @req REQ-GJ-102
  }; // @req REQ-GJ-101, REQ-GJ-102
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
 * Split-Loot-Zuteilung (Phase 5A, additiv): Traegt ein Task die Split-
 * Markierungen (splitGroupId != null && splitTotalParts > 1 && splitTotal-
 * Minutes > 0), wird NICHT der volle Ertrag gebucht, sondern der floor-
 * proportionale Anteil an splitTotalMinutes — angewandt auf ALLE drei
 * Ertragskanaele (Bauteile, Zellen, XP) des VOLL-Ertrags desselben Tasks
 * (Gewicht + bestehende Modifier-Kette UNVERAENDERT als Basis). Checklis-
 * t-Unterpunkt-Ertraege fallen bewusst NICHT unter den Split (checkSubItem
 * bleibt voellig unangetastet).
 *
 * WARUM das Hoechst-Index-Mitglied den REST nimmt: Jedes Mitglied berechnet
 * seinen Anteil LOKAL aus ausschliesslich STATISCHEN Feldern (eigene Schaet-
 * zung, splitTotalMinutes, eigener splitIndex, Hoechst-Index der Gruppe) —
 * ohne Global-State, ohne Buchungsjournal, ohne Reihenfolgengedaechtnis.
 * Damit ist die Zuteilung ORDUNGSUNABHAENGIG: welcher Teil auch immer zuerst
 * abgeschlossen wird, jeder Teil sieht dieselbe Formel und dasselbe Ergebnis.
 * Das Hoechst-Index-Mitglied ergaenzt schliesslich die Rundungsreste als
 * `Basis - Summe der Floor-Anteile der UEBRIGEN Mitglieder` — wodurch die
 * Summe aller Teil-Ertraege die Basis EXAKT trifft (summenscharf, kein
 * Drift-Reservekonto, kein Exploit-Handel mit Rundungscenten). // @req REQ-GJ-99
 */
function splitAdjustedShares(
  state: VentureState,
  task: TaskItem,
  full: TaskRewardPreview,
): TaskRewardPreview {
  const groupId = task.splitGroupId; // @req REQ-GJ-99
  if (groupId === null || groupId === undefined) return full; // @req REQ-GJ-99 — Normaufgabe
  const totalParts = task.splitTotalParts; // @req REQ-GJ-99
  const totalMinutes = task.splitTotalMinutes; // @req REQ-GJ-99
  if (typeof totalParts !== 'number' || totalParts <= 1) return full; // @req REQ-GJ-99 — degeneriert
  if (typeof totalMinutes !== 'number' || totalMinutes <= 0) return full; // @req REQ-GJ-99 — degeneriert
  const members = state.tasks.filter((candidate) => candidate.splitGroupId === groupId); // @req REQ-GJ-99
  const estimateOf = (member: TaskItem): number => member.estimatedMinutes ?? effectiveEstimateMin(member); // @req REQ-GJ-94, REQ-GJ-99
  const indexOf = (member: TaskItem): number => member.splitIndex ?? 1; // @req REQ-GJ-99
  const maxIndex = members.reduce((accumulator, member) => Math.max(accumulator, indexOf(member)), 1); // @req REQ-GJ-99
  const selfIndex = indexOf(task); // @req REQ-GJ-99
  const shareOf = (amount: number): number => {
    if (selfIndex !== maxIndex) {
      return Math.floor((amount * estimateOf(task)) / totalMinutes); // @req REQ-GJ-99 — floor-Anteil
    }
    let consumed = 0; // @req REQ-GJ-99
    for (const member of members) {
      if (indexOf(member) === maxIndex) continue; // @req REQ-GJ-99 — Rest-traeger zaehlt nicht gegen sich
      consumed += Math.floor((amount * estimateOf(member)) / totalMinutes); // @req REQ-GJ-99
    }
    return amount - consumed; // @req REQ-GJ-99 — Restscharf, summenscharf
  };
  return {
    parts: shareOf(full.parts), // @req REQ-GJ-99
    cells: shareOf(full.cells), // @req REQ-GJ-99
    xp: shareOf(full.xp), // @req REQ-GJ-99
  };
}

/**
 * Abschluss: Bauteile floor(Basis x taskPartsFactor), Energiezellen GANZ
 * (keine Multiplikation — NREF), XP floor(Basis x xpFactor); Aufgabe wandert
 * mit Zeitstempel an den ANFANG des Arrays (Erledigt-Log, neueste zuerst).
 * Die Buchung liest ihre Werte aus previewWeightRewards — Vorschau und
 * Buchung koennen darum nie auseinanderlaufen. PHASE 5A (additiv): Split-
 * Gruppenmitglieder buchen ihren floor-proportionalen TEIL-Ertrag (siehe
 * splitAdjustedShares); die Kartenvorschau zeigt weiterhin den vollen
 * Satz, der Finish-Bonus des letzten Teils ist separat ausgewiesen.
 * // @req REQ-GJ-62, REQ-GJ-99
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
  // Split-Loot (Phase 5A, additiv): Split-Gruppenmitglieder buchen ihren
  // floor-proportionalen Anteil statt des vollen Ertrags; Normaufgaben
  // erhalten referenzidentisch die volle Vorschau. // @req REQ-GJ-99
  const shares = splitAdjustedShares(state, task, preview); // @req REQ-GJ-99
  const done: TaskItem = { ...task, status: 'done', doneAtMs: nowMs };
  // Zeit-Oekonomie-Router (Phase 5B, additiv): DREI Bezahlpfade — (1) akti-
  // ver Run auf DIESEM Task zahlt quantisierten Proportionalloot plus Tages-
  // deckel-Redirect (Puffer-Ladungen + Bonus-XP), (2) klassisches Abhaken
  // EINES geschätzten Norm-Tasks zahlt den ehrlich kleinen Sofort-Ertrag
  // (hoechstens instantCheckoffUnitsCap Einheiten — WHY: das nackte Durch-
  // haken soll das Spiel nicht erspielen können, ohne dass je eine Strafe
  // oder Nullstellung droht; Schaetzen bleibt Angebot, der Deckel ist die
  // ehrliche Preisliste), (3) ALT-BESTAND ohne Schaetzung und Split-Mitgli-
  // eder zahlen unverändert den historischen Satz — die Split-Oekonomie IST
  // bereits die Zeit-Oekonomie der Gruppe (Anteile nach Minuten), ein dop-
  // pelter Deckel würde sie verbiegen; Kompatibilitaet der Bestandsrouten
  // hat Vorrang. // @req REQ-GJ-101, REQ-GJ-102, REQ-GJ-104
  const unitMin = pacing.quarterHourUnitMin; // @req REQ-GJ-101
  const estimateRaw = task.estimatedMinutes; // @req REQ-GJ-101
  const hasEstimate =
    typeof estimateRaw === 'number' && Number.isFinite(estimateRaw) && estimateRaw > 0; // @req REQ-GJ-101
  const todayKey = dayIsoOf(nowMs); // @req REQ-GJ-104
  const run = state.activeRun ?? null; // @req REQ-GJ-103
  const isRun = run !== null && run.taskId === taskId; // @req REQ-GJ-103
  let paidParts = shares.parts; // @req REQ-GJ-101
  let paidCells = shares.cells; // @req REQ-GJ-101
  let paidXp = shares.xp; // @req REQ-GJ-101
  let workedBooked = 0; // @req REQ-GJ-104 — Tracker-Beitrag dieses Abschlusses
  let runSummary: TaskBooking['runSummary']; // @req REQ-GJ-103
  if (isRun && run !== null) {
    const plannedStored = Math.floor(run.plannedMinutes); // @req REQ-GJ-103
    const planned = plannedStored > 0 ? plannedStored : effectiveEstimateMin(task); // @req REQ-GJ-103 — Stale-Garde
    const worked = Math.min(planned, Math.max(0, Math.floor((nowMs - run.startedAtMs) / 60000))); // @req REQ-GJ-103 — geclippt
    const ceiling = applyDailyYieldCeiling(
      {
        alreadyWorkedMin: workedMinutesForDate(state, todayKey), // @req REQ-GJ-102, REQ-GJ-104
        wantedFullMin: worked, // @req REQ-GJ-102
        bufferChargesUsed: state.bufferCharges, // @req REQ-GJ-102
      },
      defaultYieldCeilingCfg(), // @req REQ-GJ-102
    );
    const paidMinutes = Math.min(ceiling.fullPaidMin, worked); // @req REQ-GJ-102 — nur Vollraum zahlt Loot
    const prop = computeEarnedReward(
      { parts: shares.parts, cells: shares.cells, xp: shares.xp },
      paidMinutes,
      planned,
      unitMin,
    ); // @req REQ-GJ-101 — dieselbe Kurve wie splitRewardsFor, harmonisch
    paidParts = prop.parts; // @req REQ-GJ-101
    paidCells = prop.cells; // @req REQ-GJ-101
    paidXp = prop.xp + ceiling.bonusXp; // @req REQ-GJ-102 — Bonus-XP in denselben Uebertrag-Vertrag
    workedBooked = worked; // @req REQ-GJ-104 — echte gearbeitete Minuten
    runSummary = {
      wasRun: true, // @req REQ-GJ-103
      workedMinutes: worked, // @req REQ-GJ-103
      plannedMinutes: planned, // @req REQ-GJ-103
      fullPaidMin: ceiling.fullPaidMin, // @req REQ-GJ-102
      overflowUnits: ceiling.overflowUnits, // @req REQ-GJ-102
      bufferChargesGranted: ceiling.bufferChargesGranted, // @req REQ-GJ-102
      bonusXp: ceiling.bonusXp, // @req REQ-GJ-102
    }; // @req REQ-GJ-101
  } else if (task.splitGroupId !== null && task.splitGroupId !== undefined) {
    // Split-Mitglied (klassisch abgehakt): historischer Anteil-Satz bleibt;
    // dessen anteilige Ertraege zählen als gearbeitete Minuten (Schaetzung
    // des Teils) — Split-Mathe UNVERÄNDERT. // @req REQ-GJ-104
    workedBooked = hasEstimate ? Math.floor(estimateRaw) : 0; // @req REQ-GJ-104
  } else if (hasEstimate) {
    const planned = Math.floor(estimateRaw); // @req REQ-GJ-101
    const paidMinutes = Math.min(pacing.instantCheckoffUnitsCap * unitMin, planned); // @req REQ-GJ-101
    const prop = computeEarnedReward(
      { parts: shares.parts, cells: shares.cells, xp: shares.xp },
      paidMinutes,
      planned,
      unitMin,
    ); // @req REQ-GJ-101
    paidParts = prop.parts; // @req REQ-GJ-101
    paidCells = prop.cells; // @req REQ-GJ-101
    paidXp = prop.xp; // @req REQ-GJ-101
    workedBooked = paidMinutes; // @req REQ-GJ-104 — bezahlte Arbeit ist echte Arbeit im Tracker
  } // Alt-Bestand ohne Schaetzung: historischer Voll-Satz, kein messbarer Zeitbeitrag
  const booked = bookResources(state, { parts: paidParts, cells: paidCells, xp: paidXp }); // @req REQ-GJ-99, REQ-GJ-101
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
  // Split-Finish-Bonus (Phase 5A, additiv): Sind mit DIESEM Abschluss saemtl-
  // ichen Mitglieder der splitGroupId erledigt, faellt timeblocks.splitFinis-
  // hBonus GENAU EINMAL an (Sternenstaub direkt, XP ueber DENSELBEN Uebertra-
  // g-Vertrag wie alle Buchungen). IDEMPOTENZ UEBER RELOAD im etablierten
  // Ledger-Muster der Kadenz (bonusClaims/dayKeys guardaen dort per Key-
  // Liste): Hier bewacht der LEDGER-KEY `split:<splitGroupId>` die Buchung —
  // und zwar strukturell WASSERDICHT, denn der einzige Ausloesmoment ist der
  // Uebergang offen->done des LETZTEN offenen Mitglieds: completeTask verwei-
  // gert erledigten Tasks den Wiedereintritt (Fruehausstieg oben), nach dem
  // Serialize->Parse-Roundtrip sind die done-Statusse dieselben, somit kann
  // weder ein erneuter Abschluss-Durchlauf noch ein Reload-Replay diesen Zweig
  // je wieder erreichen — doppelt gezahlt wird nie. // @req REQ-GJ-99
  const groupId = task.splitGroupId ?? null; // @req REQ-GJ-99
  let finalState = cycled; // @req REQ-GJ-99
  let finishBonusStardust = 0; // @req REQ-GJ-99
  let finishBonusXp = 0; // @req REQ-GJ-99
  let splitLedgerKey: string | null = null; // @req REQ-GJ-99
  if (groupId !== null) {
    const members = state.tasks.filter((candidate) => candidate.splitGroupId === groupId); // @req REQ-GJ-99
    const completeNow = members.every(
      (member) => member.id === task.id || member.status === 'done', // @req REQ-GJ-99 — der Abschliessende zaehlt als fertig
    );
    if (completeNow) {
      finishBonusStardust = timeblocks.splitFinishBonus.stardust; // @req REQ-GJ-99
      finishBonusXp = timeblocks.splitFinishBonus.xp; // @req REQ-GJ-99
      const advanced = applyXpProgress(cycled, finishBonusXp); // @req REQ-GJ-99 — identischer Uebertrag-Vertrag
      finalState = {
        ...cycled, // @req REQ-GJ-99 — Grundstand bleibt; nur Rang/XP/Staub wandern
        rank: advanced.rank, // @req REQ-GJ-99
        xp: advanced.xp, // @req REQ-GJ-99
        resources: {
          ...cycled.resources, // @req REQ-GJ-99
          stardust: cycled.resources.stardust + finishBonusStardust, // @req REQ-GJ-99
        },
      };
      splitLedgerKey = `split:${groupId}`; // @req REQ-GJ-99 — Ledger-Key im Kadenz-Idiom
    }
  }
  // Zeit-Oekonomie-Nachbuchungen (Phase 5B, additiv): Puffer-Ladungen des
  // Deckels, Run-Aufräumung (activeRun leert sich mit der Abrechnung) und
  // der transparente Tages-Tracker — Letzterer fuehrt nur BEZAHLTE Arbeit
  // (Alt-Bestand ohne Schaetzung erfindet keine Minuten). // @req REQ-GJ-102, REQ-GJ-103, REQ-GJ-104
  if (runSummary !== undefined && runSummary.bufferChargesGranted > 0) {
    finalState = {
      ...finalState,
      bufferCharges: finalState.bufferCharges + runSummary.bufferChargesGranted, // @req REQ-GJ-102
    };
  }
  if (isRun) {
    finalState = { ...finalState, activeRun: null }; // @req REQ-GJ-103 — Run abrechnen heisst Run beenden
  }
  if (workedBooked > 0) {
    const ledger = state.dailyWorkedMinutesByDate ?? {}; // @req REQ-GJ-104
    const previous = workedMinutesForDate(state, todayKey); // @req REQ-GJ-104
    finalState = {
      ...finalState,
      dailyWorkedMinutesByDate: { ...ledger, [todayKey]: previous + workedBooked }, // @req REQ-GJ-104
    };
  }
  return {
    state: { ...finalState, tasks: [done, ...state.tasks.filter((t) => t.id !== taskId)] },
    parts: paidParts, // @req REQ-GJ-101
    cells: paidCells, // @req REQ-GJ-101
    xp: paidXp, // @req REQ-GJ-101
    rankedUp: finalState.rank > state.rank,
    cycleBonusCell, // @req REQ-GJ-74
    finishBonusStardust, // @req REQ-GJ-99
    finishBonusXp, // @req REQ-GJ-99
    splitLedgerKey, // @req REQ-GJ-99
    ...(runSummary !== undefined ? { runSummary } : {}), // @req REQ-GJ-103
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

// --- Frueh-Cut eines Mission-Runs (Phase 5B, Mikro-Ticket ENG-2) ---------------------

/** Gruende, warum ein Frueh-Cut friedlich verweigert wird. // @req REQ-GJ-103 */
export type MissionCutRefusal = 'noRun' | 'badMinutes' | 'badDate'; // @req REQ-GJ-103

/** Ergebnis eines Frueh-Cuts (null Diff bei Ablehnung, Loot ganzzahlig). // @req REQ-GJ-103 */
export interface MissionCutOutcome {
  state: VentureState; // @req REQ-GJ-103
  accepted: boolean; // @req REQ-GJ-103
  refusal: MissionCutRefusal | null; // @req REQ-GJ-103
  parts: number; // @req REQ-GJ-101 — bezahlter Proportionalloot
  cells: number; // @req REQ-GJ-101
  xp: number; // @req REQ-GJ-101 — Kern-Xp DES bezahlten Anteils (ohne Deckel-Bonus)
  bonusXp: number; // @req REQ-GJ-102 — ruhige Bonus-XP des Tagesdeckel-Ueberschusses
  bufferChargesGranted: number; // @req REQ-GJ-102
  workedMinutes: number; // @req REQ-GJ-103
  plannedMinutes: number; // @req REQ-GJ-103
  restTaskId: string | null; // @req REQ-GJ-103 — null: Rest unter einer Einheit
  remainderMovedTo: string | null; // @req REQ-GJ-103 — effektiver Ziel-Tag des Rests
}

/** Strikt-lesender ganzzahliger Nichtnegativ-Helper des Cut-Pfads. // @req REQ-GJ-103 */
function cutNonNegInt(value: number): number {
  return Math.max(0, Math.floor(Number.isFinite(value) ? value : 0)); // @req REQ-GJ-103
}

/**
 * Frueh-Cut: ein laufender Mission-Run wird bewusst vor der Planned-Minie
 * beendet — die gearbeiteten Minuten zahlen SOFORT ihren quantisierten
 * Proportionalloot (dieselbe Kurve wie splitRewardsFor/computeEarnedReward,
 * harmonisch, keine zweite Skala), der Tagesdeckel redirected etwaigen
 * Ueberschuss in Puffer-Ladungen und Bonus-XP (KEIN Verbot, KEINE Nullung),
 * der Rest wandert als automatisch erzeugte Rest-Quest ("<Titel> (Rest)")
 * auf den Wunsch-Tag (Missformat => still morgen) und der Run raeumt sich auf. Der
 * ELTERN-Task bleibt dabei OFFEN (ein Cut ist kein Abschluss: kein Zyklus-
 * zaehler-Schritt, kein Split-Finish). Rest unter einer Viertelstunde ent-
 * faellt und GILT ALS VOLL GEARBEITET (Tracker bekommt die volle Planung,
 * fair zum geleisteten Marathon). // @req REQ-GJ-101, REQ-GJ-102, REQ-GJ-103, REQ-GJ-104
 */
export function cutMissionRunInState(
  state: VentureState,
  taskId: string,
  workedMinutes: number,
  moveRemainderToDateKey: string,
  nowMs: number,
): MissionCutOutcome {
  const refused = (reason: MissionCutRefusal): MissionCutOutcome => ({
    state,
    accepted: false,
    refusal: reason,
    parts: 0,
    cells: 0,
    xp: 0,
    bonusXp: 0,
    bufferChargesGranted: 0,
    workedMinutes: 0,
    plannedMinutes: 0,
    restTaskId: null,
    remainderMovedTo: null,
  }); // @req REQ-GJ-103 — friedliche Null-Diff-Verweigerung
  const run = state.activeRun ?? null; // @req REQ-GJ-103
  if (run === null || run.taskId !== taskId) return refused('noRun'); // @req REQ-GJ-103
  const task = findTask(state, taskId); // @req REQ-GJ-103
  if (task === null) return refused('noRun'); // @req REQ-GJ-103 — Inkonsistenz still aufgelöst
  const plannedStored = Math.floor(run.plannedMinutes); // @req REQ-GJ-103
  const planned = plannedStored > 0 ? plannedStored : effectiveEstimateMin(task); // @req REQ-GJ-103
  const worked = cutNonNegInt(workedMinutes); // @req REQ-GJ-103
  if (worked < 1 || worked >= planned) return refused('badMinutes'); // @req REQ-GJ-103 — Spec-Fenster
  const ISO_DAY_SHAPE = /^\d{4}-\d{2}-\d{2}$/; // @req REQ-GJ-103
  const validTarget = ISO_DAY_SHAPE.test(moveRemainderToDateKey); // @req REQ-GJ-103
  if (!validTarget) return refused('badDate'); // @req REQ-GJ-103 — Missformat: freundlich
  const unitMin = pacing.quarterHourUnitMin; // @req REQ-GJ-101
  const todayKey = dayIsoOf(nowMs); // @req REQ-GJ-104
  const ceiling = applyDailyYieldCeiling(
    {
      alreadyWorkedMin: workedMinutesForDate(state, todayKey), // @req REQ-GJ-104
      wantedFullMin: worked, // @req REQ-GJ-102
      bufferChargesUsed: state.bufferCharges, // @req REQ-GJ-102
    },
    defaultYieldCeilingCfg(), // @req REQ-GJ-102
  );
  const paidMinutes = Math.min(ceiling.fullPaidMin, worked); // @req REQ-GJ-102
  const preview = previewWeightRewards(state, task.weight); // @req REQ-GJ-101 — Basis inkl. Modifier-Kette
  const shares = splitAdjustedShares(state, task, preview); // @req REQ-GJ-99 — Split-Basis bleibt Herr der Verhaeltnisse
  const prop = computeEarnedReward(
    { parts: shares.parts, cells: shares.cells, xp: shares.xp },
    paidMinutes,
    planned,
    unitMin,
  ); // @req REQ-GJ-101
  const booked = bookResources(state, {
    parts: prop.parts,
    cells: prop.cells,
    xp: prop.xp + ceiling.bonusXp, // @req REQ-GJ-102 — Bonus-XP in denselben Uebertrag-Vertrag
  });
  const rest = planned - worked; // @req REQ-GJ-103
  const remainderCountsAsFullyWorked = rest < unitMin; // @req REQ-GJ-103
  const trackerMinutes = remainderCountsAsFullyWorked ? planned : worked; // @req REQ-GJ-104
  const ledger = state.dailyWorkedMinutesByDate ?? {}; // @req REQ-GJ-104
  const previous = workedMinutesForDate(state, todayKey); // @req REQ-GJ-104
  let next: VentureState = {
    ...booked,
    activeRun: null, // @req REQ-GJ-103 — Run beendet
    bufferCharges: booked.bufferCharges + ceiling.bufferChargesGranted, // @req REQ-GJ-102
    dailyWorkedMinutesByDate: { ...ledger, [todayKey]: previous + trackerMinutes }, // @req REQ-GJ-104
  };
  let restTaskId: string | null = null; // @req REQ-GJ-103
  if (rest >= unitMin) {
    const restTask = buildRestTask(task, rest, moveRemainderToDateKey, task.startMinute ?? undefined); // @req REQ-GJ-103
    restTaskId = restTask.id; // @req REQ-GJ-103
    next = { ...next, tasks: [...next.tasks, restTask] }; // @req REQ-GJ-103
  }
  return {
    state: next,
    accepted: true,
    refusal: null,
    parts: prop.parts, // @req REQ-GJ-101
    cells: prop.cells, // @req REQ-GJ-101
    xp: prop.xp, // @req REQ-GJ-101
    bonusXp: ceiling.bonusXp, // @req REQ-GJ-102
    bufferChargesGranted: ceiling.bufferChargesGranted, // @req REQ-GJ-102
    workedMinutes: worked, // @req REQ-GJ-103
    plannedMinutes: planned, // @req REQ-GJ-103
    restTaskId, // @req REQ-GJ-103
    remainderMovedTo: restTaskId === null ? null : moveRemainderToDateKey, // @req REQ-GJ-103
  };
}
