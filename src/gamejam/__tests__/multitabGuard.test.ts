// multitabGuard — Rescue-Pass-Abnahme (REQ-GJ-56): zwei simultane Tabs
// teilen localStorage; Hydration erfolgt NUR beim Boot, der Debounce-Saver
// schreibt nach ~1500 ms plus pagehide-Flush. Es existiert KEIN storage-
// Listener — Fremd-Schriebe blieben bisher unsichtbar. Der neue Waechter
// erkennt sie VOR dem eigenen Schrieb und setzt NUR ein dezentes Konflikt-
// Flag (KEIN Blind-Rehydrate im Betrieb); Transport-Experiment bestaetigt
// zusaetzlich die StorageEvent-Tauglichkeit fuer den spaeteren UI-Pass.
// // @req REQ-GJ-56

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VentureSaveScheduler, VENTURE_SAVE_KEY, serializeVentureState } from '../persistence/ventureSave.ts';
import { createVentureStore, type VentureStore } from '../state/useVentureSnapshot.ts';
import { createFreshVentureState } from '../engine/ventureTypes.ts';
import { T_TODAY } from './ventureTestUtils.ts';

/** Von Hand gereifter, TEILER Membran-Speicher (echtes Doppeltab-Theater). */
function sharedMembrane(initial: Record<string, string>): {
  storage: { getItem(key: string): string | null; setItem(key: string, value: string): void };
  peek(key: string): string | null;
  poke(key: string, value: string): void;
} {
  const membrane = new Map<string, string>(Object.entries(initial)); // @req REQ-GJ-56
  return {
    storage: {
      getItem: (key) => membrane.get(key) ?? null, // @req REQ-GJ-56
      setItem: (key, value) => membrane.set(key, value), // @req REQ-GJ-56
    },
    peek: (key) => membrane.get(key) ?? null, // @req REQ-GJ-56
    poke: (key, value) => membrane.set(key, value), // @req REQ-GJ-56
  };
}

describe('Scheduler-Level: Fremd-Schrieb wird VOR dem Eigen-Schrieb erkannt', () => {
  it('anderer Tab schrieb zwischendurch => onForeignWrite mit dessen Rohstand', () => {
    const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-56
    const membrane = sharedMembrane({ [VENTURE_SAVE_KEY]: serializeVentureState(base) }); // @req REQ-GJ-56
    const foreignCalls: string[] = [];
    const alpha = new VentureSaveScheduler({
      storage: membrane.storage, // @req REQ-GJ-56
      now: () => T_TODAY + 1,
      getState: () => ({ ...base, xp: 10 }), // eigenes Leben // @req REQ-GJ-56
      onForeignWrite: (raw) => foreignCalls.push(raw), // @req REQ-GJ-56
    });
    alpha.writeNow(); // erster Eigen-Schrieb etabliert den Anker // @req REQ-GJ-56
    expect(foreignCalls).toEqual([]); // @req REQ-GJ-56
    // FREMD-TAB (Beta) schreibt seinen eigenen Stand auf denselben Key.
    const betaState = { ...base, xp: 999 }; // @req REQ-GJ-56
    membrane.poke(VENTURE_SAVE_KEY, serializeVentureState(betaState)); // @req REQ-GJ-56
    alpha.markDirty(); // @req REQ-GJ-56
    alpha.flush(); // @req REQ-GJ-56
    expect(foreignCalls).toHaveLength(1); // erkannt // @req REQ-GJ-56
    expect(foreignCalls[0]).toBe(serializeVentureState(betaState)); // Rohstand reicht durch // @req REQ-GJ-56
    // Eigener autoritativer Schrieb erfolgte trotzdem (Wins-Policy unangetastet):
    // Alpha schreibt SEINEN Stand (basis + xp:10), gestempelt auf jetzt.
    expect(membrane.peek(VENTURE_SAVE_KEY)).toBe(
      serializeVentureState({ ...base, xp: 10, lastSeenMs: T_TODAY + 1 }),
    ); // @req REQ-GJ-56
  });

  it('ohne Fremd-Einfluss bleibt der Waechter still (kein Fehlalarm)', () => {
    const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-56
    const membrane = sharedMembrane({}); // @req REQ-GJ-56
    const foreignCalls: string[] = [];
    const solo = new VentureSaveScheduler({
      storage: membrane.storage, // @req REQ-GJ-56
      now: () => T_TODAY,
      getState: () => base, // @req REQ-GJ-56
      onForeignWrite: (raw) => foreignCalls.push(raw), // @req REQ-GJ-56
    });
    solo.markDirty(); // @req REQ-GJ-56
    solo.flush(); // @req REQ-GJ-56
    solo.markDirty(); // zweiter Zyklus, gleichbleibende Welt // @req REQ-GJ-56
    solo.flush(); // @req REQ-GJ-56
    expect(foreignCalls).toEqual([]); // @req REQ-GJ-56
  });
});

describe('Store-Level: dezentes Konflikt-Flag, Zustand unangetastet', () => {
  beforeEach(() => {
    vi.useFakeTimers(); // Debounce-Timeline kontrollieren // @req REQ-GJ-56
  });
  afterEach(() => {
    vi.useRealTimers(); // @req REQ-GJ-56
  });

  function storeOn(shared: ReturnType<typeof sharedMembrane>['storage']): VentureStore {
    return createVentureStore({ now: () => T_TODAY + 5, storage: shared, attachWindow: false }); // @req REQ-GJ-56
  }

  it('Fremd-Schreib zwischen zwei Eigen-Commits hebt das Flag; Saldo bleibt unberuehrt', () => {
    const seed = createFreshVentureState(T_TODAY); // @req REQ-GJ-56
    const membrane = sharedMembrane({ [VENTURE_SAVE_KEY]: serializeVentureState(seed) }); // @req REQ-GJ-56
    const store = storeOn(membrane.storage); // @req REQ-GJ-56
    expect(store.foreignWriteConflict()).toBe(false); // friedlicher Auftakt // @req REQ-GJ-56
    store.actions.toggleMute(); // Commit Nr. 1 // @req REQ-GJ-56
    vi.advanceTimersByTime(1500); // Debounce trifft => Anker etabliert // @req REQ-GJ-56
    expect(store.foreignWriteConflict()).toBe(false); // @req REQ-GJ-56
    // FREMD-TAB schreibt jetzt einen abweichenden gueltigen Stand.
    const intruder = { ...seed, resources: { ...seed.resources, stardust: 7 } }; // @req REQ-GJ-56
    membrane.poke(VENTURE_SAVE_KEY, serializeVentureState(intruder)); // @req REQ-GJ-56
    store.actions.toggleMute(); // Commit Nr. 2 löst den nächsten Schrieb aus // @req REQ-GJ-56
    vi.advanceTimersByTime(1500); // @req REQ-GJ-56
    expect(store.foreignWriteConflict()).toBe(true); // dezentes Flag // @req REQ-GJ-56
    // KEIN Blind-Rehydrate: der eigene Zustand zeigt weiterhin die EIGENE Welt.
    const snapshot = store.getSnapshot(); // @req REQ-GJ-56
    expect(snapshot.resources.stardust).toBe(seed.resources.stardust); // @req REQ-GJ-56
    expect(snapshot.muted).toBe(false); // Doppel-Toggle kehrte zur Ruheposition zurueck // @req REQ-GJ-56
  });
});

describe('Transport-Experiment: StorageEvent-traegfaehigkeit (fuer den UI-Pass)', () => {
  it('Listener empfangen Key und newValue eines simulierten storage-Events', () => {
    const bus = new EventTarget(); // @req REQ-GJ-56
    const received: Array<{ key: string | null; newValue: string | null }> = []; // @req REQ-GJ-56
    bus.addEventListener('storage', (event) => { // @req REQ-GJ-56
      const payload = event as unknown as { key: string | null; newValue: string | null }; // @req REQ-GJ-56
      received.push({ key: payload.key, newValue: payload.newValue }); // @req REQ-GJ-56
    });
    const foreignRaw = serializeVentureState(createFreshVentureState(T_TODAY)); // @req REQ-GJ-56
    const simulated = new MessageEvent('storage', { data: null }); // @req REQ-GJ-56
    Object.defineProperty(simulated, 'key', { value: VENTURE_SAVE_KEY }); // @req REQ-GJ-56
    Object.defineProperty(simulated, 'newValue', { value: foreignRaw }); // @req REQ-GJ-56
    bus.dispatchEvent(simulated); // @req REQ-GJ-56
    expect(received).toEqual([{ key: VENTURE_SAVE_KEY, newValue: foreignRaw }]); // @req REQ-GJ-56
  });
});
