// useVentureSnapshot — Snapshot-Schicht des Neubaus (Phase 1, W2/W3 +
// Phase-2-Anbindung W3/W5/W6/W7): useSyncExternalStore ueber dem
// persistenten v4-Store. JEDE Mutation laeuft ueber commit(): dirty-flag +
// Autosave-Debounce + sofortiger Schrieb bei pagehide/visibilitychange->
// hidden (LEKTION P2). Tick-Loop: EIN 1000-ms-Interval treibt advance NUR
// bei sichtbarem Tab — plus arriveIfDue (Expeditions-Ankunft im Tick-Pfad,
// REQ-GJ-65) und die stille Signal-Sichtbarkeitsregel (REQ-GJ-67); bei
// Wieder-Sichtbarkeit faehrt EIN Catchup-tick ueber lastTickMs nach — genau
// EIN Ticker und EIN Listener-Token pro Seite (Module-Guard unten). Reine
// partsAcc-Drift ohne Bauteil-Buchung bleibt bewusst un-dirty: das
// (partsAcc, lastSeenMs)-Paar der letzten Sicherung replays den Zwischen-
// raum exakt (Beweis in ventureTick.test.ts), ein Blanket-Dirty waere
// Save-Spam. // @req REQ-GJ-56, REQ-GJ-57, REQ-GJ-65, REQ-GJ-67

import { useSyncExternalStore } from 'react';
import { stationLevel, xpForNextRank } from '../config/jamParameters.ts';
import type {
  ChapterProgress,
  ExpeditionsState,
  OfflineReport,
  ResourceBundle,
  SectorId,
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
import { applyOfflineProgress, collectOffline as collectOfflineInState, type OfflineCollectOutcome } from '../engine/venture/offline.ts';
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
  chapterProgress,
  evaluateChapters,
  stationUpgrade as stationUpgradeInState,
  stationUpgradeCostFor,
  type ChapterProgressData,
  type StationUpgradeOutcome,
} from '../engine/venture/chapters.ts';
import {
  arriveIfDue,
  openCrate as openCrateInState,
  startExpedition as startExpeditionInState,
  type OpenCrateOutcome,
  type StartExpeditionOutcome,
} from '../engine/venture/expeditions.ts';
import {
  collectSignal as collectSignalInState,
  forceSignalDue,
  onVisibilityChange as onSignalVisibilityChange,
  signalDue,
  signalWindowActive,
  signalWindowProgress01,
  stepSignalWindow,
  type SignalOutcome,
} from '../engine/venture/skylight.ts';
import {
  craftModule as craftModuleInState,
  equipModule as equipModuleInState,
  unequipModule as unequipModuleInState,
  type EquipOutcome,
  type ForgeAttemptResult,
} from '../engine/venture/forge.ts';
import {
  purchaseResearch as purchaseResearchInState,
  type ResearchPurchaseOutcome,
} from '../engine/venture/research.ts';
import { transitionEventKeys } from '../engine/venture/events.ts';
import {
  type MaterialId,
  type ModuleId,
} from '../engine/ventureTypes.ts';
import { ACTIVE_SIGNAL_WINDOW_MS } from '../engine/ventureTypes.ts';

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

/** Expeditions-Sicht: Status, Sektor, eta und Restzeit (0, wenn faellig/frei).
 * reine Daten — KEINE Belohnungsdaten (KEIN Vorab-Spoiler). // @req REQ-GJ-65 */
export interface ExpeditionView {
  status: ExpeditionsState['status']; // @req REQ-GJ-65
  sectorId: SectorId | null; // @req REQ-GJ-65
  etaMs: number | null; // @req REQ-GJ-65
  restzeitMs: number; // @req REQ-GJ-65
}

/** Expeditions-Zustand inklusive Restzeit des laufenden Flugs. // @req REQ-GJ-65 */
export function selectExpedition(state: VentureState, nowMs: number): ExpeditionView {
  const e = state.expedition;
  return {
    status: e.status,
    sectorId: e.sectorId,
    etaMs: e.etaMs,
    restzeitMs: e.status === 'away' && e.etaMs !== null ? Math.max(0, e.etaMs - nowMs) : 0,
  };
}

/** Wartet eine Fundkiste auf dem Lande-Pad? (Exakt EINE Kiste.) // @req REQ-GJ-65 */
export function selectCrateReady(state: VentureState): boolean {
  return state.expedition.status === 'crateReady'; // @req REQ-GJ-65
}

/** Aktuelles Niveau einer Station. // @req REQ-GJ-65 */
export function selectStationLevel(state: VentureState, stationId: StationId): number {
  return state.stations[stationId].level;
}

/** Anzeige-Kosten der NAECHSTEN Station-Stufe via costWithLightDay (Leichter
 * Tag halbiert, mindestens 1); 0 auf Maximalstufe. // @req REQ-GJ-65 */
export function selectStationCost(state: VentureState, stationId: StationId): number {
  if (state.stations[stationId].level >= stationLevel.max) return 0;
  return stationUpgradeCostFor(state, stationId);
}

/** Kapitel-Fortschritt der Top-Bar (aktives Kapitel, Schritte, Phase-3). // @req REQ-GJ-69 */
export function selectChapterProgress(state: VentureState): ChapterProgressData {
  return chapterProgress(state);
}

/** Naechstes Dachfenster-Signal: Plan-Zeit und Faelligkeit (UI rendert es
 * nur bei sichtbarem Tab — Engine liefert Due-Berechnung). // @req REQ-GJ-67 */
export function selectNextSignal(state: VentureState, nowMs: number): { nextAtMs: number; due: boolean } {
  return { nextAtMs: state.nextSignalAtMs, due: signalDue(state, nowMs) };
}

/**
 * AKTIVES SIGNAL-FENSTER der Buehne (UI-B W5): Der Streifen ist nur
 * waehrend des Transit-Fensters sichtbar/anklickbar — die Fenster-Domäne
 * lebt in der Engine (Arming im Tick, stiller Verfall), der Selektor ist
 * reine Ableitung. // @req REQ-GJ-67
 */
export interface SignalWindowView {
  active: boolean; // @req REQ-GJ-67
  startedAtMs: number | null; // @req REQ-GJ-67
  windowMs: number; // @req REQ-GJ-67
  progress01: number; // @req REQ-GJ-67
}

/** Aktives Dachfenster-Fenster inklusive Animation-Sync-Fortschritt. // @req REQ-GJ-67 */
export function selectSignalWindow(state: VentureState, nowMs: number): SignalWindowView {
  const active = signalWindowActive(state, nowMs); // @req REQ-GJ-67
  return {
    active, // @req REQ-GJ-67
    startedAtMs: active ? (state.activeSignalStartedAtMs ?? null) : null, // @req REQ-GJ-67
    windowMs: state.activeSignalWindowMs ?? ACTIVE_SIGNAL_WINDOW_MS, // @req REQ-GJ-67
    progress01: signalWindowProgress01(state, nowMs), // @req REQ-GJ-67
  };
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
  startExpedition(sectorId: SectorId): StartExpeditionOutcome; // @req REQ-GJ-65
  openCrate(): OpenCrateOutcome; // @req REQ-GJ-65
  collectSignal(): SignalOutcome; // @req REQ-GJ-67
  collectOffline(): OfflineCollectOutcome; // @req REQ-GJ-68
  /** Schmiede-Versuch (Phase 3): Fehlrezept kostet 0, Erfolg bucht atomar. // @req REQ-GJ-71 */
  craftModule(matA: MaterialId, matB: MaterialId): ForgeAttemptResult; // @req REQ-GJ-71
  /** Modul einruesten (Phase 3): Tausch atomar, Doppelequip abgewiesen. // @req REQ-GJ-72 */
  equipModule(slotIdx: number, moduleId: ModuleId): EquipOutcome; // @req REQ-GJ-72
  /** Modul zurueck ins Lager (Phase 3); leerer Slot ist No-Op. // @req REQ-GJ-72 */
  unequipModule(slotIdx: number): EquipOutcome; // @req REQ-GJ-72
  /**
   * Forschungs-Knoten abschliessen (Phase 3, W4): atomar, Dep-geprueft,
   * Bauteile via Leichtetag, Sternenstaub rabattfrei; wirkt SOFORT.
   * // @req REQ-GJ-74
   */
  buyResearch(nodeId: number): ResearchPurchaseOutcome; // @req REQ-GJ-74
  /**
   * DEV-TEST-HAKEN (?signalForceDue=1): sofort faelliges Signal erzwingen —
   * ausschliesslich fuer Playwright-Abnahmen; ohne den Query-Parameter
   * existiert dieser Pfad nicht (kein Produktions-Einfluss).
   * // @req REQ-GJ-67 testhook
   */
  devForceSignalDue(): void;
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
  /** Multi-Tab-Konflikt-Flag (Rescue-Pass): ein FREMD-Tab schrieb auf
   * unseren Save-Key. Dezentes Signal fuer den spaeteren UI-Pass — KEIN
   * automatisches Rehydrate. // @req REQ-GJ-56 */
  foreignWriteConflict(): boolean;
  /**
   * Entnimmt ALLE pending Ui-Event-Keys (W7 Engine-Seite): Rang- und
   * Kapitel-Banner-Trigger, dedupliziert gegen bannerDismissedKeys; die
   * UI konsumiert sie spaeter sequenziell (je ein ruhiger Blick).
   * // @req REQ-GJ-77
   */
  drainUiEvents(): string[];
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
  // EPHEMERES SIGNAL-FENSTER normalisieren (UI-B W5): Aeltere v4-Staende
  // ohne die optionalen Felder laden neutral — ~6-s-Fenster, kein laufender
  // Start (faellige Signale plant das Init ohnehin frisch). // @req REQ-GJ-67
  if (state.activeSignalWindowMs === undefined || state.activeSignalStartedAtMs === undefined) {
    state = {
      ...state,
      activeSignalWindowMs: ACTIVE_SIGNAL_WINDOW_MS, // @req REQ-GJ-67
      activeSignalStartedAtMs: null, // @req REQ-GJ-67
    };
  }
  let lastTickMs = 0;
  let lastRolloverDay = '';
  // Speicherinnerer Merker des Okafor-Hint-Pools (kein Sofort-Repeat).
  // E2-Entscheidung (Persistenz): bewusst SESSION-scope und NICHT im Save —
  // der Hinweis-Rhythmus ist Gui-Gedaechtnis der laufenden Sitzung, keiner
  // der spielrelevanten v4-Felder (Schema-Addon bleibt auf die in der Spec
  // gelisteten Felder beschraenkt). // @req REQ-GJ-71
  let lastForgeHintIndex = -1; // @req REQ-GJ-71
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
  let initDirty = offline.report.partsGained > 0;
  // Phase-3-Felder (Schmiede-Lager, Rack, Forschung, Zaehler, Paid-Flags,
  // Banner-Keys) laden STRUKTURELL NORMALISIERT aus ventureSave (Defaults
  // fuer Alt-v4-Staende) — hier ist keine Nachbefuellung mehr noetig.
  // // @req REQ-GJ-71, REQ-GJ-72, REQ-GJ-74, REQ-GJ-76, REQ-GJ-77
  const initRoll = rolloverRoutines(state, todayIso(initNow));
  state = initRoll.state;
  if (initRoll.changed) initDirty = true;
  // Expeditions-Ankunft im LOAD-Pfad (W3): ein waehrend der Abwesenheit
  // abgelaufener Flug landet die Kiste — Zeitstempel-Domain, kein Refund,
  // kein Verdampfen, idempotent. // @req REQ-GJ-65
  const initArrival = arriveIfDue(state, initNow);
  state = initArrival.state;
  if (initArrival.arrived) initDirty = true;
  // Faellige Dachfenster-Signale (Abwesenheit oder alter Stand) still neu
  // planen — verpasst = verpasst, KEIN Nachziehen (W5, Opt-in). // @req REQ-GJ-67
  const beforeSignal = state;
  state = onSignalVisibilityChange(state, true, initNow);
  if (state !== beforeSignal) initDirty = true;
  lastRolloverDay = todayIso(initNow);

  let foreignConflict = false; // @req REQ-GJ-56 — Multi-Tab-Waechter (Rescue-Pass)

  const save = new VentureSaveScheduler({
    storage: deps.storage,
    now,
    getState: () => state,
    onWritten: (stamped) => {
      state = stamped;
    },
    // Fremd-Schrieb auf dem gemeinsamen Save-Key: dezentes Konflikt-Flag
    // setzen (einmalig), Zustand UND Saves bleiben unangetastet — die
    // sichtbare Aufloesung uebernimmt der spaetere UI-Pass. // @req REQ-GJ-56
    onForeignWrite: () => {
      if (!foreignConflict) {
        foreignConflict = true; // @req REQ-GJ-56
        notify();
      }
    },
  });

  // Offline-Credit ist eine echte Buchung: sofort dauerhaft schreiben
  // (nie dem Debounce ueberlassen); Rollover, Ankunft und Signal-Neuplanung
  // duerfen debouncen (dirty, kein Blanket-Schrieb). // @req REQ-GJ-65, REQ-GJ-67
  if (offline.report.partsGained > 0) {
    save.writeNow();
  } else if (initDirty) {
    save.markDirty();
  }

  const notify = (): void => {
    for (const fn of listeners) fn();
  };

  // Ui-Event-Queue (W7 Engine-Seite): JEDE Mutation laesst transitionEvent-
  // Keys extrahieren (Rang-Aufstieg, Kapitelabschluss); dedupliziert gegen
  // bannerDismissedKeys (in der reinen Extraktion) UND gegen bereits in
  // dieser Session emittierte Keys. Die UI entnimmt sequenziell.
  // // @req REQ-GJ-77
  const pendingUiEvents: string[] = []; // @req REQ-GJ-77
  const emittedThisSession = new Set<string>(); // @req REQ-GJ-77

  /** JEDE echte Mutation: neuer State + lazy Kapitel-Gates + dirty + Auto-
   * save + Ui-Events + Notify. Die Gates evaluieren LAZY an der Aktions-
   * grenze (W6): jede Mutation durchlaeuft evaluateChapters — idempotent,
   * Paid-Flags schuetzen vor Doppelzahlungen; die Event-Extraction vergleicht
   * den VORHER-Stand mit dem FINALEN Stand (Kette in EINEM Event-Raster).
   * // @req REQ-GJ-76, REQ-GJ-77
   */
  const commit = (next: VentureState): void => {
    if (next === state || disposed) return;
    const prev = state; // @req REQ-GJ-77
    let final = next; // @req REQ-GJ-76
    const evaluated = evaluateChapters(final, now()); // @req REQ-GJ-76
    if (evaluated !== final) final = evaluated; // @req REQ-GJ-76
    state = final;
    for (const key of transitionEventKeys(prev, final)) { // @req REQ-GJ-77
      if (emittedThisSession.has(key)) continue; // @req REQ-GJ-77
      emittedThisSession.add(key); // @req REQ-GJ-77
      pendingUiEvents.push(key); // @req REQ-GJ-77
    }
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
    // Expeditions-Ankunft im TICK-Pfad (W3): faelliger Flug landet die
    // Kiste — echte Buchung (Evidenz + Pad), idempotent. // @req REQ-GJ-65
    const arrival = arriveIfDue(state, nowMs);
    if (arrival.arrived) commit(arrival.state);
    // AKTIVES SIGNAL-FENSTER (UI-B W5): frisch faelliges Signal wird genau
    // einmal armiert (Fensterstart), nach Ablauf still neu geplant —
    // verpasst = verpasst, null Nachteil, kein Nachzug. // @req REQ-GJ-67
    const signalWindow = stepSignalWindow(state, nowMs);
    if (signalWindow.changed) commit(signalWindow.state);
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
    startExpedition: (sectorId) => {
      const result = startExpeditionInState(state, sectorId, now());
      commit(result.state);
      return result;
    },
    openCrate: () => {
      const result = openCrateInState(state, now());
      commit(result.state);
      return result;
    },
    collectSignal: () => {
      const result = collectSignalInState(state, now());
      commit(result.state);
      return result;
    },
    collectOffline: () => {
      const result = collectOfflineInState(state);
      commit(result.state);
      return result;
    },
    // Schmiede (Phase 3): Fehlversuche kosten exakt 0; der Hinweis-Pool
    // rotiert ohne Sofort-Repeat (letzter Index bleibt speicherintern).
    // // @req REQ-GJ-71
    craftModule: (matA, matB) => {
      const result = craftModuleInState(state, matA, matB, lastForgeHintIndex); // @req REQ-GJ-71
      lastForgeHintIndex = result.reason === 'ok' ? -1 : result.hintIndex; // @req REQ-GJ-71
      commit(result.state); // @req REQ-GJ-71
      return result; // @req REQ-GJ-71
    },
    // Ausruesten/Tausch (Phase 3): atomare Domain-Aktion, Ablehnung ohne Diff.
    // // @req REQ-GJ-72
    equipModule: (slotIdx, moduleId) => {
      const result = equipModuleInState(state, slotIdx, moduleId); // @req REQ-GJ-72
      commit(result.state); // @req REQ-GJ-72
      return result; // @req REQ-GJ-72
    },
    // Zuruecklegen (Phase 3): leerer Slot bleibt wirkungslos (No-Op).
    // // @req REQ-GJ-72
    unequipModule: (slotIdx) => {
      const result = unequipModuleInState(state, slotIdx); // @req REQ-GJ-72
      commit(result.state); // @req REQ-GJ-72
      return result; // @req REQ-GJ-72
    },
    // Forschung (Phase 3, W4): atomarer Abschluss; Ablehnungen kosten 0.
    // // @req REQ-GJ-74
    buyResearch: (nodeId) => {
      const result = purchaseResearchInState(state, nodeId); // @req REQ-GJ-74
      commit(result.state); // @req REQ-GJ-74
      return result; // @req REQ-GJ-74
    },
    // DEV-TEST-HAKEN (?signalForceDue=1): sofort faelliges Signal — nur fuer
    // Playwright-Abnahmen, kein Produktions-Pfad. // @req REQ-GJ-67 testhook
    devForceSignalDue: () => commit(forceSignalDue(state, now())), // @req REQ-GJ-67 testhook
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
    foreignWriteConflict: () => foreignConflict, // @req REQ-GJ-56
    drainUiEvents: () => pendingUiEvents.splice(0, pendingUiEvents.length), // @req REQ-GJ-77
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
        if (isVisible()) {
          // Wiederkehr: verpasste (faellige) Signale verschwinden still und
          // werden frisch geplant — KEIN Nachziehen (W5, Opt-in) — danach
          // EIN Catchup-tick ueber lastTickMs. // @req REQ-GJ-67
          commit(onSignalVisibilityChange(state, true, now()));
          tick();
        } else {
          // Verbergen: laufende Signale einfach verschwinden lassen (Opt-in,
          // null Nachteil), Pad und Fluge bleiben unberuehrt — danach der
          // dirty-gepruefte Flush. // @req REQ-GJ-67
          commit(onSignalVisibilityChange(state, false, now()));
          save.flush();
        }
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
    // DEV-TEST-HAKEN (?signalForceDue=1, Playwright-Abnahmen): Erzwingt ein
    // sofort faelliges Dachfenster-Signal mit laufendem Fenster — ohne den
    // Query-Parameter existiert dieser Pfad nicht (kein Produktions-
    // Einfluss). // @req REQ-GJ-67 testhook
    const search = (globalThis as { location?: { search?: string } }).location?.search;
    if (search !== undefined && new URLSearchParams(search).get('signalForceDue') === '1') {
      sharedStore.actions.devForceSignalDue(); // @req REQ-GJ-67 testhook
    }
  }
  return sharedStore;
}

/** Rueckgabe des Hooks: Snapshot + stabile Aktions-Referenz. // @req REQ-GJ-56 */
export function useVentureSnapshot(): { state: VentureState; actions: VentureStoreActions } {
  const store = getSharedVentureStore();
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return { state, actions: store.actions };
}

/**
 * P11-Bruecke: dezentes Multi-Tab-Konflikt-Flag als React-Primitive.
 * Boolescher Getter + derselbe Subscribe-Kanal — kein Objekt-Identitaets-
 * Stress fuer useSyncExternalStore. // @req REQ-GJ-56
 */
export function useForeignWriteConflict(): boolean {
  const store = getSharedVentureStore();
  return useSyncExternalStore(
    store.subscribe,
    () => store.foreignWriteConflict(),
    () => store.foreignWriteConflict(),
  ); // @req REQ-GJ-56
}
