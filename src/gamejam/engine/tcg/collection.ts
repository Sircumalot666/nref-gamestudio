// collection — Sammlungs-Domäne der Aether-Chronik (Stufe 1): reine,
// deterministische Funktionen ueber Besitz, Playsets, Foils und dem
// 100%-Duplikatschutz. Alle Mengen sind ganze Zahlen; die Playset-Groesse
// und das Kartenset leben ausschliesslich in jamParameters.tcg.
// // @req REQ-TCG-02, REQ-TCG-03, REQ-TCG-04

import { tcg } from '../../config/jamParameters.ts';
import type { TcgCardConfig, TcgRarity, TcgState } from './tcgTypes.ts';

/** Karten-Id -> Datensatz (Lookup-Map, lazily aufgebaut). // @req REQ-TCG-02 */
const CARD_INDEX: ReadonlyMap<string, TcgCardConfig> = new Map(
  tcg.cardSet.map((card) => [card.id, card]), // @req REQ-TCG-02
);

/** Bekannte Karten-Id? // @req REQ-TCG-02 */
export function isKnownCardId(id: string): boolean {
  return CARD_INDEX.has(id); // @req REQ-TCG-02
}

/** Datensatz einer Karte oder null bei fremder Id. // @req REQ-TCG-02 */
export function cardById(id: string): TcgCardConfig | null {
  return CARD_INDEX.get(id) ?? null; // @req REQ-TCG-02
}

/** Alle Karten des Sets in Definitionsreihenfolge (Welle II optional). // @req REQ-TCG-02, REQ-TCG-18 */
export function allCards(includeWave2 = false): readonly TcgCardConfig[] {
  if (!includeWave2) return tcg.cardSet.filter((card) => card.wave !== 2); // @req REQ-TCG-18
  return tcg.cardSet; // @req REQ-TCG-18
}

/** Ist Welle II freigeschaltet (Boss-5-Sieg)? // @req REQ-TCG-18 */
export function isWave2Unlocked(bossVictories: readonly string[]): boolean {
  return bossVictories.includes('boss:boss5'); // @req REQ-TCG-18
}

/** Groesse des sammelbaren Sets (60 bzw. 84). // @req REQ-TCG-02, REQ-TCG-18 */
export function totalSetSize(includeWave2 = false): number {
  return allCards(includeWave2).length; // @req REQ-TCG-18
}

/** Playset-Kopiengrenze einer Seltenheit (C/R/E 2, L 1). // @req REQ-TCG-02 */
export function playsetSizeOf(rarity: TcgRarity): number {
  return tcg.playsetSize[rarity]; // @req REQ-TCG-02
}

/** Kopiangrenze einer konkreten Karte. // @req REQ-TCG-02 */
export function copyLimitOf(cardId: string): number {
  const card = cardById(cardId); // @req REQ-TCG-02
  return card === null ? 0 : playsetSizeOf(card.rarity); // @req REQ-TCG-02
}

/** Aktuelle Kopienzahl einer Karte (fehlende Eintraege = 0). // @req REQ-TCG-04 */
export function ownedCopies(collection: Pick<TcgState, 'owned'>, cardId: string): number {
  const value = collection.owned[cardId]; // @req REQ-TCG-04
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0; // @req REQ-TCG-04
}

/** Foil-Kopienzahl einer Karte. // @req REQ-TCG-04 */
export function foiledCopies(collection: Pick<TcgState, 'foiled'>, cardId: string): number {
  const value = collection.foiled[cardId]; // @req REQ-TCG-04
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0; // @req REQ-TCG-04
}

/** Einzigartig besessene Karten (Sammlung X/60 bzw. X/84). // @req REQ-TCG-04, REQ-TCG-18 */
export function uniqueOwnedCount(collection: TcgState, includeWave2 = false): number {
  let count = 0; // @req REQ-TCG-04
  for (const card of allCards(includeWave2)) {
    if (ownedCopies(collection, card.id) > 0) count += 1; // @req REQ-TCG-04
  }
  return count; // @req REQ-TCG-04
}

/** Ist die Karte im Playset voll (Duplikatschutz-Grenze)? // @req REQ-TCG-03 */
export function isPlaysetComplete(collection: Pick<TcgState, 'owned'>, cardId: string): boolean {
  return ownedCopies(collection, cardId) >= copyLimitOf(cardId); // @req REQ-TCG-03
}

/** Karten einer Seltenheit, die noch NICHT im Playset voll sind (Welle optional). // @req REQ-TCG-03, REQ-TCG-18 */
export function incompleteOfRarity(collection: Pick<TcgState, 'owned'>, rarity: TcgRarity, includeWave2 = false): TcgCardConfig[] {
  return allCards(includeWave2).filter(
    (card) => card.rarity === rarity && !isPlaysetComplete(collection, card.id),
  ); // @req REQ-TCG-03
}

/** Karten einer Seltenheit (volles Bucket, Welle optional). // @req REQ-TCG-03, REQ-TCG-18 */
export function cardsOfRarity(rarity: TcgRarity, includeWave2 = false): TcgCardConfig[] {
  return allCards(includeWave2).filter((card) => card.rarity === rarity); // @req REQ-TCG-03
}

/**
 * EIN Kopienerwerb mit Duplikatschutz-Semantik: SolANGE der Playset offen
 * ist, wandert die Kopie regulaer in die Sammlung; ist er voll, schmilzt
 * die Ueberkopie SOFORT zu Staub (Melt-Tabelle). Rein funktional: neue
 * Records statt Mutation. // @req REQ-TCG-03
 */
export function acquireCopy(
  collection: Pick<TcgState, 'owned' | 'foiled'>,
  cardId: string,
): { owned: Record<string, number>; foiled: Record<string, number>; melted: boolean; dustGained: number } {
  const limit = copyLimitOf(cardId); // @req REQ-TCG-03
  const current = ownedCopies(collection, cardId); // @req REQ-TCG-03
  if (limit > 0 && current < limit) {
    return {
      owned: { ...collection.owned, [cardId]: current + 1 }, // @req REQ-TCG-03
      foiled: collection.foiled, // @req REQ-TCG-03
      melted: false, // @req REQ-TCG-03
      dustGained: 0, // @req REQ-TCG-03
    };
  }
  const card = cardById(cardId); // @req REQ-TCG-03
  const dust = card === null ? 0 : tcg.meltDust[card.rarity]; // @req REQ-TCG-03
  return { owned: collection.owned, foiled: collection.foiled, melted: true, dustGained: dust }; // @req REQ-TCG-03
}

/**
 * Foil-Registrierung (kosmetisch, ohne Playset-Deckel): Foils zaehlen
 * separat und verdraengen niemals normale Kopien. // @req REQ-TCG-03
 */
export function registerFoil(
  collection: Pick<TcgState, 'foiled'>,
  cardId: string,
): Record<string, number> {
  return { ...collection.foiled, [cardId]: foiledCopies(collection, cardId) + 1 }; // @req REQ-TCG-03
}

/**
 * Starter-Deck-Nachlass (Neutral-Load alter Saves): hebt den Besitz auf
 * MINDESTENS die Starter-Mengen an, unterschreitet sie nie; idempotent.
 * // @req REQ-TCG-02, REQ-TCG-04
 */
export function grantStarterDeckIfNeeded(
  collection: TcgState,
): { owned: Record<string, number>; changed: boolean } {
  let changed = false; // @req REQ-TCG-04
  const owned: Record<string, number> = { ...collection.owned }; // @req REQ-TCG-04
  for (const id of tcg.starterDeck) {
    const desired = starterRequiredCopies(id); // @req REQ-TCG-02
    if ((owned[id] ?? 0) < desired) {
      owned[id] = desired; // @req REQ-TCG-04
      changed = true; // @req REQ-TCG-04
    }
  }
  return { owned, changed }; // @req REQ-TCG-04
}

/** Soll-Kopien einer Starter-Id im Starter-Deck. // @req REQ-TCG-02 */
function starterRequiredCopies(cardId: string): number {
  let count = 0; // @req REQ-TCG-02
  for (const id of tcg.starterDeck) {
    if (id === cardId) count += 1; // @req REQ-TCG-02
  }
  return count; // @req REQ-TCG-02
}


