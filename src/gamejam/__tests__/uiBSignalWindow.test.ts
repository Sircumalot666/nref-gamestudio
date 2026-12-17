// uiBSignalWindow — Abnahme des aktiven Dachfenster-Fensters (UI-B W5):
// Reine Fenster-Ableitungen (Arming, Ablauf, Fortschritt), der stille
// Verpasst-Neuplan im Tick-Pfad (verpasst = verpasst, null Nachteil, kein
// Zaehler, NIE mehrfach gleichzeitig), das Abraeumen bei Abholung und
// Verbergen, der DEV-TEST-HAKEN (?signalForceDue=1) sowie der
// Store-Selektor selectSignalWindow. // @req REQ-GJ-67

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  collectSignal,
  forceSignalDue,
  onVisibilityChange,
  planNextSignal,
  signalWindowActive,
  signalWindowProgress01,
  stepSignalWindow,
} from '../engine/venture/skylight.ts';
import {
  createVentureStore,
  selectSignalWindow,
  type VentureStoreDeps,
} from '../state/useVentureSnapshot.ts';
import type { VentureState } from '../engine/ventureTypes.ts';
import { freshState, memoryStorage, T_TODAY } from './ventureTestUtils.ts';
import type { StorageLike } from '../persistence/ventureSave.ts';

const WINDOW_MS = 6000; // ACTIVE_SIGNAL_WINDOW_MS (Startwert)
const MIN = 60_000;

function withSignal(state: VentureState, nextAtMs: number): VentureState {
  return { ...state, nextSignalAtMs: nextAtMs };
}

function withWindowStart(state: VentureState, startedAtMs: number | null): VentureState {
  return { ...state, activeSignalStartedAtMs: startedAtMs };
}

describe('signalWindowActive: Sichtbarkeit nur im Transit-Fenster (REQ-GJ-67)', () => {
  it('Nicht faellig => nie aktiv, egal welches Fenster-Feld', () => {
    const state = withSignal(freshState(T_TODAY), T_TODAY + 60_000);
    expect(signalWindowActive(state, T_TODAY)).toBe(false);
    expect(signalWindowActive(withWindowStart(state, T_TODAY), T_TODAY)).toBe(false);
  });

  it('Frisch faellig ohne Fensterstart => noch nicht aktiv (Arming im Tick)', () => {
    const state = withSignal(freshState(T_TODAY), T_TODAY);
    expect(signalWindowActive(state, T_TODAY)).toBe(false);
  });

  it('Armiert: aktiv bis 1 ms vor Fensterende, danach nicht mehr', () => {
    const state = withWindowStart(withSignal(freshState(T_TODAY), T_TODAY), T_TODAY);
    expect(signalWindowActive(state, T_TODAY)).toBe(true);
    expect(signalWindowActive(state, T_TODAY + WINDOW_MS - 1)).toBe(true);
    expect(signalWindowActive(state, T_TODAY + WINDOW_MS)).toBe(false);
  });
});

describe('signalWindowProgress01: Animation-Sync (REQ-GJ-67)', () => {
  it('0 ohne aktives Fenster, sonst [0..1] linear', () => {
    const armed = withWindowStart(withSignal(freshState(T_TODAY), T_TODAY), T_TODAY);
    expect(signalWindowProgress01(freshState(T_TODAY), T_TODAY)).toBe(0);
    expect(signalWindowProgress01(armed, T_TODAY)).toBe(0);
    expect(signalWindowProgress01(armed, T_TODAY + WINDOW_MS / 2)).toBe(0.5);
    expect(signalWindowProgress01(armed, T_TODAY + WINDOW_MS * 3)).toBe(0);
  });
});

describe('stepSignalWindow: Tick-Schritt — Arming und stiller Verfall (REQ-GJ-67)', () => {
  it('Frisch faellig: GENAU EINMAL armieren (Fensterstart = jetzt)', () => {
    const state = withSignal(freshState(T_TODAY), T_TODAY);
    const step = stepSignalWindow(state, T_TODAY + 400);
    expect(step.changed).toBe(true);
    expect(step.state.activeSignalStartedAtMs).toBe(T_TODAY + 400);
    // Laufendes Fenster: kein weiterer Schritt, Referenz stabil.
    const step2 = stepSignalWindow(step.state, T_TODAY + 900);
    expect(step2.changed).toBe(false);
    expect(step2.state).toBe(step.state);
  });

  it('Verpasst: Nach Fensterende still neu planen — ab jetzt + Intervall, kein Zaehler', () => {
    const state = withWindowStart(withSignal(freshState(T_TODAY), T_TODAY), T_TODAY);
    const step = stepSignalWindow(state, T_TODAY + WINDOW_MS + 2_000);
    expect(step.changed).toBe(true);
    expect(step.state.activeSignalStartedAtMs).toBeNull();
    expect(step.state.nextSignalAtMs).toBe(T_TODAY + WINDOW_MS + 2_000 + 6 * MIN);
  });

  it('Nicht faellig ohne Restfenster: No-Op mit Referenz-Stabilitaet', () => {
    const state = withSignal(freshState(T_TODAY), T_TODAY + 60_000);
    const step = stepSignalWindow(state, T_TODAY);
    expect(step.changed).toBe(false);
    expect(step.state).toBe(state);
  });

  it('Abholung und Neuplanung raeumen das Fenster-Start-Feld ab', () => {
    const armed = withWindowStart(withSignal(freshState(T_TODAY), T_TODAY), T_TODAY);
    const collected = collectSignal(armed, T_TODAY + 1_000);
    expect(collected.collected).toBe(true);
    expect(collected.state.activeSignalStartedAtMs).toBeNull();
    const planned = planNextSignal(armed, T_TODAY + 1_000);
    expect(planned.activeSignalStartedAtMs).toBeNull();
    const hidden = onVisibilityChange(armed, false, T_TODAY + 1_000);
    expect(hidden.activeSignalStartedAtMs).toBeNull();
  });
});

describe('forceSignalDue: DEV-TEST-HAKEN (REQ-GJ-67 testhook)', () => {
  it('Erzwingt sofortiges Due MIT armiertem Fenster (nur hinter dem Query)', () => {
    const state = forceSignalDue(freshState(T_TODAY), T_TODAY);
    expect(state.nextSignalAtMs).toBe(T_TODAY);
    expect(state.activeSignalStartedAtMs).toBe(T_TODAY);
    expect(signalWindowActive(state, T_TODAY)).toBe(true);
    expect(signalWindowActive(state, T_TODAY + WINDOW_MS)).toBe(false);
  });
});

describe('Store-Integration: Fenster-Arming und Verfall im Tick (REQ-GJ-67)', () => {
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

  it('Tick armiert das faellige Signal; selectSignalWindow meldet es der Buehne', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    // Plan ab Frisch-Zustand: T + 6 min. Faellig werden lassen:
    clock.now = T_TODAY + 6 * MIN;
    store.tick();
    const snap = store.getSnapshot();
    expect(snap.activeSignalStartedAtMs).toBe(T_TODAY + 6 * MIN);
    const win = selectSignalWindow(snap, T_TODAY + 6 * MIN + 500);
    expect(win.active).toBe(true);
    expect(win.startedAtMs).toBe(T_TODAY + 6 * MIN);
    expect(win.windowMs).toBe(WINDOW_MS);
    expect(win.progress01).toBeGreaterThan(0);
    expect(win.progress01).toBeLessThan(1);
    store.dispose();
  });

  it('Fenster abgelaufen: naechster Tick plant still neu (verpasst = verpasst)', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    clock.now = T_TODAY + 6 * MIN;
    store.tick(); // arming
    clock.now = T_TODAY + 6 * MIN + WINDOW_MS + 1_000;
    store.tick(); // verpasst: still neu geplant
    const snap = store.getSnapshot();
    expect(snap.activeSignalStartedAtMs).toBeNull();
    expect(snap.nextSignalAtMs).toBe(T_TODAY + 6 * MIN + WINDOW_MS + 1_000 + 6 * MIN);
    expect(selectSignalWindow(snap, clock.now).active).toBe(false);
    store.dispose();
  });

  it('Abholung waehrend des Fensters bucht und beendet das Fenster', () => {
    const clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    clock.now = T_TODAY + 6 * MIN + 100;
    store.tick();
    const out = store.actions.collectSignal();
    expect(out.collected).toBe(true);
    const snap = store.getSnapshot();
    expect(snap.activeSignalStartedAtMs).toBeNull();
    expect(selectSignalWindow(snap, clock.now).active).toBe(false);
    store.dispose();
  });
});

describe('Ephemeral-Feld: Serialisierung kennt das Fenster nicht (REQ-GJ-67)', () => {
  const g = globalThis as unknown as Record<string, unknown>;
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    delete g.window;
    delete g.document;
  });

  it('Reload mitten im Fenster laedt neutral (kein Fenster-Start persistiert)', () => {
    const storage = memoryStorage();
    const clock = { now: T_TODAY };
    const storeA = createVentureStore({
      now: () => clock.now,
      storage,
      attachWindow: false,
      todayIso: (ms: number) => new Date(ms).toISOString().slice(0, 10),
    });
    clock.now = T_TODAY + 6 * MIN;
    storeA.tick(); // arming + dirty -> debounced save
    storeA.flushSave();
    storeA.dispose();
    // Neuer Store auf demselben Speicher: faelliger Plan bleibt, das
    // Fenster-Start-Feld startet neutral null; das Init plant still neu.
    const storeB = createVentureStore({
      now: () => clock.now,
      storage,
      attachWindow: false,
      todayIso: (ms: number) => new Date(ms).toISOString().slice(0, 10),
    });
    const snap = storeB.getSnapshot();
    expect(snap.nextSignalAtMs).toBe(T_TODAY + 6 * MIN + 6 * MIN); // Load-Neuplanung
    expect(snap.activeSignalStartedAtMs ?? null).toBeNull();
    storeB.dispose();
  });
});
