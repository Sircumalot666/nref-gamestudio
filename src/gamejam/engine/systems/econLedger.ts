// Photoenen-Hauptbuch: Produktion → Stern-Warteschlangen → Abfluss (Motten /
// Drohnen). Rein funktionale Arithmetik — Erzeugung == Buchung (Kaushalität).

export interface StarQueues {
  q: number[];
}

export function allocProduction(queues: StarQueues, produced: number): void {
  const n = queues.q.length;
  if (n === 0 || !(produced > 0)) return;
  const share = produced / n;
  for (let i = 0; i < n; i++) queues.q[i] = (queues.q[i] ?? 0) + share;
}

export function totalQueued(queues: StarQueues): number {
  let sum = 0;
  for (const v of queues.q) sum += v;
  return sum;
}

/** Nimmt global bis zu `want` Ladungen aus den vollisten Warteschlangen (Motten). */
export function drainFractions(queues: StarQueues, want: number): number {
  if (!(want > 0)) return 0;
  let drained = 0;
  for (let i = 0; i < queues.q.length && drained < want; i++) {
    const avail = queues.q[i] ?? 0;
    if (avail <= 0) continue;
    const take = Math.min(avail, want - drained);
    queues.q[i] = avail - take;
    drained += take;
  }
  return drained;
}

/** Index der vollsten Warteschlange (Drohnen-Zielwahl), -1 wenn alles leer. */
export function largestQueueIndex(queues: StarQueues): number {
  let best = -1;
  let bestVal = 0;
  for (let i = 0; i < queues.q.length; i++) {
    const v = queues.q[i] ?? 0;
    if (v > bestVal) {
      bestVal = v;
      best = i;
    }
  }
  return best;
}

/** Nimmt bis zu `want` Ladungen aus EINER Warteschlange (Drohnen-Abflug). */
export function takeFromQueue(queues: StarQueues, index: number, want: number): number {
  if (index < 0 || index >= queues.q.length || !(want > 0)) return 0;
  const avail = queues.q[index] ?? 0;
  const take = Math.min(avail, want);
  queues.q[index] = avail - take;
  return take;
}

export interface OfflineOpts {
  minGapMs: number;
  efficiency: number;
  capMs: number;
}

export interface OfflineResult {
  amount: number;
  appliedGapMs: number;
}

/**
 * Lineares Offline-Ergebnis ohne Scham: Summe der Sternraten * Effizienz,
 * gekappt auf 8 h. Negative Deltas werden hart auf 0 geklemmt.
 */
export function offlineGrant(
  starRateSum: number,
  gapMs: number,
  o: OfflineOpts,
): OfflineResult {
  const gap = Math.max(0, gapMs);
  if (gap < o.minGapMs || !(starRateSum > 0)) {
    return { amount: 0, appliedGapMs: 0 };
  }
  const applied = Math.min(gap, o.capMs);
  return { amount: starRateSum * o.efficiency * (applied / 1000), appliedGapMs: applied };
}
