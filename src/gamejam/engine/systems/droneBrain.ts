// Drohnen-Gehirn: Zielwahl, Rundflug-Dauern, Kapazitaet und eingefrorener
// Ladungswert. Reiner Kern — die Runtime-State-Machine lebt in JamEngine.

import {
  DRONE_TRIP_MS,
  TRIP_OUT_SHARE,
  TRIP_RETURN_SHARE,
  OVERDRIVE_SPEED_DIVISOR,
  OVERDRIVE_CAPTURE,
} from '../../config/jamParameters.ts';
import { largestQueueIndex } from './econLedger.ts';
import type { StarQueues } from './econLedger.ts';

/** Waehlt die vollste Warteschlange; -1 wenn nirgendwo etwas wartet. */
export function pickTargetIndex(queues: StarQueues): number {
  return largestQueueIndex(queues);
}

export function legDurationMs(
  legShare: number,
  distanceNorm: number,
  travelTimeFactor: number,
  boosted: boolean,
): number {
  const base = DRONE_TRIP_MS * legShare * (0.8 + 0.4 * distanceNorm);
  const slowed = base * travelTimeFactor;
  return boosted ? slowed / OVERDRIVE_SPEED_DIVISOR : slowed;
}

export function outboundMs(distanceNorm: number, tf: number, boosted: boolean): number {
  return legDurationMs(TRIP_OUT_SHARE, distanceNorm, tf, boosted);
}

export function returnMs(distanceNorm: number, tf: number, boosted: boolean): number {
  return legDurationMs(TRIP_RETURN_SHARE, distanceNorm, tf, boosted);
}

/** Tatsaechlich mitgenommene Ladungen (begrenzt durch Warteschlange + Kapazitaet). */
export function departureCargo(queuedAvailable: number, capacity: number): number {
  return Math.max(0, Math.min(queuedAvailable, capacity));
}

/** Ladungswert beim ABFLUG eingefroren: Basis * Spiegel * Overdrive-Fangbonus. */
export function cargoValue(charges: number, mirrorMult: number, departedUnderOverdrive: boolean): number {
  const per = CHARGE_UNIT * mirrorMult * (departedUnderOverdrive ? OVERDRIVE_CAPTURE : 1);
  return charges * per;
}

const CHARGE_UNIT = 1;
