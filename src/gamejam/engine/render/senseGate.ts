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
  // --- Iteration 3 „SEELE AN BOORD“ — Matrix-Zeilen W2a..W2d --------------------
  /** Namensschilder: calm statisch+matt | balanced ruhig | vivid atmend. @req REQ-GJ-31 */
  nameplates: 'static-muted' | 'steady' | 'breathing';
  /** Kaltstart-Beleuchtung: in ALLEN Modi identisch und statisch (Invarianten-Licht). @req REQ-GJ-31 */
  startLight: 'fixed-atelier';
  /** Glueh-Wesen der Vitrine: 0 statisch | 1 sanft | 2 dezent lebendig. @req REQ-GJ-32 */
  relicGlow: 0 | 1 | 2;
  /** Andock-Feier: calm statischer Rahmen | Bewegungsmodi 1-s-Lichtimpuls. @req REQ-GJ-33 */
  dockImpulse: 'static-frame' | 'travel-flash';
}

export function senseGate(sense: Sense): SenseGate {
  switch (sense) {
    case 'calm':
      return {
        motion: false, ambient: 0, particles: 0, salience: false, floatStyle: 'static', transitionMs: 0,
        nameplates: 'static-muted', startLight: 'fixed-atelier', relicGlow: 0, dockImpulse: 'static-frame',
      };
    case 'balanced':
      return {
        motion: true, ambient: 0.35, particles: 1, salience: true, floatStyle: 'rise', transitionMs: 250,
        nameplates: 'steady', startLight: 'fixed-atelier', relicGlow: 1, dockImpulse: 'travel-flash',
      };
    case 'vivid':
      return {
        motion: true, ambient: 1, particles: 2, salience: true, floatStyle: 'bounce', transitionMs: 250,
        nameplates: 'breathing', startLight: 'fixed-atelier', relicGlow: 2, dockImpulse: 'travel-flash',
      };
    default:
      return {
        motion: false, ambient: 0, particles: 0, salience: false, floatStyle: 'static', transitionMs: 0,
        nameplates: 'static-muted', startLight: 'fixed-atelier', relicGlow: 0, dockImpulse: 'static-frame',
      };
  }
}
