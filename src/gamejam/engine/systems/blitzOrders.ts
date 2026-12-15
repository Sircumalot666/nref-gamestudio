// Blitz-Auftraege: Mikro-Taten mit knappem Fenster und degressivem Ertrag
// 5 -> 3 -> 1 -> bleibt 1 (Garantie-Boden 1, NIEMALS 0). // @req REQ-GJ-21
// Die Degression laeuft ausschliesslich ueber die geteilte Bucket-Quelle in
// yieldShared.ts (Auflage 1) — Direktabschluesse aus Teil 2 MUESSEN dieselbe
// Bucket-Instanz nutzen, sonst breicht die Kopplung.

import { blitz } from '../../config/jamParameters.ts';
import type { BlitzCompletedEvent, BlitzOrder } from '../simTypes.ts';
import {
  createManualBucket,
  registerManualCompletion,
  type ManualCompletionBucket,
} from './yieldShared.ts';

export type { ManualCompletionBucket };

/** Klemmt das Wunschfenster hart aufs Maximum (defensive Untergrenze inklusive). */
export function clampWindowSec(wantedSec: number): number {
  const lo = 1; // rein defensiv — verhindert Sofort-Ablauf bei 0/negativ
  return Math.min(blitz.windowSecMax, Math.max(lo, Math.floor(wantedSec)));
}

/** Ertrag des n-ten Schritts (0-basiert) — Boden blitz.floorYield garantiert. */
export function blitzGainForStep(stepIndex: number): number {
  const n = Math.max(0, Math.floor(stepIndex));
  const curve = blitz.yieldCurve;
  const idx = Math.min(n, curve.length - 1);
  const raw = curve[idx];
  return Math.max(blitz.floorYield, raw);
}

/** Fabrik: fertiger Auftrag samt Vorschau-Kurve (Auftrag C1 zeigt sie offen an). */
export function makeBlitzOrder(args: {
  id: string;
  label: string;
  nowMs: number;
  windowSec: number;
}): BlitzOrder {
  const windowSec = clampWindowSec(args.windowSec);
  const yields: number[] = [];
  for (let i = 0; i < blitz.yieldCurve.length; i++) yields.push(blitzGainForStep(i));
  yields.push(blitz.floorYield); // expliziter Boden als letzter Kurvenwert
  return {
    id: args.id,
    label: args.label,
    windowSec,
    opensAtMs: args.nowMs,
    expiresAtMs: args.nowMs + windowSec * 1000,
    yields,
  };
}

export function isBlitzOrderOpen(order: BlitzOrder, nowMs: number): boolean {
  return nowMs >= order.opensAtMs && nowMs <= order.expiresAtMs;
}

export interface CompleteArgs {
  order: BlitzOrder;
  bucket: ManualCompletionBucket;
  nowMs: number;
  /** Gleitendes Fenster der gemeinsamen Degressionsquelle (Teil 2 liefert den Wert). */
  decayWindowMs: number;
}

/**
 * Loest einen Blitz-Auftrag EINMAL ein: registriert in der geteilten Bucket-Quelle
 * und liefert das rein semantische Ereignis. Abgelaufen -> null: keine Buchung,
 * keine Strafe (NREF — Verstreichen bleibt folgenlos).
 */
export function completeBlitzOrder(args: CompleteArgs): BlitzCompletedEvent | null {
  if (!isBlitzOrderOpen(args.order, args.nowMs)) return null;
  const stepIndex = registerManualCompletion(args.bucket, args.nowMs, args.decayWindowMs);
  return {
    kind: 'blitzCompleted',
    orderId: args.order.id,
    label: args.order.label,
    amount: blitzGainForStep(stepIndex),
    origin: 'microCommitment',
    stepIndex,
    atMs: args.nowMs,
  };
}

/** Frische, leere Bucket — Konvenienzfassade fuer Engines, die eine anlegen wollen. */
export function createSharedManualBucket(): ManualCompletionBucket {
  return createManualBucket();
}
