// venturePhase2Store — Abnahme der Phase-2-Store-Anbindung (W3/W5/W6/W7):
// Aktionen startExpedition/openCrate/collectSignal/collectOffline ueber
// den bestehenden Save-Scheduler (dirty/debounce/pagehide), Expeditions-
// Ankunft im Tick- UND Load-Pfad (exakt 1x), Signal-Sichtbarkeits-Wiring
// am EINEN Listener-Token, Selektoren der Phase-2-Fassade sowie die
// Phase-1-Regression (85/5/45-Flow: Aufgabe anlegen -> Unterpunkt abhaken
// -> erledigen). Alle Buchungen ganzzahlig (Platte-JSON punkt-frei).
// // @req REQ-GJ-65, REQ-GJ-67, REQ-GJ-68, REQ-GJ-69

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  VENTURE_SAVE_KEY,
  loadVentureState,
  serializeVentureState,
  type StorageLike,
} from '../persistence/ventureSave.ts';
import {
  createVentureStore,
  selectChapterProgress,
  selectCrateReady,
  selectExpedition,
  selectNextSignal,
  selectStationCost,
  selectStationLevel,
  type VentureStoreDeps,
} from '../state/useVentureSnapshot.ts';
import { startExpedition } from '../engine/venture/expeditions.ts';
import { hashInt } from '../engine/venture/hash.ts';
import type { VentureState } from '../engine/ventureTypes.ts';
import { freshState, memoryStorage, T_TODAY } from './ventureTestUtils.ts';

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

/** Gestarteter s1-Flug (eta +20 s) als persistierbarer Zustand. */
function flyingState(nowMs: number): VentureState {
  return startExpedition(freshState(nowMs), 's1', nowMs).state;
}

describe('Store: Expeditions-Aktionen (REQ-GJ-65)', () => {
  it('startExpedition via Store: Launch im Snapshot, Persistenz nach Flush, Reload ohne Refund', () => {
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    const store = createVentureStore(makeDeps(clock, storage));
    const out = store.actions.startExpedition('s1');
    expect(out.started).toBe(true);
    const snap = store.getSnapshot();
    expect(snap.expedition.status).toBe('away');
    expect(snap.resources.cells).toBe(2);
    store.flushSave();
    expect(store.writeCount()).toBe(1);

    // Reload mitten im Flug: away bleibt, KEINE Zellen-Rueckgabe.
    clock.now = T_TODAY + 5_000;
    const reborn = createVentureStore(makeDeps(clock, storage));
    const reloaded = reborn.getSnapshot();
    expect(reloaded.expedition.status).toBe('away');
    expect(reloaded.expedition.etaMs).toBe(T_TODAY + 20_000);
    expect(reloaded.resources.cells).toBe(2); // kein Refund
    reborn.dispose();
    store.dispose();
  });

  it('Ankunft im TICK-Pfad: faelliger Flug landet die Kiste exakt 1x', () => {
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    seedStorage(storage, flyingState(T_TODAY));
    const store = createVentureStore(makeDeps(clock, storage));
    expect(store.getSnapshot().expedition.status).toBe('away'); // Load: noch unterwegs

    clock.now = T_TODAY + 25_000;
    store.tick();
    let snap = store.getSnapshot();
    expect(snap.expedition.status).toBe('crateReady');
    expect(snap.chapterEvidence.expeditionsCompleted).toBe(1);
    expect(snap.chapterEvidence.sectorsFlown).toEqual(['s1']);

    clock.now = T_TODAY + 26_000;
    store.tick();
    snap = store.getSnapshot();
    expect(snap.chapterEvidence.expeditionsCompleted).toBe(1); // idempotent
    store.dispose();
  });

  it('Ankunft im LOAD-Pfad: Neuaufbau auf ueberfaelligem Flug erkennt die Kiste', () => {
    const clock = { now: T_TODAY + 60_000 };
    const storage = memoryStorage();
    seedStorage(storage, flyingState(T_TODAY));
    const store = createVentureStore(makeDeps(clock, storage));
    const snap = store.getSnapshot();
    expect(snap.expedition.status).toBe('crateReady');
    expect(snap.chapterEvidence.expeditionsCompleted).toBe(1);
    expect(store.actions.openCrate().opened).toBe(true);
    store.dispose();
  });

  it('openCrate via Store: atomare Buchung sichtbar, Pad frei, Seq weiter', () => {
    const clock = { now: T_TODAY + 60_000 };
    const storage = memoryStorage();
    seedStorage(storage, flyingState(T_TODAY));
    const store = createVentureStore(makeDeps(clock, storage));
    const out = store.actions.openCrate();
    expect(out.opened).toBe(true);
    const snap = store.getSnapshot();
    expect(snap.expedition.status).toBe('idle');
    expect(snap.expedition.crateSeq).toBe(1);
    expect(snap.chapterEvidence.cratesOpened).toBe(1);
    expect(snap.resources.parts).toBe(out.loot?.parts ?? 0);
    // ch2-Grant im Snapshot: Kapitel 2 erreicht und materialisiert.
    expect(snap.chapters[1].achieved).toBe(true);
    expect(snap.chapterGrants[0]?.materialized).toBe(true);
    // Doppel-OEffnen: No-Op.
    expect(store.actions.openCrate().opened).toBe(false);
    store.dispose();
  });
});

describe('Store: Signal-Aktionen (REQ-GJ-67)', () => {
  it('collectSignal via Store: bucht atomar (Diff-Assert) und plant neu', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    // Der erste Plan (T + 360 000) wird waehrend der sichtbaren Sitzung
    // faellig — der Tick ruehrt Signale NICHT an (Ignorieren: null Nachteil).
    clock.now = T_TODAY + 360_500;
    const out = store.actions.collectSignal();
    expect(out.collected).toBe(true);
    expect(out.parts).toBe(12 + (hashInt(T_TODAY + 360_000) % 13));
    expect(out.stardust).toBe(0);
    const snap = store.getSnapshot();
    expect(snap.resources.parts).toBe(out.parts);
    expect(snap.nextSignalAtMs).toBe(T_TODAY + 360_500 + 360_000);
    store.dispose();
  });

  it('collectSignal bei nicht faelligem Plan: No-Op, kein dirty', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    const out = store.actions.collectSignal();
    expect(out.collected).toBe(false);
    expect(store.getSnapshot().resources.parts).toBe(0);
    store.handlePageHide();
    expect(store.writeCount()).toBe(0);
    store.dispose();
  });

  it('Store-Reload ohne Signal-Feld (alter v4-Stand): Lade-Neuplanung ab jetzt + Intervall', () => {
    // Aelterer v4-Stand ohne nextSignalAtMs: neutral 0 => beim Load frisch
    // geplant — das erste Signal erscheint nach EINER vollen Basis-Periode.
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    const old = freshState(T_TODAY) as unknown as Record<string, unknown>;
    delete old.expedition;
    delete old.nextSignalAtMs;
    storage.setItem(VENTURE_SAVE_KEY, JSON.stringify(old));
    const store = createVentureStore(makeDeps(clock, storage));
    const snap = store.getSnapshot();
    expect(snap.expedition).toEqual({
      status: 'idle',
      sectorId: null,
      launchedAtMs: null,
      etaMs: null,
      crateSeq: 0,
    });
    expect(snap.nextSignalAtMs).toBe(T_TODAY + 360_000);
    store.dispose();
  });
});

describe('Store: Offline-Abholung (REQ-GJ-68)', () => {
  it('collectOffline via Store: exakt EINMALIGE Buchung, Report danach null, Reload ohne Modal-Daten', () => {
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    const seeded = { ...freshState(T_TODAY), stations: { ...freshState(0).stations, generator: { level: 1 } } };
    seeded.resources.parts = 100;
    seedStorage(storage, seeded);

    clock.now = T_TODAY + 5 * 60 * 60 * 1000;
    const store = createVentureStore(makeDeps(clock, storage));
    expect(store.getSnapshot().resources.parts).toBe(100 + 3600); // ladungsseitig gebucht
    const out = store.actions.collectOffline();
    expect(out.collected).toBe(true);
    expect(store.getSnapshot().offlineReport).toBeNull();
    // Doppelklick: No-Op.
    expect(store.actions.collectOffline().collected).toBe(false);
    store.flushSave();

    clock.now = T_TODAY + 5 * 60 * 60 * 1000 + 500;
    const reborn = createVentureStore(makeDeps(clock, storage));
    // Reload nach Abholung: kein abholbarer Bericht mehr (Restsekunden-
    // Abwesenheit erzeugt einen 0-Report — kein Modal, kein Doppel-Credit).
    expect(reborn.getSnapshot().offlineReport?.partsGained ?? 0).toBe(0);
    expect(reborn.actions.collectOffline().collected).toBe(false);
    // Lazy ch1-Bonus (+50) zahlte bei der Abhol-Aktion (W6, Aktionsgrenze):
    // 100 + 3600 Credit + 50 = 3750 — keine DOPPELTE Offline-Buchung.
    expect(reborn.getSnapshot().resources.parts).toBe(3750); // @req REQ-GJ-76
    reborn.dispose();
    store.dispose();
  });
});

describe('Store: Selektoren der Phase-2-Fassade', () => {
  it('selectExpedition: status/sectorId/etaMs/restzeitMs', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    store.actions.startExpedition('s1');
    let snap = store.getSnapshot();
    expect(selectExpedition(snap, T_TODAY + 1000)).toEqual({
      status: 'away',
      sectorId: 's1',
      etaMs: T_TODAY + 20_000,
      restzeitMs: 19_000,
    });
    // Nach der Zeit: Restzeit 0 (nie negativ), Status bleibt 'away' bis
    // zum naechsten Tick — KEINE Belohnungsdaten in der Sicht.
    expect(selectExpedition(snap, T_TODAY + 60_000).restzeitMs).toBe(0);

    clock.now = T_TODAY + 25_000;
    store.tick();
    snap = store.getSnapshot();
    expect(selectCrateReady(snap)).toBe(true);
    expect(selectExpedition(snap, clock.now).status).toBe('crateReady');
    store.dispose();
  });

  it('selectCrateReady: genau eine wartende Kiste', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    expect(selectCrateReady(store.getSnapshot())).toBe(false);
    store.actions.startExpedition('s1');
    expect(selectCrateReady(store.getSnapshot())).toBe(false);
    clock.now = T_TODAY + 21_000;
    store.tick();
    expect(selectCrateReady(store.getSnapshot())).toBe(true);
    store.actions.openCrate();
    expect(selectCrateReady(store.getSnapshot())).toBe(false); // Pad frei
    store.dispose();
  });

  it('selectStationLevel + selectStationCost (naechste Stufe via costWithLightDay)', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    store.actions.toggleLighterDay(); // Leichter Tag aktiv
    const snap = store.getSnapshot();
    expect(selectStationLevel(snap, 'generator')).toBe(0);
    expect(selectStationCost(snap, 'generator')).toBe(30); // floor(60 · 0,5)
    const maxed = { ...snap, stations: { ...snap.stations, generator: { level: 10 } } };
    expect(selectStationCost(maxed, 'generator')).toBe(0); // Maximalstufe
    store.dispose();
  });

  it('selectChapterProgress + selectNextSignal', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    let snap = store.getSnapshot();
    expect(selectChapterProgress(snap)).toEqual({
      active: 1,
      steps: 0,
      totalSteps: 1,
      phase3: false,
      title: 'Notstrom beenden',
    });
    expect(selectNextSignal(snap, T_TODAY)).toEqual({ nextAtMs: T_TODAY + 360_000, due: false });
    expect(selectNextSignal(snap, T_TODAY + 360_000).due).toBe(true);
    snap = store.getSnapshot();
    store.dispose();
  });
});

describe('Store: Sichtbarkeits-Wiring am EINEN Listener-Token (REQ-GJ-67)', () => {
  interface FakeEventTarget {
    target: { addEventListener(t: string, h: () => void): void; removeEventListener(t: string, h: () => void): void };
    handlers: Map<string, () => void>;
  }
  function fakeTarget(): FakeEventTarget {
    const handlers = new Map<string, () => void>();
    return {
      handlers,
      target: {
        addEventListener: (t, h) => handlers.set(t, h),
        removeEventListener: (t) => handlers.delete(t),
      },
    };
  }
  const g = globalThis as unknown as Record<string, unknown>;

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    delete g.window;
    delete g.document;
  });

  it('Verbergen: faelliges Signal verschwindet still und wird sofort persistiert', () => {
    const win = fakeTarget();
    const doc = fakeTarget();
    g.window = win.target;
    g.document = doc.target;
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    let visible = true;
    const deps: VentureStoreDeps = {
      ...makeDeps(clock, storage),
      attachWindow: true,
      isVisible: () => visible,
    };
    const store = createVentureStore(deps);
    // Signal wird faellig (Plan T + 360 000), Tab wird verborgen:
    clock.now = T_TODAY + 360_000;
    visible = false;
    doc.handlers.get('visibilitychange')?.();
    const snap = store.getSnapshot();
    expect(snap.nextSignalAtMs).toBe(T_TODAY + 360_000 + 360_000); // neu geplant
    expect(store.writeCount()).toBe(1); // Flush beim Verbergen persistiert
    store.dispose();
  });

  it('Wiederkehr: ueberfaelliger Plan wird still neu geplant, KEIN Nachholen', () => {
    const win = fakeTarget();
    const doc = fakeTarget();
    g.window = win.target;
    g.document = doc.target;
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    let visible = true;
    const deps: VentureStoreDeps = {
      ...makeDeps(clock, storage),
      attachWindow: true,
      isVisible: () => visible,
    };
    const store = createVentureStore(deps);
    // Kurz nach Beginn verbergen: der Zukunfts-Plan (T + 360 000) ist NICHT
    // faellig und ueberlebt das Verbergen unangetastet (null Nachteil).
    visible = false;
    clock.now = T_TODAY + 60_000;
    doc.handlers.get('visibilitychange')?.();
    expect(store.getSnapshot().nextSignalAtMs).toBe(T_TODAY + 360_000);
    // Lange weg: der Plan laeuft unsichtbar ab. Wiederkehr: verpasst =
    // verpasst — still neu geplant ab jetzt + Intervall, KEIN Nachzug.
    clock.now = T_TODAY + 2 * 60 * 60_000 + 500;
    visible = true;
    doc.handlers.get('visibilitychange')?.();
    const snap = store.getSnapshot();
    expect(snap.nextSignalAtMs).toBe(T_TODAY + 2 * 60 * 60_000 + 500 + 360_000);
    expect(store.actions.collectSignal().collected).toBe(false); // kein Nachzug
    store.dispose();
  });

  it('EIN Listener-Token: kein Handler ohne dispose-Verlust, pagehide-Handler registriert', () => {
    const win = fakeTarget();
    const doc = fakeTarget();
    g.window = win.target;
    g.document = doc.target;
    const clock = { now: T_TODAY };
    const store = createVentureStore({ ...makeDeps(clock), attachWindow: true });
    expect(win.handlers.has('pagehide')).toBe(true);
    expect(doc.handlers.has('visibilitychange')).toBe(true);
    store.dispose();
    expect(win.handlers.has('pagehide')).toBe(false); // abgemeldet
    expect(doc.handlers.has('visibilitychange')).toBe(false);
    store.dispose();
  });
});

describe('Store: Ganzzahl-Disziplin + Phase-1-Regression (REQ-GJ-56, REQ-GJ-65, REQ-GJ-67)', () => {
  it('Expeditions- und Signal-Buchungen bleiben ganzzahlig (Platte-JSON punkt-frei)', () => {
    const clock = { now: T_TODAY };
    const storage = memoryStorage();
    const store = createVentureStore(makeDeps(clock, storage));
    store.actions.startExpedition('s1');
    clock.now = T_TODAY + 21_000;
    store.tick();
    store.actions.openCrate();
    expect(serializeVentureState(store.getSnapshot())).not.toMatch(/\d\.\d/);
    clock.now = T_TODAY + 360_500;
    const out = store.actions.collectSignal();
    expect(Number.isInteger(out.parts)).toBe(true);
    expect(Number.isInteger(out.stardust)).toBe(true);
    expect(serializeVentureState(store.getSnapshot())).not.toMatch(/\d\.\d/);
    store.flushSave();
    const persisted = loadVentureState(storage, T_TODAY + 400_000);
    expect(serializeVentureState(persisted)).not.toMatch(/\d\.\d/);
    store.dispose();
  });

  it('85/5/45-Regression: Aufgabe anlegen -> Unterpunkt abhaken -> erledigen', () => {
    // Phase-1-Flows unveraendert intakt: Standard-Aufgabe mit einem
    // Unterpunkt. Unterpunkt: +10 Bauteile, +5 XP; Abschluss: +75 Bauteile,
    // +2 Zellen, +40 XP. Gesamt: 85 Bauteile, 5 Zellen (3 Start + 2), 45 XP.
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    store.actions.createTask(standardTaskInput());
    const snap = store.getSnapshot();
    const taskId = snap.tasks[0].id;
    const itemId = snap.tasks[0].checklist[0].id;

    const subBooking = store.actions.checkSubItem(taskId, itemId);
    expect([subBooking.parts, subBooking.cells, subBooking.xp]).toEqual([10, 0, 5]);
    const doneBooking = store.actions.completeTask(taskId);
    expect([doneBooking.parts, doneBooking.cells, doneBooking.xp]).toEqual([75, 2, 40]);

    const final = store.getSnapshot();
    expect(final.resources).toEqual({ parts: 85, cells: 5, stardust: 0 });
    expect(final.xp).toBe(45);
    expect(final.tasks[0].status).toBe('done');
    store.dispose();
  });
});
