// venturePhase6Reset — Phase-6-Abnahme (REQ-GJ-113): resetVentureSave schreibt
// den Frischblob ATOMAR auf den EINEN v4-Key (Alt-Keys unberuehrt, Scheduler-
// Baseline neutralisiert), die Store-Aktion resetVenture tauscht den komplet-
// ten internen State ueber den gemeinsamen Post-Load-Normalisationspfad, und
// der Singleton-Storage-Listener adoptiert valide Remote-Blobs ohne Forei-
// gnConflict-False-Positive; Muell-Blobs bleiben still wirkungslos.
// // @req REQ-GJ-113

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTOSAVE_DEBOUNCE_MS,
  LEGACY_SAVE_KEYS,
  VENTURE_SAVE_KEY,
  VentureSaveScheduler,
  loadVentureState,
  parseVentureSave,
  resetVentureSave,
  serializeVentureState,
} from '../persistence/ventureSave.ts';
import {
  createVentureStore,
  getSharedVentureStore,
  type VentureStore,
} from '../state/useVentureSnapshot.ts';
import { createFreshVentureState, type VentureState } from '../engine/ventureTypes.ts';
import { memoryStorage, T_TODAY } from './ventureTestUtils.ts';

/**
 * Speicher-kanonische Sicht des Frischzustands: die EPHEMEREN Felder
 * (focusActive/focusTaskId) sind bewusst NICHT serialisiert (Serializer-
 * Whitelist) — der Roundtrip vergleicht daher gegen die Fabrik-Sicht OHNE
 * diese beiden Felder (dokumentierte Roundtrip-Symmetrie).
 * // @req REQ-GJ-113
 */
function canonicalSaved(fresh: VentureState): VentureState {
  const clone = { ...fresh }; // @req REQ-GJ-113
  delete (clone as { focusActive?: boolean }).focusActive; // @req REQ-GJ-113
  delete (clone as { focusTaskId?: unknown }).focusTaskId; // @req REQ-GJ-113
  return clone; // @req REQ-GJ-113
}

/** Alter Marker-Zustand: klar vom Frischzustand unterscheidbar. // @req REQ-GJ-113 */
function agedState(): VentureState {
  const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-113
  return {
    ...base,
    xp: 777, // @req REQ-GJ-113
    resources: { ...base.resources, stardust: 13 }, // @req REQ-GJ-113
  };
}

/** Grobe Fabrik-Semantik-Pruefung: alle Kern-Anker auf Initialwerten. // @req REQ-GJ-113 */
function looksFresh(state: VentureState): boolean {
  const fresh = createFreshVentureState(state.lastSeenMs); // @req REQ-GJ-113
  return (
    state.v === fresh.v && // @req REQ-GJ-113
    state.rank === fresh.rank && // @req REQ-GJ-113
    state.xp === fresh.xp && // @req REQ-GJ-113
    state.partsAcc === fresh.partsAcc && // @req REQ-GJ-113
    state.tasks.length === fresh.tasks.length && // @req REQ-GJ-113
    state.resources.parts === fresh.resources.parts && // @req REQ-GJ-113
    state.resources.cells === fresh.resources.cells && // @req REQ-GJ-113
    state.resources.stardust === fresh.resources.stardust && // @req REQ-GJ-113
    state.grandGoals.length === 0 && // @req REQ-GJ-113
    state.sparks.length === 0 && // @req REQ-GJ-113
    state.grandGoalChronicle.length === 0 && // @req REQ-GJ-113
    state.activeGrandGoalId === null && // @req REQ-GJ-113
    state.goalCrateOnPad === null && // @req REQ-GJ-113
    state.goalCrates.length === 0 && // @req REQ-GJ-113
    state.dayConfigs !== undefined && Object.keys(state.dayConfigs).length === 0 && // @req REQ-GJ-113
    state.bonusClaims.taktDays.length === 0 && // @req REQ-GJ-113
    state.bonusClaims.calibratedDays.length === 0 && // @req REQ-GJ-113
    state.bonusClaims.balancedDays.length === 0 && // @req REQ-GJ-113
    state.bufferCharges === 0 && // @req REQ-GJ-113
    state.capsuleWeeks.length === 0 && // @req REQ-GJ-113
    state.researchCompleted.length === 0 && // @req REQ-GJ-113
    state.chapterBonusPaid.length === 0 && // @req REQ-GJ-113
    state.bannerDismissedKeys.length === 0 && // @req REQ-GJ-113
    state.chapters.every((c) => !c.achieved) // @req REQ-GJ-113
  );
}

describe('resetVentureSave (REQ-GJ-113): Persistenz-Reset', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(T_TODAY); // deterministische Fabrik-Zeitstempel // @req REQ-GJ-113
  });
  afterEach(() => {
    vi.restoreAllMocks(); // @req REQ-GJ-113
  });

  it('(a) Rueckgabe == createFreshVentureState()-Semantik (echte Fabrik-Initialwerte)', () => {
    const returned = resetVentureSave({ storage: memoryStorage() }); // @req REQ-GJ-113
    expect(returned).toEqual(createFreshVentureState(T_TODAY)); // @req REQ-GJ-113
  });

  it('(b) Storage enthaelt Frischblob, Alt-Marker entfernt, Alt-Keys unberuehrt', () => {
    const legacyMarker = '{"ancient":"nachtwache-rest"}'; // @req REQ-GJ-113
    const storage = memoryStorage({
      [VENTURE_SAVE_KEY]: serializeVentureState(agedState()), // Alt-Marker xp 777 / stardust 13 // @req REQ-GJ-113
      [LEGACY_SAVE_KEYS[0]]: legacyMarker, // @req REQ-GJ-113
    });
    const fresh = resetVentureSave({ storage }); // @req REQ-GJ-113
    const dumped = storage.dump(); // @req REQ-GJ-113
    expect(parseVentureSave(dumped[VENTURE_SAVE_KEY])).toEqual(canonicalSaved(fresh)); // Frischblob lesbar + identisch (modulo ephemerer Felder) // @req REQ-GJ-113
    expect(dumped[VENTURE_SAVE_KEY]).toContain('"v":4'); // @req REQ-GJ-113
    expect(dumped[VENTURE_SAVE_KEY]).not.toContain('"xp":777'); // Alt-Marker entfernt // @req REQ-GJ-113
    expect(dumped[VENTURE_SAVE_KEY]).not.toContain('"stardust":13'); // Alt-Marker entfernt // @req REQ-GJ-113
    expect(Object.keys(dumped)).toHaveLength(2); // EIN v4-Key + EIN Alt-Key, kein Remove-Gap // @req REQ-GJ-113
    expect(dumped[LEGACY_SAVE_KEYS[0]]).toBe(legacyMarker); // Alt-Key unberuehrt // @req REQ-GJ-113
  });

  it('(c) loadVentureState liest nach dem Reset exakt den Frischzustand', () => {
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(agedState()) }); // @req REQ-GJ-113
    const fresh = resetVentureSave({ storage }); // @req REQ-GJ-113
    expect(loadVentureState(storage, T_TODAY)).toEqual(canonicalSaved(fresh)); // @req REQ-GJ-113
  });

  it('Scheduler-Rebaseline: Pending-Timer gestoppt, Dirty weg, kein Ghost-Write', () => {
    vi.useFakeTimers(); // Debounce-Timeline kontrollieren // @req REQ-GJ-113
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(agedState()) }); // @req REQ-GJ-113
    const scheduler = new VentureSaveScheduler({
      storage, // @req REQ-GJ-113
      now: () => Date.now(), // @req REQ-GJ-113
      getState: () => agedState(), // Alt-Leben mit haengendem Timer // @req REQ-GJ-113
    });
    scheduler.markDirty(); // haengender Timer + Dirty aus dem Alt-Zustand // @req REQ-GJ-113
    const fresh = resetVentureSave({ storage, scheduler }); // @req REQ-GJ-113
    expect(scheduler.isDirty()).toBe(false); // Dirty-Flags zurueckgesetzt // @req REQ-GJ-113
    expect(scheduler.writeCount()).toBe(0); // @req REQ-GJ-113
    vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS + 10); // altes Debounce-Fenster komplett ablaufen // @req REQ-GJ-113
    expect(scheduler.writeCount()).toBe(0); // geparkter Timer feuerte NICHT — kein Revival // @req REQ-GJ-113
    expect(storage.dump()[VENTURE_SAVE_KEY]).toBe(serializeVentureState(fresh)); // Frischblob unangetastet // @req REQ-GJ-113
    vi.useRealTimers(); // @req REQ-GJ-113
  });

  it('Scheduler-Rebaseline: folgender Eigen-Schrieb erzeugt KEIN ForeignConflict-False-Positive', () => {
    const foreignCalls: string[] = []; // @req REQ-GJ-113
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(agedState()) }); // @req REQ-GJ-113
    const scheduler = new VentureSaveScheduler({
      storage, // @req REQ-GJ-113
      now: () => Date.now(), // @req REQ-GJ-113
      getState: () => agedState(), // @req REQ-GJ-113
      onForeignWrite: (raw) => foreignCalls.push(raw), // @req REQ-GJ-113
    });
    resetVentureSave({ storage, scheduler }); // Baseline springt auf Frischblob // @req REQ-GJ-113
    scheduler.markDirty(); // @req REQ-GJ-113
    scheduler.flush(); // Eigen-Schrieb DES ALT-Themas — aber Baseline ist neutralisiert // @req REQ-GJ-113
    expect(foreignCalls).toEqual([]); // kein Schein-Fremd-Diff // @req REQ-GJ-113
    expect(scheduler.serializedBaseline()).not.toBeNull(); // Anker frisch etabliert // @req REQ-GJ-113
  });
});

describe('Store-Aktion resetVenture (REQ-GJ-113): kompletter State-Swap', () => {
  beforeEach(() => {
    vi.useFakeTimers(); // @req REQ-GJ-113
    vi.spyOn(Date, 'now').mockReturnValue(T_TODAY); // @req REQ-GJ-113
  });
  afterEach(() => {
    vi.useRealTimers(); // @req REQ-GJ-113
    vi.restoreAllMocks(); // @req REQ-GJ-113
  });

  it('(d) Subscriber-Notify sofort, getState()==frisch, kein Alt-Revival durch Autosave', () => {
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(agedState()) }); // @req REQ-GJ-113
    const store = createVentureStore({ now: () => T_TODAY + 5, storage, attachWindow: false }); // @req REQ-GJ-113
    expect(store.getSnapshot().xp).toBe(777); // Alt-Zustand geladen // @req REQ-GJ-113
    let notifications = 0; // @req REQ-GJ-113
    store.subscribe(() => {
      notifications += 1; // @req REQ-GJ-113
    });
    store.actions.resetVenture(); // @req REQ-GJ-113
    expect(notifications).toBeGreaterThanOrEqual(1); // SOFORTiges Notify // @req REQ-GJ-113
    const snapshot = store.getSnapshot(); // @req REQ-GJ-113
    expect(snapshot.xp).toBe(0); // @req REQ-GJ-113
    expect(snapshot.tasks).toHaveLength(0); // @req REQ-GJ-113
    expect(looksFresh(snapshot)).toBe(true); // kompletter Swap ueber den Post-Load-Pfad // @req REQ-GJ-113
    // Kein Revival: das gesamte Autosave-Fenster ablaufen lassen — der
    // neutralisierte Scheduler darf den Alt-Zustand nirgendhin schreiben.
    // // @req REQ-GJ-113
    vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS * 3);
    expect(store.getSnapshot().xp).toBe(0); // Alt-Zustand blieb tot // @req REQ-GJ-113
    const persisted = parseVentureSave(storage.dump()[VENTURE_SAVE_KEY]); // @req REQ-GJ-113
    expect(persisted).not.toBeNull(); // @req REQ-GJ-113
    expect(persisted?.xp).toBe(0); // Platte bleibt frisch // @req REQ-GJ-113
    expect(looksFresh(persisted as VentureState)).toBe(true); // @req REQ-GJ-113
  });
});

describe('Singleton-Storage-Listener (REQ-GJ-113): Multi-Tab-Adoption', () => {
  type StorageHandler = (event: { key: string | null; newValue: string | null }) => void; // @req REQ-GJ-113
  let boundHandlers: StorageHandler[]; // @req REQ-GJ-113

  beforeEach(() => {
    vi.useFakeTimers(); // Debounce-Timeline unter Kontrolle BEVOR irgendwelche Timer entstehen // @req REQ-GJ-113
    boundHandlers = []; // @req REQ-GJ-113
    // Window-Shim (Node-Umfeld): der typeof-window-Guard findet dieses Stub
    // und bindet GENAU EINEN storage-Handler — Theater ohne echtes DOM.
    // // @req REQ-GJ-113
    (globalThis as { window?: unknown }).window = {
      addEventListener: (_type: string, handler: unknown) => {
        boundHandlers.push(handler as StorageHandler); // @req REQ-GJ-113
      },
    };
    vi.spyOn(Date, 'now').mockReturnValue(T_TODAY); // @req REQ-GJ-113
  });
  afterEach(() => {
    vi.useRealTimers(); // @req REQ-GJ-113
    delete (globalThis as { window?: unknown }).window; // Shim abbauen // @req REQ-GJ-113
    vi.restoreAllMocks(); // @req REQ-GJ-113
  });

  function dispatchStorage(key: string | null, newValue: string | null): void {
    for (const handler of boundHandlers) handler({ key, newValue }); // @req REQ-GJ-113
  }

  it('(e) anderer gueltiger Blob => Adoption, Echo-neutral, kein ForeignConflict-False-Positive', () => {
    const store: VentureStore = getSharedVentureStore(); // erste Instanz bindet EINMALIG // @req REQ-GJ-113
    expect(getSharedVentureStore()).toBe(store); // Singleton-Stabilitaet // @req REQ-GJ-113
    expect(boundHandlers).toHaveLength(1); // genau EIN Listener-Token // @req REQ-GJ-113
    const remoteState = { ...createFreshVentureState(T_TODAY), xp: 42 }; // FREMD-Tab-Welt // @req REQ-GJ-113
    const remoteRaw = serializeVentureState(remoteState); // @req REQ-GJ-113
    let notices = 0; // @req REQ-GJ-113
    store.subscribe(() => {
      notices += 1; // @req REQ-GJ-113
    });
    dispatchStorage(VENTURE_SAVE_KEY, remoteRaw); // @req REQ-GJ-113
    expect(store.getSnapshot().xp).toBe(42); // Remote-Welt adoptiert // @req REQ-GJ-113
    expect(notices).toBeGreaterThanOrEqual(1); // Adoption notifyt // @req REQ-GJ-113
    // Selbst-Echo: dasselbe Blob erneut => Baseline-Gleichheit => null Diff.
    // // @req REQ-GJ-113
    notices = 0;
    dispatchStorage(VENTURE_SAVE_KEY, remoteRaw);
    expect(notices).toBe(0); // kein Doppel-Swap // @req REQ-GJ-113
    // Direkter Naehrstellen-Vertrag: valide => true, Echo => false.
    // // @req REQ-GJ-113
    expect(store.adoptRemoteSave(remoteRaw)).toBe(false); // Echo // @req REQ-GJ-113
    const otherRaw = serializeVentureState({ ...remoteState, xp: 43 }); // @req REQ-GJ-113
    expect(store.adoptRemoteSave(otherRaw)).toBe(true); // neue Welt // @req REQ-GJ-113
    expect(store.getSnapshot().xp).toBe(43); // @req REQ-GJ-113
    // Folge-Eigen-Schrieb friedlich: Forced Cycle ueber Debounce, Conflict-Flag bleibt FALSE.
    // // @req REQ-GJ-113
    store.actions.toggleMute(); // echter Commit => markDirty (fake Timeline) // @req REQ-GJ-113
    vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS + 10); // Schrieb-Zyklus // @req REQ-GJ-113
    expect(store.foreignWriteConflict()).toBe(false); // kein False-Positive // @req REQ-GJ-113
  });

  it('(f) Muell-Blob => keine Exception, State unveraendert (Referenz-Identitaet)', () => {
    const store = getSharedVentureStore(); // @req REQ-GJ-113
    const before = store.getSnapshot(); // @req REQ-GJ-113
    expect(() => dispatchStorage(VENTURE_SAVE_KEY, '{definitely-not-valid-json')).not.toThrow(); // @req REQ-GJ-113
    expect(store.getSnapshot()).toBe(before); // null Diff — identische Referenz // @req REQ-GJ-113
    expect(() => dispatchStorage(VENTURE_SAVE_KEY, '{"v":99,"broken":true}')).not.toThrow(); // valide JSON, invalide Struktur // @req REQ-GJ-113
    expect(store.getSnapshot()).toBe(before); // @req REQ-GJ-113
    expect(() => dispatchStorage(VENTURE_SAVE_KEY, null)).not.toThrow(); // Removal wird still ignoriert // @req REQ-GJ-113
    expect(store.getSnapshot()).toBe(before); // @req REQ-GJ-113
    expect(() => dispatchStorage('gamejam.other.key', serializeVentureState(createFreshVentureState(T_TODAY)))).not.toThrow(); // fremder Key // @req REQ-GJ-113
    expect(store.getSnapshot()).toBe(before); // @req REQ-GJ-113
  });
});
