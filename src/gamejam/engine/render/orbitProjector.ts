// orbitProjector — geteilte Projektion Schrottorbit <-> Hit-Testing.
// Dieselbe Formel fuer Zeichnen UND Klicken garantiert, dass grosse Hitboxes
// dort liegen, wo der Brocken wirklich zeichnet. Der Scratch-Punkt ist
// absichtlich gemeinsam: Verbrauch NUR unmittelbar nach dem Aufruf.

import { orbit } from '../../config/jamParameters.ts';

export interface OrbitPoint {
  x: number;
  y: number;
  /** 0.78 (hinten) .. 1.18 (vorne) — skaliert Groesse/Helligkeit. */
  depth: number;
}

const SCRATCH: OrbitPoint = { x: 0, y: 0, depth: 1 };

/** Effektiver Bahnwinkel inkl. langsamer Welt-Drehung (rotDeg als Treiber). */
export function effectiveChunkAngle(angleDeg: number, spinDir: number, rotDeg: number): number {
  return angleDeg + spinDir * rotDeg * orbit.driftPerRotDeg;
}

/**
 * Projiziert einen Bahnwinkel auf die geneigte Ellipse. `cos > 0` bedeutet
 * vorn (unten am Bild), `cos < -0.12` sicher hinter der Station.
 */
export function projectChunk(angleEffDeg: number, radius01: number, out: OrbitPoint = SCRATCH): OrbitPoint {
  const rad = (angleEffDeg % 360) * (Math.PI / 180);
  const cosv = Math.cos(rad);
  const sinv = Math.sin(rad);
  const stretch = 0.72 + 0.28 * radius01;
  out.x = orbit.cx + sinv * orbit.rx * stretch;
  out.y = orbit.cy + cosv * orbit.ry * stretch;
  out.depth = orbit.depthFar + (orbit.depthNear - orbit.depthFar) * (0.5 + 0.5 * cosv);
  return out;
}

/** True, wenn der Punkt sicher HINTER dem Stationskoerper liegt. */
export function isBehind(cosComponent: number): boolean {
  return cosComponent < -0.12;
}
