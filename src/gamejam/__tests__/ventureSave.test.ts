// ventureSave — Persistenz-Abnahme W2 (REQ-GJ-56): RoundTrip, Version-Gate,
// Legacy-Key-Neutralitaet, Dirty-Tracking/Debounce/pagehide-Flush.
// // @req REQ-GJ-56

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTOSAVE_DEBOUNCE_MS,
  LEGACY_SAVE_KEYS,
  VENTURE_SAVE_KEY,
  loadVentureState,
  serializeVentureState,
  validateVentureState,
  VentureSaveScheduler,
} from '../persistence/ventureSave.ts';
import { createFreshVentureState, type VentureState } from '../engine/ventureTypes.ts';
import { memoryStorage, T_TODAY } from './ventureTestUtils.ts';

/** Alter v3-Blob, wie ihn der abgerissene nachtwache-Adapter schrieb. */
const LEGACY_V3_BLOB = JSON.stringify({
  saveVersion: 3,
  photons: 1234,
  sparks: 99,
  upgrades: { generator: 5 },
  settings: { muted: true },
});

function richState(nowMs: number): VentureState {
  const base = createFreshVentureState(nowMs);
  return {
    ...base,
    resources: { parts: 4711, cells: 7, stardust: 13 },
    rank: 3,
    xp: 210,
    partsAcc: 42,
    muted: true,
    sensory: 'calm',
    lighterDay: true,
    tasks: [
      {
        id: 'task-x',
        title: 'Doku lesen',
        category: 'Studium',
        weight: 'standard',
        status: 'focus',
        checklist: [
          { id: 'chk-1', label: 'Kapitel 1', done: true },
          { id: 'chk-2', label: 'Kapitel 2', done: false },
        ],
        routine: true,
        createdAtMs: nowMs - 1000,
        doneAtMs: null,
      },
    ],
    chapterEvidence: {
      expeditionsCompleted: 2,
      cratesOpened: 1,
      sectorsFlown: ['s1', 's2'],
      modulesForged: 1,
    },
    chapterGrants: [
      {
        chapter: 2,
        parts: 0,
        cells: 0,
        stardust: 0,
        materials: { kupferspule: 1, messingRitzel: 1 },
        moduleSlots: 0,
        relic: null,
        unlockSector: null,
        grantedAtMs: nowMs - 500,
        materialized: false,
      },
    ],
  };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ventureSave: RoundTrip v4 (REQ-GJ-56)', () => {
  it('vollstaendiger State ueberlebt Schreiben/Laden verlustfrei', () => {
    const state = richState(T_TODAY);
    const storage = memoryStorage();
    storage.setItem(VENTURE_SAVE_KEY, serializeVentureState(state));
    const loaded = loadVentureState(storage, T_TODAY + 60_000);
    // Fokus-Felder sind bewusst EPHEMER (Sitzungs-Gedaechtnis der Snapshot-
    // Schicht, Store normalisiert sie beim Boot) — der Save-RoundTrip verge-
    // licht deshalb die persistierbare Projektion.
    const { focusActive, focusTaskId, ...persistable } = state;
    expect(loaded).toEqual(persistable);
    expect(loaded.focusActive).toBeUndefined(); // neutral geladen, kein Phantom-Zustand
    expect(loaded.focusTaskId).toBeUndefined();
  });

  it('leerer Storage startet frisch (0 Bauteile, 3 Zellen, Rang 1, Ton an)', () => {
    const loaded = loadVentureState(memoryStorage(), T_TODAY);
    expect(loaded).toEqual(createFreshVentureState(T_TODAY));
  });

  it('Ganzzahl-Disziplin: Serialisierung enthaelt keinen Dezimalpunkt', () => {
    const json = serializeVentureState(richState(T_TODAY));
    expect(json).not.toMatch(/\d\.\d/);
  });

  it('Version-Gate: v3-Blob im NEUEN Key fuehrt zum frischen Start', () => {
    const storage = memoryStorage({
      [VENTURE_SAVE_KEY]: JSON.stringify({ v: 3, saveVersion: 3, photons: 999 }),
    });
    expect(loadVentureState(storage, T_TODAY)).toEqual(createFreshVentureState(T_TODAY));
  });

  it('Version-Gate: korruptes JSON, fehlende Pflichtfelder, falsche Typen => frisch', () => {
    const storageCases: string[] = [
      '{not json',
      JSON.stringify({ v: 4 }),
      JSON.stringify({ ...richState(T_TODAY), chapterGrants: undefined }),
      JSON.stringify({ ...richState(T_TODAY), rank: 'drei' }),
      JSON.stringify({ ...richState(T_TODAY), partsAcc: 12.5 }),
    ];
    for (const raw of storageCases) {
      const storage = memoryStorage({ [VENTURE_SAVE_KEY]: raw });
      expect(loadVentureState(storage, T_TODAY)).toEqual(createFreshVentureState(T_TODAY));
    }
    const parsedCase = JSON.parse(
      JSON.stringify({ ...richState(T_TODAY), partsAcc: 12.5 }),
    ) as unknown;
    expect(validateVentureState(parsedCase)).toBeNull();
  });

  it('fehlendes Task-Pflichtfeld => frisch (strikt, kein Silent-Nachfuellen)', () => {
    const state = richState(T_TODAY);
    const json = JSON.parse(serializeVentureState(state)) as Record<string, unknown>;
    const tasks = json.tasks as Array<Record<string, unknown>>;
    delete tasks[0].routine;
    expect(validateVentureState(json)).toBeNull();
  });
});

describe('ventureSave: Legacy-Neutralitaet (REQ-GJ-56)', () => {
  it('Alt-Key bleibt unberuehrt: kein Lesen, kein Loeschen, keine Migration', () => {
    const storage = memoryStorage({
      [LEGACY_SAVE_KEYS[0]]: LEGACY_V3_BLOB,
      [LEGACY_SAVE_KEYS[1]]: LEGACY_V3_BLOB,
    });
    const loaded = loadVentureState(storage, T_TODAY);
    expect(loaded).toEqual(createFreshVentureState(T_TODAY));
    expect(storage.dump()[LEGACY_SAVE_KEYS[0]]).toBe(LEGACY_V3_BLOB);
    expect(storage.dump()[LEGACY_SAVE_KEYS[1]]).toBe(LEGACY_V3_BLOB);
    expect(Object.keys(storage.dump()).sort()).toEqual([...LEGACY_SAVE_KEYS].sort());
  });

  it('Legacy-Inhalte sickern NIE in den v4-Zustand ein (null Task, 3 Zellen)', () => {
    const storage = memoryStorage({
      [LEGACY_SAVE_KEYS[0]]: LEGACY_V3_BLOB,
    });
    const loaded = loadVentureState(storage, T_TODAY);
    expect(loaded.tasks).toEqual([]);
    expect(loaded.resources).toEqual({ parts: 0, cells: 3, stardust: 0 });
    expect(loaded.stations.generator.level).toBe(0);
  });
});

describe('ventureSave: Scheduler — Dirty, Debounce, pagehide (LEKTION P2)', () => {
  function makeScheduler(start: VentureState) {
    const storage = memoryStorage();
    let current = start;
    const scheduler = new VentureSaveScheduler({
      storage,
      now: () => T_TODAY,
      getState: () => current,
      onWritten: (stamped) => {
        current = stamped;
      },
    });
    return { storage, scheduler, read: () => current };
  }

  it('Schreibstempel: writeNow setzt lastSeenMs = now und schreibt exakt einmal', () => {
    const { storage, scheduler, read } = makeScheduler(createFreshVentureState(T_TODAY - 5000));
    scheduler.writeNow();
    expect(scheduler.writeCount()).toBe(1);
    expect(read().lastSeenMs).toBe(T_TODAY);
    expect(loadVentureState(storage, T_TODAY + 1).lastSeenMs).toBe(T_TODAY);
  });

  it('2 Mutationen innerhalb des Fensters => GENAU 1 Autosave-Schrieb', () => {
    const { scheduler } = makeScheduler(createFreshVentureState(T_TODAY));
    scheduler.markDirty();
    vi.advanceTimersByTime(AUTOSAVE_DEBOUNCE_MS - 100);
    scheduler.markDirty(); // zweite Mutation laeuft in denselben Schrieb
    vi.advanceTimersByTime(100);
    expect(scheduler.writeCount()).toBe(1);
    expect(scheduler.isDirty()).toBe(false);
    // Ruhe danach: keine weiteren Schriebe ohne Mutation
    vi.advanceTimersByTime(10 * AUTOSAVE_DEBOUNCE_MS);
    expect(scheduler.writeCount()).toBe(1);
  });

  it('Dauerbetrieb: je Debounce-Fenster hoechstens EIN Schrieb (fuehrende Kante)', () => {
    const { scheduler } = makeScheduler(createFreshVentureState(T_TODAY));
    for (let i = 0; i < 20; i += 1) {
      scheduler.markDirty();
      vi.advanceTimersByTime(500);
    }
    expect(scheduler.writeCount()).toBeLessThanOrEqual(10);
    expect(scheduler.writeCount()).toBeGreaterThan(0);
  });

  it('pagehide-Flush nur bei dirty: 1 Mutation => 1 Schrieb, erneut => kein Klon', () => {
    const { scheduler } = makeScheduler(createFreshVentureState(T_TODAY));
    scheduler.markDirty();
    scheduler.flush(); // pagehide-Pfad
    expect(scheduler.writeCount()).toBe(1);
    scheduler.flush(); // zweites pagehide ohne neue Mutation
    scheduler.flush();
    expect(scheduler.writeCount()).toBe(1);
  });

  it('0 Mutationen => 0 Schriebe (auch nach pagehide und Timer-Lauf)', () => {
    const { scheduler } = makeScheduler(createFreshVentureState(T_TODAY));
    scheduler.flush();
    vi.advanceTimersByTime(60_000);
    scheduler.flush();
    expect(scheduler.writeCount()).toBe(0);
  });

  it('pending Debounce wird durch pagehide-Flush ersetzt (kein Doppel-Schrieb)', () => {
    const { scheduler } = makeScheduler(createFreshVentureState(T_TODAY));
    scheduler.markDirty();
    scheduler.flush(); // pagehide vor Ablauf
    vi.advanceTimersByTime(5 * AUTOSAVE_DEBOUNCE_MS);
    expect(scheduler.writeCount()).toBe(1);
  });
});
