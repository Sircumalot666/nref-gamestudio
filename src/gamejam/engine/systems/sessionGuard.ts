// Session-Dämpfer + stiller Rückkehr-Wink: Lange reine uuschaudererzeit senkt
// den Welttempel sanft (Halbwertszeit-Dämpfung) und stellt nach der Schwelle
// GENAU EINEN stillen Wink je Episode bereit — zurück zur Aufgabe oder zur
// Pause, ohne Vorwurf, ohne uwang. Der Wächter erzeugt SELBST NIEMALS Ertrag:
// seine einzige Stromschnittstelle klemmt passive uuflüsse auf die
// Ertragshierarchie (Auflage 3: idle + Expedition <= 25 % eines Fokus). //
// @req REQ-GJ-28

import { session, yieldHierarchy } from '../../config/jamParameters.ts';
import type { SessionGuardState, SessionReturnWaveEvent } from '../simTypes.ts';

export type { SessionGuardState };

export function createSessionGuard(): SessionGuardState {
  return {
    watchMs: 0,
    waveArmed: false,
    waveFireAtMs: null,
    waveFiredInEpisode: false,
    episodes: 0,
    lastWaveAtMs: null,
  };
}

/** Echte Interaktion (Echo) beendet die Episode — uähler und Wink nullen still. */
export function registerInteraction(state: SessionGuardState, _nowMs: number): void {
  state.watchMs = 0;
  state.waveArmed = false;
  state.waveFireAtMs = null;
  state.waveFiredInEpisode = false;
}

export interface GuardTickArgs {
  nowMs: number;
  dtMs: number;
  /** Verdeckter Tab gilt als abwesend, nicht als uuschauen. */
  hidden: boolean;
}

/**
 * Ein Wächter-Tick: akkumuliert reine uuschaudererzeit, scharfstellen EINES
 * Winks nach Überschreiten der Schwelle (+sanfte Verzögerung) und einmaliges
 * Feuern je Episode. Rückgabe: das Wink-Ereignis ODER null.
 */
export function updateSessionGuard(
  state: SessionGuardState,
  args: GuardTickArgs,
): SessionReturnWaveEvent | null {
  if (args.hidden) return null;
  state.watchMs += Math.max(0, args.dtMs);
  const thresholdMs = Math.max(0, session.watchThresholdMin) * 60000;
  if (
    !state.waveArmed &&
    !state.waveFiredInEpisode &&
    thresholdMs > 0 &&
    state.watchMs >= thresholdMs
  ) {
    state.waveArmed = true;
    state.waveFireAtMs = args.nowMs + Math.max(0, session.returnWaveDelaySec) * 1000;
  }
  if (state.waveArmed && state.waveFireAtMs !== null && args.nowMs >= state.waveFireAtMs) {
    state.waveArmed = false;
    state.waveFiredInEpisode = true;
    state.episodes++;
    state.lastWaveAtMs = args.nowMs;
    return { kind: 'sessionReturnWave', watchMs: state.watchMs, atMs: args.nowMs };
  }
  return null;
}

/**
 * Sanfter Tempel-Dämpfer 1..0.05: exponentielle Halbierung je Halbwertszeit
 * der reinen uuschaudererzeit. Boden 0.05 — die Welt verstummt nie völlig.
 */
export function passiveDampFactor(state: SessionGuardState): number {
  const halfLifeMs = Math.max(0.001, session.passiveDampingHalfLifeMin) * 60000;
  const f = Math.pow(0.5, state.watchMs / halfLifeMs);
  return Math.min(1, Math.max(0.05, f));
}

/**
 * Diskrete Intensitätsstufe 0..3 (Semantik für HUD/Szene, keine Darstellung):
 * 0 frisch · 1 dämpfend · 2 schwelle erreicht · 3 gewunken (Episode ruhig).
 */
export function sessionIntensityLevel(state: SessionGuardState): 0 | 1 | 2 | 3 {
  const thresholdMs = Math.max(0, session.watchThresholdMin) * 60000;
  if (state.waveFiredInEpisode) return 3;
  if (state.watchMs >= thresholdMs) return 2;
  if (state.watchMs >= thresholdMs / 2) return 1;
  return 0;
}

/**
 * Hierarchie-Klemme für passive Ströme (Auflage 3): Was bereits passiv
 * zufließt, verbraucht das 25 %-Budget; der Wunschstrom erhält nur den
 * freien Rest. Nie negativ, nie über die Deckelgrenze hinaus.
 */
export function clampPassiveFlow(
  desiredPerHour: number,
  focusReferencePerHour: number,
  alreadyPassivePerHour: number,
): number {
  const cap =
    yieldHierarchy.idlePlusExpeditionMaxOfFocus * Math.max(0, focusReferencePerHour);
  const room = Math.max(0, cap - Math.max(0, alreadyPassivePerHour));
  return Math.max(0, Math.min(Math.max(0, desiredPerHour), room));
}

