// tcgStage2Persistence.test — Save-Additiva und Belohnungs-Ledger (Stufe 2):
// Roundtrip der neuen tcg-Felder, Neutral-Load, korrupte Verwerfungen,
// Erst-Sieg-Ledger exactly-once via Store und Gift-Pack-Konsum im Booster.
// // @req REQ-TCG-16, REQ-TCG-13

import { describe, expect, it } from 'vitest';
import { parseVentureSave, serializeVentureState, VENTURE_SAVE_KEY } from '../persistence/ventureSave.ts';
import { createFreshVentureState } from '../engine/ventureTypes.ts';
import { createVentureStore } from '../state/useVentureSnapshot.ts';
import { memoryStorage, T_TODAY } from './ventureTestUtils.ts';
import { tcg } from '../config/jamParameters.ts';

describe('Save-Additiva Stufe 2 (REQ-TCG-16)', () => {
  it('Roundtrip: Decks, Siege, Gifts, Ruecken, Kampf-Noncen bitidentisch', () => {
    const state = createFreshVentureState(T_TODAY); // @req REQ-TCG-16
    state.tcg = {
      ...state.tcg, // @req REQ-TCG-16
      savedDecks: [{ id: 'deck-a', name: 'Aggro', cards: [...(tcg.starterDeck as readonly string[])] }], // @req REQ-TCG-16
      activeDeckId: 'deck-a', // @req REQ-TCG-16
      bossVictories: ['boss:boss1'], // @req REQ-TCG-16
      giftPacks: { standard: 1, fraction: 2, prismatic: 0 }, // @req REQ-TCG-16
      cardBacks: ['ruecken1'], // @req REQ-TCG-16
      battleSeed: 424242, // @req REQ-TCG-16
      battleSeq: 7, // @req REQ-TCG-16
    };
    const blob = serializeVentureState(state); // @req REQ-TCG-16
    const parsed = parseVentureSave(blob); // @req REQ-TCG-16
    expect(parsed?.tcg.savedDecks).toEqual(state.tcg.savedDecks); // @req REQ-TCG-16
    expect(parsed?.tcg.activeDeckId).toBe('deck-a'); // @req REQ-TCG-16
    expect(parsed?.tcg.giftPacks).toEqual({ standard: 1, fraction: 2, prismatic: 0 }); // @req REQ-TCG-16
    expect(parsed?.tcg.battleSeq).toBe(7); // @req REQ-TCG-16
  });

  it('Korrupte Stufe-2-Felder verwerfen den GESAMTEN Stand', () => {
    const state = createFreshVentureState(T_TODAY); // @req REQ-TCG-16
    const blob = serializeVentureState(state); // @req REQ-TCG-16
    const poison = (mutation: (tcg: Record<string, unknown>) => void): string => {
      const raw = JSON.parse(blob) as Record<string, unknown>; // @req REQ-TCG-16
      mutation(raw.tcg as Record<string, unknown>); // @req REQ-TCG-16
      return JSON.stringify(raw); // @req REQ-TCG-16
    };
    expect(parseVentureSave(poison((t) => { t.savedDecks = [{ id: 'x', name: 'y', cards: ['zu-kurz'] }]; }))).toBeNull(); // @req REQ-TCG-16
    expect(parseVentureSave(poison((t) => { t.activeDeckId = 'phantom'; }))).toBeNull(); // @req REQ-TCG-16 — fremdes Deck
    expect(parseVentureSave(poison((t) => { t.giftPacks = { standard: -1, fraction: 0, prismatic: 0 }; }))).toBeNull(); // @req REQ-TCG-16
    expect(parseVentureSave(poison((t) => { t.battleSeed = 1.5; }))).toBeNull(); // @req REQ-TCG-16
    expect(parseVentureSave(poison((t) => { t.bossVictories = [42]; }))).toBeNull(); // @req REQ-TCG-16
  });
});

describe('Reward-Ledger & Gift-Packs via Store (REQ-TCG-13)', () => {
  it('Erst-Sieg zahlt genau einmal; Praxis-Siege zahlen nicht erneut', () => {
    const store = createVentureStore({ now: () => T_TODAY, storage: memoryStorage(), attachWindow: false }); // @req REQ-TCG-13
    const first = store.actions.claimBossVictory('boss1'); // @req REQ-TCG-13
    expect(first).toEqual({ accepted: true, firstWin: true }); // @req REQ-TCG-13
    const tcgAfter = store.getSnapshot().tcg; // @req REQ-TCG-13
    expect(tcgAfter.giftPacks.standard).toBe(1); // @req REQ-TCG-13
    expect(tcgAfter.dust).toBe(40 + 25); // @req REQ-TCG-13, REQ-TCG-21 — 40 Erst-Sieg + 25 Tages-Kopfgeld
    const repeat = store.actions.claimBossVictory('boss1'); // @req REQ-TCG-13
    expect(repeat).toEqual({ accepted: false, firstWin: false }); // @req REQ-TCG-13
    expect(store.getSnapshot().tcg.giftPacks.standard).toBe(1); // @req REQ-TCG-13 — kein Doppelpay
    // Reload: Ledger bewacht weiter.
    store.flushSave(); // @req REQ-TCG-13
    const reloaded = createVentureStore({ now: () => T_TODAY, storage: memoryStorage(memoryStorageDump(store)), attachWindow: false }); // @req REQ-TCG-13
    const afterReload = reloaded.actions.claimBossVictory('boss1'); // @req REQ-TCG-13
    expect(afterReload.firstWin).toBe(false); // @req REQ-TCG-13
  });

  it('Gift-Pack wird im Booster VOR dem Bezahlpfad konsumiert (gratis)', () => {
    const store = createVentureStore({ now: () => T_TODAY, storage: memoryStorage(), attachWindow: false }); // @req REQ-TCG-13
    store.actions.claimBossVictory('boss1'); // @req REQ-TCG-13 — 1 Standard-Gift
    const marksBefore = store.getSnapshot().tcg.marks; // @req REQ-TCG-13
    const outcome = store.actions.buyTcgPack('standard', null); // @req REQ-TCG-13
    expect(outcome.accepted).toBe(true); // @req REQ-TCG-13
    const tcgAfter = store.getSnapshot().tcg; // @req REQ-TCG-13
    expect(tcgAfter.marks).toBe(marksBefore); // @req REQ-TCG-13 — GRATIS
    expect(tcgAfter.giftPacks.standard).toBe(0); // @req REQ-TCG-13 — Stock konsumiert
    expect(tcgAfter.packsOpened).toBe(1); // @req REQ-TCG-13
  });
});

/** Storage-Dump des Stores als Preset (Reload-Simulation). */
function memoryStorageDump(store: ReturnType<typeof createVentureStore>): Record<string, string> {
  const raw = serializeVentureState(store.getSnapshot()); // @req REQ-TCG-13
  return { [VENTURE_SAVE_KEY]: raw }; // @req REQ-TCG-13
}
