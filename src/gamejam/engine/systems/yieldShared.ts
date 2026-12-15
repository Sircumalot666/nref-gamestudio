// Geteilte Degressions-Bucket-Quelle fuer ALLE manuellen Abschluesse
// (Advocate-Auflage 1: EINE Kurvenquelle, positiv bodengekippt, nie Nullstellung).
// Blitz-Auftraege (REQ-GJ-21) buchen hier ebenso wie spaetere Direktabschluesse
// aus Teil 2 — dadurch bleibt die Deklinationshistorie genau EINE Instanz.
// Rein funktional-parametriert: Fenstergroesse liefert stets der Aufrufer.

export interface ManualCompletionBucket {
  /** Zeitstempel (ms) manueller Abschluesse innerhalb des gleitenden Fensters. */
  hitsMs: number[];
}

export function createManualBucket(): ManualCompletionBucket {
  return { hitsMs: [] };
}

/** Entfernt Treffer, die aelter als das Fenster sind (wie beim Tipplen gewohnt). */
export function pruneManualBucket(
  bucket: ManualCompletionBucket,
  nowMs: number,
  windowMs: number,
): void {
  const horizon = nowMs - Math.max(0, windowMs);
  let keep = 0;
  for (let i = 0; i < bucket.hitsMs.length; i++) {
    const t = bucket.hitsMs[i];
    if (t !== undefined && t > horizon) {
      bucket.hitsMs[keep] = t;
      keep++;
    }
  }
  bucket.hitsMs.length = keep;
}

/** Aktueller Fuellstand OHNE Buchung — dient UI-Vorschauen der Restkurve. */
export function manualHitsInWindow(
  bucket: ManualCompletionBucket,
  nowMs: number,
  windowMs: number,
): number {
  pruneManualBucket(bucket, nowMs, windowMs);
  return bucket.hitsMs.length;
}

/**
 * registerManualCompletion-Semantik: bucht einen manuellen Abschluss und
 * liefert den Schrittindex (0-basiert) VOR der Buchung. Der Caller mappt den
 * Index ueber SEINE Kurve (Blitz: 5 -> 3 -> 1; sonstige Abschluesse: Teil 2).
 */
export function registerManualCompletion(
  bucket: ManualCompletionBucket,
  nowMs: number,
  windowMs: number,
): number {
  pruneManualBucket(bucket, nowMs, windowMs);
  const stepIndex = bucket.hitsMs.length;
  bucket.hitsMs.push(nowMs);
  return stepIndex;
}
