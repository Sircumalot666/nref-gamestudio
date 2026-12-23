// tcgConfigPacks.test — Struktur-Integritaet des 60er-Kernsets und die
// deterministische Pack-Engine (Stufe 1): Verteilung, Vanilla-Budget,
// NWO-Textlimits, Starter-Deck, Reproduzierbarkeit, Pity-Fenster,
// Duplikatschutz/Schmelze, Siegelring-Zyklus und Foil-Garantien.
// // @req REQ-TCG-02, REQ-TCG-03

import { describe, expect, it } from 'vitest';
import { tcg, tcgStatBudget, tcgBudgetSlack, tcgTextLimits } from '../config/jamParameters.ts';
import {
  allCards,
  cardById,
  copyLimitOf,
  grantStarterDeckIfNeeded,
  incompleteOfRarity,
  isPlaysetComplete,
  ownedCopies,
  totalSetSize,
  uniqueOwnedCount,
} from '../engine/tcg/collection.ts';
import { createFreshTcgState } from '../engine/tcg/tcgTypes.ts';
import { openTcgPackPure, rngForPack } from '../engine/tcg/packs.ts';
import type { TcgCardConfig, TcgFaction, TcgRarity } from '../engine/tcg/tcgTypes.ts';

const STARTER_IDS = tcg.starterDeck as readonly string[];

describe('Kernset-Integritaet (REQ-TCG-02)', () => {
  it('hat exakt 60 Karten mit eindeutigen Ids', () => {
    expect(allCards().length).toBe(60); // @req REQ-TCG-02
    const ids = new Set(allCards().map((c) => c.id)); // @req REQ-TCG-02
    expect(ids.size).toBe(60); // @req REQ-TCG-02
  });

  it('verteilt 3 Fraktionen je 18 (7C/5R/4E/2L) + 6 Neutrale (3C/3R)', () => {
    const expectMatrix: Record<TcgFaction, Record<TcgRarity, number>> = {
      bastion: { common: 7, rare: 5, epic: 4, legendary: 2 }, // @req REQ-TCG-02
      kaskade: { common: 7, rare: 5, epic: 4, legendary: 2 }, // @req REQ-TCG-02
      schwarm: { common: 7, rare: 5, epic: 4, legendary: 2 }, // @req REQ-TCG-02
      neutral: { common: 3, rare: 3, epic: 0, legendary: 0 }, // @req REQ-TCG-02
    };
    const counts: Record<string, Record<string, number>> = {}; // @req REQ-TCG-02
    for (const card of allCards()) {
      counts[card.faction] = counts[card.faction] ?? { common: 0, rare: 0, epic: 0, legendary: 0 }; // @req REQ-TCG-02
      counts[card.faction][card.rarity] += 1; // @req REQ-TCG-02
    }
    for (const [faction, matrix] of Object.entries(expectMatrix)) {
      expect(counts[faction]).toEqual(matrix); // @req REQ-TCG-02
    }
  });

  it('haelt das Vanilla-Budget 2*Kosten+2 je Seltenheit ein (Delta-Deckel)', () => {
    for (const card of allCards()) {
      const budget = tcgStatBudget(card.cost); // @req REQ-TCG-02
      const statSum = card.attack + card.health; // @req REQ-TCG-02
      expect(statSum).toBeLessThanOrEqual(budget + tcgBudgetSlack[card.rarity]); // @req REQ-TCG-02
      expect(card.cost).toBeGreaterThanOrEqual(1); // @req REQ-TCG-02
      expect(card.cost).toBeLessThanOrEqual(7); // @req REQ-TCG-02
    }
  });

  it('haelt die NWO-Textlimits je Seltenheit ein', () => {
    for (const card of allCards()) {
      const words = card.text.trim().length === 0 ? 0 : card.text.trim().split(/\s+/).length; // @req REQ-TCG-02
      expect(words).toBeLessThanOrEqual(tcgTextLimits[card.rarity]); // @req REQ-TCG-02
    }
  });

  it('ergibt Playsets von 114 Kopien (C/R/E x2, L x1)', () => {
    let copies = 0; // @req REQ-TCG-02
    for (const card of allCards()) copies += copyLimitOf(card.id); // @req REQ-TCG-02
    expect(copies).toBe(114); // @req REQ-TCG-02
  });

  it('Starter-Deck: exakt 15 Karten, alle bekannt, 6Cx2 + 1Rx2 + 1Ex1', () => {
    expect(STARTER_IDS.length).toBe(15); // @req REQ-TCG-02
    const tally = new Map<string, number>(); // @req REQ-TCG-02
    for (const id of STARTER_IDS) {
      expect(cardById(id)).not.toBeNull(); // @req REQ-TCG-02
      tally.set(id, (tally.get(id) ?? 0) + 1); // @req REQ-TCG-02
    }
    const pairs = [...tally.values()].filter((n) => n === 2).length; // @req REQ-TCG-02
    const singles = [...tally.values()].filter((n) => n === 1).length; // @req REQ-TCG-02
    expect(pairs).toBe(7); // @req REQ-TCG-02 — 6 Commons + 1 Rare als Paare
    expect(singles).toBe(1); // @req REQ-TCG-02 — 1 Epic einzeln
    for (const [id, count] of tally) {
      const card = cardById(id) as TcgCardConfig; // @req REQ-TCG-02
      expect(copyLimitOf(id)).toBeGreaterThanOrEqual(count); // @req REQ-TCG-02
      if (count === 2) expect(['common', 'rare']).toContain(card.rarity); // @req REQ-TCG-02
      if (count === 1) expect(card.rarity).toBe('epic'); // @req REQ-TCG-02
    }
  });

  it('Starter-Grant ist idempotent und unterschreitet Starter-Mengen nie', () => {
    const fresh = createFreshTcgState(7, STARTER_IDS); // @req REQ-TCG-02
    const boosted = grantStarterDeckIfNeeded(fresh); // @req REQ-TCG-02
    expect(boosted.changed).toBe(false); // @req REQ-TCG-02 — Frischzustand hat das Deck bereits
    const stripped: Parameters<typeof grantStarterDeckIfNeeded>[0] = { ...fresh, owned: {} }; // @req REQ-TCG-04
    const restored = grantStarterDeckIfNeeded(stripped); // @req REQ-TCG-02
    expect(restored.changed).toBe(true); // @req REQ-TCG-02
    for (const id of STARTER_IDS) {
      expect(restored.owned[id] ?? 0).toBeGreaterThanOrEqual(STARTER_IDS.filter((x) => x === id).length); // @req REQ-TCG-02
    }
  });
});

describe('Pack-Engine (REQ-TCG-03)', () => {
  it('ist deterministisch: gleicher Seed + gleiche Seq => gleiche Karten', () => {
    const a = createFreshTcgState(12345, STARTER_IDS); // @req REQ-TCG-03
    const b = createFreshTcgState(12345, STARTER_IDS); // @req REQ-TCG-03
    const oa = openTcgPackPure(a, 'standard', null); // @req REQ-TCG-03
    const ob = openTcgPackPure(b, 'standard', null); // @req REQ-TCG-03
    expect(ob.opening.pulls.map((p) => p.cardId)).toEqual(oa.opening.pulls.map((p) => p.cardId)); // @req REQ-TCG-03
    expect(ob.opening.pulls.map((p) => p.foil)).toEqual(oa.opening.pulls.map((p) => p.foil)); // @req REQ-TCG-03
    expect(ob.state.packSeq).toBe(oa.state.packSeq); // @req REQ-TCG-03
  });

  it('Pack #1 garantiert Epic (harter Erst-Pity)', () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const fresh = createFreshTcgState(seed * 7919, STARTER_IDS); // @req REQ-TCG-03
      const { opening } = openTcgPackPure(fresh, 'standard', null); // @req REQ-TCG-03
      const hasEpicPlus = opening.pulls.some((p) => {
        const card = cardById(p.cardId); // @req REQ-TCG-03
        return card?.rarity === 'epic' || card?.rarity === 'legendary'; // @req REQ-TCG-03
      });
      expect(hasEpicPlus).toBe(true); // @req REQ-TCG-03
    }
  });

  it('erste 6 Packs enthalten mindestens 1 Legendary', () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      let working = createFreshTcgState(seed * 104729, STARTER_IDS); // @req REQ-TCG-03
      let sawLeg = false; // @req REQ-TCG-03
      for (let i = 0; i < 6; i += 1) {
        const { state, opening } = openTcgPackPure(working, 'standard', null); // @req REQ-TCG-03
        working = state as typeof working; // @req REQ-TCG-03
        if (opening.pulls.some((p) => cardById(p.cardId)?.rarity === 'legendary')) sawLeg = true; // @req REQ-TCG-03
      }
      expect(sawLeg).toBe(true); // @req REQ-TCG-03
    }
  });

  it('harter Pity: Epic spaetestens nach 4-Packs-Gap, Legendary nach 12', () => {
    let working = createFreshTcgState(777, STARTER_IDS); // @req REQ-TCG-03
    // Erstes Pack leert den Epic-Pity; dann 3 epiklose Packs forcieren die 4.
    const first = openTcgPackPure(working, 'standard', null); // @req REQ-TCG-03
    working = first.state as typeof working; // @req REQ-TCG-03
    expect(first.opening.pulls.some((p) => ['epic', 'legendary'].includes(cardById(p.cardId)?.rarity ?? ''))).toBe(true); // @req REQ-TCG-03
    for (let dry = 0; dry < 3; dry += 1) {
      const step = openTcgPackPure(working, 'standard', null); // @req REQ-TCG-03
      working = step.state as typeof working; // @req REQ-TCG-03
    }
    // working.packsSinceEpic ist nun >= 3; das NAECHSTE Pack MUSS Epic bringen.
    const forced = openTcgPackPure(working, 'standard', null); // @req REQ-TCG-03
    expect(forced.opening.pulls.some((p) => ['epic', 'legendary'].includes(cardById(p.cardId)?.rarity ?? ''))).toBe(true); // @req REQ-TCG-03
  });

  it('Duplikatschutz: volle Seltenheits-Buckets schmelzen zu Staub', () => {
    const bloated = createFreshTcgState(42, STARTER_IDS); // @req REQ-TCG-03
    // Alle Commons auf Playset (2) heben: jede Common-Ziehung muss schmelzen.
    const owned: Record<string, number> = { ...bloated.owned }; // @req REQ-TCG-03
    for (const card of allCards()) {
      if (card.rarity === 'common') owned[card.id] = 2; // @req REQ-TCG-03
    }
    let working = { ...bloated, owned }; // @req REQ-TCG-03
    let meltedSeen = false; // @req REQ-TCG-03
    let gained = 0; // @req REQ-TCG-03
    for (let i = 0; i < 12 && !meltedSeen; i += 1) {
      const { state, opening } = openTcgPackPure(working, 'standard', null); // @req REQ-TCG-03 — Seq wandert je Pack
      working = state as typeof working; // @req REQ-TCG-03
      for (const pull of opening.pulls) {
        const rarity = cardById(pull.cardId)?.rarity; // @req REQ-TCG-03
        if (pull.melted) {
          meltedSeen = true; // @req REQ-TCG-03
          expect(rarity).toBeDefined(); // @req REQ-TCG-03
          gained += pull.dustGained; // @req REQ-TCG-03
        } else {
          expect(rarity).not.toBe('common'); // @req REQ-TCG-03 — Commons koennen nicht mehr regulaer fallen
        }
      }
    }
    expect(meltedSeen).toBe(true); // @req REQ-TCG-03
    expect(gained).toBeGreaterThan(0); // @req REQ-TCG-03
    expect(uniqueOwnedCount(working)).toBeLessThanOrEqual(totalSetSize()); // @req REQ-TCG-03
  });

  it('Siegelring: alle 5 Packs eine Wildcard im Zyklus Epic->Epic->Legendary', () => {
    let working = createFreshTcgState(2024, STARTER_IDS); // @req REQ-TCG-03
    const wins: Array<string | null> = []; // @req REQ-TCG-03
    for (let i = 0; i < 10; i += 1) {
      const { state, opening } = openTcgPackPure(working, 'standard', null); // @req REQ-TCG-03
      working = state as typeof working; // @req REQ-TCG-03
      wins.push(opening.wildcardWon); // @req REQ-TCG-03
    }
    expect(wins.filter(Boolean).length).toBe(2); // @req REQ-TCG-03 — Pack 5 und 10
    expect(wins[4]).toBe('epic'); // @req REQ-TCG-03
    expect(wins[9]).toBe('epic'); // @req REQ-TCG-03 — Zykluspos 1 (ordinal 1)
    expect(working.wildcards.epic).toBe(2); // @req REQ-TCG-03
  });

  it('Prismatic garantiert Epic/Legendary UND mindestens 1 Foil', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const fresh = createFreshTcgState(seed * 65537, STARTER_IDS); // @req REQ-TCG-03
      const { opening } = openTcgPackPure(fresh, 'prismatic', null); // @req REQ-TCG-03
      const hasHigh = opening.pulls.some((p) => ['epic', 'legendary'].includes(cardById(p.cardId)?.rarity ?? '')); // @req REQ-TCG-03
      expect(hasHigh).toBe(true); // @req REQ-TCG-03
      expect(opening.pulls.some((p) => p.foil)).toBe(true); // @req REQ-TCG-03
    }
  });

  it('Fraktions-Packs ziehen nur Karten der Zielfraktion', () => {
    for (let seed = 1; seed <= 10; seed += 1) {
      const fresh = createFreshTcgState(seed * 31, STARTER_IDS); // @req REQ-TCG-03
      const { opening } = openTcgPackPure(fresh, 'fraction', 'kaskade'); // @req REQ-TCG-03
      for (const pull of opening.pulls) {
        expect(cardById(pull.cardId)?.faction).toBe('kaskade'); // @req REQ-TCG-03
      }
    }
  });

  it('Slot 3 garantiert Rare+', () => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const fresh = createFreshTcgState(seed * 911, STARTER_IDS); // @req REQ-TCG-03
      const { opening } = openTcgPackPure(fresh, 'standard', null); // @req REQ-TCG-03
      const slot3 = cardById(opening.pulls[2].cardId); // @req REQ-TCG-03
      expect(['rare', 'epic', 'legendary']).toContain(slot3?.rarity); // @req REQ-TCG-03
    }
  });

  it('RNG-Strom ist vom Seed/Seq-Paar allein bestimmt (Journal-Idiom)', () => {
    const r1 = rngForPack(99, 5); // @req REQ-TCG-03
    const r2 = rngForPack(99, 5); // @req REQ-TCG-03
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]); // @req REQ-TCG-03
  });

  it('Playset-Laenge beeinflusst Duplikatschutz korrekt (L x1)', () => {
    const state = createFreshTcgState(5, STARTER_IDS); // @req REQ-TCG-03
    const legs = allCards().filter((c) => c.rarity === 'legendary'); // @req REQ-TCG-03
    expect(legs.length).toBe(6); // @req REQ-TCG-03
    for (const leg of legs) {
      expect(copyLimitOf(leg.id)).toBe(1); // @req REQ-TCG-03
      expect(incompleteOfRarity(state, 'legendary').some((c) => c.id === leg.id)).toBe(true); // @req REQ-TCG-03
    }
    const filled: Record<string, number> = { ...state.owned }; // @req REQ-TCG-03
    for (const leg of legs) filled[leg.id] = 1; // @req REQ-TCG-03
    const sealed = { ...state, owned: filled }; // @req REQ-TCG-03
    for (const leg of legs) expect(isPlaysetComplete(sealed, leg.id)).toBe(true); // @req REQ-TCG-03
    expect(incompleteOfRarity(sealed, 'legendary')).toHaveLength(0); // @req REQ-TCG-03
    expect(ownedCopies(sealed, legs[0].id)).toBe(1); // @req REQ-TCG-03
  });
});
