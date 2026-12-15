// Stimmung, Atem und Meditationszustand des bio-kristallinen Herzkerns.
// Nie-negative Palette: ruhig -> aufmerksam -> gluehend.

import type { MoodTier } from '../simTypes.ts';

/** Je juenger das letzte Welt-Ereignis, desto wacher der Kern. */
export function moodTier(eventAgeMs: number, ignitionStage: number): MoodTier {
  if (eventAgeMs < 20000 || ignitionStage >= 2) return 'glowing';
  if (eventAgeMs < 90000 || ignitionStage >= 1) return 'attentive';
  return 'quiet';
}

/** Atemschaetzung: 1 +/- depth * Sinus. `timeMs` treibt die Phase. */
export function breatheScale(timeMs: number, periodMs: number, depth: number): number {
  const phase = (timeMs % periodMs) / periodMs;
  return 1 + depth * Math.sin(phase * Math.PI * 2);
}

/** Meditationszustand: rein praesentativ, oekonomisch wirkungslos. */
export function isMeditating(nowMs: number, lastEchoMs: number, idleThresholdMs: number): boolean {
  return nowMs - lastEchoMs >= idleThresholdMs;
}

/** Stimmungsfarbmix (0 = ruhig, 1 = aufmerksam, 2 = gluehend) fuer den Renderer. */
export function moodWeight(tier: MoodTier): number {
  switch (tier) {
    case 'glowing':
      return 2;
    case 'attentive':
      return 1;
    default:
      return 0;
  }
}
