// Ms-getaktetes Zeremonie-Skript: < 1 s Abschluss-Choreographie und die
// laengere Ignitions-Verwandlung. Reine Builder — Ausfuehrung in JamEngine.

import { ANCHOR_CORE } from '../config/jamParameters.ts';
import type { CeremonyEvent, Sense } from './simTypes.ts';

export interface TaskCeremonyInput {
  startMs: number;
  sense: Sense;
  starX: number;
  starY: number;
  starIndex: number;
  comboStep: number;
  // @req REQ-GJ-30 — Gesamtlohn sichtbar: Basis + Meilenstein-Bonus getrennt
  // herein, der Float zeigt den GESAMT-Wert (+3 am Meilenstein statt +1).
  totalEarned: number;
  milestoneBonus: number;
  starLabel: string;
}

export interface BuiltCeremony {
  events: CeremonyEvent[];
  totalMs: number;
}

/**
 * Zeremonie-Zeitplan (ITERATIONS.md §6.2): 0 squash, 120 Strahl, 350 Stern-Pop,
 * 500 Overdrive-Kick + Floats, ~850 Settle. In `calm` entfallen Bewegung und
 * Partikel — der Stern erscheint statisch, Werte halten kurz an.
 */
export function buildTaskCeremony(input: TaskCeremonyInput): BuiltCeremony {
  const calm = input.sense === 'calm';
  const events: CeremonyEvent[] = [];

  events.push({ atMs: 0, kind: 'squash' });
  if (!calm) events.push({ atMs: 0, kind: 'audio', cue: 'tap.thud' });

  events.push({
    atMs: 120,
    kind: 'beam',
    starIndex: input.starIndex,
  });
  if (!calm) events.push({ atMs: 120, kind: 'audio', cue: 'beam.swoosh' });

  events.push({
    atMs: 350,
    kind: 'pop',
    starIndex: input.starIndex,
  });
  if (!calm) {
    events.push({
      atMs: 350,
      kind: 'audio',
      cue: 'star.pop',
      note: Math.min(8, Math.max(0, input.comboStep)),
    });
  }

  events.push({ atMs: 500, kind: 'flag', flag: 'overdrive' });
  if (!calm) events.push({ atMs: 500, kind: 'kick' });

  // @req REQ-GJ-30 — der Ping zeigt den echten GESAMTLOHN; der Meilenstein-
  // Bonus geht als eigener Nachsatz hervor (Basis + Bonus getrennt lesbar).
  const totalLine =
    input.milestoneBonus > 0
      ? `+${input.totalEarned} Bauteile · Meilenstein +${input.milestoneBonus}`
      : `+${input.totalEarned} Bauteile`;
  events.push({
    atMs: 500,
    kind: 'float',
    text: totalLine,
    tone: 'reward',
  });
  events.push({
    atMs: 620,
    kind: 'float',
    text: input.starLabel,
    tone: 'info',
  });

  const totalMs = calm ? 650 : 850;
  return { events, totalMs };
}

export interface IgnitionCeremonyInput {
  startMs: number;
  sense: Sense;
  newStage: number;
  stageName: string;
}

/** Ignitions-Verwandlung: Braunoise-Bloom, Sockelwelle, Stufen-Tafel. */
export function buildIgnitionCeremony(input: IgnitionCeremonyInput): BuiltCeremony {
  const calm = input.sense === 'calm';
  const events: CeremonyEvent[] = [];
  events.push({ atMs: 0, kind: 'squash' });
  if (!calm) {
    events.push({ atMs: 0, kind: 'audio', cue: 'ignition.bloom', note: input.newStage });
    events.push({ atMs: 60, kind: 'kick' });
  }
  events.push({
    atMs: 300,
    kind: 'float',
    text: `Ignitionsstufe ${input.newStage}: ${input.stageName}`,
    tone: 'reward',
  });
  if (!calm) events.push({ atMs: 300, kind: 'audio', cue: 'spark.chime' });
  const totalMs = calm ? 700 : 1100;
  return { events, totalMs };
}

/** Lehrstern (Gratis-Impuls des Onboardings) — kurze, stille Zuendung. */
export function buildTeacherCeremony(input: { startMs: number; sense: Sense }): BuiltCeremony {
  const calm = input.sense === 'calm';
  const events: CeremonyEvent[] = [];
  events.push({ atMs: 0, kind: 'squash' });
  if (!calm) events.push({ atMs: 0, kind: 'audio', cue: 'beam.swoosh' });
  events.push({ atMs: calm ? 80 : 220, kind: 'beam', starIndex: -1 });
  events.push({ atMs: calm ? 160 : 420, kind: 'pop', starIndex: -1 });
  if (!calm) events.push({ atMs: 420, kind: 'audio', cue: 'star.pop', note: 0 });
  events.push({ atMs: calm ? 240 : 560, kind: 'float', text: 'Erste Wache', tone: 'info' });
  const totalMs = calm ? 400 : 750;
  return { events, totalMs };
}

export const CEREMONY_ORIGIN = ANCHOR_CORE;
