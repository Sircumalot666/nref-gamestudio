// bannerQueueSequencing — Rescue-Pass-Abnahme (REQ-GJ-77): a) streng FIFO/
// serielle Banner-Reihenfolge auch bei schnellem Doppel-Enqueue (kein
// Uebersprung, kein Head-of-Line-Block durch unresolvierte Keys), b) die
// Reward-Gutschrift ist zeitlich ENTKOPPELT von der Banner-Sichtbarkeit —
// der Saldo veraendert sich durch Banner-Disposition NIEMALS. // @req REQ-GJ-77

import { describe, expect, it } from 'vitest';
import { shiftNextDisplayable } from '../ui/research/bannerQueue.ts';
import { bannerContentForKey } from '../ui/research/KapitelBanner.tsx';
import { createVentureStore, type VentureStore } from '../state/useVentureSnapshot.ts';
import { VENTURE_SAVE_KEY, serializeVentureState } from '../persistence/ventureSave.ts';
import { createFreshVentureState, type VentureState } from '../engine/ventureTypes.ts';
import { memoryStorage, T_TODAY } from './ventureTestUtils.ts';

describe('bannerQueue: streng FIFO, kein Head-of-Line-Block (REQ-GJ-77)', () => {
  it('zwei rasche Kapitel-Keys erscheinen sequenziell in Einreihfolge', () => {
    const queue = ['kapitel:1', 'kapitel:2'];
    const first = shiftNextDisplayable(queue, bannerContentForKey); // @req REQ-GJ-77
    expect(first).toEqual({ key: 'kapitel:1', consumed: 1 });
    const rest = queue.slice(first.consumed);
    const second = shiftNextDisplayable(rest, bannerContentForKey); // @req REQ-GJ-77
    expect(second).toEqual({ key: 'kapitel:2', consumed: 1 });
  });

  it('unresolvierbarer Kopf blockiert die Nachfolger NICHT (Rescue-Fix)', () => {
    const queue = ['kapitel:999', 'kapitel:2'];
    const shift = shiftNextDisplayable(queue, bannerContentForKey); // @req REQ-GJ-77
    expect(shift.key).toBe('kapitel:2');
    expect(shift.consumed).toBe(2);
  });

  it('leere Queue verschiebt nichts', () => {
    expect(shiftNextDisplayable([], bannerContentForKey)).toEqual({ key: null, consumed: 0 }); // @req REQ-GJ-77
  });

  it('ausschliesslich unresolvierte Keys verbrauchen sich komplett', () => {
    const shift = shiftNextDisplayable(['kapitel:888', 'rang:0'], bannerContentForKey); // @req REQ-GJ-77
    expect(shift).toEqual({ key: null, consumed: 2 });
  });
});

/** Kapitel-2-Kandidat: Evidenzen erfuellt, Gate noch NICHT evaluiert. */
function chapterTwoPendingState(): VentureState {
  const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-77
  return {
    ...base,
    chapterEvidence: {
      ...base.chapterEvidence,
      expeditionsCompleted: 1, // @req REQ-GJ-77
      cratesOpened: 1, // @req REQ-GJ-77
    },
  };
}

function storeFromState(seed: VentureState, nowMs: number): VentureStore {
  const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(seed) }); // @req REQ-GJ-77
  return createVentureStore({ now: () => nowMs, storage, attachWindow: false }); // @req REQ-GJ-77
}

describe('Reward-Gutschrift unabhaengig von Banner-Disposition (REQ-GJ-77)', () => {
  it('Kapitel-Bonus ist VOR jedwedem Drain gebucht; Drain veraendert den Saldo nicht', () => {
    const store = storeFromState(chapterTwoPendingState(), T_TODAY); // @req REQ-GJ-77
    expect(store.drainUiEvents()).toEqual([]);
    // Beliebige Mutation evaluiert die Gates: Kapitel 2 wird erreicht,
    // Bonus atomar materialisiert und der Banner-Key eingereiht.
    store.actions.toggleMute(); // @req REQ-GJ-77
    const announced = store.drainUiEvents(); // @req REQ-GJ-77
    expect(announced).toEqual(['kapitel:2']);
    const beforeDrain = store.getSnapshot(); // @req REQ-GJ-77
    expect(beforeDrain.chapterBonusPaid).toContain(2); // Gutschrift liegt VOR der Ansage fest // @req REQ-GJ-77
    expect(beforeDrain.chapterGrants.some((g) => g.chapter === 2 && g.materialized)).toBe(true); // @req REQ-GJ-77
    expect(beforeDrain.inventory.kupferspule).toBe(1); // @req REQ-GJ-77
    expect(beforeDrain.inventory.messingRitzel).toBe(1); // @req REQ-GJ-77
    // Banner-Disposition (hier: simulierte Entgegennahme) beruehrt den
    // Saldo in KEINEM Feld. // @req REQ-GJ-77
    expect(store.drainUiEvents()).toEqual([]);
    const afterDrain = store.getSnapshot(); // @req REQ-GJ-77
    expect(afterDrain.inventory).toEqual(beforeDrain.inventory); // @req REQ-GJ-77
    expect(afterDrain.resources).toEqual(beforeDrain.resources); // @req REQ-GJ-77
    expect(afterDrain.chapterBonusPaid).toEqual(beforeDrain.chapterBonusPaid); // @req REQ-GJ-77
    expect(afterDrain.chapterGrants).toEqual(beforeDrain.chapterGrants); // @req REQ-GJ-77
  });
});
