// Werkstatt-Klangrelay: DIE EINE Importstelle fuer alle Werkstatt-Cues.
// Bewusst KEIN eigener AudioContext — jeder Ruf laeuft ueber den zentralen
// Gain-Knoten der Engine (Import-Audit: null zweite Audiobeschaffung) und
// erbt Mute-Speicherung + Sense-Profil (calm stirbt zentral im Gain 0).
// // @req REQ-GJ-53

import type { JamEngine } from '../../../engine/JamEngine.ts';

export type WorkshopCue = 'werkstueck' | 'drohnenStart' | 'kiste' | 'ausbauAbschluss';

/** Feuer einen Cue NUR aus einer echten Nutzer-Geste heraus (Autoplay-Policy). */
export function playCue(engine: JamEngine, cue: WorkshopCue): void {
  engine.playWorkshopCue(cue);
}
