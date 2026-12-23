// merchant — Tages-Haendler der Aether-Chronik (Stufe 1): 0-RNG-Rotation,
// Marken-Kauf und direktes Staub-Crafting. Die Tagesrotation ist eine
// reine Funktion des dayKey (FNV-Hash + Mulberry32) — kein verdeckter
// Zufall, voll transparent. // @req REQ-TCG-05

import { tcg } from '../../config/jamParameters.ts';
import { hashString, mulberry32 } from './packs.ts';
import {
  allCards,
  cardById,
  isPlaysetComplete,
  acquireCopy,
  copyLimitOf,
  ownedCopies,
} from './collection.ts';
import type { TcgMerchantOffer, TcgRarity, TcgState } from './tcgTypes.ts';

/** Rotations-Reihenfolge der Seltenheiten (1 Angebot je Stufe). // @req REQ-TCG-05 */
const ROTATION_RARITIES: readonly TcgRarity[] = ['rare', 'epic', 'legendary']; // @req REQ-TCG-05

/**
 * Die 3 Angebote des Kalendertags: je Seltenheit (R/E/L) eine Karte,
 * deterministisch aus dem dayKey-Seed gewaehlt; Playset-volle Karten
 * werden UEBERSPRUNGEN (das Angebot entfaellt ehrlich, statt Muell zu
 * verkaufen). Rein funktionale Sicht — sold-Flags liest der Aufrufer aus
 * dem merchantSoldKeys-Ledger. // @req REQ-TCG-05
 */
export function offersForDay(
  dayKey: string,
  tcgState: Pick<TcgState, 'owned'>,
  includeWave2 = false,
): readonly TcgMerchantOffer[] {
  const rng = mulberry32(hashString(`tcg-merchant:${dayKey}`)); // @req REQ-TCG-05
  const offers: TcgMerchantOffer[] = []; // @req REQ-TCG-05
  for (const rarity of ROTATION_RARITIES) {
    const candidates = allCards(includeWave2).filter(
      (card) => card.rarity === rarity && !isPlaysetComplete(tcgState, card.id),
    ); // @req REQ-TCG-05, REQ-TCG-18
    if (candidates.length === 0) continue; // @req REQ-TCG-05 — Tier erschöpft: ehrlich aussetzen
    const chosen = candidates[Math.floor(rng() * candidates.length) % candidates.length]; // @req REQ-TCG-05
    offers.push({
      cardId: chosen.id, // @req REQ-TCG-05
      price: tcg.merchant.priceByRarity[chosen.rarity], // @req REQ-TCG-05
      sold: false, // @req REQ-TCG-05 — Ledger entscheidet unten
    }); // @req REQ-TCG-05
  }
  return offers; // @req REQ-TCG-05
}

/** Sold-Pruefung gegen den Ledger (Key `<dayKey>:<cardId>`). // @req REQ-TCG-05 */
export function isOfferSold(tcgState: TcgState, dayKey: string, cardId: string): boolean {
  return tcgState.merchantSoldKeys.includes(`${dayKey}:${cardId}`); // @req REQ-TCG-05
}

/** Kauf-Verdict (freundliche Ablehnung, null Diff). // @req REQ-TCG-05 */
export type MerchantBuyVerdict =
  | { accepted: true; owned: Record<string, number>; marks: number; dust: number; melted: boolean; dustGained: number } // @req REQ-TCG-05
  | { accepted: false; reason: 'unsoldOffer' | 'alreadySold' | 'tooPoor' | 'unknownCard' }; // @req REQ-TCG-05

/**
 * Kauft ein Tagesangebot: Marken debitieren, Kopie erwerben (Playset-voll
 * => sofortige Schmelze, ehrlich), Ledger-Key setzen. // @req REQ-TCG-05
 */
export function buyMerchantOffer(
  tcgState: TcgState,
  dayKey: string,
  cardId: string,
): MerchantBuyVerdict {
  const offer = offersForDay(dayKey, tcgState).find((o) => o.cardId === cardId); // @req REQ-TCG-05
  if (offer === undefined) return { accepted: false, reason: 'unsoldOffer' }; // @req REQ-TCG-05
  if (isOfferSold(tcgState, dayKey, cardId)) return { accepted: false, reason: 'alreadySold' }; // @req REQ-TCG-05
  if (tcgState.marks < offer.price) return { accepted: false, reason: 'tooPoor' }; // @req REQ-TCG-05
  const card = cardById(cardId); // @req REQ-TCG-05
  if (card === null) return { accepted: false, reason: 'unknownCard' }; // @req REQ-TCG-05
  const acquired = acquireCopy(tcgState, cardId); // @req REQ-TCG-05
  return {
    accepted: true, // @req REQ-TCG-05
    owned: acquired.owned, // @req REQ-TCG-05
    marks: tcgState.marks - offer.price, // @req REQ-TCG-05
    dust: tcgState.dust + acquired.dustGained, // @req REQ-TCG-05
    melted: acquired.melted, // @req REQ-TCG-05
    dustGained: acquired.dustGained, // @req REQ-TCG-05
  }; // @req REQ-TCG-05
}

/** Craft-Verdict (freundliche Ablehnung, null Diff). // @req REQ-TCG-05 */
export type CraftVerdict =
  | { accepted: true; owned: Record<string, number>; dust: number; melted: boolean; dustGained: number } // @req REQ-TCG-05
  | { accepted: false; reason: 'unknownCard' | 'tooPoor' | 'nothingToGain' }; // @req REQ-TCG-05

/**
 * Craftet eine Karte direkt aus Staub: Preis nach Seltenheit; bei vollem
 * Playset ist der Versuch ehrlich sinnlos (nothingToGain) — null Diff.
 * // @req REQ-TCG-05
 */
export function craftCardDirect(tcgState: TcgState, cardId: string): CraftVerdict {
  const card = cardById(cardId); // @req REQ-TCG-05
  if (card === null) return { accepted: false, reason: 'unknownCard' }; // @req REQ-TCG-05
  if (isPlaysetComplete(tcgState, cardId)) return { accepted: false, reason: 'nothingToGain' }; // @req REQ-TCG-05
  const price = tcg.craftDust[card.rarity]; // @req REQ-TCG-05
  if (tcgState.dust < price) return { accepted: false, reason: 'tooPoor' }; // @req REQ-TCG-05
  const acquired = acquireCopy(tcgState, cardId); // @req REQ-TCG-05
  return {
    accepted: true, // @req REQ-TCG-05
    owned: acquired.owned, // @req REQ-TCG-05
    dust: tcgState.dust - price + acquired.dustGained, // @req REQ-TCG-05
    melted: acquired.melted, // @req REQ-TCG-05
    dustGained: acquired.dustGained, // @req REQ-TCG-05
  }; // @req REQ-TCG-05
}

/** Kopiengrenze einer Karte (Forward der Collection-Domäne). // @req REQ-TCG-05 */
export function merchantCopyLimit(cardId: string): number {
  return copyLimitOf(cardId); // @req REQ-TCG-05
}

/** Besitz-Lesung (Forward). // @req REQ-TCG-05 */
export function merchantOwnedCopies(tcgState: TcgState, cardId: string): number {
  return ownedCopies(tcgState, cardId); // @req REQ-TCG-05
}
