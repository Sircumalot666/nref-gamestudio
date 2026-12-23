// endgame — Endspiel-Domäne der Aether-Chronik (Stufe 3): Album-Meilensteine,
// taegliches Boss-Kopfgeld und die Prismatik-Rahmen-Union der Siegel-Siege.
// Reine Funktionen; die Ledgers bewachten Exactly-once-Semantik.
// // @req REQ-TCG-20, REQ-TCG-21, REQ-TCG-19

import { tcg } from '../../config/jamParameters.ts';
import { allCards, copyLimitOf, ownedCopies } from './collection.ts';
import type { TcgFaction, TcgState } from './tcgTypes.ts';

/** Ergebnis einer Meilenstein-Bewertung. // @req REQ-TCG-20 */
export interface MilestoneHarvest {
  claims: string[]; // neue Ledger-Keys (milestone:<id> / faction:<faction>) // @req REQ-TCG-20
  dust: number; // Staub-Summe der neuen Claims // @req REQ-TCG-20
  cardBacks: string[]; // neue Ruecken // @req REQ-TCG-20
  boardStyles: string[]; // neue Brett-Stile // @req REQ-TCG-20
}

/**
 * Bewertet ALLE Meilensteine gegen den aktuellen Sammlungsstand; nur NOCH
 * NICHT verzeichnete Claims zahlen (Ledger-Idempotenz). // @req REQ-TCG-20
 */
export function evaluateMilestones(tcgState: TcgState, uniqueOwned: number, includeWave2: boolean): MilestoneHarvest {
  const claims: string[] = []; // @req REQ-TCG-20
  let dust = 0; // @req REQ-TCG-20
  const cardBacks: string[] = []; // @req REQ-TCG-20
  const boardStyles: string[] = []; // @req REQ-TCG-20

  for (const milestone of tcg.milestones) {
    const ledgerKey = `milestone:${milestone.id}`; // @req REQ-TCG-20
    if (tcgState.milestoneLedger.includes(ledgerKey)) continue; // @req REQ-TCG-20
    if (uniqueOwned < milestone.threshold) continue; // @req REQ-TCG-20
    claims.push(ledgerKey); // @req REQ-TCG-20
    dust += milestone.rewardDust; // @req REQ-TCG-20
    if (milestone.rewardCardBack !== null) cardBacks.push(milestone.rewardCardBack); // @req REQ-TCG-20
    if (milestone.rewardBoardStyle !== null) boardStyles.push(milestone.rewardBoardStyle); // @req REQ-TCG-20
  }

  // Komplette Fraktionen (Playset voll) — Welle II zaehlt, wenn freigeschaltet.
  // // @req REQ-TCG-20
  const factions: readonly TcgFaction[] = ['bastion', 'kaskade', 'schwarm']; // @req REQ-TCG-20
  for (const faction of factions) {
    const ledgerKey = `faction:${faction}`; // @req REQ-TCG-20
    if (tcgState.milestoneLedger.includes(ledgerKey)) continue; // @req REQ-TCG-20
    const roster = allCards(includeWave2).filter((card) => card.faction === faction); // @req REQ-TCG-20
    if (roster.length === 0) continue; // @req REQ-TCG-20
    const complete = roster.every((card) => ownedCopies(tcgState, card.id) >= copyLimitOf(card.id)); // @req REQ-TCG-20
    if (!complete) continue; // @req REQ-TCG-20
    claims.push(ledgerKey); // @req REQ-TCG-20
    dust += tcg.factionCompleteDust; // @req REQ-TCG-20
  }

  return { claims, dust, cardBacks, boardStyles }; // @req REQ-TCG-20
}

/** Kopfgeld heute noch zu holen? // @req REQ-TCG-21 */
export function canClaimBounty(tcgState: TcgState, dayKey: string): boolean {
  return !tcgState.bountyDays.includes(dayKey); // @req REQ-TCG-21
}

/**
 * Prismatik-Rahmen-Union: die Karten des siegreichen Decks ergänzen die
 * bestehenden Frames (keine Dubletten). // @req REQ-TCG-19
 */
export function unitePrismFrames(existing: readonly string[], deckCards: readonly string[]): string[] {
  const united = new Set(existing); // @req REQ-TCG-19
  for (const cardId of deckCards) united.add(cardId); // @req REQ-TCG-19
  return [...united]; // @req REQ-TCG-19
}
