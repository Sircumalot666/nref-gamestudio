// useVentureSnapshot — Snapshot-Schicht des Neubaus (Phase 1, W2/W3):
// useSyncExternalStore ueber dem persistenten v4-Store. JEDE Mutation laeuft
// ueber commit(): dirty-flag + Autosave-Debounce + sofortiger Schrieb bei
// pagehide/visibilitychange->hidden (LEKTION P2). Tick-Loop: EIN
// 1000-ms-Interval treibt advance NUR bei sichtbarem Tab; bei Wieder-
// sichtbarkeit faehrt EIN Catchup-tick ueber lastTickMs nach — genau EIN
// Ticker und EIN Listener-Token pro Seite (Module-Guard unten). Reine
// partsAcc-Drift ohne Bauteil-Buchung bleibt bewusst un-dirty: das
// (partsAcc, lastSeenMs)-Paar der letzten Sicherung replays den Zwischen-
// raum exakt (Beweis in ventureTick.test.ts), ein Blanket-Dirty waere
// Save-Spam. // @req REQ-GJ-56, REQ-GJ-57

import { useSyncExternalStore } from 'react';
import { xpForNextRank } from '../config/jamParameters.ts';
import type {
  ChapterProgress,
  OfflineReport,
  ResourceBundle,
  Sense,
  StationId,
  StationState,
  TaskItem,
  VentureState,
} from '../engine/ventureTypes.ts';
import {
  loadVentureState,
  resolveStorage,
  VentureSaveScheduler,
  type StorageLike,
} from '../persistence/ventureSave.ts';
import { advance, generatorRatePerMin } from '../engine/venture/tick.ts';
import { applyOfflineProgress } from '../engine/venture/offline.ts';
import { deriveBonuses } from '../engine/venture/derived.ts';
import {
  checkSubItem as checkSubItemInState,
  completeTask as completeTaskInState,
  createTask as createTaskInState,
  deleteTask as deleteTaskInState,
  editTask as editTaskInState,
  moveTaskDown as moveTaskDownInState,
  moveTaskUp as moveTaskUpInState,
  promoteBacklog as promoteBacklogInState,
  rolloverRoutines,
  type TaskBooking,
  type TaskEditPatch,
  type TaskInput,
} from '../engine/venture/tasks.ts';
import {
  stationUpgrade as stationUpgradeInState,
  type StationUpgradeOutcome,
} from '../engine/venture/chapters.ts';

// --- Selektoren (rein; Phase-2-UI verbraucht sie) ------------------------------

/** Ressourcen-Buendel inkl. XP zum naechsten Rang. // @req REQ-GJ-56 */
export function selectResourceBundle(state: VentureState): ResourceBundle {
  return {
    parts: state.resources.parts,
    cells: state.resources.cells,
    stardust: state.resources.stardust,
    xp: state.xp,
  };
}

/** Ansicht des Planer-Drawers: focus / backlog / done. // @req REQ-GJ-61 */
export type TaskView = 'focus' | 'backlog' | 'done';

/** Aufgaben je Ansicht in Array-Ordnung (done = neueste zuerst). // @req REQ-GJ-61 */
export function selectTasksByView(state: VentureState, view: TaskView): readonly TaskItem[] {
  return state.tasks.filter((t) => t.status === view);
}

/** Rang-Fortschritt inkl. XP-Bedarf der naechsten Stufe. // @req REQ-GJ-56 */
export function selectRankProgress(state: VentureState): { rank: number; xp: number; xpForNext: number } {
  return { rank: state.rank, xp: state.xp, xpForNext: xpForNextRank(state.rank) };
}

/** Aktives (naechstes offenes) Kapitel oder null nach Kapitel 5. // @req REQ-GJ-56 */
export function selectChapterActive(state: VentureState): ChapterProgress | null {
  return state.chapters.find((c) => !c.achieved) ?? null;
}

/** Stations-Ausbaustand (Warmbild-Bindung: generator.level >= 1). // @req REQ-GJ-56 */
export function selectStations(state: VentureState): Record<StationId, StationState> {
  return state.stations;
}

/** Effektive Generator-Rate als X/min-INTEGER (Buchungsrundung). // @req REQ-GJ-57 */
export function selectGeneratorRatePerMin(state: VentureState): number {
  return generatorRatePerMin(deriveBonuses(state), state.stations.generator.level);
}

/** Offline-Report des letzten Ladens (Modal-Hook fuer Phase 2). // @req REQ-GJ-57 */
export function selectOfflineReport(state: VentureState): OfflineReport | null {
  return state.offlineReport;
}

/** Leichter Tag aktiv? // @req REQ-GJ-56 */
export function selectLighterDay(state: VentureState): boolean {
  return state.lighterDay;
}

/** Gespiegelter Reiz-Modus (Fuehrung bleibt beim Host-SensoryContext). // @req REQ-GJ-56 */
export function selectSensory(state: VentureState): Sense {
  return state.sensory;
}

/** Zentrales Audio-Mute-Gate (persistiert). // @req REQ-GJ-56 */
export function selectMuted(state: VentureState): boolean {
  return state.muted;
}

// --- Store -----------------------------------------------------------------------

/** Test-injizierbare Abhaengigkeiten. // @req REQ-GJ-56 */
export interface VentureStoreDeps {
  now(): number;
  storage: StorageLike;
  attachWindow?: boolean;
  todayIso?(nowMs: number): string;
  isVisible?(): boolean;
}

/** Alle Aktionen der Snapshot-Schicht (UI-Ticket verdrahtet sie spaeter). // @req REQ-GJ-56 */
export interface VentureStoreActions {
  createTask(input: TaskInput): void;
  editTask(taskId: string, patch: TaskEditPatch): void;
  deleteTask(taskId: string): void;
  moveTaskUp(taskId: string): void;
  moveTaskDown(taskId: string): void;
  promoteBacklog(taskId: string): void;
  completeTask(taskId: string): TaskBooking;
  checkSubItem(taskId: string, itemId: string): TaskBooking;
  toggleLighterDay(): void;
  setSensory(sense: Sense): void;
  toggleMute(): void;
  stationUpgrade(stationId: StationId): StationUpgradeOutcome;
}

/** Store-Vertrag: Snapshot + Subscribe + Aktionen + Testgriffe. // @req REQ-GJ-56 */
export interface VentureStore {
  getSnapshot(): VentureState;
  subscribe(fn: () => void): () => void;
  readonly actions: VentureStoreActions;
  tick(): void;
  handlePageHide(): void;
  flushSave(): void;
  writeCount(): number;
  dispose(): void;
}

/** Sichtbarkeits-Default: Browser-DOM, headless immer sichtbar. */
function defaultIsVisible(): boolean {
  const d = (globalThis as unknown as { document?: { visibilityState?: string } }).document;
  return d ? d.visibilityState === 'visible' : true;
}

/** EIN Listener-Token pro Seite (LEKTION P2): genau ein Store darf Ticker
 * und pagehide/visibilitychange-Registrierung besitzen. */
let windowTokenOwner: object | null = null;

/**
 * Fabrik des VenturStores: laedt den v4-State, schreibt Offline-Fortschritt
 * gut, rollt Routine-Rollover einmalig und verdrahtet (opt-in) Ticker und
 * Flush-Handler. // @req REQ-GJ-56, REQ-GJ-57
 */
export function createVentureStore(deps: VentureStoreDeps): VentureStore {
  const now = deps.now;
  const todayIso = deps.todayIso ?? ((ms: number) => new Date(ms).toISOString().slice(0, 10));
  const isVisible = deps.isVisible ?? defaultIsVisible;

  let state = loadVentureState(deps.storage, now());
  let lastTickMs = 0;
  let lastRolloverDay = '';
  let disposed = false;
  let interval: ReturnType<typeof setInterval> | null = null;
  let attached:
    | {
        win: { addEventListener(t: string, h: () => void): void; removeEventListener(t: string, h: () => void): void };
        doc: { addEventListener(t: string, h: () => void): void; removeEventListener(t: string, h: () => void): void };
        onPageHide: () => void;
        onVisibility: () => void;
      }
    | null = null;
  const listeners = new Set<() => void>();

  const ratePerMin = (s: VentureState): number =>
    generatorRatePerMin(deriveBonuses(s), s.stations.generator.level);

  // --- Init: Offline-Gutschrift, dann Routine-Rollover -------------------------
  const initNow = now();
  const offline = applyOfflineProgress(state, initNow, ratePerMin(state), deriveBonuses(state).offlineCapHours);
  state = offline.state;
  lastTickMs = offline.nextTickMs;
  const initRoll = rolloverRoutines(state, todayIso(initNow));
  state = initRoll.state;
  lastRolloverDay = todayIso(initNow);

  const save = new VentureSaveScheduler({
    storage: deps.storage,
    now,
    getState: () => state,
    onWritten: (stamped) => {
      state = stamped;
    },
  });

  // Offline-Credit ist eine echte Buchung: sofort dauerhaft schreiben
  // (nie dem Debounce ueberlassen); reiner Rollover darf debouncen.
  if (offline.report.partsGained > 0) {
    save.writeNow();
  } else if (initRoll.changed) {
    save.markDirty();
  }

  const notify = (): void => {
    for (const fn of listeners) fn();
  };

  /** JEDE echte Mutation: neuer State + dirty + Autosave + Notify. */
  const commit = (next: VentureState): void => {
    if (next === state || disposed) return;
    state = next;
    save.markDirty();
    notify();
  };

  const tick = (): void => {
    if (disposed || !isVisible()) return;
    const nowMs = now();
    const today = todayIso(nowMs);
    if (today !== lastRolloverDay) {
      const roll = rolloverRoutines(state, today);
      lastRolloverDay = today;
      if (roll.changed) commit(roll.state);
    }
    const out = advance(state, lastTickMs, nowMs, ratePerMin(state));
    lastTickMs = out.nextTickMs;
    if (out.partsGained > 0) {
      commit(out.state);
    } else if (out.state !== state) {
      state = out.state; // partsAcc-Drift: replay-exakt, kein dirty, kein Notify
    }
  };

  const actions: VentureStoreActions = {
    createTask: (input) => commit(createTaskInState(state, input, now())),
    editTask: (taskId, patch) => commit(editTaskInState(state, taskId, patch, now())),
    deleteTask: (taskId) => commit(deleteTaskInState(state, taskId)),
    moveTaskUp: (taskId) => commit(moveTaskUpInState(state, taskId)),
    moveTaskDown: (taskId) => commit(moveTaskDownInState(state, taskId)),
    promoteBacklog: (taskId) => commit(promoteBacklogInState(state, taskId)),
    completeTask: (taskId) => {
      const result = completeTaskInState(state, taskId, now());
      commit(result.state);
      return result;
    },
    checkSubItem: (taskId, itemId) => {
      const result = checkSubItemInState(state, taskId, itemId);
      commit(result.state);
      return result;
    },
    toggleLighterDay: () => commit({ ...state, lighterDay: !state.lighterDay }),
    setSensory: (sense) => {
      if (state.sensory !== sense) commit({ ...state, sensory: sense });
    },
    toggleMute: () => commit({ ...state, muted: !state.muted }),
    stationUpgrade: (stationId) => {
      const result = stationUpgradeInState(state, stationId, now());
      commit(result.state);
      return result;
    },
  };

  const api: VentureStore = {
    getSnapshot: () => state,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    actions,
    tick,
    handlePageHide: () => save.flush(),
    flushSave: () => save.flush(),
    writeCount: () => save.writeCount(),
    dispose: () => {
      disposed = true;
      save.dispose();
      if (interval !== null) {
        clearInterval(interval);
        interval = null;
      }
      if (attached !== null) {
        attached.win.removeEventListener('pagehide', attached.onPageHide);
        attached.doc.removeEventListener('visibilitychange', attached.onVisibility);
        attached = null;
      }
      if (windowTokenOwner === api) windowTokenOwner = null;
      listeners.clear();
    },
  };

  if (deps.attachWindow) {
    const g = globalThis as unknown as {
      window?: {
        addEventListener(t: string, h: () => void): void;
        removeEventListener(t: string, h: () => void): void;
      };
      document?: {
        addEventListener(t: string, h: () => void): void;
        removeEventListener(t: string, h: () => void): void;
      };
    };
    // EIN Listener-Token pro Seite: genau ein Store haelt Ticker + Handler.
    if (g.window !== undefined && g.document !== undefined && windowTokenOwner === null) {
      windowTokenOwner = api;
      interval = setInterval(tick, 1000);
      const onPageHide = (): void => save.flush();
      const onVisibility = (): void => {
        if (isVisible()) tick();
        else save.flush();
      };
      g.window.addEventListener('pagehide', onPageHide);
      g.document.addEventListener('visibilitychange', onVisibility);
      attached = { win: g.window, doc: g.document, onPageHide, onVisibility };
    }
  }

  return api;
}

// --- Geteilter Store + React-Hook --------------------------------------------------

let sharedStore: VentureStore | null = null;

/** Browser-Singleton des Stores (lazy; genau ein Ticker/Token pro Seite). */
export function getSharedVentureStore(): VentureStore {
  if (sharedStore === null) {
    sharedStore = createVentureStore({ now: () => Date.now(), storage: resolveStorage(), attachWindow: true });
  }
  return sharedStore;
}

/** Rueckgabe des Hooks: Snapshot + stabile Aktions-Referenz. // @req REQ-GJ-56 */
export function useVentureSnapshot(): { state: VentureState; actions: VentureStoreActions } {
  const store = getSharedVentureStore();
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return { state, actions: store.actions };
}
