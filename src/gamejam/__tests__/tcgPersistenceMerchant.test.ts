// tcgPersistenceMerchant.test — Save-Vertrag und Haendler (Stufe 1):
// Roundtrip-Symmetrie des tcg-Zweigs, Neutral-Load alter v4-Staende
// (Starter-Deck!), korrupte Verwerfungen, 0-RNG-Rotation, Kauf-Ledger,
// Playset-Schmelze beim Kauf und Craft-Preise.
// // @req REQ-TCG-04, REQ-TCG-05

import { describe, expect, it } from 'vitest';
import {
  loadVentureState,
  parseVentureSave,
  serializeVentureState,
  VENTURE_SAVE_KEY,
} from '../persistence/ventureSave.ts';
import { createFreshVentureState } from '../engine/ventureTypes.ts';
import { memoryStorage, T_TODAY } from './ventureTestUtils.ts';
import { tcg } from '../config/jamParameters.ts';
import { createFreshTcgState } from '../engine/tcg/tcgTypes.ts';
import { buyMerchantOffer, craftCardDirect, isOfferSold, offersForDay } from '../engine/tcg/merchant.ts';

const STARTER = tcg.starterDeck as readonly string[];

describe('Save-Vertrag tcg-Zweig (REQ-TCG-04)', () => {
  it('Roundtrip: serialize -> parse erhaelt Marken, Sammlung, Journal bitidentisch', () => {
    const state = createFreshVentureState(T_TODAY); // @req REQ-TCG-04
    state.tcg = {
      ...state.tcg, // @req REQ-TCG-04
      marks: 480, // @req REQ-TCG-04
      dust: 77, // @req REQ-TCG-04
      owned: { ...state.tcg.owned, 'kaskade-quellnymphe': 2, 'neutral-chronometer': 1 }, // @req REQ-TCG-04
      foiled: { 'bastion-wachposten': 1 }, // @req REQ-TCG-04
      packsOpened: 9, // @req REQ-TCG-04
      packsSinceEpic: 2, // @req REQ-TCG-04
      packsSinceLegendary: 5, // @req REQ-TCG-04
      packsIntoWildCycle: 3, // @req REQ-TCG-04
      wildcards: { epic: 1, legendary: 0 }, // @req REQ-TCG-04
      prismaticTokens: 2, // @req REQ-TCG-04
      packSeed: 314159, // @req REQ-TCG-04
      packSeq: 9, // @req REQ-TCG-04
      quarterUnitsPaidByDay: { '2026-12-17': 5 }, // @req REQ-TCG-04
      overflowDustUnitsByDay: { '2026-12-17': 2 }, // @req REQ-TCG-04
      kickoffDays: ['2026-12-17'], // @req REQ-TCG-04
      pulseDays: ['2026-12-17'], // @req REQ-TCG-04
      splitDays: ['split:abc'], // @req REQ-TCG-04
      introPackDays: ['2026-12-16'], // @req REQ-TCG-04
      merchantSoldKeys: ['2026-12-17:kaskade-gezeitenspeer'], // @req REQ-TCG-04
    };
    const blob = serializeVentureState(state); // @req REQ-TCG-04
    const parsed = parseVentureSave(blob); // @req REQ-TCG-04
    expect(parsed).not.toBeNull(); // @req REQ-TCG-04
    expect(parsed?.tcg).toEqual(state.tcg); // @req REQ-TCG-04
  });

  it('Alter v4-Stand OHNE tcg laedt neutral mit Starter-Deck', () => {
    const state = createFreshVentureState(T_TODAY); // @req REQ-TCG-04
    const blob = serializeVentureState(state); // @req REQ-TCG-04
    const raw = JSON.parse(blob) as Record<string, unknown>; // @req REQ-TCG-04
    delete raw.tcg; // @req REQ-TCG-04 — Alt-Shape simulieren
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: JSON.stringify(raw) }); // @req REQ-TCG-04
    const loaded = loadVentureState(storage, T_TODAY); // @req REQ-TCG-04
    expect(loaded.tcg.marks).toBe(0); // @req REQ-TCG-04
    expect(loaded.tcg.packsOpened).toBe(0); // @req REQ-TCG-04
    for (const id of STARTER) {
      expect(loaded.tcg.owned[id] ?? 0).toBeGreaterThanOrEqual(STARTER.filter((x) => x === id).length); // @req REQ-TCG-04
    }
  });

  it('Korrupte tcg-Felder verwerfen den GESAMTEN Stand', () => {
    const state = createFreshVentureState(T_TODAY); // @req REQ-TCG-04
    const blob = serializeVentureState(state); // @req REQ-TCG-04
    const poison = (mutation: (tcg: Record<string, unknown>) => void): string => {
      const raw = JSON.parse(blob) as Record<string, unknown>; // @req REQ-TCG-04
      mutation(raw.tcg as Record<string, unknown>); // @req REQ-TCG-04
      return JSON.stringify(raw); // @req REQ-TCG-04
    };
    expect(parseVentureSave(poison((t) => { t.marks = -5; }))).toBeNull(); // @req REQ-TCG-04
    expect(parseVentureSave(poison((t) => { t.owned = { 'totally-unknown': 1 }; }))).toBeNull(); // @req REQ-TCG-04
    expect(parseVentureSave(poison((t) => { t.packSeed = 1.5; }))).toBeNull(); // @req REQ-TCG-04
    expect(parseVentureSave(poison((t) => { t.kickoffDays = ['17.12.2026']; }))).toBeNull(); // @req REQ-TCG-04
    expect(parseVentureSave(poison((t) => { t.wildcards = { epic: 'x', legendary: 0 }; }))).toBeNull(); // @req REQ-TCG-04
  });
});

describe('Tages-Haendler (REQ-TCG-05)', () => {
  it('Rotation ist deterministisch je dayKey und bietet R/E/L-Preise', () => {
    const tcgState = createFreshTcgState(11, STARTER); // @req REQ-TCG-05
    const monday = offersForDay('2026-12-14', tcgState); // @req REQ-TCG-05
    const mondayAgain = offersForDay('2026-12-14', tcgState); // @req REQ-TCG-05
    expect(monday.map((o) => o.cardId)).toEqual(mondayAgain.map((o) => o.cardId)); // @req REQ-TCG-05
    expect(monday.length).toBe(tcg.merchant.offersPerDay); // @req REQ-TCG-05
    const priceTable = Object.values(tcg.merchant.priceByRarity).filter((p) => p > 0); // @req REQ-TCG-05
    for (const offer of monday) {
      expect(priceTable).toContain(offer.price); // @req REQ-TCG-05
    }
  });

  it('Kauf debitiert Marken, setzt den Ledger-Key und verkauft nur einmal', () => {
    const tcgState: ReturnType<typeof createFreshTcgState> = {
      ...createFreshTcgState(11, STARTER), // @req REQ-TCG-05
      marks: 1000, // @req REQ-TCG-05
    };
    const offers = offersForDay('2026-12-14', tcgState); // @req REQ-TCG-05
    const target = offers[0]; // @req REQ-TCG-05
    expect(isOfferSold(tcgState, '2026-12-14', target.cardId)).toBe(false); // @req REQ-TCG-05
    const bought = buyMerchantOffer(tcgState, '2026-12-14', target.cardId); // @req REQ-TCG-05
    expect(bought.accepted).toBe(true); // @req REQ-TCG-05
    if (bought.accepted) {
      expect(bought.marks).toBe(1000 - target.price); // @req REQ-TCG-05
    }
    const soldState: ReturnType<typeof createFreshTcgState> = {
      ...tcgState, // @req REQ-TCG-05
      merchantSoldKeys: [`2026-12-14:${target.cardId}`], // @req REQ-TCG-05
    };
    const secondTry = buyMerchantOffer(soldState, '2026-12-14', target.cardId); // @req REQ-TCG-05
    expect(secondTry.accepted).toBe(false); // @req REQ-TCG-05
    if (!secondTry.accepted) expect(secondTry.reason).toBe('alreadySold'); // @req REQ-TCG-05
    const poor: ReturnType<typeof createFreshTcgState> = { ...tcgState, marks: 10 }; // @req REQ-TCG-05
    const declined = buyMerchantOffer(poor, '2026-12-14', target.cardId); // @req REQ-TCG-05
    expect(declined.accepted).toBe(false); // @req REQ-TCG-05
    if (!declined.accepted) expect(declined.reason).toBe('tooPoor'); // @req REQ-TCG-05
  });

  it('Playset-volle Karten werden ehrlich aus der Rotation übersprungen', () => {
    const base = createFreshTcgState(11, STARTER); // @req REQ-TCG-05
    const target = offersForDay('2026-12-14', base)[0]; // @req REQ-TCG-05
    const card = tcg.cardSet.find((c) => c.id === target.cardId); // @req REQ-TCG-05
    const limit = card?.rarity === 'legendary' ? 1 : 2; // @req REQ-TCG-05
    const full: ReturnType<typeof createFreshTcgState> = {
      ...base, // @req REQ-TCG-05
      owned: { ...base.owned, [target.cardId]: limit }, // @req REQ-TCG-05
    };
    const rotated = offersForDay('2026-12-14', full); // @req REQ-TCG-05
    expect(rotated.some((o) => o.cardId === target.cardId)).toBe(false); // @req REQ-TCG-05 — kein Sinnkauf
    for (const offer of rotated) {
      const offeredCard = tcg.cardSet.find((c) => c.id === offer.cardId); // @req REQ-TCG-05
      expect(offeredCard).toBeDefined(); // @req REQ-TCG-05
      expect((full.owned[offer.cardId] ?? 0)).toBeLessThan(offeredCard?.rarity === 'legendary' ? 1 : 2); // @req REQ-TCG-05 — nur offene Playsets im Angebot
    }
  });

  it('Crafting: Preise je Seltenheit, Pleite und volles Playset verweigern', () => {
    const tcgState: ReturnType<typeof createFreshTcgState> = {
      ...createFreshTcgState(3, STARTER), // @req REQ-TCG-05
      dust: 1000, // @req REQ-TCG-05
    };
    const crafted = craftCardDirect(tcgState, 'kaskade-quellnymphe'); // @req REQ-TCG-05
    expect(crafted.accepted).toBe(true); // @req REQ-TCG-05
    if (crafted.accepted) {
      expect(crafted.dust).toBe(1000 - tcg.craftDust.common); // @req REQ-TCG-05
    }
    const broke: ReturnType<typeof createFreshTcgState> = { ...tcgState, dust: 5 }; // @req REQ-TCG-05
    const declined = craftCardDirect(broke, 'kaskade-quellnymphe'); // @req REQ-TCG-05
    expect(declined.accepted).toBe(false); // @req REQ-TCG-05
    if (!declined.accepted) expect(declined.reason).toBe('tooPoor'); // @req REQ-TCG-05
    const full: ReturnType<typeof createFreshTcgState> = {
      ...tcgState, // @req REQ-TCG-05
      owned: { ...tcgState.owned, 'kaskade-quellnymphe': 2 }, // @req REQ-TCG-05
    };
    const pointless = craftCardDirect(full, 'kaskade-quellnymphe'); // @req REQ-TCG-05
    expect(pointless.accepted).toBe(false); // @req REQ-TCG-05
    if (!pointless.accepted) expect(pointless.reason).toBe('nothingToGain'); // @req REQ-TCG-05
  });
});
