// Werkstatt-Klangrelay: DIE EINE Importstelle fuer alle Werkstatt-Cues.
// Reine Ton-Ausloesung ueber das zentrale JamAudio-Gate (zentrale Gain-
// Instanz + Mute-Kern) — KEIN Snapshot-Bezug, keine zweite Audiobeschaf-
// fung; `calm` stirbt zentral im Gain 0. // @req REQ-GJ-53

import type { JamAudio } from '../../../engine/audio/JamAudio.ts';

export type WorkshopCue = 'werkstueck' | 'drohnenStart' | 'kiste' | 'ausbauAbschluss'; // @req REQ-GJ-53

/** Cue-Bruecke auf die synthetischen Stimmen des zentralen Audio-Zentrums. */
const CUE_MAP: Record<WorkshopCue, Parameters<JamAudio['cue']>[0]> = {
  werkstueck: 'werk.collect', // @req REQ-GJ-53
  drohnenStart: 'drone.lift', // @req REQ-GJ-53
  kiste: 'crate.bell', // @req REQ-GJ-53
  ausbauAbschluss: 'forge.triad', // @req REQ-GJ-53
};

/** Feuer einen Cue NUR aus einer echten Nutzer-Geste heraus (Autoplay-Policy). */
export function playCue(audio: JamAudio, cue: WorkshopCue): void {
  audio.unlock();
  audio.cue(CUE_MAP[cue]);
}
