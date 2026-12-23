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
import { cadence as cadenceParams, dayLoad as dlParams, stationLevel, taskCategories, xpForNextRank } from '../config/jamParameters.ts';
import type {
  ChapterProgress,
  DayConfig,
  DayMode,
  ExpeditionsState,
  GrandGoal,
  GoalCrateHold,
  Layer,
   OfflineReport,
   QuestBoardTemplate,
   RecapPeriod,
  ResourceBundle,
  SectorId,
  Sense,
  SparkEntry,
  SparkStatus,
   StationId,
   StationState,
   TaskCategory,
   TaskItem,
  VentureState,
} from '../engine/ventureTypes.ts';
import {
  VENTURE_SAVE_KEY,
  loadVentureState,
  parseVentureSave,
  resetVentureSave,
  resolveStorage,
  VentureSaveScheduler,
  type StorageLike,
} from '../persistence/ventureSave.ts'; // @req REQ-GJ-113 — Reset/Adoption-Naehrstoffe
import { advance, generatorRatePerMin } from '../engine/venture/tick.ts';
import { applyOfflineProgress, collectOffline as collectOfflineInState, type OfflineCollectOutcome } from '../engine/venture/offline.ts';
import { deriveBonuses } from '../engine/venture/derived.ts';
import {
  checkSubItem as checkSubItemInState,
  completeTask as completeTaskInState,
  createTask as createTaskInState,
  cutMissionRunInState,
  dayIsoOf,
  deleteTask as deleteTaskInState,
  editTask as editTaskInState,
  moveTaskDown as moveTaskDownInState,
  moveTaskUp as moveTaskUpInState,
  promoteBacklog as promoteBacklogInState,
  rolloverRoutines,
  type MissionCutOutcome,
  type TaskBooking,
  type TaskEditPatch,
  type TaskInput,
} from '../engine/venture/tasks.ts';
import {
  applySchedule,
  blockerDelta,
  cadenceDayKey,
  chargeBufferCell,
  claimCalibrationBonus,
  claimTaktBonus,
  computeDayLoad,
  dayLimit,
  isIsoDay,
  isOverloaded,
  markCapsuleWeek,
  openCarriedFromPrevDays,
  redeemBufferCell,
  registerBalancedDay,
  unassignTask,
  weekKeyOf,
  weeklyCapsuleCheck,
  type BufferRedeemOutcome,
  type CalibrationClaimOutcome,
  type ScheduleOutcome,
  type TaktClaimOutcome,
  type TaktContext,
} from '../engine/venture/cadence.ts';
import {
  cascadeShiftDayBlocks as cascadeShiftDayBlocksInState,
  claimQuestFromBoard as claimQuestFromBoardInState,
  effectiveEstimateMin,
  scheduleQuestBlock as scheduleQuestBlockInState,
  splitQuestBlock as splitQuestBlockInState,
} from '../engine/venture/schedule.ts';
import {
  applyStationLevel,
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
  applyResearchUnlock,
  purchaseResearch as purchaseResearchInState,
  researchNodeConfig,
  type ResearchPurchaseOutcome,
} from '../engine/venture/research.ts';
import { resolveNowMs, todayKeyOf } from '../engine/venture/tempo.ts'; // @req REQ-GJ-105, REQ-GJ-106
import { transitionEventKeys } from '../engine/venture/events.ts';
import {
  addChainStep as addChainStepInState,
  applyChainProgressAfterStep,
  createChainFromBigTask as createChainFromTaskInState,
  createChainFromSpark as createChainFromSparkInState,
  refreshChainResting,
  selectVisibleChainGroups,
  chainProgressOf,
  type AddStepOutcome,
  type BreakdownAnswers,
  type ChainGroupView,
  type CreateChainOutcome,
} from '../engine/venture/breakdown.ts';
import {
  assignTaskToStage as assignTaskToStageInState,
  completeStage as completeStageInState,
  createGrandGoal as createGrandGoalInState,
  enqueueSupplyCrate,
  openGoalCrate as openGoalCrateInState,
  pauseGrandGoal as pauseGrandGoalInState,
  releaseNextGoalCrate,
  resumeGrandGoal as resumeGrandGoalInState,
  selectActiveGrandGoal,
  selectGrandGoalChip,
  type AssignmentOutcome,
  type GoalCrateOutcome,
  type GoalTransitionOutcome,
  type GrandGoalCreateOutcome,
  type StageCompletionOutcome,
  type SupplyCrateRoute,
} from '../engine/venture/grandGoal.ts';
import {
  captureSpark as captureSparkInState,
  convertSparkToTask as convertSparkToTaskInState,
  setSparkStatus as setSparkStatusInState,
  type CaptureSparkOutcome,
  type SparkConversionOutcome,
  type SparkStatusOutcome,
} from '../engine/venture/sparkBank.ts';
import {
  computeRecapStats,
  computeRecapStatsForPeriod,
  computeWeeksReviewState,
  type RecapRange,
  type VentureRecapStats,
} from '../engine/venture/recap.ts';
import {
  type MaterialId,
  type ModuleId,
} from '../engine/ventureTypes.ts';
import { ACTIVE_SIGNAL_WINDOW_MS } from '../engine/ventureTypes.ts';
import {
  extractTcgEarnings,
  canBuyIntroPack,
  type TcgJudges,
} from '../engine/tcg/economy.ts'; // @req REQ-TCG-01
import { openTcgPackPure } from '../engine/tcg/packs.ts'; // @req REQ-TCG-03
import {
  acquireCopy as acquireTcgCopy,
  uniqueOwnedCount,
  totalSetSize,
  cardById as tcgCardById,
  copyLimitOf,
  ownedCopies as tcgOwnedCopies,
} from '../engine/tcg/collection.ts'; // @req REQ-TCG-02, REQ-TCG-03
import { validateDeck } from '../engine/tcg/deck.ts'; // @req REQ-TCG-09
import { bossConfig as tcgBossConfig } from '../engine/tcg/combat.ts'; // @req REQ-TCG-12
import { isWave2Unlocked } from '../engine/tcg/collection.ts'; // @req REQ-TCG-18
import { canClaimBounty, evaluateMilestones, unitePrismFrames } from '../engine/tcg/endgame.ts'; // @req REQ-TCG-20, REQ-TCG-21, REQ-TCG-19
import {
  buyMerchantOffer as buyMerchantOfferInState,
  craftCardDirect as craftCardInState,
  isOfferSold,
  offersForDay,
} from '../engine/tcg/merchant.ts'; // @req REQ-TCG-05
import type { TcgPackKind, TcgPackOpening, TcgState } from '../engine/tcg/tcgTypes.ts'; // @req REQ-TCG-03, REQ-TCG-04
import type { MerchantBuyVerdict, CraftVerdict } from '../engine/tcg/merchant.ts'; // @req REQ-TCG-05
import { tcg as tcgParams } from '../config/jamParameters.ts'; // @req REQ-TCG-01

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

// --- Grossziel-Schicht (Phase 4B): Selektoren -----------------------------------

/** Der aktive Leitstern oder null (WIP-Limit macht ihn eindeutig). // @req REQ-GJ-87 */
export function selectActiveGoal(state: VentureState): GrandGoal | null {
  return selectActiveGrandGoal(state); // @req REQ-GJ-87
}

/** TopBar-Chip (ganzzahlig „x/y“, null ohne aktiven Leitstern). // @req REQ-GJ-87 */
export function selectGoalChip(state: VentureState): { done: number; total: number; title: string } | null {
  return selectGrandGoalChip(state); // @req REQ-GJ-87
}

/** Etappen-Kiste aktuell AUF der Rampe (genau eine, Pad-Invariante). // @req REQ-GJ-88 */
export function selectGoalCrateOnPad(state: VentureState): GoalCrateHold | null {
  return state.goalCrateOnPad; // @req REQ-GJ-88
}

/** Laenge des FIFO-Wartezimmers der Etappen-Kisten (ganzzahlig). // @req REQ-GJ-88 */
export function selectGoalCrateQueueLength(state: VentureState): number {
  return state.goalCrates.length; // @req REQ-GJ-88
}

/** Funken-Liste, optional gefiltert nach Lebensphase. // @req REQ-GJ-89 */
export function selectSparks(state: VentureState, status?: SparkStatus): readonly SparkEntry[] {
  if (status === undefined) return state.sparks; // @req REQ-GJ-89
  return state.sparks.filter((s) => s.status === status); // @req REQ-GJ-89
}

/** Sichtbare Kettengruppen des Heute-Tabs (max 3 offene je Kette). // @req REQ-GJ-92 */
export function selectChainGroups(state: VentureState): ChainGroupView[] {
  return selectVisibleChainGroups(state); // @req REQ-GJ-92
}

/** Ketten-Fortschritt ganzzahlig (total/done/resting). // @req REQ-GJ-92 */
export function selectChainProgress(state: VentureState, chainId: string): { total: number; done: number; resting: number } {
  return chainProgressOf(state, chainId); // @req REQ-GJ-92
}

/** Rueckblick-Zaehler (positiv, zeitraumfiltrierbar). // @req REQ-GJ-93 */
export function selectRecapStats(state: VentureState, range?: RecapRange): VentureRecapStats {
  return computeRecapStats(state, range); // @req REQ-GJ-93
}

// --- Kadenz-Schicht (Phase 4A, Staffel B): Selektoren -----------------------------

/** Sicht einer Tageslast: Last, Grenze, Ueberladen — alles ganzzahlig. // @req REQ-GJ-80 */
export interface DayLoadView {
  dateIso: string; // @req REQ-GJ-80
  load: number; // @req REQ-GJ-80
  limit: number; // @req REQ-GJ-80
  overloaded: boolean; // @req REQ-GJ-80
}

/** Tageslast-Selektor (Lazy-Auswertung, kein Timer). // @req REQ-GJ-80 */
export function selectDayLoad(state: VentureState, dateIso: string): DayLoadView {
  const load = computeDayLoad(state, dateIso); // @req REQ-GJ-80
  const limit = dayLimit(state.dayConfigs[dateIso], state.lighterDay); // @req REQ-GJ-79
  return { dateIso, load, limit, overloaded: isOverloaded(load, limit) }; // @req REQ-GJ-80
}

/** Ist der Tag ueberladen? (strikt groesser, Gleichheit ist okay). // @req REQ-GJ-80 */
export function selectDayOverloaded(state: VentureState, dateIso: string): boolean {
  return selectDayLoad(state, dateIso).overloaded; // @req REQ-GJ-80
}

/** Vortags-Rest: offene Aufgaben mit geplantem Datum vor heute (straffrei). // @req REQ-GJ-81 */
export function selectCarriedFromYesterday(state: VentureState, nowMs: number): readonly TaskItem[] {
  return openCarriedFromPrevDays(state, dayIsoOf(nowMs)); // @req REQ-GJ-79
}

/** Rueckblick nach Periode: 'today' | 'week' | 'all'. // @req REQ-GJ-86 */
export function selectRecapForPeriod(
  state: VentureState,
  period: RecapPeriod,
  nowMs: number,
): VentureRecapStats {
  return computeRecapStatsForPeriod(state, period, nowMs); // @req REQ-GJ-86
}

/** KW-Fortschritt 0..Schwelle fuer die Wochen-Rueckblick-Karte. // @req REQ-GJ-86 */
export function selectWeeksReviewState(state: VentureState, nowMs: number): number {
  return computeWeeksReviewState(state, nowMs); // @req REQ-GJ-86
}

/** Puffer-Ladungen 0..Cap (ganzzahlig, kein Verfall). // @req REQ-GJ-85 */
export function selectBufferCharges(state: VentureState): number {
  return state.bufferCharges; // @req REQ-GJ-85
}

/** Takt-Bonus des HEUTIGEN Tags bereits verbucht? (Resonanz-Anzeige). // @req REQ-GJ-83 */
export function selectTaktClaimedToday(state: VentureState, nowMs: number): boolean {
  return state.bonusClaims.taktDays.includes(dayIsoOf(nowMs)); // @req REQ-GJ-83
}

/** Kalibrierungs-Bonus des HEUTIGEN Tags bereits verbucht? // @req REQ-GJ-84 */
export function selectCalibrationClaimedToday(state: VentureState, nowMs: number): boolean {
  return state.bonusClaims.calibratedDays.includes(dayIsoOf(nowMs)); // @req REQ-GJ-84
}

/** Angebots-Stufen der Fokus-Timer (rein aus der Konfiguration). // @req REQ-GJ-82 */
export function selectFocusTimerPresets(): readonly number[] {
  return cadenceParams.focusTimersMin; // @req REQ-GJ-82
}

/** Fokus-Presets (Angebots-Stufen aus der Kadenz-Konfiguration). // @req REQ-GJ-79 */
export function selectFocusPresets(): readonly number[] {
  return cadenceParams.focusTimersMin; // @req REQ-GJ-79
}

/** Kalenderwochen-Key eines Tags (Weiterleitung an die Kadenz-Schicht). // @req REQ-GJ-86 */
export function selectWeekKeyOf(dateIso: string): string {
  return weekKeyOf(dateIso); // @req REQ-GJ-86
}

/** Aktueller dayKey einer Millisekunden-Zeit (Weiterleitung). // @req REQ-GJ-79 */
export function selectCurrentDayKey(nowMs: number): string {
  return cadenceDayKey(nowMs); // @req REQ-GJ-79
}

// --- Aether-Chronik (Stufe 1): Selektoren ---------------------------------------

/** Roher TCG-Zweig (UI liest Marken/Staub/Journal direkt). // @req REQ-TCG-04 */
export function selectTcg(state: VentureState): TcgState {
  return state.tcg; // @req REQ-TCG-04
}

/** Sammlungs-Fortschritt: einzigartige Karten / Setgroesse (Welle II bewusst). // @req REQ-TCG-02, REQ-TCG-18 */
export function selectTcgCollectionProgress(state: VentureState): { unique: number; total: number } {
  const wave2 = isWave2Unlocked(state.tcg.bossVictories); // @req REQ-TCG-18
  return { unique: uniqueOwnedCount(state.tcg, wave2), total: totalSetSize(wave2) }; // @req REQ-TCG-18
}

/** Siegelring-Fortschritt: Packs bis zur naechsten Wildcard (X/5). // @req REQ-TCG-03 */
export function selectTcgSealRing(state: VentureState): { intoCycle: number; everyNPacks: number } {
  return { intoCycle: state.tcg.packsIntoWildCycle, everyNPacks: tcgParams.wildcard.everyNPacks }; // @req REQ-TCG-03
}

/** Tages-Haendler-Angebote MIT sold-Resolution (0-RNG, dayKey-seeded). // @req REQ-TCG-05 */
export function selectTcgMerchantOffers(
  state: VentureState,
  nowMs: number,
): readonly { cardId: string; price: number; sold: boolean }[] {
  const dayKey = dayIsoOf(nowMs); // @req REQ-TCG-05
  return offersForDay(dayKey, state.tcg, isWave2Unlocked(state.tcg.bossVictories)).map((offer) => ({
    cardId: offer.cardId, // @req REQ-TCG-05
    price: offer.price, // @req REQ-TCG-05
    sold: isOfferSold(state.tcg, dayKey, offer.cardId), // @req REQ-TCG-05
  })); // @req REQ-TCG-05
}

/** DayKey des zuletzt bestaetigten Tages-Einstiegs (null = nie). // @req REQ-GJ-100 */
export function selectDayEntranceDismissedIso(state: VentureState): string | null {
  return state.dayEntranceDismissedISO ?? null; // @req REQ-GJ-100
}

// --- Store -----------------------------------------------------------------------

/**
 * Post-Load-Normalisation (Phase 6, REQ-GJ-113): DER gemeinsame Pfad der
 * Fabrik nach loadVentureState — ephemere Felder (Aktives Signal-Fenster /
 * Fokus-Modus) neutral befuellen, Routine-Rollover, Expeditions-Ankunft im
 * Load-Pfad, stille Signal-Neuplanung, Ketten-Renormalisierung und Etap-
 * pen-Kisten-Nachruecken. Genutzt vom INIT (Fabrik) sowie vom kompletten
 * State-Swap der Reset-/Adoptions-Naehrstellen (resetVenture / adoptRemo-
 * teSave), damit ein Neuanfang exakt dieselben Garantien erhaelt wie ein
 * frischer Seitenstart. Rein funktional: Eingangs-State unangetastet.
 * // @req REQ-GJ-113, REQ-GJ-67, REQ-GJ-79, REQ-GJ-65, REQ-GJ-92, REQ-GJ-88
 */
function normalizeIncomingVentureState(
  incoming: VentureState,
  nowMs: number,
  todayIsoOf: (ms: number) => string,
): { state: VentureState; changed: boolean } {
  let s = incoming; // @req REQ-GJ-113
  let changed = false; // @req REQ-GJ-113
  // EPHEMERES SIGNAL-FENSTER normalisieren (UI-B W5): Aeltere v4-Staende
  // ohne die optionalen Felder laden neutral — ~6-s-Fenster, kein laufender
  // Start (faellige Signale plant der folgende Schritt ohnehin frisch).
  // // @req REQ-GJ-67
  if (s.activeSignalWindowMs === undefined || s.activeSignalStartedAtMs === undefined) {
    s = {
      ...s,
      activeSignalWindowMs: ACTIVE_SIGNAL_WINDOW_MS, // @req REQ-GJ-67
      activeSignalStartedAtMs: null, // @req REQ-GJ-67
    };
    changed = true; // @req REQ-GJ-113
  }
  // Fokus-Modus (Fabrik-Defaults beim Laden): aeltere v4-Staende ohne die
  // Felder laden neutral — kein Rampenlicht gesetzt (straffreier Reset).
  // // @req REQ-GJ-79
  if (s.focusActive === undefined || s.focusTaskId === undefined) {
    s = {
      ...s,
      focusActive: false, // @req REQ-GJ-79
      focusTaskId: null, // @req REQ-GJ-79
    };
    changed = true; // @req REQ-GJ-113
  }
  const rolled = rolloverRoutines(s, todayIsoOf(nowMs)); // @req REQ-GJ-113
  if (rolled.changed) {
    s = rolled.state; // @req REQ-GJ-113
    changed = true;
  }
  // Expeditions-Ankunft im LOAD-Pfad (W3): ein waehrend der Abwesenheit
  // abgelaufener Flug landet die Kiste — Zeitstempel-Domaene, kein Refund,
  // kein Verdampfen, idempotent. // @req REQ-GJ-65
  const arrived = arriveIfDue(s, nowMs); // @req REQ-GJ-113
  if (arrived.arrived) {
    s = arrived.state; // @req REQ-GJ-113
    changed = true;
  }
  // Faellige Dachfenster-Signale (Abwesenheit oder alter Stand) still neu
  // planen — verpasst = verpasst, KEIN Nachziehen (W5, Opt-in). // @req REQ-GJ-67
  const signalled = onSignalVisibilityChange(s, true, nowMs); // @req REQ-GJ-113
  if (signalled !== s) {
    s = signalled; // @req REQ-GJ-113
    changed = true;
  }
  // Phase 4B (Init): ruhende Kettenschritte still renormalisieren (Nachruf
  // auf alte Staende) und eine evtl. verwaiste Etappen-Kiste auf das freie
  // Pad ruecken lassen — beides idempotent. // @req REQ-GJ-92, REQ-GJ-88
  const rested = refreshChainResting(s); // @req REQ-GJ-113
  if (rested.changed) {
    s = rested.state; // @req REQ-GJ-113
    changed = true;
  }
  const released = releaseNextGoalCrate(s, nowMs); // @req REQ-GJ-113
  if (released.released) {
    s = released.state; // @req REQ-GJ-113
    changed = true;
  }
  return { state: s, changed }; // @req REQ-GJ-113
}


// --- Kadenz-Schicht (Phase 4A, Staffel B): Typen ----------------------------------

/** Patch einer Tageskonfiguration (Merge auf den bestehenden Eintrag). // @req REQ-GJ-79 */
export interface DayConfigPatch {
  mode?: DayMode; // @req REQ-GJ-79
  customLimit?: number; // @req REQ-GJ-79
  termin?: boolean; // @req REQ-GJ-81
  voller?: boolean; // @req REQ-GJ-81
}/**
 * Fokus-Modus `Nur 1 Ding jetzt` (EPHEMER, bewusst NICHT serialisiert):
 * genau eine Aufgabe im Rampenlicht, Timer-Preset als Angebot (kein
 * Zwang, Abbruch/Ablauf ohne Kosten). // @req REQ-GJ-82
 */
export interface VentureFocusState {
  active: boolean; // @req REQ-GJ-82
  taskId: string | null; // @req REQ-GJ-82
  durationMs: number | null; // @req REQ-GJ-82
  startedAtMs: number | null; // @req REQ-GJ-82
}

/**
 * Buehnen-Stufen-Event (Phase 5B): strukturierter Payload eines Missions-
 * Moments, QUEUED in derselben Snapshot-Schicht wie die Banner-Keys — die
 * UI entnimmt sequenziell und rendert ruhige Payoffs (Floating-Numbers,
 * Impulse) ohne eigene Engine-Kopplung. // @req REQ-GJ-103
 */
export type VentureStageEventKey = 'missionCompleted' | 'missionCutShort' | 'constructionFinished'; // @req REQ-GJ-103, REQ-GJ-105

/** Payload-Träger eines Stufen-Events (Ganzzahl-Loot, ehrlich klein erlaubt). // @req REQ-GJ-103 */
export interface VentureStageEvent {
  key: VentureStageEventKey; // @req REQ-GJ-103
  taskId: string; // @req REQ-GJ-103
  parts: number; // @req REQ-GJ-103
  cells: number; // @req REQ-GJ-103
  xp: number; // @req REQ-GJ-103
  /** Nur constructionFinished: Artefakt-Art des fertigen Ausbaus. // @req REQ-GJ-105 */
  kind?: 'station' | 'research'; // @req REQ-GJ-105
  /** Nur constructionFinished: Stations-Schluessel bzw. Knoten-Id-String. // @req REQ-GJ-105 */
  refId?: string; // @req REQ-GJ-105
  /** Nur constructionFinished: Zielstufe (Forschung: Knoten-Id). // @req REQ-GJ-105 */
  targetLevel?: number; // @req REQ-GJ-105
}

/** Ergebnis eines Run-Starts (freundliche Verweigerung = null Diff). // @req REQ-GJ-103 */
export interface MissionRunStartOutcome {
  state: VentureState; // @req REQ-GJ-103
  accepted: boolean; // @req REQ-GJ-103
  refusal: 'unknownTask' | 'taskDone' | 'busy' | null; // @req REQ-GJ-103
  taskId: string; // @req REQ-GJ-103
  startedAtMs: number | null; // @req REQ-GJ-103
  plannedMinutes: number; // @req REQ-GJ-103
}

/**
 * Ergebnis einer Bau-Abnahme (Phase 5B, diskriminiert): claimed trennt
 * sauber zwischen inert (null Diff) und aktivierter Freischaltung samt
 * Event-Payload. // @req REQ-GJ-105
 */
export type ConstructionClaimOutcome =
  | {
      claimed: false; // @req REQ-GJ-105 — nichts reif (oder Slot leer/korrupt): null Diff
      state: VentureState; // @req REQ-GJ-105
      kind: null; // @req REQ-GJ-105
      refId: null; // @req REQ-GJ-105
      targetLevel: number; // @req REQ-GJ-105 — immer 0 im inert-Fall
    }
  | {
      claimed: true; // @req REQ-GJ-105 — freigeschaltet und Slot geleert
      state: VentureState; // @req REQ-GJ-105
      kind: 'station' | 'research'; // @req REQ-GJ-105
      refId: string; // @req REQ-GJ-105
      targetLevel: number; // @req REQ-GJ-105
    };

/**
 * Pack-Kauf-Ergebnis (Stufe 1): accepted + Ziehungen; Verweigerungen
 * kosten 0 (null Diff). // @req REQ-TCG-03, REQ-TCG-01
 */
export interface TcgPackOutcome {
  accepted: boolean; // @req REQ-TCG-03
  refusal: 'tooPoor' | 'introNeedsLightDay' | 'introAlreadyUsed' | null; // @req REQ-TCG-03
  opening: TcgPackOpening | null; // @req REQ-TCG-03
}

/** Einfaches Ja/Nein-Ergebnis mit Grund (freundlich, null Diff). // @req REQ-TCG-03 */
export interface TcgSimpleOutcome {
  accepted: boolean; // @req REQ-TCG-03
  refusal: 'unknownCard' | 'emptyStock' | 'wrongRarity' | 'playsetFull' | null; // @req REQ-TCG-03
}

/**
 * Reift der Bauposten gerade? Pur: readyAtDate erreicht oder ueberholt
 * (heute >= readyAt) — die Uhr-Bridge entscheidet (simClockIso gewinnt
 * vor der echten Uhr). // @req REQ-GJ-105, REQ-GJ-106
 */
export function hasClaimableConstruction(state: VentureState): boolean {
  const pending = state.pendingConstruction; // @req REQ-GJ-105
  if (pending === undefined || pending === null) return false; // @req REQ-GJ-105
  return todayKeyOf(resolveNowMs(state)) >= pending.readyAtDate; // @req REQ-GJ-105, REQ-GJ-106
}

/**
 * Abnahme eines fertigen Ausbaus (W5, Snapshot-Naht im Stil von cutMissi-
 * onRunInState): nur wenn ein Bauposten ruht UND sein Folgetag erreicht
 * ist; die Freischaltung laeuft ueber die EINEN Bestands-Applier der jewei-
 * ligen Domain (applyStationLevel inklusive Kapitel-Gates / applyResearch-
 * Unlock inklusive Spiegelliste), dann leert der Slot. IDEMPOTENT: ohne
 * Posten oder vor readyAt kehrt DIESELBE Referenz zurueck (null Diff, kein
 * Wurf). Korrupte refIds bleiben wirkungslos (Defensiv-Naht, kein Brick).
 * // @req REQ-GJ-105, REQ-GJ-106
 */
export function claimFinishedConstruction(state: VentureState, nowMs?: number): ConstructionClaimOutcome {
  const pending = state.pendingConstruction; // @req REQ-GJ-105
  if (pending === undefined || pending === null) {
    return { claimed: false, state, kind: null, refId: null, targetLevel: 0 }; // @req REQ-GJ-105
  }
  const moment = nowMs ?? resolveNowMs(state); // @req REQ-GJ-105, REQ-GJ-106 — Bridge gewinnt
  if (todayKeyOf(moment) < pending.readyAtDate) {
    return { claimed: false, state, kind: null, refId: null, targetLevel: 0 }; // @req REQ-GJ-105 — noch unreif
  }
  if (pending.kind === 'station') {
    const stationId = pending.refId as StationId; // @req REQ-GJ-105 — Existenz bewacht:
    if (!(stationId in state.stations)) {
      return { claimed: false, state, kind: null, refId: null, targetLevel: 0 }; // @req REQ-GJ-105 — korrupt: inert
    }
    const applied = applyStationLevel(state, stationId, pending.targetLevel, moment); // @req REQ-GJ-105
    return {
      claimed: true, // @req REQ-GJ-105
      state: { ...applied, pendingConstruction: null }, // @req REQ-GJ-105 — Slot geleert
      kind: 'station', // @req REQ-GJ-105
      refId: pending.refId, // @req REQ-GJ-105
      targetLevel: pending.targetLevel, // @req REQ-GJ-105
    };
  }
  const nodeId = Number.parseInt(pending.refId, 10); // @req REQ-GJ-105
  if (!Number.isInteger(nodeId) || researchNodeConfig(nodeId) === null) {
    return { claimed: false, state, kind: null, refId: null, targetLevel: 0 }; // @req REQ-GJ-105 — korrupt: inert
  }
  const applied = applyResearchUnlock(state, nodeId); // @req REQ-GJ-105
  return {
    claimed: true, // @req REQ-GJ-105
    state: { ...applied, pendingConstruction: null }, // @req REQ-GJ-105 — Slot geleert
    kind: 'research', // @req REQ-GJ-105
    refId: pending.refId, // @req REQ-GJ-105
    targetLevel: pending.targetLevel, // @req REQ-GJ-105
  };
}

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
  /**
   * Aufgabe anlegen; OPTIONALER Schaetzungs-Anhang (Phase 5A, additiv):
   * estimatedMinutes wird ganzzahlig an den frisch angelegten Task genom-
   * men — alte Aufrufe ohne das Argument verhalten sich exakt wie bisher
   * (Alt-Bestand ohne Schaetzung bleibt beweglich, weicher Fallback).
   * // @req REQ-GJ-61, REQ-GJ-94
   */
  createTask(input: TaskInput, estimatedMinutes?: number): { id: string }; // @req REQ-GJ-94, REQ-GJ-95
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
  // --- Grossziel-Schicht (Phase 4B) ------------------------------------------
  /** Leitstern anlegen (4-6 Etappen, WIP-Limit 1, freundliche Ablehnung). // @req REQ-GJ-87 */
  createGrandGoal(input: { title: string; stageTitles: string[]; targetDateMs: number | null }): GrandGoalCreateOutcome; // @req REQ-GJ-87
  /** Bewusstes Pausieren: Hangar, Fortschritt eingefroren, verlustfrei. // @req REQ-GJ-87 */
  pauseGrandGoal(goalId: string): GoalTransitionOutcome; // @req REQ-GJ-87
  /** Wiederaufnahme aus dem Hangar — unveraendert fortgesetzt. // @req REQ-GJ-87 */
  resumeGrandGoal(goalId: string): GoalTransitionOutcome; // @req REQ-GJ-87
  /** Aufgabe <-> offene Etappe koppeln (null/null entkoppelt jederzeit). // @req REQ-GJ-87 */
  assignTaskStage(taskId: string, goalId: string | null, stageId: string | null): AssignmentOutcome; // @req REQ-GJ-87
  /** Bewusster 1-Klick-Etappen-Abschluss inkl. atomarer Kisten-Route. // @req REQ-GJ-88 */
  completeStage(goalId: string, stageId: string): StageCompletionOutcome; // @req REQ-GJ-88
  /** Etappen-Kiste vom Pad oeffnen (Klartext-Buchung, exactly-once). // @req REQ-GJ-88 */
  openGoalCrate(): GoalCrateOutcome; // @req REQ-GJ-88
  /** Funken parken (1 Zeile) — erster Park des Tags zahlt Bonus. // @req REQ-GJ-89, REQ-GJ-90 */
  captureSpark(title: string): CaptureSparkOutcome; // @req REQ-GJ-89
  /** Lebensphase eines Funkens wechseln (frei reversibel). // @req REQ-GJ-89 */
  setSparkStatus(sparkId: string, status: SparkStatus): SparkStatusOutcome; // @req REQ-GJ-89
  /** Funke -> Standard-Aufgabe im Vorrat (Funke wird aktiv). // @req REQ-GJ-89 */
  sparkToTask(sparkId: string): SparkConversionOutcome; // @req REQ-GJ-89
  /**
   * Funke -> Leitstern (vorbefuellter Titel, W1-Regeln; Funke wird aktiv).
   * EINE Transaktion: Goal-Anlage + Aktivierung komponiert.
   * // @req REQ-GJ-89
   */
  sparkToGoal(sparkId: string, input: { title: string; stageTitles: string[]; targetDateMs: number | null }): { goal: GrandGoalCreateOutcome; sparkActivated: boolean }; // @req REQ-GJ-89
  /** Grossen Brocken zerlegen (3 Leitfragen -> verknuepfte Kette). // @req REQ-GJ-91 */
  createChainFromTask(taskId: string, answers: BreakdownAnswers): CreateChainOutcome; // @req REQ-GJ-91
  /** Funken zerlegen (3 Leitfragen -> Kette haelt am Funken). // @req REQ-GJ-91 */
  createChainFromSpark(sparkId: string, answers: BreakdownAnswers): CreateChainOutcome; // @req REQ-GJ-91
  /** Schritt an Kette ergaenzen (bis maxStepsPerChain, sonst freundlich). // @req REQ-GJ-91 */
  addChainStep(chainId: string, title: string): AddStepOutcome; // @req REQ-GJ-91
  // --- Kadenz-Schicht (Phase 4A, Staffel B) -----------------------------------
  /** Aufgabe auf Kalendertag vormerken/schieben (Ebene optional). // @req REQ-GJ-79 */
  assignToDay(taskId: string, dateIso: string, layer?: Layer): ScheduleOutcome; // @req REQ-GJ-79
  /** Parken: aus der Tagesplanung zurueck in den Vorrat (straffrei). // @req REQ-GJ-79 */
  unassignFromDate(taskId: string): ScheduleOutcome; // @req REQ-GJ-79
  /** Tagesebene einer geplanten Aufgabe wechseln (Datum bleibt). // @req REQ-GJ-79 */
  setLayer(taskId: string, layer: Layer): ScheduleOutcome; // @req REQ-GJ-79
  /** Tageskonfiguration mergen (Mode/Grenze/Blocker). // @req REQ-GJ-79, REQ-GJ-81 */
  setDayConfig(dateIso: string, patch: DayConfigPatch): void; // @req REQ-GJ-79
  /** Takt-Bonus versuchen (Bedingungen + Idempotenz in der Kadenz-Schicht). // @req REQ-GJ-83 */
  claimTakt(): TaktClaimOutcome; // @req REQ-GJ-83
  /** Kalibrierungs-Bonus versuchen (idempotent je dayKey). // @req REQ-GJ-84 */
  claimCalibration(): CalibrationClaimOutcome; // @req REQ-GJ-84
  /** Puffer-Zelle einloesen (NUR leicht/ruhe, konstanter Ertrag). // @req REQ-GJ-85 */
  redeemBuffer(): BufferRedeemOutcome; // @req REQ-GJ-85
  /** Kapsel-Pruefung + Lieferung in die bestehende Kisten-Queue (idempotent). // @req REQ-GJ-86 */
  deliverWeeklyCapsule(): { routed: SupplyCrateRoute | null; weekKey: string }; // @req REQ-GJ-86
  /** Fokus-Modus starten (Preset aus cadence.focusTimersMin). // @req REQ-GJ-82 */
  startFocus(taskId: string, presetMin: number): void; // @req REQ-GJ-82
  /** Fokus-Modus beenden (Abbruch ohne Kosten). // @req REQ-GJ-82 */
  stopFocus(): void; // @req REQ-GJ-82
  /**
   * Wochen-Kapsel oeffnen (Kadenz): Pruefung ueber weeklyCapsuleCheck; bei
   * Trigger faellt GENAU EINE kostenlose Versorgungskiste (Inhalt laut
   * jamParameters.cadence.weeklyCapsule) durch die BESTEHENDE Rampe/FIFO-
   * Queue; der capsuleWeeks-Ledger bewacht GENAU 1x je KW (idempotent).
   * // @req REQ-GJ-85
   */
  openWeeklyCapsule(): { routed: SupplyCrateRoute | null; weekKey: string }; // @req REQ-GJ-85
  /** Fokus betreten: genau diese Aufgabe ins Rampenlicht (straffrei). // @req REQ-GJ-79 */
  enterFocus(taskId: string): void; // @req REQ-GJ-79
  /** Fokus verlassen: ohne Kosten, ohne Sanktion. // @req REQ-GJ-79 */
  exitFocus(): void; // @req REQ-GJ-79
  // --- Zeitblock-Kalender (Phase 5A) -------------------------------------------
  /** Quest in den Zeitstrahl einplanen (Raster-/Grenz-Ordnung in der Engine). // @req REQ-GJ-97 */
  scheduleQuestBlock(taskId: string, dateKey: string, startMinute: number): void; // @req REQ-GJ-97
  /** Spaetere Bloecke eines Tags weich nachschieben (straffrei, verlustfrei). // @req REQ-GJ-97 */
  cascadeShiftDayBlocks(dateKey: string, fromMinute: number, deltaMinutes: number): void; // @req REQ-GJ-97
  /** Quest in zwei verknuepfte Teile teilen (proportionaler Loot folgt am Abschluss). // @req REQ-GJ-98, REQ-GJ-99 */
  splitQuestBlock(taskId: string, firstPartMinutes: number, secondDateKey: string, secondStartMinute?: number): void; // @req REQ-GJ-98
  /** Brett-Vorlage abholen: Kalender-Instanz entsteht, Vorlage bleibt bestehen. // @req REQ-GJ-96 */
  claimQuestFromBoard(templateId: string, dateKey: string, startMinute: number): void; // @req REQ-GJ-96
  /** Eigene Brett-Zeile anlegen (Starter-Angebot bleibt unangetastet). // @req REQ-GJ-96 */
  addQuestBoardTemplate(input: { title: string; category: TaskCategory; durationMin: number; repeatHint: string }): void; // @req REQ-GJ-96
  /** Eigene Brett-Zeile entfernen — Starter-Ids werden friedlich ignoriert. // @req REQ-GJ-96 */
  removeQuestBoardTemplate(templateId: string): void; // @req REQ-GJ-96
  /** Tages-Briefing als gehoert markieren (idempotent je dayKey, straffrei). // @req REQ-GJ-100 */
  confirmDayEntrance(dateIso: string): void; // @req REQ-GJ-100
  // --- Zeit-Oekonomie (Phase 5B) -------------------------------------------------
  /**
   * Run-Start (Lifecycle, W3): setzt DEN einen moeglichen Mission-Run auf
   * die Aufgabe (Planned-Minuten = effektive Schaetzung); ein bereits lau-
   * fender Run blockt freundlich — Outcome-Shape wie beim Frueh-Cut, null
   * Diff, kein Wurf. // @req REQ-GJ-103
   */
  startMissionRun(taskId: string): MissionRunStartOutcome; // @req REQ-GJ-103
  /**
   * Frueh-Cut des laufenden Mission-Runs: zahlt sofort den quantisierten
   * Anteil (inkl. Tagesdeckel-Redirect), erzeugt die Rest-Quest auf dem
   * Wunsch-Tag, leert den Run — freundliche Verweigerungen kosten 0.
   * // @req REQ-GJ-103, REQ-GJ-102
   */
  cutMissionRun(taskId: string, workedMinutes: number, moveRemainderToDateKey: string): MissionCutOutcome; // @req REQ-GJ-103
  /**
   * Test-Bridge der Uhr (REQ-GJ-106): simuliertes Jetzt als ISO-String
   * setzen oder mit null zurueck auf die echte Uhr — Teil des Spielstands,
   * allein spielwirksam, kein Netzeffekt. Missformat: friedliches No-Op.
   * // @req REQ-GJ-106
   */
  setSimClock(isoOrNull: string | null): void; // @req REQ-GJ-106
  /** Run-Abrechnung delegiert auf den bestehenden Complete-Pfad (Run-Erkennung innen). // @req REQ-GJ-103 */
  completeMissionRun(taskId: string): TaskBooking; // @req REQ-GJ-103
  /**
   * Abnahme eines fertigen Ueber-Nacht-Ausbaus (W5): ein reifer Baupo-
   * sten schaltet Stufe/Forschung frei und leert den Slot (idempotent,
   * null Diff vor der Reife); die Reife queuet das Buehnen-Event con-
   * structionFinished mit Artefakt-Payload. // @req REQ-GJ-105
   */
  claimFinishedConstruction(): ConstructionClaimOutcome; // @req REQ-GJ-105
  // --- Aether-Chronik (Stufe 1) -----------------------------------------------
  /**
   * Oeffnet ein Booster-Pack (Standard/Fraktion/Prismatic) oder das
   * Leicht-Tag-Einstiegsangebot (opts.intro): Marken debitieren, Zuege
   * buchen, Pity/Siegelring fortschreiben — alles in EINEM Commit.
   * Freundliche Verweigerungen kosten 0. // @req REQ-TCG-03, REQ-TCG-01
   */
  buyTcgPack(kind: TcgPackKind, faction: 'bastion' | 'kaskade' | 'schwarm' | null, opts?: { intro?: boolean }): TcgPackOutcome; // @req REQ-TCG-03
  /** Wunsch-Wildcard einloesen: eine fehlende Karte der Stock-Seltenheit. // @req REQ-TCG-03 */
  redeemTcgWildcard(cardId: string): TcgSimpleOutcome; // @req REQ-TCG-03
  /** Tages-Haendler-Angebot kaufen (0-RNG, Ledger-bewacht). // @req REQ-TCG-05 */
  buyTcgMerchantOffer(cardId: string): MerchantBuyVerdict; // @req REQ-TCG-05
  /** Karte direkt aus Staub craften. // @req REQ-TCG-05 */
  craftTcgCard(cardId: string): CraftVerdict; // @req REQ-TCG-05
  // --- Aether-Chronik Stufe 2 -------------------------------------------------
  /** Deck speichern (Legalitaet + Cap bewacht). // @req REQ-TCG-09 */
  saveTcgDeck(name: string, cards: readonly string[]): { accepted: boolean; refusal: 'illegal' | 'full' | 'emptyName' | null; deckId: string | null }; // @req REQ-TCG-09
  /** Deck aktivieren (null = Starter-Deck). // @req REQ-TCG-09 */
  activateTcgDeck(deckId: string | null): void; // @req REQ-TCG-09
  /** Deck loeschen (aktives Deck faellt auf Starter zurueck). // @req REQ-TCG-09 */
  deleteTcgDeck(deckId: string): void; // @req REQ-TCG-09
  /** Erst-Sieg verbuchen (Ledger `boss:<id>`, Belohnung exactly-once). // @req REQ-TCG-13 */
  claimBossVictory(bossId: string): { accepted: boolean; firstWin: boolean }; // @req REQ-TCG-13
  /** Siegel-Sieg verbuchen (Ledger + Prismatik-Frames-Union). // @req REQ-TCG-19 */
  claimSealVictory(sealId: string, deckCards: readonly string[]): { accepted: boolean; firstWin: boolean }; // @req REQ-TCG-19
  /** Meilensteine bewerten & beanspruchen (idempotent via Ledger). // @req REQ-TCG-20 */
  claimTcgMilestones(): { dust: number; claims: number }; // @req REQ-TCG-20
  /** Kosmetik-Wahl (Kartenruecken/Brett-Stil). // @req REQ-TCG-20 */
  setTcgCosmetics(cosmetics: { cardBack?: string | null; boardStyle?: string | null }): void; // @req REQ-TCG-20
  /** Kampf-Nonce ziehen (Journal-Idiom, deterministische Seeds). // @req REQ-TCG-10 */
  drawBattleNonce(): number; // @req REQ-TCG-10
  /**
   * Kompletter Neuanfang (Phase 6, W3): Persistenz-Reset (ATOMARER Frisch-
   * Blob auf dem EINEN Save-Key, Alt-Keys unberuehrt) + kompletter interner
   * State-Swap über DENSELBEN Post-Load-Normalisationspfad wie die Fabrik;
   * Autosave-Baseline neutralisiert (kein Revival des Alt-Zustands durch
   * haengende Debounce-Ticks), kein Reload, sofortiges Notify.
   * // @req REQ-GJ-113
   */
  resetVenture(): void; // @req REQ-GJ-113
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
  /**
   * Entnimmt ALLE pending Buehnen-Stufen-Events (Phase 5B): strukturierte
   * Missions-Momente mit ganzzahligem Loot-Payload; die UI konsumiert sie
   * sequenziell (derselbe Kanal-Vertrag wie drainUiEvents).
   * // @req REQ-GJ-103
   */
  drainStageEvents(): VentureStageEvent[]; // @req REQ-GJ-103
  /**
   * Adoptions-Naehrstelle (Phase 6, REQ-GJ-113): valider REMOTE-Blob (via
   * storage-Event) wird über DENSELBEN Swap-Pfad wie resetVenture übernom-
   * men; die Scheduler-Baseline springt auf den Remote-Raw, sodass der Fol-
   * ge-Eigen-Schrieb KEIN ForeignConflict-False-Positive produziert. Selb-
   * st-Echo (Raw == eigener Anker) oder invalide Blobs => null Diff/false.
   * // @req REQ-GJ-113
   */
  adoptRemoteSave(remoteRaw: string): boolean; // @req REQ-GJ-113
  /**
   * Fokus-Modus-Snapshot (Phase 4A, Staffel B): EPHEMERER Sitzungszustand
   * ausserhalb des v4-Saves; identische Subscribe-Kanal-Nutzung.
   * // @req REQ-GJ-82
   */
  focusSnapshot(): VentureFocusState; // @req REQ-GJ-82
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
  // Fokus-Modus (Fabrik-Defaults beim Laden): aeltere v4-Staende ohne die
  // Felder laden neutral — kein Rampenlicht gesetzt (straffreier Reset).
  // // @req REQ-GJ-79
  if (state.focusActive === undefined || state.focusTaskId === undefined) {
    state = {
      ...state,
      focusActive: false, // @req REQ-GJ-79
      focusTaskId: null, // @req REQ-GJ-79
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
  // Sitzungs-Gedaechtnis des Okafor-Park-Spruchs (kein Sofort-Repeat) —
  // bewusst NICHT im Save (Gui-Gedaechtnis der laufenden Sitzung, ana-
  // log Forge-Hints). // @req REQ-GJ-90
  let lastParkSayingIndex = -1; // @req REQ-GJ-90
  // Brett-Zeilen-Zaehler (Phase 5A): Disambiguierung gleichzeitiger Anlagen
  // INNERHALB derselben Millisekunde — Kollisionsarmut per Sitzungszaehler.
  // // @req REQ-GJ-96
  let customTemplateCounter = 0; // @req REQ-GJ-96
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

  // --- Init: Offline-Gutschrift, dann Post-Load-Normalisation --------------------
  // Die ephemeren Felder, der Routine-Rollover, die Expeditions-Ankunft,
  // die stille Signal-Neuplanung, die Ketten-Renormalisierung und das
  // Kisten-Nachruecken laufen seit Phase 6 (REQ-GJ-113) über DEN EINEN ge-
  // mein samen Pfad normalizeIncomingVentureState — identisch zum Reset-/
  // Adoptions-Swap. Phase-3-Felder (Schmiede-Lager, Rack, Forschung, Zael-
  // ler, Paid-Flags, Banner-Keys) kommen STRUKTURELL NORMALISIERT aus ven-
  // tureSave (Defaults fuer Alt-v4-Staende) — hier ist keine Nachbefuel-
  // lung mehr noetig. // @req REQ-GJ-71, REQ-GJ-72, REQ-GJ-74, REQ-GJ-76, REQ-GJ-77, REQ-GJ-113
  const initNow = now();
  const offline = applyOfflineProgress(state, initNow, ratePerMin(state), deriveBonuses(state).offlineCapHours);
  state = offline.state;
  lastTickMs = offline.nextTickMs;
  let initDirty = offline.report.partsGained > 0;
  const normalizedBoot = normalizeIncomingVentureState(state, initNow, todayIso); // @req REQ-GJ-113
  state = normalizedBoot.state;
  if (normalizedBoot.changed) initDirty = true;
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

  // Fokus-Modus (Phase 4A, Staffel B): EPHEMERER Sitzungszustand — bewusst
  // NICHT im Save (Schema-Addon bleibt auf die Spec-Felder beschraenkt);
  // Restart des Stores beginnt ruhig ohne Fokus. Identisches Notify-Kanal.
  // // @req REQ-GJ-82
  let focusSnap: VentureFocusState = {
    active: false, // @req REQ-GJ-82
    taskId: null, // @req REQ-GJ-82
    durationMs: null, // @req REQ-GJ-82
    startedAtMs: null, // @req REQ-GJ-82
  }; // @req REQ-GJ-82
  const setFocus = (patch: Partial<VentureFocusState>): void => {
    focusSnap = { ...focusSnap, ...patch }; // @req REQ-GJ-82
    notify();
  };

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
  // Buehnen-Stufen-Queue (Phase 5B): strukturierte Missions-Momente mit
  // ganzzahligem Loot-Payload; Verbrauch ausschliesslich via drainStageEvents().
  // // @req REQ-GJ-103
  const pendingStageEvents: VentureStageEvent[] = []; // @req REQ-GJ-103

  /**
   * Kompletter State-Swap (Phase 6, REQ-GJ-113): tauscht den GESAMTEN int-
   *ernen Zustand gegen einen hereingereichten Stand ÜBER DENSELBEN Post-
   * Load-Normalisationspfad wie die Fabrik nach loadVentureState — Lazy-
   * Kapitel-Gates/Memos entstehen beim nächsten Zugriff neu, weil jeder
   * Selektor rein vom aktuellen Snapshot ableitet. Ephemerer Fokus-Kanal
   * ruhig gestellt, Alt-Queues (Banner/Stufen-Events) geleert, Kalenderan-
   * ker frisch, SOFORTiges Notify — kein Reload nötig. Genutzt von reset-
   * Venture UND adoptRemoteSave (Storage-Adoption).
   * // @req REQ-GJ-113
   */
  const adoptSwappedState = (loaded: VentureState, nowMs: number): void => {
    const swapped = normalizeIncomingVentureState(loaded, nowMs, todayIso); // @req REQ-GJ-113 — derselbe Pfad wie der Fabrik-Load
    state = swapped.state; // @req REQ-GJ-113 — kompletter Austausch
    lastRolloverDay = todayIso(nowMs); // @req REQ-GJ-113 — Kalenderanker frisch gezogen
    focusSnap = { active: false, taskId: null, durationMs: null, startedAtMs: null }; // @req REQ-GJ-113 — ephemerer Kanal ruhig
    pendingUiEvents.length = 0; // @req REQ-GJ-113 — keine Geisterbanner aus dem Alt-Zustand
    emittedThisSession.clear(); // @req REQ-GJ-113 — Session-Gedaechtnis neutral
    pendingStageEvents.length = 0; // @req REQ-GJ-113 — keine Alte-Buehnen-Reste
    notify(); // @req REQ-GJ-113 — sofort
  };

  /**
   * Lokale Reset-Aktion (Phase 6, REQ-GJ-113): Persistenz-Reset (ATOMARER
   * Frisch-Blob auf dem EINEN Save-Key, Alt-Keys unberuehrt, Scheduler-
   * Baseline neutralisiert) plus kompletter interner State-Swap über den
   * gemeinsamen Post-Load-Pfad — danach kann kein haengendes Debounce-Tick
   * den Alt-Zustand revived (Baseline-Neutralisation in resetVentureSa-
   * ve). Kein Reload, sofortiges Notify.
   * // @req REQ-GJ-113
   */
  const runFullReset = (): void => {
    const fresh = resetVentureSave({ scheduler: save, storage: deps.storage }); // @req REQ-GJ-113 — Atomar-Schrieb + Rebaseline
    adoptSwappedState(fresh, now()); // @req REQ-GJ-113 — gleicher Pfad wie B
  };

  /**
   * Aktions-Uhr (Phase 5B): die simClockIso-Bridge gewinnt, sobald sie
   * gueltig gesetzt ist; ohne Bridge regiert die injizierte deps.now-Uhr
   * unveraendert (Realmodus byteidentisch). // @req REQ-GJ-106
   */
  const actionNowMs = (): number => {
    const iso = state.simClockIso; // @req REQ-GJ-106
    if (typeof iso === 'string' && iso.trim() !== '') {
      const parsed = Date.parse(iso); // @req REQ-GJ-106
      if (!Number.isNaN(parsed)) return parsed; // @req REQ-GJ-106
    }
    return now(); // @req REQ-GJ-106
  };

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
    // Oekonomie-Bruecke (Stufe 1): reine Prev/Next-Extraktion der TCG-
    // Ertraege (Marken/Staub/Prismatic) in DEMSELBEN Commit — idempotent
    // ueber die dayKey-Ledger, Reload zahlt nichts nach.
    // // @req REQ-TCG-01
    const judges: TcgJudges = {
      headroom: (dayKey) =>
        computeDayLoad(final, dayKey) <= dayLimit(final.dayConfigs[dayKey], final.lighterDay), // @req REQ-TCG-01
      lightDay: (dayKey) =>
        final.lighterDay || final.dayConfigs[dayKey]?.mode === 'leicht', // @req REQ-TCG-01
    };
    const earn = extractTcgEarnings({
      ledgers: { prev: prev.dailyWorkedMinutesByDate ?? null, next: final.dailyWorkedMinutesByDate ?? null }, // @req REQ-TCG-01
      prevTasks: prev.tasks, // @req REQ-TCG-01
      nextTasks: final.tasks, // @req REQ-TCG-01
      prevStages: prev.grandGoals.flatMap((goal) =>
        goal.stages.map((stage) => ({ goalId: goal.id, stageId: stage.id, done: stage.done })), // @req REQ-TCG-01
      ),
      nextStages: final.grandGoals.flatMap((goal) =>
        goal.stages.map((stage) => ({ goalId: goal.id, stageId: stage.id, done: stage.done })), // @req REQ-TCG-01
      ),
      prevBufferCharges: prev.bufferCharges, // @req REQ-TCG-01
      nextBufferCharges: final.bufferCharges, // @req REQ-TCG-01
      tcg: final.tcg, // @req REQ-TCG-01 — Authoritaet liegt beim NEXT-Stand
      judges, // @req REQ-TCG-01
    });
    const earnTouches =
      earn.marks !== 0 ||
      earn.dust !== 0 ||
      earn.prismaticBoosters !== 0 ||
      earn.quarterUnitsPaidByDay !== final.tcg.quarterUnitsPaidByDay ||
      earn.overflowDustUnitsByDay !== final.tcg.overflowDustUnitsByDay ||
      earn.kickoffDays !== final.tcg.kickoffDays ||
      earn.pulseDays !== final.tcg.pulseDays ||
      earn.splitDays !== final.tcg.splitDays; // @req REQ-TCG-01
    if (earnTouches) {
      final = {
        ...final, // @req REQ-TCG-01
        tcg: {
          ...final.tcg, // @req REQ-TCG-01
          marks: Math.max(0, final.tcg.marks + earn.marks), // @req REQ-TCG-01
          dust: Math.max(0, final.tcg.dust + earn.dust), // @req REQ-TCG-01
          wildcards: {
            epic: final.tcg.wildcards.epic, // @req REQ-TCG-01
            legendary: final.tcg.wildcards.legendary, // @req REQ-TCG-01
          },
          prismaticTokens: final.tcg.prismaticTokens + earn.prismaticBoosters, // @req REQ-TCG-01 — Leitstern-Etappen schenken Prismatic-Booster
          quarterUnitsPaidByDay: earn.quarterUnitsPaidByDay, // @req REQ-TCG-01
          overflowDustUnitsByDay: earn.overflowDustUnitsByDay, // @req REQ-TCG-01
          kickoffDays: earn.kickoffDays, // @req REQ-TCG-01
          pulseDays: earn.pulseDays, // @req REQ-TCG-01
          splitDays: earn.splitDays, // @req REQ-TCG-01
          savedDecks: final.tcg.savedDecks, // @req REQ-TCG-16
          activeDeckId: final.tcg.activeDeckId, // @req REQ-TCG-16
          bossVictories: final.tcg.bossVictories, // @req REQ-TCG-16
          giftPacks: final.tcg.giftPacks, // @req REQ-TCG-16
          cardBacks: final.tcg.cardBacks, // @req REQ-TCG-16
          battleSeed: final.tcg.battleSeed, // @req REQ-TCG-16
          battleSeq: final.tcg.battleSeq, // @req REQ-TCG-16
        },
      };
    }
    state = final;
    for (const key of transitionEventKeys(prev, final)) { // @req REQ-GJ-77
      if (emittedThisSession.has(key)) continue; // @req REQ-GJ-77
      emittedThisSession.add(key); // @req REQ-GJ-77
      pendingUiEvents.push(key); // @req REQ-GJ-77
    }
    save.markDirty();
    notify();
  };

  // --- Kadenz-Helfer (Phase 4A, Staffel B): reine Aggregationen ---------------

  /**
   * planLast eines Tages: Summe der Last ALLER fuer den Tag geplanten Auf-
   * gaben (offen + erledigt — die Kopfzeilen-Zahl bleibt nach dem Abhaken
   * stabil, Entscheidungs-Log 2) abzueglich der Blocker, unten bei 0.
   * Ruhende Kettenschritte ruhen auch hier (Kontinuitaet REQ-GJ-92).
   * // @req REQ-GJ-80
   */
  const planLoadOfDay = (s: VentureState, dateIso: string): number => {
    let load = 0; // @req REQ-GJ-80
    for (const task of s.tasks) { // @req REQ-GJ-80
      if (task.scheduledDate !== dateIso) continue; // @req REQ-GJ-80
      const link = task.chainLink; // @req REQ-GJ-80
      if (link !== null && link !== undefined && link.resting) continue; // @req REQ-GJ-92
      load += dlParams.loadWeights[task.weight]; // @req REQ-GJ-80
    }
    load += blockerDelta(s.dayConfigs[dateIso]); // @req REQ-GJ-81
    return Math.max(0, load); // @req REQ-GJ-80
  };

  /** Erledigte, FUER-HEUTE-GEPLANTE Abschluesse des heutigen Tags (jede/fehlende Ebene, doneAtMs heute). // @req REQ-GJ-83, REQ-GJ-112 */
  const anyPlannedDoneToday = (s: VentureState, today: string): number => {
    let count = 0; // @req REQ-GJ-83, REQ-GJ-112
    for (const task of s.tasks) { // @req REQ-GJ-83
      if (task.status !== 'done') continue; // @req REQ-GJ-83
      if (task.scheduledDate !== today) continue; // @req REQ-GJ-83
      if (task.doneAtMs === null || dayIsoOf(task.doneAtMs) !== today) continue; // @req REQ-GJ-83
      count += 1; // @req REQ-GJ-83
    }
    return count; // @req REQ-GJ-83
  };

  /**
   * Kapsel-Lieferung (W7/Anker 4): loest die Kapsel-Pruefung aus und rou-
   * tet GENAU EINE kostenlose Versorgungskiste durch die BESTEHENDE Rampe/
   * FIFO-Queue; der capsuleWeeks-Ledger bewacht GENAU 1x je KW.
   * // @req REQ-GJ-86
   */
  const runCapsuleDelivery = (
    s: VentureState,
    nowMs: number,
  ): { state: VentureState; routed: SupplyCrateRoute | null; weekKey: string } => {
    const check = weeklyCapsuleCheck(s, todayIso(nowMs)); // @req REQ-GJ-86
    if (!check.triggered) return { state: s, routed: null, weekKey: check.weekKey }; // @req REQ-GJ-86
    const enq = enqueueSupplyCrate(s, nowMs); // @req REQ-GJ-86
    const marked = markCapsuleWeek(enq.state, check.weekKey); // @req REQ-GJ-86
    return { state: marked, routed: enq.routed, weekKey: check.weekKey }; // @req REQ-GJ-86
  };

  /**
   * Takt-Kaskade: Takt-Claim versuchen; bei Erfolg den Tag als ausgewoge-
   * nen Tag registrieren und die Kapsel-Lieferung pruefen — alles reine
   * State-Komposition, DER Aufrufer committet das Gesamtbild einmal.
   * // @req REQ-GJ-83, REQ-GJ-86
   */
  const attemptTaktCascade = (s: VentureState, nowMs: number): VentureState => {
    const today = todayIso(nowMs); // @req REQ-GJ-83
    const context: TaktContext = {
      anyPlannedDone: anyPlannedDoneToday(s, today), // @req REQ-GJ-83, REQ-GJ-112
      plannedLoad: planLoadOfDay(s, today), // @req REQ-GJ-80
      limit: dayLimit(s.dayConfigs[today], s.lighterDay), // @req REQ-GJ-79
    };
    const claim = claimTaktBonus(s, today, context); // @req REQ-GJ-83
    if (!claim.claimed) return s; // @req REQ-GJ-83
    const registered = registerBalancedDay(claim.state, today); // @req REQ-GJ-86
    return runCapsuleDelivery(registered.state, nowMs).state; // @req REQ-GJ-86
  };

  /** Kalibrierungs-Claim als reiner Verbuchungs-Hook (idempotent je dayKey). // @req REQ-GJ-84 */
  const attemptCalibration = (s: VentureState, nowMs: number): VentureState => {
    return claimCalibrationBonus(s, todayIso(nowMs)).state; // @req REQ-GJ-84
  };

  /**
   * Abrechnungs-Naht (Phase 5B): DER vollstaendige Abschluss-Pfad (Ketten-
   * Nachfassung, Puffer-Ladung bei Ueberlast, Takt-Kaskade) — completeTask
   * und completeMissionRun teilen sich exakt diesen Gang, damit Run-Abrech-
   * nungen denselben Nebenhaushalt buchen wie klassische Abhaken.
   * // @req REQ-GJ-103
   */
  const settleCompleteTask = (taskId: string): TaskBooking => {
    const nowMs = actionNowMs(); // @req REQ-GJ-106 — die Bridge regiert die Abrechnungs-Minute
    const actor = state.tasks.find((t) => t.id === taskId) ?? null;
    // Bewertungs-Anker zum ABSCHLUSS-Zeitpunkt: der Tag der Aufgabe
    // (geplant) bzw. heute (ungeplant) und seine Last VOR dem Abhaken.
    // // @req REQ-GJ-85
    const preDay = actor === null ? null : (actor.scheduledDate ?? todayIso(nowMs)); // @req REQ-GJ-85
    const preLoad = preDay === null ? 0 : computeDayLoad(state, preDay); // @req REQ-GJ-85
    const preLimit = preDay === null ? 0 : dayLimit(state.dayConfigs[preDay], state.lighterDay); // @req REQ-GJ-85
    const result = completeTaskInState(state, taskId, nowMs);
    if (result.state === state) return result; // No-Op (auch Anker-Sperre) // @req REQ-GJ-91
    // Zerlege-Ketten-Nachfassung (Phase 4B): war der Abschluss ein Ketten-
    // glied, prueft dies den automatischen Anker-Abschluss + Ketten-Bonus
    // in DEMSELBEN Commit (atomares Gesamtbild). // @req REQ-GJ-92
    const chainFollowup = applyChainProgressAfterStep(result.state, taskId, nowMs); // @req REQ-GJ-92
    let merged = chainFollowup.state; // @req REQ-GJ-92
    // Puffer-Zelle (W6/REQ-GJ-85): Abschluss an einem ueberplanten Tag
    // laedt den Puffer — der Ertrag der Aufgabe bleibt UNVERAENDERT voll
    // (keine Degression, keine Nullstellung; Cap intern bewacht).
    // // @req REQ-GJ-85
    if (preDay !== null && isOverloaded(preLoad, preLimit)) {
      merged = chargeBufferCell(merged).state; // @req REQ-GJ-85
    }
    // Takt-Kaskade (W4+W7): Abschluss im Plan zahlt den Takt-Bonus,
    // registriert den ausgewogenen Tag und liefert ggf. die Wochen-Kap-
    // sel — alles in DIESEM Commit. // @req REQ-GJ-83, REQ-GJ-86
    merged = attemptTaktCascade(merged, nowMs); // @req REQ-GJ-83, REQ-GJ-86
    commit(merged); // @req REQ-GJ-92
    return result; // @req REQ-GJ-92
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
    // Phase 4B (Tick): freies Pad + wartende Etappen-Kiste => still nach-
    // ruecken; Kettenschritte still renormalisieren. Beides idempotent.
    // // @req REQ-GJ-88, REQ-GJ-92
    const released = releaseNextGoalCrate(state, nowMs); // @req REQ-GJ-88
    if (released.released) commit(released.state);
    const rested = refreshChainResting(state); // @req REQ-GJ-92
    if (rested.changed) commit(rested.state);
    const out = advance(state, lastTickMs, nowMs, ratePerMin(state));
    lastTickMs = out.nextTickMs;
    if (out.partsGained > 0) {
      commit(out.state);
    } else if (out.state !== state) {
      state = out.state; // partsAcc-Drift: replay-exakt, kein dirty, kein Notify
    }
  };

  const actions: VentureStoreActions = {
    // Anlegen inkl. OPTIONALEM Schaetzungs-Anhang (Phase 5A, additiv): die
    // Engine haengt den Task ans Array-Ende; hier wird die ganzzahlige
    // Schaetzung STILL auf genau diesen Anhang gestempelt — Signaturen und
    // Verhalten alter Aufrufe (ohne Argument) bleiben byteidentisch.
    // // @req REQ-GJ-61, REQ-GJ-94
    createTask: (input, estimatedMinutes) => {
      const baselineCount = state.tasks.length; // @req REQ-GJ-94 — Anhang-Grenze vor der Anlage
      const created = createTaskInState(state, input, now()); // @req REQ-GJ-61
      // Phasen-5A-Naht (Heut-Einplanung im Erstell-Dialog): die frische Id
      // wandert als Rueckgabe zum Aufrufer — alte Aufrufe ignorieren sie
      // einfach (Additiv, kein Verhaltensunterschied). // @req REQ-GJ-95
      const freshTaskId = created.tasks[baselineCount]?.id ?? ''; // @req REQ-GJ-95
      if (estimatedMinutes === undefined) {
        commit(created); // @req REQ-GJ-94 — alter Pfad: byteidentisch
        return { id: freshTaskId }; // @req REQ-GJ-95
      }
      const stamped: VentureState = {
        ...created, // @req REQ-GJ-94
        tasks: created.tasks.map((task, index) =>
          index >= baselineCount ? { ...task, estimatedMinutes: Math.floor(estimatedMinutes) } : task, // ganzzahlig // @req REQ-GJ-94
        ),
      }; // @req REQ-GJ-94
      commit(stamped); // @req REQ-GJ-94
      return { id: freshTaskId }; // @req REQ-GJ-95
    },
    editTask: (taskId, patch) => commit(editTaskInState(state, taskId, patch, now())),
    deleteTask: (taskId) => commit(deleteTaskInState(state, taskId)),
    moveTaskUp: (taskId) => commit(moveTaskUpInState(state, taskId)),
    moveTaskDown: (taskId) => commit(moveTaskDownInState(state, taskId)),
    promoteBacklog: (taskId) => commit(promoteBacklogInState(state, taskId)),
    completeTask: (taskId) => settleCompleteTask(taskId), // @req REQ-GJ-92 — gemeinsame Abrechnungs-Naht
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
      const result = stationUpgradeInState(state, stationId, actionNowMs()); // @req REQ-GJ-105, REQ-GJ-106 — die Bridge regiert die Buchungs-Minute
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
      if (!result.opened) return result; // @req REQ-GJ-88 — Pad blieb belegt
      // Pad-Freigabe (Phase 4B): wartende Etappen-Kiste rueckt still nach.
      // // @req REQ-GJ-88
      const released = releaseNextGoalCrate(result.state, now()); // @req REQ-GJ-88
      commit(released.state);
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
    // Phase 5B (W5): die Buchungs-Minute kommt aus dem Staat selbst (Bridge
    // zuerst) — die reine Route liest simClockIso via resolveNowMs.
    // // @req REQ-GJ-74, REQ-GJ-105, REQ-GJ-106
    buyResearch: (nodeId) => {
      const result = purchaseResearchInState(state, nodeId); // @req REQ-GJ-74
      commit(result.state); // @req REQ-GJ-74
      return result; // @req REQ-GJ-74
    },
    // DEV-TEST-HAKEN (?signalForceDue=1): sofort faelliges Signal — nur fuer
    // Playwright-Abnahmen, kein Produktions-Pfad. // @req REQ-GJ-67 testhook
    devForceSignalDue: () => commit(forceSignalDue(state, now())), // @req REQ-GJ-67 testhook
    // --- Grossziel-Schicht (Phase 4B) ----------------------------------------
    // Leitstern anlegen: freundliche Ablehnungen kosten 0 (WIP-Limit,
    // Etappen-Bounds). // @req REQ-GJ-87
    createGrandGoal: (input) => {
      const result = createGrandGoalInState(state, input, now()); // @req REQ-GJ-87
      commit(result.state); // @req REQ-GJ-87
      return result; // @req REQ-GJ-87
    },
    // Bewusstes Pausieren (Hangar): Fortschritt eingefroren, verlustfrei.
    // // @req REQ-GJ-87
    pauseGrandGoal: (goalId) => {
      const result = pauseGrandGoalInState(state, goalId); // @req REQ-GJ-87
      commit(result.state); // @req REQ-GJ-87
      return result; // @req REQ-GJ-87
    },
    // Wiederaufnahme: bitidentisch fortgesetzt, aktiver Slot bewacht.
    // // @req REQ-GJ-87
    resumeGrandGoal: (goalId) => {
      const result = resumeGrandGoalInState(state, goalId); // @req REQ-GJ-87
      commit(result.state); // @req REQ-GJ-87
      return result; // @req REQ-GJ-87
    },
    // Zuordnung Aufgabe <-> offene Etappe (Paarregel, Loeschen immer frei).
    // // @req REQ-GJ-87
    assignTaskStage: (taskId, goalId, stageId) => {
      const result = assignTaskToStageInState(state, taskId, goalId, stageId); // @req REQ-GJ-87
      commit(result.state); // @req REQ-GJ-87
      return result; // @req REQ-GJ-87
    },
    // Bewusster Etappen-Abschluss: ATOME Transaktion inkl. Kisten-Route
    // (Pad sofort oder FIFO) und ggf. Leitstern-Abschluss.
    // // @req REQ-GJ-88
    completeStage: (goalId, stageId) => {
      const result = completeStageInState(state, goalId, stageId, now()); // @req REQ-GJ-88
      commit(result.state); // @req REQ-GJ-88
      return result; // @req REQ-GJ-88
    },
    // Etappen-Kiste oeffnen: Klartext-Buchung, exactly-once (reload-fest),
    // Pad-Freigabe + stiller FIFO-Nachrucker inkorporiert.
    // // @req REQ-GJ-88
    openGoalCrate: () => {
      const result = openGoalCrateInState(state, now()); // @req REQ-GJ-88
      commit(result.state); // @req REQ-GJ-88
      return result; // @req REQ-GJ-88
    },
    // Funken parken: erster Park des Kalendertags zahlt Bonus + Spruch
    // (Spruch-Rotation ohne Sofort-Repeat, Sitzungs-Gedaechtnis).
    // // @req REQ-GJ-89, REQ-GJ-90
    captureSpark: (title) => {
      const result = captureSparkInState(state, title, now(), lastParkSayingIndex); // @req REQ-GJ-90
      if (result.accepted && result.sayingIndex !== null) lastParkSayingIndex = result.sayingIndex; // @req REQ-GJ-90
      commit(result.state); // @req REQ-GJ-90
      return result; // @req REQ-GJ-90
    },
    // Lebensphasen frei reversibel (null Begruendung, null Sanktion).
    // // @req REQ-GJ-89
    setSparkStatus: (sparkId, status) => {
      const result = setSparkStatusInState(state, sparkId, status); // @req REQ-GJ-89
      commit(result.state); // @req REQ-GJ-89
      return result; // @req REQ-GJ-89
    },
    // Funke -> Standard-Aufgabe im Vorrat; Funke wird aktiv.
    // // @req REQ-GJ-89
    sparkToTask: (sparkId) => {
      const result = convertSparkToTaskInState(state, sparkId, now()); // @req REQ-GJ-89
      commit(result.state); // @req REQ-GJ-89
      return result; // @req REQ-GJ-89
    },
    // Funke -> Leitstern: Goal-Anlage (W1-Regeln) + Aktivierung in EINEM
    // Commit; bei Ablehnung bleibt der Funken-Status unangetastet.
    // // @req REQ-GJ-89
    sparkToGoal: (sparkId, input) => {
      const goal = createGrandGoalInState(state, input, now()); // @req REQ-GJ-89
      if (!goal.accepted) {
        return { goal, sparkActivated: false }; // @req REQ-GJ-89 — null Diff
      }
      const activated = setSparkStatusInState(goal.state, sparkId, 'aktiv'); // @req REQ-GJ-89
      commit(activated.state); // @req REQ-GJ-89
      return { goal, sparkActivated: activated.changed }; // @req REQ-GJ-89
    },
    // Zerlege-Werkbank: Grosser Brocken -> verknuepfte Kette (Anker-Sperre
    // aktiviert sich mit); ruhende Marken renormalisieren im selben Commit.
    // // @req REQ-GJ-91
    createChainFromTask: (taskId, answers) => {
      const nowMs = now();
      const result = createChainFromTaskInState(state, taskId, answers, nowMs); // @req REQ-GJ-91
      if (!result.accepted) return result; // @req REQ-GJ-91 — null Diff
      const rested = refreshChainResting(result.state); // @req REQ-GJ-92
      // Kalibrierungs-Hook Weg 2 (W5/REQ-GJ-84): das ZERLEGEN eines HEUTE
      // geplanten Grossen Brocken ist die bewusste Entlastung durch die
      // bestehende 4B-Zerlege-Kette — Anspruch idempotent je dayKey; der
      // Verschiebe-Weg zahlt am selben Tag deshalb nicht doppelt.
      // // @req REQ-GJ-84
      const anchor = state.tasks.find((t) => t.id === taskId) ?? null; // @req REQ-GJ-84
      let merged = rested.state; // @req REQ-GJ-84
      if (anchor !== null && anchor.scheduledDate === todayIso(nowMs)) {
        merged = attemptCalibration(merged, nowMs); // @req REQ-GJ-84
      }
      commit(merged); // @req REQ-GJ-91
      return { ...result, state: merged }; // @req REQ-GJ-91
    },
    // Zerlege-Werkbank am Funken: Kette haelt am Funken (Status aktiv).
    // // @req REQ-GJ-91
    createChainFromSpark: (sparkId, answers) => {
      const result = createChainFromSparkInState(state, sparkId, answers, now()); // @req REQ-GJ-91
      if (!result.accepted) return result; // @req REQ-GJ-91 — null Diff
      const rested = refreshChainResting(result.state); // @req REQ-GJ-92
      commit(rested.state); // @req REQ-GJ-91
      return { ...result, state: rested.state }; // @req REQ-GJ-91
    },
    // Schritt ergaenzen (Kappengrenze freundlich); Sichtbarkeits-Marken
    // renormalisieren im selben Commit. // @req REQ-GJ-91
    addChainStep: (chainId, title) => {
      const result = addChainStepInState(state, chainId, title, now()); // @req REQ-GJ-91
      if (!result.accepted) return result; // @req REQ-GJ-91 — null Diff
      const rested = refreshChainResting(result.state); // @req REQ-GJ-92
      commit(rested.state); // @req REQ-GJ-91
      return { ...result, state: rested.state }; // @req REQ-GJ-91
    },
    // --- Kadenz-Schicht (Phase 4A, Staffel B) ---------------------------------
    // Vormerken/Schieben: verlustfreie Plan-Bewegung; der Kalibrierungs-
    // Hook Weg 1 (Verschieben einer HEUTIGEN Aufgabe auf einen FREIEN ande-
    // ren Tag) bucht den Bonus im SELBEN Commit — idempotent je dayKey.
    // // @req REQ-GJ-79, REQ-GJ-84
    assignToDay: (taskId, dateIso, layer) => {
      const nowMs = now();
      const today = todayIso(nowMs);
      const mover = state.tasks.find((t) => t.id === taskId) ?? null; // @req REQ-GJ-84
      const result = applySchedule(state, taskId, dateIso, layer); // @req REQ-GJ-79
      if (!result.accepted) return result; // @req REQ-GJ-79 — null Diff
      let merged = result.state; // @req REQ-GJ-79
      if (
        dateIso !== null && // @req REQ-GJ-84
        mover !== null && // @req REQ-GJ-84
        mover.status !== 'done' && // @req REQ-GJ-84
        mover.scheduledDate === today && // @req REQ-GJ-84
        dateIso !== today && // @req REQ-GJ-84
        computeDayLoad(merged, dateIso) <= dayLimit(merged.dayConfigs[dateIso], merged.lighterDay) // @req REQ-GJ-84
      ) {
        merged = attemptCalibration(merged, nowMs); // @req REQ-GJ-84
      }
      commit(merged); // @req REQ-GJ-79
      return { ...result, state: merged }; // @req REQ-GJ-79
    },
    // Parken: straffreier Rueckweg in den Vorrat (keine Kalibrierung —
    // bewusst nur die zwei Wege des Briefings). // @req REQ-GJ-79
    unassignFromDate: (taskId) => {
      const result = unassignTask(state, taskId); // @req REQ-GJ-79
      commit(result.state); // @req REQ-GJ-79
      return result; // @req REQ-GJ-79
    },
    // Tagesebene wechseln: nur bei GEPLANTER offener Aufgabe; Datum und
    // alle uebrigen Felder bleiben unangetastet. // @req REQ-GJ-79
    setLayer: (taskId, layer) => {
      const task = state.tasks.find((t) => t.id === taskId) ?? null; // @req REQ-GJ-79
      if (task === null) {
        return { state, accepted: false, refusal: 'unknownTask' }; // @req REQ-GJ-79
      }
      if (task.status === 'done') {
        return { state, accepted: false, refusal: 'taskDone' }; // @req REQ-GJ-79
      }
      if (task.scheduledDate === undefined || task.scheduledDate === null) {
        return { state, accepted: false, refusal: 'invalidDate' }; // @req REQ-GJ-79
      }
      const shaped: TaskItem = { ...task, layer }; // @req REQ-GJ-79
      const next: VentureState = {
        ...state,
        tasks: state.tasks.map((t) => (t.id === taskId ? shaped : t)), // @req REQ-GJ-79
      };
      commit(next); // @req REQ-GJ-79
      return { state: next, accepted: true, refusal: null }; // @req REQ-GJ-79
    },
    // Tageskonfiguration mergen: unbekannte Modi werden still ignoriert
    // (freundliches No-Op), Eigen-Grenze ganzzahlig. // @req REQ-GJ-79, REQ-GJ-81
    setDayConfig: (dateIso, patch) => {
      if (!isIsoDay(dateIso)) return; // @req REQ-GJ-79 — Missformat: friedliches No-Op
      const existing = state.dayConfigs[dateIso]; // @req REQ-GJ-79
      const base: DayConfig = existing ?? { mode: 'normal' }; // @req REQ-GJ-79
      const nextConfig: DayConfig = { ...base }; // @req REQ-GJ-79
      if (
        patch.mode !== undefined && // @req REQ-GJ-79
        (patch.mode === 'normal' || patch.mode === 'leicht' || patch.mode === 'ruhe' || patch.mode === 'eigen') // @req REQ-GJ-79
      ) {
        nextConfig.mode = patch.mode; // @req REQ-GJ-79
      }
      if (patch.customLimit !== undefined) {
        nextConfig.customLimit = Math.floor(patch.customLimit); // @req REQ-GJ-79
      }
      if (patch.termin !== undefined) nextConfig.termin = patch.termin; // @req REQ-GJ-81
      if (patch.voller !== undefined) nextConfig.voller = patch.voller; // @req REQ-GJ-81
      commit({
        ...state,
        dayConfigs: { ...state.dayConfigs, [dateIso]: nextConfig }, // @req REQ-GJ-79
      });
    },
    // Takt-Bonus manuell ausloesen (Bedingungen + Idempotenz bewacht die
    // Kadenz-Schicht; Erfolg kaskadiert ausgewogener Tag + Kapsel-Pruefung).
    // // @req REQ-GJ-83, REQ-GJ-86
    claimTakt: () => {
      const nowMs = now();
      const today = todayIso(nowMs);
      const context: TaktContext = {
        anyPlannedDone: anyPlannedDoneToday(state, today), // @req REQ-GJ-83, REQ-GJ-112
        plannedLoad: planLoadOfDay(state, today), // @req REQ-GJ-80
        limit: dayLimit(state.dayConfigs[today], state.lighterDay), // @req REQ-GJ-79
      };
      const claim = claimTaktBonus(state, today, context); // @req REQ-GJ-83
      if (!claim.claimed) return claim; // @req REQ-GJ-83 — friedlicher No-Op
      const registered = registerBalancedDay(claim.state, today); // @req REQ-GJ-86
      const caps = runCapsuleDelivery(registered.state, nowMs); // @req REQ-GJ-86
      commit(caps.state); // @req REQ-GJ-83
      return { ...claim, state: caps.state }; // @req REQ-GJ-83
    },
    // Kalibrierungs-Bonus direkt ausloesen (idempotent je dayKey).
    // // @req REQ-GJ-84
    claimCalibration: () => {
      const result = claimCalibrationBonus(state, todayIso(now())); // @req REQ-GJ-84
      commit(result.state); // @req REQ-GJ-84
      return result; // @req REQ-GJ-84
    },
    // Puffer-Zelle einloesen: NUR an Leichten/Ruhe-Tagen, konstanter
    // Ertrag, Ladung verbraucht — keine Strafe, kein Verfall. // @req REQ-GJ-85
    redeemBuffer: () => {
      const result = redeemBufferCell(state, todayIso(now())); // @req REQ-GJ-85
      commit(result.state); // @req REQ-GJ-85
      return result; // @req REQ-GJ-85
    },
    // Kapsel-Lieferung: Pruefung + Routing in die bestehende Kisten-Queue,
    // GENAU 1x je KW (capsuleWeeks-Ledger bewacht). // @req REQ-GJ-86
    deliverWeeklyCapsule: () => {
      const caps = runCapsuleDelivery(state, now()); // @req REQ-GJ-86
      commit(caps.state); // @req REQ-GJ-86
      return { routed: caps.routed, weekKey: caps.weekKey }; // @req REQ-GJ-86
    },
    // Fokus-Modus `Nur 1 Ding jetzt`: Preset-Angebot aus der Konfiguration,
    // Abbruch/Ablauf ohne Kosten — ephemerer Sitzungszustand. // @req REQ-GJ-82
    startFocus: (taskId, presetMin) => {
      const presets: readonly number[] = cadenceParams.focusTimersMin; // @req REQ-GJ-82
      const minutes = presets.includes(presetMin) ? presetMin : presets[0]; // @req REQ-GJ-82
      setFocus({ active: true, taskId, durationMs: minutes * 60_000, startedAtMs: now() }); // @req REQ-GJ-82
    },
    stopFocus: () => {
      setFocus({ active: false, taskId: null, durationMs: null, startedAtMs: null }); // @req REQ-GJ-82
    },
    // Wochen-Kapsel: Pruefung + GENAU EINE kostenlose Versorgungskiste
    // ueber die bestehende Kisten-Queue; das KW-Flag setzt der capsuleWeeks-
    // Ledger idempotent (GENAU 1x je Kalenderwoche). // @req REQ-GJ-85
    openWeeklyCapsule: () => {
      const caps = runCapsuleDelivery(state, now()); // @req REQ-GJ-85
      commit(caps.state); // @req REQ-GJ-85
      return { routed: caps.routed, weekKey: caps.weekKey }; // @req REQ-GJ-85
    },
    // Fokus-Modus im State (Fabrik-Defaults): Betreten stellt genau eine
    // Aufgabe ins Rampenlicht, Verlassen ist straffrei — beide idempotent.
    // // @req REQ-GJ-79
    enterFocus: (taskId) => {
      if (state.focusActive === true && state.focusTaskId === taskId) return; // @req REQ-GJ-79
      commit({ ...state, focusActive: true, focusTaskId: taskId }); // @req REQ-GJ-79
      setFocus({ active: true, taskId, durationMs: null, startedAtMs: null }); // @req REQ-GJ-79 - Bruecke zum ephemeren UI-Kanal
    },
    exitFocus: () => {
      if (state.focusActive !== true && state.focusTaskId === null) return; // @req REQ-GJ-79
      commit({ ...state, focusActive: false, focusTaskId: null }); // @req REQ-GJ-79
      setFocus({ active: false, taskId: null, durationMs: null, startedAtMs: null }); // @req REQ-GJ-79 - Bruecke zum ephemeren UI-Kanal
    },
    // --- Zeitblock-Kalender (Phase 5A): reine Engine-Aufrufe; commit() be-
    // handelt Dirtiness + Autosave-Touch identisch zu allen Geschwistern,
    // null-Diffs (unbekannte Id/Vorlage, Clamp ohne Wirkung) committen gar
    // nicht erst. // @req REQ-GJ-96, REQ-GJ-97, REQ-GJ-98
    scheduleQuestBlock: (taskId, dateKey, startMinute) => {
      commit(scheduleQuestBlockInState(state, taskId, dateKey, startMinute)); // @req REQ-GJ-97
    },
    cascadeShiftDayBlocks: (dateKey, fromMinute, deltaMinutes) => {
      commit(cascadeShiftDayBlocksInState(state, dateKey, fromMinute, deltaMinutes)); // @req REQ-GJ-97
    },
    splitQuestBlock: (taskId, firstPartMinutes, secondDateKey, secondStartMinute) => {
      commit(splitQuestBlockInState(state, taskId, firstPartMinutes, secondDateKey, secondStartMinute)); // @req REQ-GJ-98
    },
    claimQuestFromBoard: (templateId, dateKey, startMinute) => {
      commit(claimQuestFromBoardInState(state, templateId, dateKey, startMinute)); // @req REQ-GJ-96
    },
    // Eigene Brett-Zeile anlegen: defensiv normierte Felder (Titel nicht
    // leer, Kategorie in der Domäne, Dauer ganzzahlig positiv, Hinweis
    // nicht leer — der v4-Validator verwirft sonst die GESAMTE Zeile) und
    // kollisionsarme Id aus Zeitbasis + Sitzungszaehler. commit() behandelt
    // Dirty + Autosave-Touch identisch zu allen Geschwistern.
    // // @req REQ-GJ-96
    addQuestBoardTemplate: (input) => {
      const customsBase: readonly QuestBoardTemplate[] = Array.isArray(state.questBoardTemplates)
        ? state.questBoardTemplates // @req REQ-GJ-96
        : []; // @req REQ-GJ-96 — fehlendes Feld: leeres eigenes Brett
      const title = input.title.trim(); // @req REQ-GJ-96
      if (title.length === 0) return; // @req REQ-GJ-96 — freundlicher Null-Diff (UI gated zuvor)
      const category: TaskCategory = (taskCategories as readonly string[]).includes(input.category) // @req REQ-GJ-96
        ? input.category // @req REQ-GJ-96
        : 'Alltag'; // @req REQ-GJ-96 — Schutz-Klammer, nie save-invalide
      const durationMin = Math.max(1, Math.floor(Number.isFinite(input.durationMin) ? input.durationMin : 1)); // @req REQ-GJ-96 — ganzzahlig
      const hint = input.repeatHint.trim(); // @req REQ-GJ-96
      customTemplateCounter += 1; // @req REQ-GJ-96
      const template: QuestBoardTemplate = {
        id: `tpl-custom-${Date.now().toString(36)}-${customTemplateCounter}`, // @req REQ-GJ-96 — deterministisch genug, Kollision arm
        title, // @req REQ-GJ-96
        category, // @req REQ-GJ-96
        durationMin, // @req REQ-GJ-96
        repeatHint: hint.length > 0 ? hint : 'Flexibel', // @req REQ-GJ-96 — Validator verlangt nicht-leer
      };
      commit({ ...state, questBoardTemplates: [...customsBase, template] }); // @req REQ-GJ-96
    },
    // Eigene Brett-Zeile entfernen: NUR customs herausfiltern; Starter-Ids
    // (tpl-kueche/tpl-vokabeln/tpl-spaziergang) und fremde Ids bleiben
    // wirkungslos — das Starter-Angebot ist unverletzlich, null Diff.
    // // @req REQ-GJ-96
    removeQuestBoardTemplate: (templateId) => {
      const customsBase: readonly QuestBoardTemplate[] = Array.isArray(state.questBoardTemplates)
        ? state.questBoardTemplates // @req REQ-GJ-96
        : []; // @req REQ-GJ-96
      const remaining = customsBase.filter((template) => template.id !== templateId); // @req REQ-GJ-96 — nur eigene Linien
      if (remaining.length === customsBase.length) return; // @req REQ-GJ-96 — Starter/unbekannt: null Diff
      commit({ ...state, questBoardTemplates: remaining }); // @req REQ-GJ-96
    },
    // Tages-Einstieg (Phase 5A): der dayKey des heutigen Tags wird als
    // bestaetigt vermerkt — idempotent, straffrei, kein Reset-Zwang; der
    // neue Tag vergleicht sich natuerlich weg. Missformat: friedliches
    // No-Op. // @req REQ-GJ-100
    confirmDayEntrance: (dateIso) => {
      if (!isIsoDay(dateIso)) return; // @req REQ-GJ-100 — Missformat: friedliches No-Op
      if (state.dayEntranceDismissedISO === dateIso) return; // @req REQ-GJ-100 — null Diff
      commit({ ...state, dayEntranceDismissedISO: dateIso }); // @req REQ-GJ-100
    },
    // --- Zeit-Oekonomie (Phase 5B): Lifecycle + Frueh-Cut + Uhr-Brücke ------
    // Run-Start: genau EIN Lauf gleichzeitig; belegt/blockt freundlich mit
    // null Diff. Die Start-Minute stammt aus der Aktions-Uhr (Bridge zuerst).
    // // @req REQ-GJ-103, REQ-GJ-106
    startMissionRun: (taskId) => {
      const nowMs = actionNowMs(); // @req REQ-GJ-106
      const task = state.tasks.find((candidate) => candidate.id === taskId) ?? null; // @req REQ-GJ-103
      if (task === null) {
        return { state, accepted: false, refusal: 'unknownTask', taskId, startedAtMs: null, plannedMinutes: 0 }; // @req REQ-GJ-103
      }
      if (task.status === 'done') {
        return { state, accepted: false, refusal: 'taskDone', taskId, startedAtMs: null, plannedMinutes: 0 }; // @req REQ-GJ-103
      }
      if (state.activeRun !== null && state.activeRun !== undefined) {
        return { state, accepted: false, refusal: 'busy', taskId, startedAtMs: null, plannedMinutes: 0 }; // @req REQ-GJ-103 — genau EIN Run
      }
      const startedAtMs = nowMs; // @req REQ-GJ-103
      const plannedMinutes = Math.max(1, Math.floor(effectiveEstimateMin(task))); // @req REQ-GJ-103
      const next: VentureState = {
        ...state,
        activeRun: { taskId, startedAtMs, plannedMinutes }, // @req REQ-GJ-103
      };
      commit(next); // @req REQ-GJ-103
      return { state: next, accepted: true, refusal: null, taskId, startedAtMs, plannedMinutes }; // @req REQ-GJ-103
    },
    // Frueh-Cut: zahlt sofort den quantisierten Anteil (inkl. Tagesdeckel-
    // Redirect), erzeugt die Rest-Quest auf dem Wunsch-Tag, leert den Run;
    // freundliche Verweigerungen kosten 0 und queuen kein Event.
    // // @req REQ-GJ-103, REQ-GJ-102
    cutMissionRun: (taskId, workedMinutes, moveRemainderToDateKey) => {
      const result = cutMissionRunInState(state, taskId, workedMinutes, moveRemainderToDateKey, actionNowMs()); // @req REQ-GJ-103, REQ-GJ-106
      if (!result.accepted) return result; // @req REQ-GJ-103 — null Diff, kein Event
      commit(result.state); // @req REQ-GJ-103
      pendingStageEvents.push({
        key: 'missionCutShort', // @req REQ-GJ-103
        taskId, // @req REQ-GJ-103
        parts: result.parts, // @req REQ-GJ-103 — ganzzahliger Loot als Payload
        cells: result.cells, // @req REQ-GJ-103
        xp: result.xp, // @req REQ-GJ-103
      });
      return result; // @req REQ-GJ-103
    },
    // Test-Bridge der Uhr (REQ-GJ-106): simuliertes Jetzt als ISO-String
    // setzen oder mit null zurueck auf die echte Uhr — Teil des Spielstands,
    // allein spielwirksam, kein Netzeffekt. Missformat: friedliches No-Op.
    // // @req REQ-GJ-106
    setSimClock: (isoOrNull) => {
      if (isoOrNull === null) {
        if (state.simClockIso === null || state.simClockIso === undefined) return; // @req REQ-GJ-106 — null Diff
        commit({ ...state, simClockIso: null }); // @req REQ-GJ-106
        return;
      }
      if (typeof isoOrNull !== 'string') return; // @req REQ-GJ-106 — Missformat: still
      const trimmed = isoOrNull.trim(); // @req REQ-GJ-106
      if (trimmed === '' || Number.isNaN(Date.parse(trimmed))) return; // @req REQ-GJ-106 — Missformat: still
      commit({ ...state, simClockIso: trimmed }); // @req REQ-GJ-106
    },
    // Run-Abrechnung delegiert auf den bestehenden Complete-Pfad (Run-Erkennung
    // innen); echte Run-Settlements queuen ihr Buehnen-Event missionCompleted.
    // // @req REQ-GJ-103
    completeMissionRun: (taskId) => {
      const booking = settleCompleteTask(taskId); // @req REQ-GJ-103 — derselbe Zeremoniell-Pfad
      if (booking.runSummary !== undefined && booking.runSummary.wasRun) {
        pendingStageEvents.push({
          key: 'missionCompleted', // @req REQ-GJ-103
          taskId, // @req REQ-GJ-103
          parts: booking.parts, // @req REQ-GJ-103 — ganzzahliger Loot als Payload
          cells: booking.cells, // @req REQ-GJ-103
          xp: booking.xp, // @req REQ-GJ-103
        });
      }
      return booking; // @req REQ-GJ-103
    },
    // Bau-Abnahme (Phase 5B, W5): ein reifer Posten schaltet frei und leert
    // den Slot; das Buehnen-Event traegt die Artefakt-Payload. Unreif oder
    // geleert: null Diff, kein Event. // @req REQ-GJ-105, REQ-GJ-106
    claimFinishedConstruction: () => {
      const result = claimFinishedConstruction(state, actionNowMs()); // @req REQ-GJ-105, REQ-GJ-106
      if (!result.claimed) return result; // @req REQ-GJ-105 — null Diff, kein Event
      commit(result.state); // @req REQ-GJ-105 — Autosave-Touch via commit
      pendingStageEvents.push({
        key: 'constructionFinished', // @req REQ-GJ-105
        taskId: '', // @req REQ-GJ-105 — kein Missionskontext (Legacy-Felder neutral)
        parts: 0, // @req REQ-GJ-105
        cells: 0, // @req REQ-GJ-105
        xp: 0, // @req REQ-GJ-105
        kind: result.kind, // @req REQ-GJ-105
        refId: result.refId, // @req REQ-GJ-105
        targetLevel: result.targetLevel, // @req REQ-GJ-105
      });
      return result; // @req REQ-GJ-105
    },
    // --- Aether-Chronik (Stufe 1): Packs, Wildcards, Haendler, Crafting -----
    // Pack-Kauf: Preis pruefen (Intro nur an Leichten Tagen, 1x je Tag),
    // PURE-Oeffnung, atomare Fusion von Waehrung + Sammlung + Journal.
    // // @req REQ-TCG-03, REQ-TCG-01
    buyTcgPack: (kind, faction, opts) => {
      const intro = opts?.intro === true; // @req REQ-TCG-01
      const nowMs = actionNowMs(); // @req REQ-TCG-01
      const dayKey = todayIso(nowMs); // @req REQ-TCG-01
      const tcgState = state.tcg; // @req REQ-TCG-03
      const price = intro
        ? tcgParams.packs.introPackPrice // @req REQ-TCG-01
        : kind === 'standard'
          ? tcgParams.packs.standardCost // @req REQ-TCG-03
          : kind === 'fraction'
            ? tcgParams.packs.fractionCost // @req REQ-TCG-03
            : tcgParams.packs.prismaticCost; // @req REQ-TCG-03
      if (intro) {
        if (!canBuyIntroPack(tcgState, dayKey, state.lighterDay)) {
          const refused: TcgPackOutcome = {
            accepted: false, // @req REQ-TCG-01
            refusal: tcgState.introPackDays.includes(dayKey) ? 'introAlreadyUsed' : 'introNeedsLightDay', // @req REQ-TCG-01
            opening: null, // @req REQ-TCG-01
          };
          return refused; // @req REQ-TCG-01 — null Diff
        }
      }
      // Geschenk-Packs (Stufe 2): Stock der Pack-Stufe wird VOR Bezahlpfad
      // konsumiert — gratis, gleiche Engine. // @req REQ-TCG-13
      const giftStock =
        kind === 'standard'
          ? tcgState.giftPacks.standard // @req REQ-TCG-13
          : kind === 'fraction'
            ? tcgState.giftPacks.fraction // @req REQ-TCG-13
            : tcgState.giftPacks.prismatic; // @req REQ-TCG-13
      const gifted = !intro && giftStock > 0; // @req REQ-TCG-13
      const effectivePrice = gifted ? 0 : price; // @req REQ-TCG-13
      if (tcgState.marks < effectivePrice) {
        return { accepted: false, refusal: 'tooPoor', opening: null }; // @req REQ-TCG-03 — null Diff
      }
      const opened = openTcgPackPure(tcgState, kind, faction, isWave2Unlocked(tcgState.bossVictories)); // @req REQ-TCG-03, REQ-TCG-18
      const mergedTcg: TcgState = {
        ...opened.state, // @req REQ-TCG-03 — owned/foiled/Counter/Journal
        marks: tcgState.marks - effectivePrice, // @req REQ-TCG-03
        dust: tcgState.dust + opened.opening.dustGained, // @req REQ-TCG-03
        prismaticTokens: tcgState.prismaticTokens, // @req REQ-TCG-03 — unangetastet
        quarterUnitsPaidByDay: tcgState.quarterUnitsPaidByDay, // @req REQ-TCG-03
        overflowDustUnitsByDay: tcgState.overflowDustUnitsByDay, // @req REQ-TCG-03
        kickoffDays: tcgState.kickoffDays, // @req REQ-TCG-03
        pulseDays: tcgState.pulseDays, // @req REQ-TCG-03
        splitDays: tcgState.splitDays, // @req REQ-TCG-03
        introPackDays: intro ? [...tcgState.introPackDays, dayKey] : tcgState.introPackDays, // @req REQ-TCG-01
        merchantSoldKeys: tcgState.merchantSoldKeys, // @req REQ-TCG-03
        savedDecks: tcgState.savedDecks, // @req REQ-TCG-16
        activeDeckId: tcgState.activeDeckId, // @req REQ-TCG-16
        bossVictories: tcgState.bossVictories, // @req REQ-TCG-16
        giftPacks: gifted
          ? kind === 'standard'
            ? { ...tcgState.giftPacks, standard: tcgState.giftPacks.standard - 1 } // @req REQ-TCG-13
            : kind === 'fraction'
              ? { ...tcgState.giftPacks, fraction: tcgState.giftPacks.fraction - 1 } // @req REQ-TCG-13
              : { ...tcgState.giftPacks, prismatic: tcgState.giftPacks.prismatic - 1 } // @req REQ-TCG-13
          : tcgState.giftPacks, // @req REQ-TCG-16
        cardBacks: tcgState.cardBacks, // @req REQ-TCG-16
        battleSeed: tcgState.battleSeed, // @req REQ-TCG-16
        battleSeq: tcgState.battleSeq, // @req REQ-TCG-16
        sealsWon: tcgState.sealsWon, // @req REQ-TCG-23
        prismFrames: tcgState.prismFrames, // @req REQ-TCG-23
        milestoneLedger: tcgState.milestoneLedger, // @req REQ-TCG-23
        bountyDays: tcgState.bountyDays, // @req REQ-TCG-23
        activeCardBack: tcgState.activeCardBack, // @req REQ-TCG-23
        activeBoardStyle: tcgState.activeBoardStyle, // @req REQ-TCG-23
      };
      commit({ ...state, tcg: mergedTcg }); // @req REQ-TCG-03
      return { accepted: true, refusal: null, opening: opened.opening }; // @req REQ-TCG-03
    },
    // Wunsch-Wildcard: Stock der Seltenheit pruefen, Playset-Loch fuellen.
    // // @req REQ-TCG-03
    redeemTcgWildcard: (cardId) => {
      const card = tcgCardById(cardId); // @req REQ-TCG-03
      if (card === null) return { accepted: false, refusal: 'unknownCard' }; // @req REQ-TCG-03
      const tcgState = state.tcg; // @req REQ-TCG-03
      const stock = card.rarity === 'legendary' ? tcgState.wildcards.legendary : tcgState.wildcards.epic; // @req REQ-TCG-03
      if (stock <= 0) return { accepted: false, refusal: 'emptyStock' }; // @req REQ-TCG-03
      if (card.rarity === 'common' || card.rarity === 'rare') {
        return { accepted: false, refusal: 'wrongRarity' }; // @req REQ-TCG-03 — Zyklus kennt nur E/L
      }
      if (tcgOwnedCopies(tcgState, cardId) >= copyLimitOf(cardId)) {
        return { accepted: false, refusal: 'playsetFull' }; // @req REQ-TCG-03
      }
      const acquired = acquireTcgCopy(tcgState, cardId); // @req REQ-TCG-03
      const mergedTcg: TcgState = {
        ...tcgState, // @req REQ-TCG-03
        owned: acquired.owned, // @req REQ-TCG-03
        foiled: acquired.foiled, // @req REQ-TCG-03
        wildcards:
          card.rarity === 'legendary'
            ? { ...tcgState.wildcards, legendary: tcgState.wildcards.legendary - 1 } // @req REQ-TCG-03
            : { ...tcgState.wildcards, epic: tcgState.wildcards.epic - 1 }, // @req REQ-TCG-03
      };
      commit({ ...state, tcg: mergedTcg }); // @req REQ-TCG-03
      return { accepted: true, refusal: null }; // @req REQ-TCG-03
    },
    // Tages-Haendler: 0-RNG-Angebot kaufen, Ledger-Key bewacht Verkaufseinmaligkeit.
    // // @req REQ-TCG-05
    buyTcgMerchantOffer: (cardId) => {
      const nowMs = actionNowMs(); // @req REQ-TCG-05
      const dayKey = todayIso(nowMs); // @req REQ-TCG-05
      const verdict = buyMerchantOfferInState(state.tcg, dayKey, cardId); // @req REQ-TCG-05
      if (!verdict.accepted) return verdict; // @req REQ-TCG-05 — null Diff
      const mergedTcg: TcgState = {
        ...state.tcg, // @req REQ-TCG-05
        owned: verdict.owned, // @req REQ-TCG-05
        marks: verdict.marks, // @req REQ-TCG-05
        dust: verdict.dust, // @req REQ-TCG-05
        merchantSoldKeys: [...state.tcg.merchantSoldKeys, `${dayKey}:${cardId}`], // @req REQ-TCG-05
      };
      commit({ ...state, tcg: mergedTcg }); // @req REQ-TCG-05
      return verdict; // @req REQ-TCG-05
    },
    // Staub-Crafting: fehlende Karte direkt schmieden; volles Playset = null Diff.
    // // @req REQ-TCG-05
    craftTcgCard: (cardId) => {
      const verdict = craftCardInState(state.tcg, cardId); // @req REQ-TCG-05
      if (!verdict.accepted) return verdict; // @req REQ-TCG-05 — null Diff
      const mergedTcg: TcgState = {
        ...state.tcg, // @req REQ-TCG-05
        owned: verdict.owned, // @req REQ-TCG-05
        dust: verdict.dust, // @req REQ-TCG-05
      };
      commit({ ...state, tcg: mergedTcg }); // @req REQ-TCG-05
      return verdict; // @req REQ-TCG-05
    },
    // --- Aether-Chronik Stufe 2: Decks, Arena-Siege, Kampf-Noncen -------------
    // Deck speichern: Legalitaet (ohne Besitz-Zwang — der Builder filtert
    // den Picker bereits), Cap 3, Klartext-Name. // @req REQ-TCG-09
    saveTcgDeck: (name, cards) => {
      const trimmed = name.trim(); // @req REQ-TCG-09
      if (trimmed.length === 0) return { accepted: false, refusal: 'emptyName', deckId: null }; // @req REQ-TCG-09
      const report = validateDeck(cards); // @req REQ-TCG-09
      if (!report.legal) return { accepted: false, refusal: 'illegal', deckId: null }; // @req REQ-TCG-09
      const tcgState = state.tcg; // @req REQ-TCG-09
      const existing = tcgState.savedDecks.find((deck) => deck.name === trimmed); // @req REQ-TCG-09 — Update nach Name
      if (existing === undefined && tcgState.savedDecks.length >= tcgParams.deckRules.savedDeckCap) {
        return { accepted: false, refusal: 'full', deckId: null }; // @req REQ-TCG-09
      }
      const deckId = existing?.id ?? `deck-${Date.now().toString(36)}-${tcgState.savedDecks.length}`; // @req REQ-TCG-09
      const nextDecks = existing === undefined
        ? [...tcgState.savedDecks, { id: deckId, name: trimmed, cards: [...cards] }] // @req REQ-TCG-09
        : tcgState.savedDecks.map((deck) => (deck.id === deckId ? { ...deck, name: trimmed, cards: [...cards] } : deck)); // @req REQ-TCG-09
      const mergedTcg: TcgState = {
        ...tcgState, // @req REQ-TCG-09
        savedDecks: nextDecks, // @req REQ-TCG-09
        activeDeckId: tcgState.activeDeckId ?? deckId, // @req REQ-TCG-09 — erstes Deck wird aktiv
      };
      commit({ ...state, tcg: mergedTcg }); // @req REQ-TCG-09
      return { accepted: true, refusal: null, deckId }; // @req REQ-TCG-09
    },
    // Deck aktivieren (null = Starter-Deck); unbekannte Ids sind null Diff.
    // // @req REQ-TCG-09
    activateTcgDeck: (deckId) => {
      const tcgState = state.tcg; // @req REQ-TCG-09
      if (deckId !== null && !tcgState.savedDecks.some((deck) => deck.id === deckId)) return; // @req REQ-TCG-09
      if (tcgState.activeDeckId === deckId) return; // @req REQ-TCG-09 — null Diff
      commit({ ...state, tcg: { ...tcgState, activeDeckId: deckId } }); // @req REQ-TCG-09
    },
    // Deck loeschen: aktives Deck faellt bewusst auf den Starter zurueck.
    // // @req REQ-TCG-09
    deleteTcgDeck: (deckId) => {
      const tcgState = state.tcg; // @req REQ-TCG-09
      if (!tcgState.savedDecks.some((deck) => deck.id === deckId)) return; // @req REQ-TCG-09 — null Diff
      const mergedTcg: TcgState = {
        ...tcgState, // @req REQ-TCG-09
        savedDecks: tcgState.savedDecks.filter((deck) => deck.id !== deckId), // @req REQ-TCG-09
        activeDeckId: tcgState.activeDeckId === deckId ? null : tcgState.activeDeckId, // @req REQ-TCG-09
      };
      commit({ ...state, tcg: mergedTcg }); // @req REQ-TCG-09
    },
    // Erst-Sieg: Ledger bewacht die Belohnung (exactly-once, Reload-fest);
    // Stufe 3: TAELLICHES Boss-Kopfgeld (+25 Staub, 1x je dayKey, auch
    // Praxislaeufe). // @req REQ-TCG-13, REQ-TCG-21
    claimBossVictory: (bossId) => {
      const cfg = tcgBossConfig(bossId); // @req REQ-TCG-13
      if (cfg === null) return { accepted: false, firstWin: false }; // @req REQ-TCG-13
      const ledgerKey = `boss:${bossId}`; // @req REQ-TCG-13
      const tcgState = state.tcg; // @req REQ-TCG-13
      const firstWin = !tcgState.bossVictories.includes(ledgerKey); // @req REQ-TCG-13
      const nowMs = actionNowMs(); // @req REQ-TCG-21
      const dayKey = todayIso(nowMs); // @req REQ-TCG-21
      const bountyEligible = canClaimBounty(tcgState, dayKey); // @req REQ-TCG-21
      if (!firstWin && !bountyEligible) return { accepted: false, firstWin: false }; // @req REQ-TCG-13 — null Diff
      const reward = cfg.reward; // @req REQ-TCG-13
      const mergedTcg: TcgState = {
        ...tcgState, // @req REQ-TCG-13
        dust: tcgState.dust + (firstWin ? reward.dust : 0) + (bountyEligible ? tcgParams.bounty.dust : 0), // @req REQ-TCG-13, REQ-TCG-21
        giftPacks: {
          standard: tcgState.giftPacks.standard + (firstWin ? reward.standardPacks : 0), // @req REQ-TCG-13
          fraction: tcgState.giftPacks.fraction + (firstWin ? reward.fractionPacks : 0), // @req REQ-TCG-13
          prismatic: tcgState.giftPacks.prismatic + (firstWin ? reward.prismaticPacks : 0), // @req REQ-TCG-13
        },
        cardBacks: !firstWin || reward.cardBack === null || tcgState.cardBacks.includes(reward.cardBack)
          ? tcgState.cardBacks // @req REQ-TCG-13
          : [...tcgState.cardBacks, reward.cardBack], // @req REQ-TCG-13
        bossVictories: firstWin ? [...tcgState.bossVictories, ledgerKey] : tcgState.bossVictories, // @req REQ-TCG-13
        bountyDays: bountyEligible ? [...tcgState.bountyDays, dayKey] : tcgState.bountyDays, // @req REQ-TCG-21
      };
      commit({ ...state, tcg: mergedTcg }); // @req REQ-TCG-13
      return { accepted: true, firstWin }; // @req REQ-TCG-13
    },
    // Siegel-Sieg: Ledger `seal:<id>` exactly-once; Prismatik-Frames-Union
    // ueber die Karten des siegreichen Decks. // @req REQ-TCG-19
    claimSealVictory: (sealId, deckCards) => {
      const known = (tcgParams.seals as readonly { id: string }[]).some((seal) => seal.id === sealId); // @req REQ-TCG-19
      if (!known) return { accepted: false, firstWin: false }; // @req REQ-TCG-19
      const ledgerKey = `seal:${sealId}`; // @req REQ-TCG-19
      const tcgState = state.tcg; // @req REQ-TCG-19
      if (tcgState.sealsWon.includes(ledgerKey)) return { accepted: false, firstWin: false }; // @req REQ-TCG-19 — null Diff
      const mergedTcg: TcgState = {
        ...tcgState, // @req REQ-TCG-19
        sealsWon: [...tcgState.sealsWon, ledgerKey], // @req REQ-TCG-19
        prismFrames: unitePrismFrames(tcgState.prismFrames, deckCards), // @req REQ-TCG-19
      };
      commit({ ...state, tcg: mergedTcg }); // @req REQ-TCG-19
      return { accepted: true, firstWin: true }; // @req REQ-TCG-19
    },
    // Meilensteine: Bewertung gegen den Sammlungsstand, Claims atomar.
    // // @req REQ-TCG-20
    claimTcgMilestones: () => {
      const wave2 = isWave2Unlocked(state.tcg.bossVictories); // @req REQ-TCG-20
      const harvest = evaluateMilestones(state.tcg, uniqueOwnedCount(state.tcg, wave2), wave2); // @req REQ-TCG-20
      if (harvest.claims.length === 0) return { dust: 0, claims: 0 }; // @req REQ-TCG-20 — null Diff
      const mergedTcg: TcgState = {
        ...state.tcg, // @req REQ-TCG-20
        dust: state.tcg.dust + harvest.dust, // @req REQ-TCG-20
        cardBacks: [...state.tcg.cardBacks, ...harvest.cardBacks], // @req REQ-TCG-20
        milestoneLedger: [...state.tcg.milestoneLedger, ...harvest.claims], // @req REQ-TCG-20
      };
      // Brett-Stile leben in cardBacks-naechster Domäne: als Kosmetik-Stock
      // fuehren wir sie UEBER cardBacks (gemeinsames Freischalt-Repertoire).
      // // @req REQ-TCG-20
      commit({ ...state, tcg: mergedTcg }); // @req REQ-TCG-20
      return { dust: harvest.dust, claims: harvest.claims.length }; // @req REQ-TCG-20
    },
    // Kosmetik-Wahl: nur freigeschaltete Ids werden akzeptiert (null Diff sonst).
    // // @req REQ-TCG-20
    setTcgCosmetics: (cosmetics) => {
      const tcgState = state.tcg; // @req REQ-TCG-20
      let cardBack = tcgState.activeCardBack; // @req REQ-TCG-20
      let boardStyle = tcgState.activeBoardStyle; // @req REQ-TCG-20
      if (cosmetics.cardBack !== undefined) {
        if (cosmetics.cardBack === null) cardBack = null; // @req REQ-TCG-20
        else if (tcgState.cardBacks.includes(cosmetics.cardBack)) cardBack = cosmetics.cardBack; // @req REQ-TCG-20
        else return; // @req REQ-TCG-20 — nicht freigeschaltet
      }
      if (cosmetics.boardStyle !== undefined) {
        if (cosmetics.boardStyle === null) boardStyle = null; // @req REQ-TCG-20
        else if (cosmetics.boardStyle === 'klassisch' || tcgState.milestoneLedger.includes(`milestone:unique40`)) boardStyle = cosmetics.boardStyle; // @req REQ-TCG-20 — klassisch immer frei
        else return; // @req REQ-TCG-20
      }
      if (cardBack === tcgState.activeCardBack && boardStyle === tcgState.activeBoardStyle) return; // @req REQ-TCG-20 — null Diff
      commit({ ...state, tcg: { ...tcgState, activeCardBack: cardBack, activeBoardStyle: boardStyle } }); // @req REQ-TCG-20
    },
    // Kampf-Nonce: Journal-Idiom — gleicher Stand + gleiche Nonce => gleicher Kampf.
    // // @req REQ-TCG-10
    drawBattleNonce: () => {
      const nonce = state.tcg.battleSeq; // @req REQ-TCG-10
      commit({ ...state, tcg: { ...state.tcg, battleSeq: state.tcg.battleSeq + 1 } }); // @req REQ-TCG-10
      return nonce; // @req REQ-TCG-10
    },
    // Kompletter Neuanfang (Phase 6): Persistenz-Reset + State-Swap über den
    // gemeinsamen Post-Load-Pfad; die Baseline-Neutralisation verhindert
    // das Revival des Alt-Zustands durch haengende Autosave-Ticks.
    // // @req REQ-GJ-113
    resetVenture: () => {
      runFullReset(); // @req REQ-GJ-113 — Atomar-Schrieb + Swap + Notify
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
    foreignWriteConflict: () => foreignConflict, // @req REQ-GJ-56
    drainUiEvents: () => pendingUiEvents.splice(0, pendingUiEvents.length), // @req REQ-GJ-77
    drainStageEvents: () => pendingStageEvents.splice(0, pendingStageEvents.length), // @req REQ-GJ-103
    // Adoptions-Naehrstelle (Phase 6): valider REMOTE-Blob geht über DEN-
    // SELBEN Swap-Pfad wie resetVenture; Baseline zuerst (Folgeschrieb frie-
    // dlich), Selbst-Echo/invalide Blobs => null Diff (false).
    // // @req REQ-GJ-113
    adoptRemoteSave: (remoteRaw) => {
      if (remoteRaw === save.serializedBaseline()) return false; // @req REQ-GJ-113 — Selbst-Echo
      const parsed = parseVentureSave(remoteRaw); // @req REQ-GJ-113
      if (parsed === null) return false; // @req REQ-GJ-113 — invalide: still
      save.rebaseline(remoteRaw); // @req REQ-GJ-113 — Baseline zuerst, kein False-Positive
      adoptSwappedState(parsed, now()); // @req REQ-GJ-113 — gleicher Pfad wie B
      return true; // @req REQ-GJ-113
    },
    focusSnapshot: () => focusSnap, // @req REQ-GJ-82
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

/** EIN Bindungs-Token pro Seite (Phase 6): der storage-Adapter haengt genau einmal. // @req REQ-GJ-113 */
let sharedStorageSyncBound = false; // @req REQ-GJ-113

/**
 * Storage-Adoption (Phase 6, REQ-GJ-113): EINMALIG pro Seite haengt der
 * geteilte Store am window-storage-Stream; ein FREMD-Tab, der den v4-Key
 * neu schreibt (z. B. nach dessen resetVenture), wird hier adoptiert —
 * gleicher Swap-Pfad wie die lokale Aktion, Scheduler-Baseline aktualisie-
 * rt, KEIN ForeignConflict-False-Positive. Entfernungen (newValue null)
 * und invalide Blobs werden still ignoriert. Loose Event-Shape (Duck-Ty-
 * ping), damit Node/SSR-Umgebungen ohne DOM-Eventtypen kompiliert testen.
 * // @req REQ-GJ-113
 */
function bindSharedStorageSync(
  win: { addEventListener(type: string, handler: (event: unknown) => void): void },
): void {
  win.addEventListener('storage', (event) => { // @req REQ-GJ-113
    const payload = event as { key?: unknown; newValue?: unknown }; // @req REQ-GJ-113
    if (payload.key !== VENTURE_SAVE_KEY) return; // @req REQ-GJ-113 — fremde Keys interessieren nicht
    if (typeof payload.newValue !== 'string' || payload.newValue.length === 0) return; // @req REQ-GJ-113 — Removal/Echo
    const store = sharedStore; // @req REQ-GJ-113
    if (store === null) return; // @req REQ-GJ-113 — noch kein Store: still
    store.adoptRemoteSave(payload.newValue); // @req REQ-GJ-113 — valide => Adoption, invalide => still
  });
}

/** Browser-Singleton des Stores (lazy; genau ein Ticker/Token pro Seite). */
export function getSharedVentureStore(): VentureStore {
  if (sharedStore === null) {
    sharedStore = createVentureStore({ now: () => Date.now(), storage: resolveStorage(), attachWindow: true });
    // Storage-Adoption (Phase 6, REQ-GJ-113): EINMALIG mit typeof-window-
    // Guard binden — Browser bekommt den Live-Stream, Node/SSR bleibt lis-
    // tenlos (kein Crash, kein Polyfill-Zwang).
    // // @req REQ-GJ-113
    if (!sharedStorageSyncBound) {
      sharedStorageSyncBound = true; // @req REQ-GJ-113 — genau EIN Token
      const globe = globalThis as { window?: Parameters<typeof bindSharedStorageSync>[0] }; // @req REQ-GJ-113
      if (typeof globe.window !== 'undefined' && globe.window !== null) {
        bindSharedStorageSync(globe.window); // @req REQ-GJ-113
      }
    }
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

/**
 * Fokus-Modus `Nur 1 Ding jetzt` (Phase 4A, Staffel B): ephemerer Sit-
 * zungszustand ueber denselben Subscribe-Kanal — stabile Snapshot-Referenz
 * zwischen Mutationen, kein Save-Kontakt. // @req REQ-GJ-82
 */
export function useVentureFocus(): VentureFocusState {
  const store = getSharedVentureStore();
  return useSyncExternalStore(store.subscribe, store.focusSnapshot, store.focusSnapshot); // @req REQ-GJ-82
}
