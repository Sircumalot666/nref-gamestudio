// senseGate — DER eine zentrale Switch fuer den SensoryContext (Bindung B8).
// Kein Layer verzweigt mehr direkt auf `sense`: Alle Verhaltenflags kommen
// ausschliesslich aus diesem Gate, damit die Matrix an genau EINER Stelle
// auditiert werden kann. // @req REQ-GJ-23..29 (gemeinsame Wirkungsbasis)

import type { Sense } from '../simTypes.ts';

export interface SenseGate {
  /** Fortlaufende Bewegung (Drift, Blinken, Atmen) ueberhaupt erlaubt. */
  motion: boolean;
  /** 0..1 Intensitaet ambiente Bewegung (Positionslichter, Glutatem). */
  ambient: number;
  /** 0 = keine Partikel, 1 = wenige/dezent, 2 = volle Bursts. */
  particles: 0 | 1 | 2;
  /** Amber-Salienz (#F59E0B) nur balanced+vivid — nie in calm. */
  salience: boolean;
  /** Floating-Werte: ruhig steigend oder bounce (calm = statisch). */
  floatStyle: 'static' | 'rise' | 'bounce';
  /** Richtwert sanfter Uebergangszeiten (balanced ~250 ms). */
  transitionMs: number;
}

export function senseGate(sense: Sense): SenseGate {
  switch (sense) {
    case 'calm':
      return { motion: false, ambient: 0, particles: 0, salience: false, floatStyle: 'static', transitionMs: 0 };
    case 'balanced':
      return { motion: true, ambient: 0.35, particles: 1, salience: true, floatStyle: 'rise', transitionMs: 250 };
    case 'vivid':
      return { motion: true, ambient: 1, particles: 2, salience: true, floatStyle: 'bounce', transitionMs: 250 };
    default:
      return { motion: false, ambient: 0, particles: 0, salience: false, floatStyle: 'static', transitionMs: 0 };
  }
}
