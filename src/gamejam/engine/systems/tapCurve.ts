// Degressive Tap-Kurve mit positvem Boden — Anti-Versumpfung. // @req NJ-DEGRESS

export interface TapParams {
  base: number;
  decay: number;
  floor: number;
}

/**
 * Ertrag des n-ten Tips innerhalb des gleitenden Fensters.
 * Monoton fallend im Fenster, harter Boden > 0 (nie Nullstellung).
 */
export function tapGain(countInWindow: number, p: TapParams): number {
  const n = Math.max(0, Math.floor(countInWindow));
  return Math.max(p.floor, p.base * Math.pow(p.decay, n));
}
