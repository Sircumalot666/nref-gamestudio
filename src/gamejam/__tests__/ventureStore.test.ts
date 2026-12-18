// ventureStore — Abnahme der Snapshot-Schicht (REQ-GJ-56, REQ-GJ-57):
// Persistenz ueber Store-Neubau, Offline-Integration ohne Doppelbuchung,
// Tick-Verhalten (sichtbar/unsichtbar), Routine-Rollover am Tageswechsel,
// Selektoren, Dirty-/pagehide-Verhalten der Store-Fassade.
// // @req REQ-GJ-56, REQ-GJ-57

import { describe, expect, it } from 'vitest';
import {
  VENTURE_SAVE_KEY,
  loadVentureState,
  serializeVentureState,
  type StorageLike,
} from '../persistence/ventureSave.ts';
import {
  createVentureStore,
  selectGeneratorRatePerMin,
  selectMuted,
  selectOfflineReport,
  selectRankProgress,
  selectResourceBundle,
  selectStations,
  selectTasksByView,
  type VentureStoreDeps,
} from '../state/useVentureSnapshot.ts';
import type { VentureState } from '../engine/ventureTypes.ts';
import { freshState, memoryStorage, ISO_TODAY, T_TODAY, T_YESTERDAY } from './ventureTestUtils.ts';

interface Clock {
  now: number;
}

function makeDeps(clock: Clock, storage: StorageLike = memoryStorage()): VentureStoreDeps {
  return {
    now: () => clock.now,
    storage,
    attachWindow: false,
    todayIso: (ms: number) => new Date(ms).toISOString().slice(0, 10),
  };
}

function seedStorage(storage: ReturnType<typeof memoryStorage>, state: VentureState): void {
  storage.setItem(VENTURE_SAVE_KEY, serializeVentureState(state));
}

function standardTaskInput() {
  return {
    title: 'Doku lesen',
    category: 'Studium' as const,
    weight: 'standard' as const,
    checklist: ['Kapitel 1'],
    routine: false,
  };
}

describe('ventureStore: Start und Persistenz (REQ-GJ-56)', () => {
  it('frischer Store: 0 Bauteile, 3 Zellen, Rang 1, keine Aufgaben, kein Schrieb', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    const snap = store.getSnapshot();
    expect(snap.resources).toEqual({ parts: 0, cells: 3, stardust: 0 });
    expect(snap.rank).toBe(1);
    expect(snap.tasks).toEqual([]);
    expect(store.writeCount()).toBe(0);
    store.dispose();
  });

  it('Mutationen ueberleben den Store-Neubau (Save-Assert auf Aufgaben, Rang, muted)', () => {
    const clock = { now: T_TODAY };
    const deps = makeDeps(clock);
    const store = createVentureStore(deps);
    store.actions.createTask(standardTaskInput());
    store.actions.toggleMute();
    store.actions.completeTask(store.getSnapshot().tasks[0].id);
    store.flushSave();
    expect(store.writeCount()).toBeGreaterThanOrEqual(1);

    clock.now = T_TODAY + 60_000;
    const reborn = createVentureStore(makeDeps(clock, deps.storage));
    const snap = reborn.getSnapshot();
    expect(snap.tasks).toHaveLength(1);
    expect(snap.tasks[0].status).toBe('done');
    expect(snap.resources.parts).toBe(75);
    expect(snap.muted).toBe(true);
    expect(snap.rank).toBe(1);
    expect(snap.xp).toBe(40);
    reborn.dispose();
    store.dispose();
  });

  it('pagehide an der Store-Fassade: 2 Mutationen => 1 Schrieb; 0 Mutationen => 0 zusaetzliche', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    store.actions.createTask(standardTaskInput());
    store.actions.createTask({ ...standardTaskInput(), title: 'Zweite' });
    store.handlePageHide();
    const afterTwo = store.writeCount();
    expect(afterTwo).toBe(1);
    store.handlePageHide();
    store.handlePageHide();
    expect(store.writeCount()).toBe(afterTwo);

    const quiet = createVentureStore(makeDeps({ now: T_TODAY + 1000 }));
    quiet.handlePageHide();
    expect(quiet.writeCount()).toBe(0);
    quiet.dispose();
    store.dispose();
  });

  it('No-Op-Mutationen markieren NICHT dirty (setSensory auf denselben Wert)', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    store.actions.setSensory('balanced');
    store.handlePageHide();
    expect(store.writeCount()).toBe(0);
    store.dispose();
  });
});

describe('ventureStore: Offline-Integration (REQ-GJ-57)', () => {
  it('5 h Abwesenheit bei Generator-Stufe-1-Save werden exakt gutgeschrieben', () => {
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    const seeded = { ...freshState(T_TODAY), stations: { ...freshState(0).stations, generator: { level: 1 } } };
    seeded.resources.parts = 100;
    seedStorage(storage, seeded);

    clock.now = T_TODAY + 5 * 60 * 60 * 1000;
    const store = createVentureStore(makeDeps(clock, storage));
    const snap = store.getSnapshot();
    expect(snap.resources.parts).toBe(100 + 3600);
    expect(selectOfflineReport(snap)).toEqual({
      cappedMs: 5 * 60 * 60 * 1000,
      partsGained: 3600,
      productionMinutes: 300,
      isCapped: false,
    });
    // Offline-Credit ist sofort dauerhaft: genau EIN Schrieb, lastSeenMs = jetzt.
    expect(store.writeCount()).toBe(1);
    const persisted = loadVentureState(storage, clock.now + 1);
    expect(persisted.resources.parts).toBe(3700);
    expect(persisted.lastSeenMs).toBe(clock.now);
    store.dispose();
  });

  it('kein Doppel-Credit: sofortiger Neustart auf demselben Save bleibt neutral', () => {
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    const seeded = { ...freshState(T_TODAY), stations: { ...freshState(0).stations, generator: { level: 1 } } };
    seedStorage(storage, seeded);

    clock.now = T_TODAY + 3_600_000;
    const first = createVentureStore(makeDeps(clock, storage));
    expect(first.getSnapshot().resources.parts).toBe(720);
    first.dispose();

    clock.now = T_TODAY + 3_600_500;
    const second = createVentureStore(makeDeps(clock, storage));
    // 500 ms Rest: 12/60 Teile — unter der Buchungsgrenze, keinCredit.
    expect(second.getSnapshot().resources.parts).toBe(720);
    second.dispose();
  });

  it('Routine-Rollover beim Laden: gestrige offene Routine liegt im Vorrat', () => {
    const clock = { now: T_YESTERDAY };
    const storage = memoryStorage();
    const yesterday = createVentureStore(makeDeps(clock, storage));
    yesterday.actions.createTask({ ...standardTaskInput(), routine: true });
    yesterday.flushSave();
    yesterday.dispose();

    clock.now = T_TODAY;
    const today = createVentureStore(makeDeps(clock, storage));
    const snap = today.getSnapshot();
    expect(selectTasksByView(snap, 'backlog')).toHaveLength(1);
    expect(selectTasksByView(snap, 'backlog')[0].routine).toBe(true);
    expect(selectTasksByView(snap, 'focus')).toHaveLength(0);
    // KEINE Strafe, KEINE Streak-Meldung: nur der stille Statuswechsel.
    today.dispose();
  });
});

describe('ventureStore: Tick-Loop (REQ-GJ-57)', () => {
  it('Tick bei Stufe 0: keine Produktion, kein dirty, kein Schrieb', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    clock.now = T_TODAY + 10_000;
    store.tick();
    store.tick();
    expect(store.getSnapshot().resources.parts).toBe(0);
    expect(store.writeCount()).toBe(0);
    store.dispose();
  });

  it('Tick bei Stufe 1: 10 s => +2 Bauteile, dirty, nach Flush 1 Schrieb', () => {
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    const seeded = { ...freshState(T_TODAY), stations: { ...freshState(0).stations, generator: { level: 1 } } };
    seedStorage(storage, seeded);
    const store = createVentureStore(makeDeps(clock, storage));

    clock.now = T_TODAY + 4_000;
    store.tick();
    expect(store.getSnapshot().resources.parts).toBe(0);
    expect(store.getSnapshot().partsAcc).toBe(48);

    clock.now = T_TODAY + 5_000;
    store.tick();
    // Erste produktive Buchung: die LAZY Kapitel-Gates (W6) feuern an der
    // Tick-Grenze — ch1 (+50 Bauteile) zahlt GENAU EINMAL mit.
    expect(store.getSnapshot().resources.parts).toBe(1 + 50);
    expect(store.getSnapshot().partsAcc).toBe(0);
    expect(store.getSnapshot().chapters[0].achieved).toBe(true);

    store.flushSave();
    expect(store.writeCount()).toBe(1);
    const persisted = loadVentureState(storage, clock.now + 1);
    expect(persisted.resources.parts).toBe(51); // inkl. ch1-Lazy-Bonus // @req REQ-GJ-76
    expect(persisted.partsAcc).toBe(0);
    store.dispose();
  });

  it('unsichtbarer Tab produziert nicht doppelt: EIN Catchup ueber lastTickMs', () => {
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    const seeded = { ...freshState(T_TODAY), stations: { ...freshState(0).stations, generator: { level: 1 } } };
    seedStorage(storage, seeded);
    let visible = true;
    const store = createVentureStore({ ...makeDeps(clock, storage), isVisible: () => visible });

    visible = false; // Tab versteckt: Ticks verfallen kommentarlos
    clock.now = T_TODAY + 120_000;
    store.tick();
    clock.now = T_TODAY + 240_000;
    store.tick();
    expect(store.getSnapshot().resources.parts).toBe(0);

    visible = true; // Wiedersichtbarkeit: GENAU EIN Catchup ueber die Spanne
    store.tick();
    // Catchup-Buchung + lazy ch1-Bonus (+50) an derselben Tick-Grenze (W6).
    expect(store.getSnapshot().resources.parts).toBe(48 + 50);

    clock.now = T_TODAY + 241_000;
    store.tick(); // danach normales 1-s-Raster (12/60: kein ganzer Teil)
    expect(store.getSnapshot().resources.parts).toBe(48 + 50);
    store.dispose();
  });

  it('Tageswechsel im laufenden Betrieb: Routine kehrt still in den Vorrat zurueck', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    store.actions.createTask({ ...standardTaskInput(), routine: true });
    expect(selectTasksByView(store.getSnapshot(), 'focus')).toHaveLength(1);

    clock.now = T_TODAY + 24 * 60 * 60 * 1000; // naechster Kalendertag
    store.tick();
    const snap = store.getSnapshot();
    expect(selectTasksByView(snap, 'backlog')).toHaveLength(1);
    expect(selectTasksByView(snap, 'focus')).toHaveLength(0);
    expect(new Date(clock.now).toISOString().slice(0, 10)).not.toBe(ISO_TODAY);
    store.dispose();
  });
});

describe('ventureStore: Selektoren + Subscribe (REQ-GJ-56)', () => {
  it('Selektoren liefern die Phase-2-Fassade', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    store.actions.createTask(standardTaskInput());

    const snap = store.getSnapshot();
    expect(selectResourceBundle(snap)).toEqual({ parts: 0, cells: 3, stardust: 0, xp: 0 });
    expect(selectStations(snap).generator.level).toBe(0);
    expect(selectGeneratorRatePerMin(snap)).toBe(0);
    expect(Number.isInteger(selectGeneratorRatePerMin(snap))).toBe(true);
    expect(selectRankProgress(snap)).toEqual({ rank: 1, xp: 0, xpForNext: 100 });
    expect(selectMuted(snap)).toBe(false);
    expect(selectTasksByView(snap, 'focus')).toHaveLength(1);
    expect(selectTasksByView(snap, 'done')).toHaveLength(0);

    const booking = store.actions.completeTask(snap.tasks[0].id);
    expect([booking.parts, booking.cells, booking.xp]).toEqual([75, 2, 40]);
    const after = store.getSnapshot();
    expect(selectResourceBundle(after)).toEqual({ parts: 75, cells: 5, stardust: 0, xp: 40 });
    expect(selectRankProgress(after)).toEqual({ rank: 1, xp: 40, xpForNext: 100 });
    expect(selectTasksByView(after, 'done')).toHaveLength(1);
    store.dispose();
  });

  it('subscribe benachrichtigt bei Mutation, schweigt bei No-Op', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    let calls = 0;
    const unsubscribe = store.subscribe(() => {
      calls += 1;
    });
    store.actions.setSensory('calm');
    expect(calls).toBe(1);
    store.actions.setSensory('calm'); // No-Op
    expect(calls).toBe(1);
    store.actions.toggleMute();
    expect(calls).toBe(2);
    unsubscribe();
    store.actions.toggleMute();
    expect(calls).toBe(2);
    store.dispose();
  });

  it('dispose stoppt Schreibbereitschaft und leert Listener', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    store.dispose();
    store.actions.toggleMute();
    store.handlePageHide();
    expect(store.writeCount()).toBe(0);
  });
});
