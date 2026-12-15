// Coupon-Schmiede-Datenmodell: drei Größen (schlicht/glänzend/golden), deren
// Kosten an echte Aufwandsgrößen gekoppelt sind (Auflage 7 — wenige Blitze /
// ein Fokus / ein Hauptziel-Beitrag; keine Lotterie, keine Scheinrabatte).
// Gutscheine tragen strukturbedingt KEIN Ablaufdatum; Einlösen setzt lediglich
// redeemedAtMs und lässt den Historieneintrag unangetastet bestehen.
// // @req REQ-GJ-26

import { forge } from '../../config/jamParameters.ts';
import type { Coupon, CouponForgeState, CouponTier } from '../simTypes.ts';

export type { CouponForgeState };

/** Feste Tier-Reihenfolge (aufsteigender Aufwandsanker). */
export const TIERS: readonly CouponTier[] = ['schlicht', 'glaenzend', 'golden'];

/**
 * Drei neutrale Standardtextvorschläge — Anzahl ist an forge.standardTemplates
 * gekoppelt; die UI (Paket C) darf eigene Texte erfragen, dies ist der Fallback.
 */
export const STANDARD_TEMPLATES: readonly string[] = [
  'Ein ruhiger Spaziergang',
  'Eine Stunde Lieblingsmusik',
  'Ein langsames Frühstück',
];

/** Kostenanker des Tiers — exakt die Aufwandsverankerung aus Auflage 7. */
export function tierCost(tier: CouponTier): number {
  return forge.tierCostAnchors[tier];
}

export function createCouponForge(): CouponForgeState {
  return { seq: 0, coupons: [] };
}

function sanitizeTitle(raw: string | undefined): string {
  const cleaned = (raw ?? '').trim().slice(0, 80);
  return cleaned.length > 0 ? cleaned : (STANDARD_TEMPLATES[0] ?? 'Gutschein');
}

export interface ForgeArgs {
  tier: CouponTier;
  title?: string;
  nowMs: number;
  grantedFree: boolean;
}

/**
 * Schmiedet EINEN Gutschein. Kostenpflicht ist Sache des Rufers (Ledger) —
 * hier entsteht nur der Datensatz, absichtlich ohne jedes Verfallsfeld.
 */
export function forgeCoupon(state: CouponForgeState, args: ForgeArgs): Coupon {
  state.seq++;
  const coupon: Coupon = {
    id: `cpn-${state.seq}`,
    tier: args.tier,
    title: sanitizeTitle(args.title),
    forgedAtMs: args.nowMs,
    grantedFree: args.grantedFree,
    redeemedAtMs: null,
  };
  state.coupons.push(coupon);
  return coupon;
}

/**
 * Einlösen: setzt redeemedAtMs genau einmal; der Datensatz BLEIBT in der Liste
 * (Historie bleibt). Bereits eingelöste/unbekannte Kennungen: null.
 */
export function redeemCoupon(
  state: CouponForgeState,
  couponId: string,
  nowMs: number,
): Coupon | null {
  const coupon = state.coupons.find((c) => c.id === couponId);
  if (!coupon || coupon.redeemedAtMs !== null) return null;
  coupon.redeemedAtMs = nowMs;
  return coupon;
}

/** Verfügbar = noch nie eingelöst; Verfall existiert begrifflich nicht. */
export function availableCoupons(state: CouponForgeState): Coupon[] {
  return state.coupons.filter((c) => c.redeemedAtMs === null);
}
