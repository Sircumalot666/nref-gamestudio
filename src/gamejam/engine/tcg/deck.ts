// deck — Deckbau-Domaene der Aether-Chronik (Stufe 2): reine Validierung,
// Kurven-Aggregation und Legalitaetspruefung nach den unverrueckbaren
// Regeln (15 Karten, Kopien-Deckel, Legendary-Limit, Fraktions-Limit).
// // @req REQ-TCG-09

import { tcg } from '../../config/jamParameters.ts';
import { allCards, cardById, ownedCopies } from './collection.ts';
import type { TcgFaction, TcgRarity } from './tcgTypes.ts';

/** Verletzungsmeldung (Klartext, maschinenlesbar). // @req REQ-TCG-09 */
export interface DeckViolation {
  code: 'size' | 'copies' | 'legendaryTotal' | 'factions' | 'ownership' | 'unknownCard'; // @req REQ-TCG-09
  message: string; // @req REQ-TCG-09
}

/** Validierungsbericht: legal = keine Verletzung. // @req REQ-TCG-09 */
export interface DeckReport {
  legal: boolean; // @req REQ-TCG-09
  violations: DeckViolation[]; // @req REQ-TCG-09
  curve: readonly number[]; // Laenge 8 (Index 0 ungenutzt, 1..7 Kosten) // @req REQ-TCG-09
  factions: TcgFaction[]; // genutzte Fraktionen (ohne Neutral) // @req REQ-TCG-09
  legendaryCount: number; // @req REQ-TCG-09
}

/**
 * Validiert ein Karten-Array gegen ALLE Deckregeln. `ownership` optional:
 * ohne Bestand (z. B. Starter-Vorlage) entfaellt die Besitz-Pruefung.
 * // @req REQ-TCG-09
 */
export function validateDeck(cards: readonly string[], collection?: { owned: Record<string, number> }): DeckReport {
  const rules = tcg.deckRules; // @req REQ-TCG-09
  const violations: DeckViolation[] = []; // @req REQ-TCG-09

  if (cards.length !== rules.size) {
    violations.push({ code: 'size', message: `Ein Deck braucht genau ${rules.size} Karten — aktuell ${cards.length}.` }); // @req REQ-TCG-09
  }

  const tally = new Map<string, number>(); // @req REQ-TCG-09
  for (const id of cards) {
    tally.set(id, (tally.get(id) ?? 0) + 1); // @req REQ-TCG-09
  }
  let legendaryTotal = 0; // @req REQ-TCG-09
  const factions = new Set<TcgFaction>(); // @req REQ-TCG-09
  for (const [id, count] of tally) {
    const card = cardById(id); // @req REQ-TCG-09
    if (card === null) {
      violations.push({ code: 'unknownCard', message: 'Unbekannte Karte im Deck.' }); // @req REQ-TCG-09
      continue; // @req REQ-TCG-09
    }
    if (collection !== undefined && ownedCopies({ owned: collection.owned }, id) < count) {
      violations.push({ code: 'ownership', message: `Von "${card.name}" besitzt du nicht genug Kopien.` }); // @req REQ-TCG-09
    }
    if (count > rules.maxCopies[card.rarity]) {
      violations.push({ code: 'copies', message: `"${card.name}" läuft höchstens ${rules.maxCopies[card.rarity]}x.` }); // @req REQ-TCG-09
    }
    if (card.rarity === 'legendary') legendaryTotal += count; // @req REQ-TCG-09
    if (card.faction !== 'neutral') factions.add(card.faction); // @req REQ-TCG-09
  }
  if (legendaryTotal > rules.maxLegendariesTotal) {
    violations.push({ code: 'legendaryTotal', message: `Höchstens ${rules.maxLegendariesTotal} Legendaries pro Deck.` }); // @req REQ-TCG-09
  }
  if (factions.size > rules.maxFactions) {
    violations.push({ code: 'factions', message: `Höchstens ${rules.maxFactions} Fraktionen (plus Neutral).` }); // @req REQ-TCG-09
  }

  const curve: number[] = [0, 0, 0, 0, 0, 0, 0, 0]; // @req REQ-TCG-09
  for (const id of cards) {
    const card = cardById(id); // @req REQ-TCG-09
    if (card !== null) curve[Math.min(7, Math.max(1, Math.floor(card.cost)))] += 1; // @req REQ-TCG-09
  }

  return { legal: violations.length === 0, violations, curve, factions: [...factions], legendaryCount: legendaryTotal }; // @req REQ-TCG-09
}

/** Das Starter-Deck als Report (immer legal). // @req REQ-TCG-09 */
export function starterDeckReport(): DeckReport {
  return validateDeck(tcg.starterDeck as readonly string[]); // @req REQ-TCG-09
}

/** Durchschnittskosten der Kurve (eine Nachkommastelle fuer UI-Rundung). // @req REQ-TCG-09 */
export function averageCurveCost(curve: readonly number[]): number {
  let total = 0; // @req REQ-TCG-09
  let count = 0; // @req REQ-TCG-09
  for (let cost = 1; cost <= 7; cost += 1) {
    total += cost * curve[cost]; // @req REQ-TCG-09
    count += curve[cost]; // @req REQ-TCG-09
  }
  return count === 0 ? 0 : Math.round((total / count) * 10) / 10; // @req REQ-TCG-09
}

/** Alle Karten sortiert fuer den Picker (Kosten, dann Name). // @req REQ-TCG-15 */
export function pickerCatalog(): { id: string; name: string; cost: number; rarity: TcgRarity; faction: TcgFaction; owned: number }[] {
  return allCards()
    .map((card) => ({
      id: card.id, // @req REQ-TCG-15
      name: card.name, // @req REQ-TCG-15
      cost: card.cost, // @req REQ-TCG-15
      rarity: card.rarity, // @req REQ-TCG-15
      faction: card.faction, // @req REQ-TCG-15
      owned: 0, // vom Aufrufer befuellt // @req REQ-TCG-15
    }))
    .sort((a, b) => a.cost - b.cost || a.name.localeCompare(b.name, 'de')); // @req REQ-TCG-15
}
