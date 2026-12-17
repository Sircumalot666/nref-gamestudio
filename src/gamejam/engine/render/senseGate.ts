// senseGate — DER eine zentrale Switch fuer den SensoryContext (Bindung B8).
// Kein Layer verzweigt mehr direkt auf `sense`: Alle Verhaltenflags kommen
// ausschliesslich aus diesem Gate, damit die Matrix an genau EINER Stelle
// auditiert werden kann. // @req REQ-GJ-23..29 (gemeinsame Wirkungsbasis)

import type { Sense } from '../ventureTypes.ts';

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
  // --- Iteration 4 „DIE WELT ERZAEHLT“ — Matrix-Zeilen K2a..K2f -------------------
  /** Crew-Figuren: calm eingefroren | balanced sanfter Loop | vivid lebendig. @req REQ-GJ-35 */
  crewPose: 'static-hold' | 'soft-loop' | 'alive';
  /** Bio-Anbauten: in ALLEN Modi statisch eingebrannt (Nutzbiospuren). @req REQ-GJ-35 */
  bioWear: 'etched-static';
  /** Patina-Schleier: statisch | sanftes Nachziehen | dezentes Gleissen. @req REQ-GJ-34 */
  patinaGlow: 'still' | 'sheen' | 'rich';
  /** Key-Licht als STATISCHE Stufe (Stufen statt Puls — Konsens Ziffer 4). @req REQ-GJ-37 */
  keyLight: 'staged-fixed';
  /** Filmkorn: einmal vorgerechnet, statisch, in allen Modi identisch. @req REQ-GJ-37 */
  grain: 'fixed-static';
  /** Himmelstheater: still gedimmt | statisch hell | Funkeln + Bandleben. @req REQ-GJ-40 */
  skyTheatre: 'still' | 'bright-static' | 'alive';
  /** Meteoren: eingefroren | verweilt | zieht seine Bahn (Gabe, kein Countdown). @req REQ-GJ-40 */
  meteors: 'frozen' | 'held' | 'streaming';
}

export function senseGate(sense: Sense): SenseGate {
  switch (sense) {
    case 'calm':
      return {
        motion: false, ambient: 0, particles: 0, salience: false, floatStyle: 'static', transitionMs: 0,
        nameplates: 'static-muted', startLight: 'fixed-atelier', relicGlow: 0, dockImpulse: 'static-frame',
        crewPose: 'static-hold', bioWear: 'etched-static', patinaGlow: 'still',
        keyLight: 'staged-fixed', grain: 'fixed-static', skyTheatre: 'still', meteors: 'frozen',
      };
    case 'balanced':
      return {
        motion: true, ambient: 0.35, particles: 1, salience: true, floatStyle: 'rise', transitionMs: 250,
        nameplates: 'steady', startLight: 'fixed-atelier', relicGlow: 1, dockImpulse: 'travel-flash',
        crewPose: 'soft-loop', bioWear: 'etched-static', patinaGlow: 'sheen',
        keyLight: 'staged-fixed', grain: 'fixed-static', skyTheatre: 'bright-static', meteors: 'held',
      };
    case 'vivid':
      return {
        motion: true, ambient: 1, particles: 2, salience: true, floatStyle: 'bounce', transitionMs: 250,
        nameplates: 'breathing', startLight: 'fixed-atelier', relicGlow: 2, dockImpulse: 'travel-flash',
        crewPose: 'alive', bioWear: 'etched-static', patinaGlow: 'rich',
        keyLight: 'staged-fixed', grain: 'fixed-static', skyTheatre: 'alive', meteors: 'streaming',
      };
    default:
      return {
        motion: false, ambient: 0, particles: 0, salience: false, floatStyle: 'static', transitionMs: 0,
        nameplates: 'static-muted', startLight: 'fixed-atelier', relicGlow: 0, dockImpulse: 'static-frame',
        crewPose: 'static-hold', bioWear: 'etched-static', patinaGlow: 'still',
        keyLight: 'staged-fixed', grain: 'fixed-static', skyTheatre: 'still', meteors: 'frozen',
      };
  }
}
