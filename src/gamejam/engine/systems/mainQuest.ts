// Hauptziel-Baustelle: EIN selbst gewaehltes Grossziel, dessen Fortschritt
// AUSSCHLIESSEND ueber selbst benannte Zwischenschritte fliesst (Req: nur
// benannte Schritte zaehlen — anonyme Beitraege werden verworfen, nicht
// gestraft). Umordnen erhaelt investierte Bauteile; 100 % loesen die
// Dock-Zeremonie GENAU EINMAL aus (rein semantisches Signal — Paket B
// choreographiert die Darstellung). // @req REQ-GJ-22

import { mainQuest } from '../../config/jamParameters.ts';
import type {
  MainQuestState,
  QuestCompletedEvent,
  QuestStep,
  QuestStepDoneEvent,
  QuestStepNamedEvent,
} from '../simTypes.ts';

export type { MainQuestState };

export function createMainQuest(): MainQuestState {
  return {
    goalTitle: null,
    totalParts: 0,
    steps: [],
    contributedTotal: 0,
    completedAtMs: null,
    seq: 0,
  };
}

/** Bereinigten Titel liefern oder null bei Leer/Echospace. */
function sanitizeTitle(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Benennt (oder ersetzt) das GROSSZIEL. Ersatz vor Fertigstellung ist ein
 * bewusster Neuanfang: Baustelle komplett geleert — dokumentierter Unterschied
 * zum SCHritt-Umbenennen, das Investitionen erhaelt. Nach Fertigstellung
 * dauerhaft gesperrt (die Zeremonie war endgueltig).
 */
export function defineMainGoal(
  quest: MainQuestState,
  titleRaw: string,
  totalParts: number,
  _nowMs: number,
): boolean {
  if (quest.completedAtMs !== null) return false;
  const title = sanitizeTitle(titleRaw);
  const total = Math.floor(totalParts);
  if (title === null || !(total >= 1)) return false;
  quest.goalTitle = title;
  quest.totalParts = total;
  quest.steps = [];
  quest.contributedTotal = 0;
  return true;
}

/** Benennt einen NEUEN Zwischenschritt — nur solange ein Slot frei ist. */
export function nameQuestStep(
  quest: MainQuestState,
  titleRaw: string,
  targetParts: number,
  nowMs: number,
): QuestStepNamedEvent | null {
  if (quest.completedAtMs !== null || quest.goalTitle === null) return null;
  if (quest.steps.length >= mainQuest.stepSlotsMax) return null;
  const title = sanitizeTitle(titleRaw);
  const target = Math.floor(targetParts);
  if (title === null || !(target >= 1)) return null;
  quest.seq++;
  const step: QuestStep = {
    id: `qstep-${quest.seq}`,
    title,
    targetParts: target,
    investedParts: 0,
    namedAtMs: nowMs,
    done: false,
    doneAtMs: null,
  };
  quest.steps.push(step);
  return {
    kind: 'questStepNamed',
    stepId: step.id,
    title: step.title,
    slotIndex: quest.steps.length - 1,
    isRemap: false,
    atMs: nowMs,
  };
}

export interface RemapOptions {
  /** Override nur fuer Tests; Produktion liest mainQuest.preserveInvestedOnRemap. */
  preserveInvested?: boolean;
}

/**
 * Ordnet einen BESTEHENDEN Schritt um (Titel und/oder Umfang). Investierte
 * Bauteile bleiben gemäß mainQuest.preserveInvestedOnRemap erhalten; die
 * globale Bilanz contributedTotal bleibt in JEDEM Fall unangetastet — nichts
 * was einmal gearbeitet wurde kann verloren gehen.
 */
export function remapQuestStep(
  quest: MainQuestState,
  stepId: string,
  titleRaw: string,
  targetParts: number,
  nowMs: number,
  opts: RemapOptions = {},
): QuestStepNamedEvent | null {
  if (quest.completedAtMs !== null || quest.goalTitle === null) return null;
  const step = quest.steps.find((s) => s.id === stepId);
  if (!step) return null;
  const title = sanitizeTitle(titleRaw);
  const target = Math.floor(targetParts);
  if (title === null || !(target >= 1)) return null;
  const preserve = opts.preserveInvested ?? mainQuest.preserveInvestedOnRemap;
  step.title = title;
  step.targetParts = target;
  if (!preserve) step.investedParts = 0;
  step.done = step.investedParts >= step.targetParts;
  step.doneAtMs = step.done ? (step.doneAtMs ?? nowMs) : null;
  return {
    kind: 'questStepNamed',
    stepId: step.id,
    title: step.title,
    slotIndex: quest.steps.indexOf(step),
    isRemap: true,
    atMs: nowMs,
  };
}

/**
 * Entfernt einen Schritt und gibt seinen Slot frei. Die bereits investierten
 * Bauteile bleiben in contributedTotal verrechnet — Umplanen kostet nichts.
 */
export function dropQuestStep(quest: MainQuestState, stepId: string): boolean {
  if (quest.completedAtMs !== null) return false;
  const idx = quest.steps.findIndex((s) => s.id === stepId);
  if (idx < 0) return false;
  quest.steps.splice(idx, 1);
  return true;
}

export interface ContributionOutcome {
  accepted: boolean;
  stepDone: QuestStepDoneEvent | null;
  completed: QuestCompletedEvent | null;
}

/**
 * Zahlt Bauteile in einen BENANNTEM Schritt ein. Beiträge auf unbekannte/
 * entfernte Schritte oder nach Fertigstellung werden verworfen (accepted
 * false) — niemals gutgeschrieben, niemals sanktioniert. Fertigstellung
 * feuert questCompleted GENAU EINMAL (Schutz durch completedAtMs-Schwelle).
 */
export function recordQuestContribution(
  quest: MainQuestState,
  stepId: string,
  amount: number,
  nowMs: number,
): ContributionOutcome {
  const refused: ContributionOutcome = { accepted: false, stepDone: null, completed: null };
  if (quest.completedAtMs !== null || quest.goalTitle === null) return refused;
  const step = quest.steps.find((s) => s.id === stepId);
  if (!step) return refused;
  const parts = Math.floor(amount);
  if (!(parts >= 1)) return refused;

  step.investedParts += parts;
  quest.contributedTotal += parts;

  let stepDone: QuestStepDoneEvent | null = null;
  if (!step.done && step.investedParts >= step.targetParts) {
    step.done = true;
    step.doneAtMs = nowMs;
    stepDone = {
      kind: 'questStepDone',
      stepId: step.id,
      title: step.title,
      investedParts: step.investedParts,
      targetParts: step.targetParts,
      atMs: nowMs,
    };
  }

  let completed: QuestCompletedEvent | null = null;
  if (quest.contributedTotal >= quest.totalParts) {
    quest.completedAtMs = nowMs; // Schwelle setzt das Einmal-Schloss
    completed = {
      kind: 'questCompleted',
      goalTitle: quest.goalTitle,
      contributedTotal: quest.contributedTotal,
      atMs: nowMs,
    };
  }
  return { accepted: true, stepDone, completed };
}
