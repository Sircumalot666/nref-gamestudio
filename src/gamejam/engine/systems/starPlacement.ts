// Golden-Angle-Phyllotaxis auf der Kuppelkalotte — index-stabil ueber Sessions,
// weil jeder Slot ausschliesslich aus seinem Index abgeleitet wird (Seed-Ersatz).

import { DOME, VIEW_W } from '../../config/jamParameters.ts';
import { hashInt } from '../rng.ts';

export interface SkySlot {
  azDeg: number;
  alt01: number;
}

const GOLDEN_ANGLE_DEG = 137.507764;

/** Deterministischer Slot fuer den n-ten gezuentdeten Stern. */
export function slotForIndex(index: number): SkySlot {
  const i = Math.max(0, Math.floor(index));
  const az = (i * GOLDEN_ANGLE_DEG + hashInt(i, 17) * 14 - 7 + 360) % 360;
  const alt = 0.28 + 0.62 * (0.65 * hashInt(i, 91) + 0.35 * ((i % 7) / 7));
  return { azDeg: az, alt01: Math.min(0.94, Math.max(0.22, alt)) };
}

/**
 * Projiziert einen Slot in virtuelle Buehnenkoordinaten. `rotDeg` ist der
 * aktuelle Kuppeldrehwinkel (Langsamrotation), `spread01` staucht die
 * Kalotte bei vielen Sternen leicht zusammen (Tiefeeindruck).
 */
export function pointForSlot(slot: SkySlot, rotDeg: number, spread01 = 0): { x: number; y: number } {
  const theta = ((slot.azDeg + rotDeg) % 360) * (Math.PI / 180);
  const elev = Math.asin(Math.min(1, Math.max(-1, slot.alt01)));
  const depth = 0.82 + 0.18 * Math.cos(theta); // hinten leicht zusammengezogen
  const rx = DOME.rx * (1 - 0.08 * spread01);
  const x = DOME.cx + Math.sin(theta) * rx * depth;
  const y = DOME.cy - Math.sin(elev) * DOME.ry * (0.9 + 0.1 * Math.cos(theta)) + 26 * spread01;
  return { x: Math.min(VIEW_W - 8, Math.max(8, x)), y: Math.max(24, y) };
}

/** Dezente Farbnuance je frei gewaehlter Zielgruppe (nie knallig). */
export function hueShiftFor(groupId: string | undefined, fallbackSalt: number): number {
  if (!groupId) return (hashInt(fallbackSalt, 5) * 24 - 12) | 0;
  let h = 0x811c9dc5;
  for (let i = 0; i < groupId.length; i++) {
    h ^= groupId.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (((h >>> 0) % 28) - 14) | 0;
}
