// ventureSave — localStorage-Persistenz des v4-States (Phase 1, W2).
// NEUER Save-Key 'gamejam.venture.v4'; existierende Alt-Keys (nachtwache
// v1/v2/v3-Aeste) werden NICHT gelesen, NICHT geloescht, NICHT migriert —
// fehlender/neuer Key = createFreshVentureState(). Version-Gate: gespeicherte
// saveFormat.version !== 4 fuehrt zum frischen Start (Legacy-Reste unmöglich,
// strikte Feld-Validierung inklusive). Schreiben: JSON mit expliziter
// Feldliste (kein Silent-Drop). Debounce-Autosave ~1500 ms; Flush auf
// pagehide/visibilitychange->hidden NUR bei dirty (LEKTION P2: kein
// Blanket-Dirty, keine konditionslosen Flush-Klone). Das Listener-Token
// (EIN Registry-Vorgang pro Seite) sitzt bewusst in der Snapshot-Schicht
// (useVentureSnapshot), nicht hier. Phase-2-Erweiterung (W3/W5): Die neuen
// Felder `expedition` (Zeitstempel-, Pad- und Journal-Domain, REQ-GJ-65)
// und `nextSignalAtMs` (Signal-Planung, REQ-GJ-67) sind additive v4-Felder
// — aeltere v4-Staende ohne diese Felder laden NEUTRAL befüllt (idle-
// Expedition; nextSignalAtMs = 0 => beim Load frisch geplant); falsch
// belegte Felder verwerfen den ganzen Stand (keine Legacy-Reste).
// Phase-3-Erweiterung (E2): Die Schmiede-/Rack-/Forschungs-/Zaehler- und
// Banner-Felder (modulesOwned REQ-GJ-71, equippedModules REQ-GJ-72,
// researchCompleted/taskCellCycleCount REQ-GJ-74, chapterBonusPaid
// REQ-GJ-76, bannerDismissedKeys REQ-GJ-77) sind ebensolche ADDITIVEN
// v4-Felder — die Version BLEIBT 4, Alt-Keys und Alt-v4-Staende laden
// neutral mit Defaults weiter, nichts wird verworfen oder geloescht;
// falsch belegte NEUE Felder verwerfen ebenfalls den ganzen Stand.
// Serialize/Load-Roundtrip bleibt symmetrisch. Phase-4B-Erweiterung: Die
// Grossziel-Felder (grandGoals/activeGrandGoalId REQ-GJ-87, Chronik und
// Kisten-Domain REQ-GJ-88, sparks REQ-GJ-89, sparkParkBonusDayKey REQ-GJ-90,
// Aufgaben-Anker REQ-GJ-91/92) sind ebensolche ADDITIVEN v4-Felder — die
// Version BLEIBT 4, Alt-v4-Staende laden neutral mit Defaults.
// Phase-4A-Erweiterung (Kadenz): Die Tages-Konfigurationen samt Aufgaben-
// Plan-Feldern (dayConfigs/scheduledDate/layer REQ-GJ-79), die Bonus-Ledgers
// (bonusClaims REQ-GJ-83/84/86), die Puffer-Ladungen (bufferCharges REQ-GJ-85)
// und die Kapsel-Wochen (capsuleWeeks REQ-GJ-86) sind ebensolche ADDITIVEN
// v4-Felder — die Version BLEIBT 4, Alt-v4-Staende laden neutral mit
// Defaults; falsch belegte NEUE Felder verwerfen weiterhin den ganzen Stand.
// Phase-5A-Erweiterung (Zeitblock-Kalender): Die Aufgaben-Anker der
// Schaetz-/Planungs-/Split-/Brett-Domain (estimatedMinutes REQ-GJ-94,
// startMinute REQ-GJ-97, Split-Lineage REQ-GJ-98/99, sourceTemplateId
// REQ-GJ-96) und das eigene Brett questBoardTemplates (REQ-GJ-96) sind
// ebensolche ADDITIVEN v4-Felder — die Version BLEIBT 4, Alt-v4-Staende
// laden neutral (die neuen Felder bleiben schlicht ABSENT); falsch belegte
// verwerfen weiterhin den ganzen Stand. Der Tages-Einstieg dayEntranceDi-
// smissedISO (REQ-GJ-100) folgt exakt diesem Muster: absent/null = nie
// bestaetigt, ISO-Tag sonst, Version BLEIBT 4.
// // @req REQ-GJ-56, REQ-GJ-65, REQ-GJ-67, REQ-GJ-71, REQ-GJ-72, REQ-GJ-74, REQ-GJ-76, REQ-GJ-77, REQ-GJ-87, REQ-GJ-88, REQ-GJ-89, REQ-GJ-90, REQ-GJ-91, REQ-GJ-92, REQ-GJ-79, REQ-GJ-80, REQ-GJ-81, REQ-GJ-83, REQ-GJ-84, REQ-GJ-85, REQ-GJ-86, REQ-GJ-94, REQ-GJ-96, REQ-GJ-97, REQ-GJ-98, REQ-GJ-99, REQ-GJ-100

import { saveFormat, tcg as tcgParams } from '../config/jamParameters.ts';
import {
  createFreshTcgState,
  type TcgState,
} from '../engine/tcg/tcgTypes.ts';
import {
  createFreshVentureState,
  freshExpeditionState,
  MODULE_SLOTS_TOTAL,
  type CadenceBonusClaims,
  type ChapterEvidence,
  type ChapterGrant,
  type ChapterProgress,
  type ChecklistItem,
  type DayConfig,
  type DayMode,
  type ExpeditionsState,
  type GrandGoal,
  type GrandGoalChronicleEntry,
  type GrandGoalStage,
  type GoalCrateHold,
  type Layer,
  type MaterialId,
  type ModuleId,
  type ModuleSlot,
  type OfflineReport,
  type QuestBoardTemplate,
  type RelicId,
  type ResearchNodeState,
  type SectorId,
  type Sense,
  type SparkEntry,
  type SparkStatus,
  type StationId,
  type StationState,
  type TaskItem,
  type TaskStatus,
  type VentureState,
} from '../engine/ventureTypes.ts';
import {
  materials as materialConfigs,
  modules as moduleConfigs,
  rank as rankParams,
  relics as relicConfigs,
  researchNodes,
  sectors as sectorConfigs,
  stationLevel,
  taskCategories,
  taskWeights,
} from '../config/jamParameters.ts';

/** Der EINE v4-Save-Key. // @req REQ-GJ-56 */
export const VENTURE_SAVE_KEY = 'gamejam.venture.v4';

/** Alt-Keys des nachtwache-Baums: unberuehrt auf Platte (Dokumentation + Test). // @req REQ-GJ-56 */
export const LEGACY_SAVE_KEYS = ['gamejam.nachtwache.v1', 'gamejam.nachtwache.v1.bak'] as const;

/** Debounce-Fenster des Autosave (Infrastruktur-Konstante, kein Spielparameter). */
export const AUTOSAVE_DEBOUNCE_MS = 1500;

/** Minimaler Storage-Vertrag (localStorage-kompatibel, test-injizierbar). // @req REQ-GJ-56 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** localStorage, wenn verfuegbar; sonst harmloser In-Memory-Stub (Node/SSR). */
export function resolveStorage(): StorageLike {
  const g = globalThis as unknown as { localStorage?: StorageLike };
  if (g.localStorage) return g.localStorage;
  const mem = new Map<string, string>();
  return {
    getItem: (key) => mem.get(key) ?? null,
    setItem: (key, value) => {
      mem.set(key, value);
    },
  };
}

// --- Serialisieren: explizite Feldliste --------------------------------------

/**
 * Whitelist-Packung einer Tageskonfiguration: nur definierte optionale
 * Felder wandern ins Save (Shape-Symmetrie mit Alt-v4-Objects).
 * // @req REQ-GJ-79, REQ-GJ-81
 */
function packDayConfig(config: DayConfig): Record<string, unknown> {
  const packed: Record<string, unknown> = { mode: config.mode }; // @req REQ-GJ-79
  if (config.customLimit !== undefined) packed.customLimit = config.customLimit; // @req REQ-GJ-79
  if (config.termin !== undefined) packed.termin = config.termin; // @req REQ-GJ-81
  if (config.voller !== undefined) packed.voller = config.voller; // @req REQ-GJ-81
  return packed; // @req REQ-GJ-79
}

/**
 * Schreibt JEDES Pflichtfeld explizit aus — ein neues State-Feld, das hier
 * fehlt, faellt im Review auf, statt im Save still zu verschwinden.
 * // @req REQ-GJ-56
 */
export function serializeVentureState(state: VentureState): string {
  return JSON.stringify({
    v: state.v,
    tasks: state.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      weight: t.weight,
      status: t.status,
      checklist: t.checklist.map((c) => ({ id: c.id, label: c.label, done: c.done })),
      routine: t.routine,
      createdAtMs: t.createdAtMs,
      doneAtMs: t.doneAtMs,
      // Grossziel-/Ketten-Anker (Phase 4B, additiv — nur wenn gesetzt,
      // aeltere Staende kennen die Felder nicht). // @req REQ-GJ-87, REQ-GJ-91
      ...(t.grandGoalId !== undefined && t.grandGoalId !== null ? { grandGoalId: t.grandGoalId } : {}),
      ...(t.stageId !== undefined && t.stageId !== null ? { stageId: t.stageId } : {}),
      ...(t.chainLink !== undefined && t.chainLink !== null
        ? { chainLink: { chainId: t.chainLink.chainId, position: t.chainLink.position, resting: t.chainLink.resting } }
        : {}),
      ...(t.chainAnchor !== undefined && t.chainAnchor !== null
        ? {
            chainAnchor: {
              chainId: t.chainAnchor.chainId,
              doneCriterion: t.chainAnchor.doneCriterion,
              bonusPaid: t.chainAnchor.bonusPaid,
            },
          }
        : {}),
      // Tagesplanung (Phase 4A, additiv — nur wenn gesetzt). // @req REQ-GJ-79
      ...(t.scheduledDate !== undefined && t.scheduledDate !== null ? { scheduledDate: t.scheduledDate } : {}),
      ...(t.layer !== undefined && t.layer !== null ? { layer: t.layer } : {}),
      // Zeitblock-/Brett-Anker (Phase 5A, additiv — nur wenn gesetzt, aeltere
      // Staende kennen die Felder nicht; null bleibt ebenso weg).
      // // @req REQ-GJ-94, REQ-GJ-96, REQ-GJ-97, REQ-GJ-98
      ...(t.estimatedMinutes !== undefined && t.estimatedMinutes !== null ? { estimatedMinutes: t.estimatedMinutes } : {}),
      ...(t.startMinute !== undefined && t.startMinute !== null ? { startMinute: t.startMinute } : {}),
      ...(t.splitGroupId !== undefined && t.splitGroupId !== null ? { splitGroupId: t.splitGroupId } : {}),
      ...(t.splitIndex !== undefined && t.splitIndex !== null ? { splitIndex: t.splitIndex } : {}),
      ...(t.splitTotalParts !== undefined && t.splitTotalParts !== null ? { splitTotalParts: t.splitTotalParts } : {}),
      ...(t.splitTotalMinutes !== undefined && t.splitTotalMinutes !== null ? { splitTotalMinutes: t.splitTotalMinutes } : {}),
      ...(t.sourceTemplateId !== undefined && t.sourceTemplateId !== null ? { sourceTemplateId: t.sourceTemplateId } : {}),
    })),
    stations: {
      generator: { level: state.stations.generator.level },
      droneDock: { level: state.stations.droneDock.level },
      workbench: { level: state.stations.workbench.level },
      starProjector: { level: state.stations.starProjector.level },
    },
    resources: {
      parts: state.resources.parts,
      cells: state.resources.cells,
      stardust: state.resources.stardust,
    },
    rank: state.rank,
    xp: state.xp,
    partsAcc: state.partsAcc,
    chapters: state.chapters.map((c) => ({
      chapter: c.chapter,
      achieved: c.achieved,
      achievedAtMs: c.achievedAtMs,
    })),
    chapterEvidence: {
      expeditionsCompleted: state.chapterEvidence.expeditionsCompleted,
      cratesOpened: state.chapterEvidence.cratesOpened,
      sectorsFlown: [...state.chapterEvidence.sectorsFlown],
      modulesForged: state.chapterEvidence.modulesForged,
    },
    chapterGrants: state.chapterGrants.map((g) => ({
      chapter: g.chapter,
      parts: g.parts,
      cells: g.cells,
      stardust: g.stardust,
      materials: { ...g.materials },
      moduleSlots: g.moduleSlots,
      relic: g.relic,
      unlockSector: g.unlockSector,
      grantedAtMs: g.grantedAtMs,
      materialized: g.materialized,
    })),
    inventory: { ...state.inventory },
    modules: state.modules.map((m) => ({ index: m.index, moduleId: m.moduleId })),
    // Phase-3-Felder (E2): Schmiede-Lager, Rack, Forschungs-Abschluesse,
    // Aufgaben-Zykluszahler, gezahlte Kapitel-Boni, verworfene Banner.
    // // @req REQ-GJ-71, REQ-GJ-72, REQ-GJ-74, REQ-GJ-76, REQ-GJ-77
    modulesOwned: { ...state.modulesOwned }, // @req REQ-GJ-71
    equippedModules: [...state.equippedModules], // @req REQ-GJ-72
    researchCompleted: [...state.researchCompleted], // @req REQ-GJ-74
    taskCellCycleCount: state.taskCellCycleCount, // @req REQ-GJ-74
    chapterBonusPaid: [...state.chapterBonusPaid], // @req REQ-GJ-76
    bannerDismissedKeys: [...state.bannerDismissedKeys], // @req REQ-GJ-77
    relics: [...state.relics],
    research: Object.fromEntries(
      Object.entries(state.research).map(([id, node]) => [id, { unlocked: node.unlocked }]),
    ),
    offlineReport:
      state.offlineReport === null
        ? null
        : {
            cappedMs: state.offlineReport.cappedMs,
            partsGained: state.offlineReport.partsGained,
            productionMinutes: state.offlineReport.productionMinutes,
            isCapped: state.offlineReport.isCapped,
          },
    sensory: state.sensory,
    muted: state.muted,
    lighterDay: state.lighterDay,
    lastSeenMs: state.lastSeenMs,
    expedition: {
      status: state.expedition.status,
      sectorId: state.expedition.sectorId,
      launchedAtMs: state.expedition.launchedAtMs,
      etaMs: state.expedition.etaMs,
      crateSeq: state.expedition.crateSeq,
    },
    nextSignalAtMs: state.nextSignalAtMs,
    // Grossziel-Schicht (Phase 4B, additiv — Version BLEIBT 4): Leitsterne,
    // aktiver Slot, Funken, Chronik, Park-Bonus-DayKey, Kisten-Domain.
    // // @req REQ-GJ-87, REQ-GJ-88, REQ-GJ-89, REQ-GJ-90
    grandGoals: state.grandGoals.map((g) => ({
      id: g.id, // @req REQ-GJ-87
      title: g.title, // @req REQ-GJ-87
      stages: g.stages.map((s) => ({
        id: s.id, // @req REQ-GJ-87
        title: s.title, // @req REQ-GJ-87
        done: s.done, // @req REQ-GJ-88
        doneAtMs: s.doneAtMs, // @req REQ-GJ-88
        crateClaimed: s.crateClaimed, // @req REQ-GJ-88
        crateBooked: s.crateBooked, // @req REQ-GJ-88
      })), // @req REQ-GJ-87
      status: g.status, // @req REQ-GJ-87
      targetDateMs: g.targetDateMs, // @req REQ-GJ-87
      createdAtMs: g.createdAtMs, // @req REQ-GJ-87
      completedAtMs: g.completedAtMs, // @req REQ-GJ-88
    })),
    activeGrandGoalId: state.activeGrandGoalId, // @req REQ-GJ-87
    sparks: state.sparks.map((s) => ({
      id: s.id, // @req REQ-GJ-89
      title: s.title, // @req REQ-GJ-89
      status: s.status, // @req REQ-GJ-89
      createdAtMs: s.createdAtMs, // @req REQ-GJ-89
      chainId: s.chainId, // @req REQ-GJ-91
      chainBonusPaid: s.chainBonusPaid, // @req REQ-GJ-92
      chainCompletedAtMs: s.chainCompletedAtMs ?? null, // @req REQ-GJ-92
    })),
    grandGoalChronicle: state.grandGoalChronicle.map((c) => ({
      goalId: c.goalId, // @req REQ-GJ-88
      title: c.title, // @req REQ-GJ-88
      stageTitles: [...c.stageTitles], // @req REQ-GJ-88
      startedAtMs: c.startedAtMs, // @req REQ-GJ-88
      completedAtMs: c.completedAtMs, // @req REQ-GJ-88
    })),
    sparkParkBonusDayKey: state.sparkParkBonusDayKey, // @req REQ-GJ-90
    goalCrateOnPad:
      state.goalCrateOnPad === null
        ? null
        : {
            goalId: state.goalCrateOnPad.goalId, // @req REQ-GJ-88
            stageId: state.goalCrateOnPad.stageId, // @req REQ-GJ-88
            queuedAtMs: state.goalCrateOnPad.queuedAtMs, // @req REQ-GJ-88
          },
    goalCrates: state.goalCrates.map((h) => ({
      goalId: h.goalId, // @req REQ-GJ-88
      stageId: h.stageId, // @req REQ-GJ-88
      queuedAtMs: h.queuedAtMs, // @req REQ-GJ-88
    })),
    goalCrateSeq: state.goalCrateSeq, // @req REQ-GJ-88
    // Kadenz-Schicht (Phase 4A, additiv — Version BLEIBT 4): Tageskonfigura-
    // tionen, Bonus-Ledgers, Puffer-Ladungen, Kapsel-Wochen.
    // // @req REQ-GJ-79, REQ-GJ-83, REQ-GJ-84, REQ-GJ-85, REQ-GJ-86
    dayConfigs: Object.fromEntries(
      Object.entries(state.dayConfigs).map(([dayKey, config]) => [dayKey, packDayConfig(config)]),
    ), // @req REQ-GJ-79
    bonusClaims: {
      taktDays: [...state.bonusClaims.taktDays], // @req REQ-GJ-83
      calibratedDays: [...state.bonusClaims.calibratedDays], // @req REQ-GJ-84
      balancedDays: [...state.bonusClaims.balancedDays], // @req REQ-GJ-86
    },
    bufferCharges: state.bufferCharges, // @req REQ-GJ-85
    capsuleWeeks: [...state.capsuleWeeks], // @req REQ-GJ-86
    // Quest-Brett (Phase 5A, additiv — nur wenn gesetzt; fehlend = leeres
    // eigenes Brett, Feld bleibt abwesend fuer Roundtrip-Symmetrie).
    // // @req REQ-GJ-96
    ...(state.questBoardTemplates !== undefined && state.questBoardTemplates !== null
      ? {
          questBoardTemplates: state.questBoardTemplates.map((template) => ({
            id: template.id, // @req REQ-GJ-96
            title: template.title, // @req REQ-GJ-96
            category: template.category, // @req REQ-GJ-96
            durationMin: template.durationMin, // @req REQ-GJ-96
            repeatHint: template.repeatHint, // @req REQ-GJ-96
          })),
        }
      : {}),
    // Tages-Einstieg (Phase 5A, additiv — nur wenn gesetzt; fehlend/null =
    // nie bestaetigt, Feld bleibt abwesend fuer Roundtrip-Symmetrie).
    // // @req REQ-GJ-100
    ...(state.dayEntranceDismissedISO !== undefined && state.dayEntranceDismissedISO !== null
      ? { dayEntranceDismissedISO: state.dayEntranceDismissedISO }
      : {}),
    // Zeit-Oekonomie (Phase 5B, additiv — nur wenn gesetzt; fehlend/null =
    // kein Run, leerer Tracker, kein Bau, echte Uhr; das Feld bleibt abwe-
    // send fuer Roundtrip-Symmetrie). Version BLEIBT 4.
    // // @req REQ-GJ-103, REQ-GJ-104, REQ-GJ-105, REQ-GJ-106
    ...(state.activeRun !== undefined && state.activeRun !== null
      ? {
          activeRun: {
            taskId: state.activeRun.taskId, // @req REQ-GJ-103
            startedAtMs: state.activeRun.startedAtMs, // @req REQ-GJ-103
            plannedMinutes: state.activeRun.plannedMinutes, // @req REQ-GJ-103
          },
        }
      : {}),
    ...(state.dailyWorkedMinutesByDate !== undefined && state.dailyWorkedMinutesByDate !== null
      ? { dailyWorkedMinutesByDate: { ...state.dailyWorkedMinutesByDate } } // @req REQ-GJ-104
      : {}),
    ...(state.pendingConstruction !== undefined && state.pendingConstruction !== null
      ? {
          pendingConstruction: {
            kind: state.pendingConstruction.kind, // @req REQ-GJ-105
            refId: state.pendingConstruction.refId, // @req REQ-GJ-105
            targetLevel: state.pendingConstruction.targetLevel, // @req REQ-GJ-105
            bookedAtDayKey: state.pendingConstruction.bookedAtDayKey, // @req REQ-GJ-105
            readyAtDate: state.pendingConstruction.readyAtDate, // @req REQ-GJ-105
          },
        }
      : {}),
    ...(state.simClockIso !== undefined && state.simClockIso !== null
      ? { simClockIso: state.simClockIso } // @req REQ-GJ-106
      : {}),
    // Aether-Chronik (Stufe 1, ADDITIVER tcg-Ast): explizite Feldliste,
    // Roundtrip-symmetrisch. // @req REQ-TCG-04
    ...(state.tcg !== undefined
      ? {
          tcg: {
            marks: state.tcg.marks, // @req REQ-TCG-04
            dust: state.tcg.dust, // @req REQ-TCG-04
            owned: { ...state.tcg.owned }, // @req REQ-TCG-04
            foiled: { ...state.tcg.foiled }, // @req REQ-TCG-04
            packsOpened: state.tcg.packsOpened, // @req REQ-TCG-04
            packsSinceEpic: state.tcg.packsSinceEpic, // @req REQ-TCG-04
            packsSinceLegendary: state.tcg.packsSinceLegendary, // @req REQ-TCG-04
            packsIntoWildCycle: state.tcg.packsIntoWildCycle, // @req REQ-TCG-04
            wildcards: { epic: state.tcg.wildcards.epic, legendary: state.tcg.wildcards.legendary }, // @req REQ-TCG-04
            prismaticTokens: state.tcg.prismaticTokens, // @req REQ-TCG-04
            packSeed: state.tcg.packSeed, // @req REQ-TCG-04
            packSeq: state.tcg.packSeq, // @req REQ-TCG-04
            quarterUnitsPaidByDay: { ...state.tcg.quarterUnitsPaidByDay }, // @req REQ-TCG-04
            overflowDustUnitsByDay: { ...state.tcg.overflowDustUnitsByDay }, // @req REQ-TCG-04
            kickoffDays: [...state.tcg.kickoffDays], // @req REQ-TCG-04
            pulseDays: [...state.tcg.pulseDays], // @req REQ-TCG-04
            splitDays: [...state.tcg.splitDays], // @req REQ-TCG-04
            introPackDays: [...state.tcg.introPackDays], // @req REQ-TCG-04
            merchantSoldKeys: [...state.tcg.merchantSoldKeys], // @req REQ-TCG-04
            savedDecks: state.tcg.savedDecks.map((deck) => ({
              id: deck.id, // @req REQ-TCG-16
              name: deck.name, // @req REQ-TCG-16
              cards: [...deck.cards], // @req REQ-TCG-16
            })), // @req REQ-TCG-16
            activeDeckId: state.tcg.activeDeckId, // @req REQ-TCG-16
            bossVictories: [...state.tcg.bossVictories], // @req REQ-TCG-16
            giftPacks: {
              standard: state.tcg.giftPacks.standard, // @req REQ-TCG-16
              fraction: state.tcg.giftPacks.fraction, // @req REQ-TCG-16
              prismatic: state.tcg.giftPacks.prismatic, // @req REQ-TCG-16
            }, // @req REQ-TCG-16
            cardBacks: [...state.tcg.cardBacks], // @req REQ-TCG-16
            battleSeed: state.tcg.battleSeed, // @req REQ-TCG-16
            battleSeq: state.tcg.battleSeq, // @req REQ-TCG-16
            sealsWon: [...state.tcg.sealsWon], // @req REQ-TCG-23
            prismFrames: [...state.tcg.prismFrames], // @req REQ-TCG-23
            milestoneLedger: [...state.tcg.milestoneLedger], // @req REQ-TCG-23
            bountyDays: [...state.tcg.bountyDays], // @req REQ-TCG-23
            activeCardBack: state.tcg.activeCardBack, // @req REQ-TCG-23
            activeBoardStyle: state.tcg.activeBoardStyle, // @req REQ-TCG-23
          },
        }
      : {}),
  });
}

// --- Validieren: Version-Gate + strikte Feldpruefung ---------------------------

function isObj(u: unknown): u is Record<string, unknown> {
  return typeof u === 'object' && u !== null && !Array.isArray(u);
}
function isNum(u: unknown): u is number {
  return typeof u === 'number' && Number.isFinite(u);
}
function isInt(u: unknown, min: number, max: number): u is number {
  return isNum(u) && Number.isInteger(u) && u >= min && u <= max;
}
function isStr(u: unknown): u is string {
  return typeof u === 'string';
}
function isBool(u: unknown): u is boolean {
  return typeof u === 'boolean';
}

function validateChecklistItem(u: unknown): ChecklistItem | null {
  if (!isObj(u)) return null;
  if (!isStr(u.id) || !isStr(u.label) || !isBool(u.done)) return null;
  return { id: u.id, label: u.label, done: u.done };
}

function validateTask(u: unknown): TaskItem | null {
  if (!isObj(u)) return null;
  const checklist: ChecklistItem[] = [];
  if (!Array.isArray(u.checklist)) return null;
  for (const raw of u.checklist) {
    const item = validateChecklistItem(raw);
    if (item === null) return null;
    checklist.push(item);
  }
  if (!isStr(u.id) || !isStr(u.title)) return null;
  if (!isStr(u.category) || !(taskCategories as readonly string[]).includes(u.category)) return null;
  if (!isStr(u.weight) || !(u.weight in taskWeights)) return null;
  const status: TaskStatus = u.status as TaskStatus;
  if (status !== 'focus' && status !== 'backlog' && status !== 'done') return null;
  if (!isBool(u.routine)) return null;
  if (!isNum(u.createdAtMs)) return null;
  if (u.doneAtMs !== null && !isNum(u.doneAtMs)) return null;
  // Grossziel-/Ketten-Anker (Phase 4B, additiv): fehlen => neutral WEGLASSEN
  // (Shape-Symmetrie mit Alt-v4-Objects; Serializer lasst nulls ebenso weg).
  // Falsch belegte verwerfen den GESAMTEN Stand. // @req REQ-GJ-87, REQ-GJ-91, REQ-GJ-92
  if (u.grandGoalId !== undefined && u.grandGoalId !== null && !isStr(u.grandGoalId)) return null; // @req REQ-GJ-87
  if (u.stageId !== undefined && u.stageId !== null && !isStr(u.stageId)) return null; // @req REQ-GJ-87
  // Tagesplanung (Phase 4A, additiv): fehlen => neutral WEGLASSEN; falsch
  // belegte (kein ISO-Datum, unbekannte Ebene) verwerfen den GESAMTEN Stand.
  // // @req REQ-GJ-79
  if (u.scheduledDate !== undefined && u.scheduledDate !== null && !isIsoDayString(u.scheduledDate)) return null; // @req REQ-GJ-79
  if (u.layer !== undefined && u.layer !== null && !VALID_LAYERS.includes(u.layer as string)) return null; // @req REQ-GJ-79
  // Zeitblock-/Brett-Anker (Phase 5A, additiv): fehlen/null => neutral
  // WEGLASSEN (Shape-Symmetrie mit Alt-v4-Objects); falsch belegte Felder
  // verwerfen den GESAMTEN Stand (keine Legacy-Reste).
  // // @req REQ-GJ-94, REQ-GJ-96, REQ-GJ-97, REQ-GJ-98
  if (
    u.estimatedMinutes !== undefined && u.estimatedMinutes !== null &&
    !isInt(u.estimatedMinutes, 15, 480)
  ) return null; // @req REQ-GJ-94 — Schaetz-Feld im Konfigurations-Korridor
  if (u.startMinute !== undefined && u.startMinute !== null && !isInt(u.startMinute, 0, 1439)) return null; // @req REQ-GJ-97
  if (
    u.splitGroupId !== undefined && u.splitGroupId !== null &&
    (!isStr(u.splitGroupId) || u.splitGroupId.length === 0)
  ) return null; // @req REQ-GJ-98
  if (
    u.splitIndex !== undefined && u.splitIndex !== null &&
    !isInt(u.splitIndex, 1, Number.MAX_SAFE_INTEGER)
  ) return null; // @req REQ-GJ-98
  if (
    u.splitTotalParts !== undefined && u.splitTotalParts !== null &&
    !isInt(u.splitTotalParts, 1, Number.MAX_SAFE_INTEGER)
  ) return null; // @req REQ-GJ-98
  if (
    u.splitTotalMinutes !== undefined && u.splitTotalMinutes !== null &&
    !isInt(u.splitTotalMinutes, 1, Number.MAX_SAFE_INTEGER)
  ) return null; // @req REQ-GJ-98, REQ-GJ-99 — Summen-Anker der Gruppe
  if (
    u.sourceTemplateId !== undefined && u.sourceTemplateId !== null &&
    (!isStr(u.sourceTemplateId) || u.sourceTemplateId.length === 0)
  ) return null; // @req REQ-GJ-96
  let chainLink: TaskItem['chainLink'] = null; // @req REQ-GJ-91
  if (u.chainLink !== undefined && u.chainLink !== null) { // @req REQ-GJ-91
    if (!isObj(u.chainLink) || !isStr(u.chainLink.chainId) || !isInt(u.chainLink.position, 0, Number.MAX_SAFE_INTEGER) || !isBool(u.chainLink.resting)) {
      return null; // @req REQ-GJ-91
    }
    chainLink = {
      chainId: u.chainLink.chainId, // @req REQ-GJ-91
      position: u.chainLink.position, // @req REQ-GJ-91
      resting: u.chainLink.resting, // @req REQ-GJ-92
    };
  }
  let chainAnchor: TaskItem['chainAnchor'] = null; // @req REQ-GJ-91
  if (u.chainAnchor !== undefined && u.chainAnchor !== null) { // @req REQ-GJ-91
    if (!isObj(u.chainAnchor) || !isStr(u.chainAnchor.chainId) || !isStr(u.chainAnchor.doneCriterion) || !isBool(u.chainAnchor.bonusPaid)) {
      return null; // @req REQ-GJ-91
    }
    chainAnchor = {
      chainId: u.chainAnchor.chainId, // @req REQ-GJ-91
      doneCriterion: u.chainAnchor.doneCriterion, // @req REQ-GJ-91
      bonusPaid: u.chainAnchor.bonusPaid, // @req REQ-GJ-92
    };
  }
  const restored: TaskItem = {
    id: u.id,
    title: u.title,
    category: u.category as TaskItem['category'],
    weight: u.weight as TaskItem['weight'],
    status,
    checklist,
    routine: u.routine,
    createdAtMs: u.createdAtMs,
    doneAtMs: (u.doneAtMs as number | null) ?? null,
  };
  if (u.grandGoalId !== undefined && u.grandGoalId !== null) restored.grandGoalId = u.grandGoalId as string; // @req REQ-GJ-87
  if (u.stageId !== undefined && u.stageId !== null) restored.stageId = u.stageId as string; // @req REQ-GJ-87
  if (u.scheduledDate !== undefined && u.scheduledDate !== null) restored.scheduledDate = u.scheduledDate as string; // @req REQ-GJ-79
  if (u.layer !== undefined && u.layer !== null) restored.layer = u.layer as Layer; // @req REQ-GJ-79
  if (u.estimatedMinutes !== undefined && u.estimatedMinutes !== null) restored.estimatedMinutes = u.estimatedMinutes as number; // @req REQ-GJ-94
  if (u.startMinute !== undefined && u.startMinute !== null) restored.startMinute = u.startMinute as number; // @req REQ-GJ-97
  if (u.splitGroupId !== undefined && u.splitGroupId !== null) restored.splitGroupId = u.splitGroupId as string; // @req REQ-GJ-98
  if (u.splitIndex !== undefined && u.splitIndex !== null) restored.splitIndex = u.splitIndex as number; // @req REQ-GJ-98
  if (u.splitTotalParts !== undefined && u.splitTotalParts !== null) restored.splitTotalParts = u.splitTotalParts as number; // @req REQ-GJ-98
  if (u.splitTotalMinutes !== undefined && u.splitTotalMinutes !== null) restored.splitTotalMinutes = u.splitTotalMinutes as number; // @req REQ-GJ-98
  if (u.sourceTemplateId !== undefined && u.sourceTemplateId !== null) restored.sourceTemplateId = u.sourceTemplateId as string; // @req REQ-GJ-96
  if (chainLink !== null) restored.chainLink = chainLink; // @req REQ-GJ-91
  if (chainAnchor !== null) restored.chainAnchor = chainAnchor; // @req REQ-GJ-91
  return restored;
}

function validateStation(u: unknown): StationState | null {
  if (!isObj(u)) return null;
  if (!isInt(u.level, stationLevel.min, stationLevel.max)) return null;
  return { level: u.level };
}

function validateChapterProgress(u: unknown): ChapterProgress | null {
  if (!isObj(u)) return null;
  if (!isInt(u.chapter, 1, 5) || !isBool(u.achieved)) return null;
  if (u.achievedAtMs !== null && !isNum(u.achievedAtMs)) return null;
  return { chapter: u.chapter, achieved: u.achieved, achievedAtMs: (u.achievedAtMs as number | null) ?? null };
}

function validateChapterEvidence(u: unknown): ChapterEvidence | null {
  if (!isObj(u)) return null;
  if (!isInt(u.expeditionsCompleted, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.cratesOpened, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.modulesForged, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!Array.isArray(u.sectorsFlown)) return null;
  const sectors: SectorId[] = [];
  const validSectorIds = sectorConfigs.map((s) => s.id as string);
  for (const raw of u.sectorsFlown) {
    if (!isStr(raw) || !validSectorIds.includes(raw)) return null;
    sectors.push(raw as SectorId);
  }
  return {
    expeditionsCompleted: u.expeditionsCompleted,
    cratesOpened: u.cratesOpened,
    sectorsFlown: sectors,
    modulesForged: u.modulesForged,
  };
}

function validateChapterGrant(u: unknown): ChapterGrant | null {
  if (!isObj(u)) return null;
  if (!isInt(u.chapter, 1, 5)) return null;
  if (!isInt(u.parts, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.cells, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.stardust, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.moduleSlots, 0, Number.MAX_SAFE_INTEGER)) return null;
  const validMaterials = Object.keys(materialConfigs) as string[];
  const materials: Partial<Record<MaterialId, number>> = {};
  if (!isObj(u.materials)) return null;
  for (const [key, value] of Object.entries(u.materials)) {
    if (!validMaterials.includes(key) || !isInt(value, 0, Number.MAX_SAFE_INTEGER)) return null;
    materials[key as MaterialId] = value;
  }
  if (u.relic !== null && (!isStr(u.relic) || !(u.relic in relicConfigs))) return null;
  if (u.unlockSector !== null) {
    const validSectorIds = sectorConfigs.map((s) => s.id as string);
    if (!isStr(u.unlockSector) || !validSectorIds.includes(u.unlockSector)) return null;
  }
  if (!isNum(u.grantedAtMs) || !isBool(u.materialized)) return null;
  return {
    chapter: u.chapter,
    parts: u.parts,
    cells: u.cells,
    stardust: u.stardust,
    materials,
    moduleSlots: u.moduleSlots,
    relic: (u.relic as RelicId | null) ?? null,
    unlockSector: (u.unlockSector as SectorId | null) ?? null,
    grantedAtMs: u.grantedAtMs,
    materialized: u.materialized,
  };
}

function validateOfflineReport(u: unknown): OfflineReport | null {
  if (!isObj(u)) return null;
  if (!isInt(u.cappedMs, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.partsGained, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.productionMinutes, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isBool(u.isCapped)) return null;
  return {
    cappedMs: u.cappedMs,
    partsGained: u.partsGained,
    productionMinutes: u.productionMinutes,
    isCapped: u.isCapped,
  };
}

/** Expeditions-Feld: Status, Zeitstempel, Journal-Zaehler — strikt. // @req REQ-GJ-65 */
function validateExpeditionState(u: unknown): ExpeditionsState | null {
  if (!isObj(u)) return null;
  if (u.status !== 'idle' && u.status !== 'away' && u.status !== 'crateReady') return null;
  const validSectorIds = sectorConfigs.map((s) => s.id as string);
  if (u.sectorId !== null && (!isStr(u.sectorId) || !validSectorIds.includes(u.sectorId))) return null;
  if (u.launchedAtMs !== null && !isInt(u.launchedAtMs, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (u.etaMs !== null && !isInt(u.etaMs, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.crateSeq, 0, Number.MAX_SAFE_INTEGER)) return null;
  return {
    status: u.status,
    sectorId: (u.sectorId as SectorId | null) ?? null,
    launchedAtMs: (u.launchedAtMs as number | null) ?? null,
    etaMs: (u.etaMs as number | null) ?? null,
    crateSeq: u.crateSeq,
  };
}

/**
 * Schmiede-Lager (E2): partielle Abbildung Modul-Id -> Bestand (int >= 0);
 * fremde Schluessel oder negative/rationale Werte verwerfen den Stand.
 * // @req REQ-GJ-71
 */
function validateModulesOwned(u: unknown): Partial<Record<ModuleId, number>> | null {
  if (!isObj(u)) return null; // @req REQ-GJ-71
  const validModuleIds = Object.keys(moduleConfigs) as string[]; // @req REQ-GJ-71
  const owned: Partial<Record<ModuleId, number>> = {}; // @req REQ-GJ-71
  for (const [key, value] of Object.entries(u)) { // @req REQ-GJ-71
    if (!validModuleIds.includes(key) || !isInt(value, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-71
    owned[key as ModuleId] = value; // @req REQ-GJ-71
  }
  return owned; // @req REQ-GJ-71
}

/**
 * Ausruestungs-Rack (E2): Array aus Modul-Ids/null; die Laenge wird NEUTRAL
 * auf exakt MODULE_SLOTS_TOTAL normiert (zu kurz => null-Auffuellung, zu
 * lang => Anlauf wird abgeschnitten — kein Verlust von Slot-Daten, NREF).
 * Fremde Modul-Ids verwerfen den Stand. // @req REQ-GJ-72
 */
function validateEquippedModules(u: unknown): (ModuleId | null)[] | null {
  if (!Array.isArray(u)) return null; // @req REQ-GJ-72
  const validModuleIds = Object.keys(moduleConfigs) as string[]; // @req REQ-GJ-72
  const rack: (ModuleId | null)[] = []; // @req REQ-GJ-72
  for (const raw of u) { // @req REQ-GJ-72
    if (raw === null) { // @req REQ-GJ-72
      rack.push(null); // @req REQ-GJ-72
      continue; // @req REQ-GJ-72
    }
    if (!isStr(raw) || !validModuleIds.includes(raw)) return null; // @req REQ-GJ-72
    rack.push(raw as ModuleId); // @req REQ-GJ-72
  }
  const padded = rack.slice(0, MODULE_SLOTS_TOTAL); // @req REQ-GJ-72
  while (padded.length < MODULE_SLOTS_TOTAL) padded.push(null); // @req REQ-GJ-72
  return padded; // @req REQ-GJ-72
}

/**
 * Abgeschlossene Forschungs-Knoten (E2): nur bekannte Knoten-Ids; kanonisie-
 * rend aufsteigend + dublikatfrei (toleranter Leser, strenge Semantik).
 * // @req REQ-GJ-74
 */
function validateResearchCompleted(u: unknown): number[] | null {
  if (!Array.isArray(u)) return null; // @req REQ-GJ-74
  const validIds = new Set(researchNodes.map((node) => node.id)); // @req REQ-GJ-74
  const seen = new Set<number>(); // @req REQ-GJ-74
  for (const raw of u) { // @req REQ-GJ-74
    if (!isInt(raw, 1, Number.MAX_SAFE_INTEGER) || !validIds.has(raw)) return null; // @req REQ-GJ-74
    seen.add(raw); // @req REQ-GJ-74
  }
  return [...seen].sort((a, b) => a - b); // @req REQ-GJ-74
}

/**
 * Gezahlte Kapitel-Boni (E2): nur Kapitel-Ids 1..5; kanonisiert aufsteigend
 * + dublikatfrei (Idempotenz-Anker, doppelt gezahlt wird nie gefuehrt).
 * // @req REQ-GJ-76
 */
function validateChapterBonusPaid(u: unknown): number[] | null {
  if (!Array.isArray(u)) return null; // @req REQ-GJ-76
  const seen = new Set<number>(); // @req REQ-GJ-76
  for (const raw of u) { // @req REQ-GJ-76
    if (!isInt(raw, 1, 5)) return null; // @req REQ-GJ-76
    seen.add(raw); // @req REQ-GJ-76
  }
  return [...seen].sort((a, b) => a - b); // @req REQ-GJ-76
}

/**
 * Verworfene Banner-Keys (E2): String-Liste (rang:/kapitel:-Praefixe sind
 * Domäne der Emit-Schicht; hier gilt nur String-Disziplin).
 * // @req REQ-GJ-77
 */
function validateBannerDismissedKeys(u: unknown): string[] | null {
  if (!Array.isArray(u)) return null; // @req REQ-GJ-77
  const keys: string[] = []; // @req REQ-GJ-77
  for (const raw of u) { // @req REQ-GJ-77
    if (!isStr(raw)) return null; // @req REQ-GJ-77
    keys.push(raw); // @req REQ-GJ-77
  }
  return keys; // @req REQ-GJ-77
}

/**
 * Etappe eines Leitsterns (Phase 4B): strikte Feldpruefung; falsch belegte
 * Felder verwerfen den GESAMTEN Stand (keine Legacy-Reste).
 * // @req REQ-GJ-87, REQ-GJ-88
 */
function validateGrandGoalStage(u: unknown): GrandGoalStage | null {
  if (!isObj(u)) return null; // @req REQ-GJ-87
  if (!isStr(u.id) || !isStr(u.title)) return null; // @req REQ-GJ-87
  if (!isBool(u.done)) return null; // @req REQ-GJ-88
  if (u.doneAtMs !== null && !isNum(u.doneAtMs)) return null; // @req REQ-GJ-88
  if (!isBool(u.crateClaimed) || !isBool(u.crateBooked)) return null; // @req REQ-GJ-88
  return {
    id: u.id, // @req REQ-GJ-87
    title: u.title, // @req REQ-GJ-87
    done: u.done, // @req REQ-GJ-88
    doneAtMs: (u.doneAtMs as number | null) ?? null, // @req REQ-GJ-88
    crateClaimed: u.crateClaimed, // @req REQ-GJ-88
    crateBooked: u.crateBooked, // @req REQ-GJ-88
  };
}

/**
 * Leitstern (Phase 4B): Status-Domäne, Etappen 4..6 (Konsistenz mit
 * grandGoal.stagesMin/max — toleranter Leser wuerde kaputte Counts ohnehin
 * ablehnen), Ziel-Datum rein informativ. // @req REQ-GJ-87, REQ-GJ-88
 */
function validateGrandGoal(u: unknown): GrandGoal | null {
  if (!isObj(u)) return null; // @req REQ-GJ-87
  if (!isStr(u.id) || !isStr(u.title)) return null; // @req REQ-GJ-87
  if (u.status !== 'active' && u.status !== 'hangar' && u.status !== 'completed') return null; // @req REQ-GJ-87
  if (!Array.isArray(u.stages)) return null; // @req REQ-GJ-87
  if (u.stages.length < 1) return null; // @req REQ-GJ-87 — leere Gerueste sind keine Etappen-Liste
  const stages: GrandGoalStage[] = []; // @req REQ-GJ-87
  for (const raw of u.stages) { // @req REQ-GJ-87
    const stage = validateGrandGoalStage(raw); // @req REQ-GJ-87
    if (stage === null) return null; // @req REQ-GJ-87
    stages.push(stage); // @req REQ-GJ-87
  }
  if (u.targetDateMs !== null && !isNum(u.targetDateMs)) return null; // @req REQ-GJ-87
  if (!isNum(u.createdAtMs)) return null; // @req REQ-GJ-87
  if (u.completedAtMs !== null && !isNum(u.completedAtMs)) return null; // @req REQ-GJ-88
  return {
    id: u.id, // @req REQ-GJ-87
    title: u.title, // @req REQ-GJ-87
    stages, // @req REQ-GJ-87
    status: u.status, // @req REQ-GJ-87
    targetDateMs: (u.targetDateMs as number | null) ?? null, // @req REQ-GJ-87
    createdAtMs: u.createdAtMs, // @req REQ-GJ-87
    completedAtMs: (u.completedAtMs as number | null) ?? null, // @req REQ-GJ-88
  };
}

/**
 * Funke (Phase 4B): Status-Domäne der vier Lebensphasen, optionale Ketten-
 * Kopplung. // @req REQ-GJ-89, REQ-GJ-91, REQ-GJ-92
 */
function validateSpark(u: unknown): SparkEntry | null {
  if (!isObj(u)) return null; // @req REQ-GJ-89
  if (!isStr(u.id) || !isStr(u.title)) return null; // @req REQ-GJ-89
  const status: SparkStatus = u.status as SparkStatus; // @req REQ-GJ-89
  if (status !== 'funke' && status !== 'reifung' && status !== 'aktiv' && status !== 'verabschiedet') return null; // @req REQ-GJ-89
  if (!isNum(u.createdAtMs)) return null; // @req REQ-GJ-89
  if (u.chainId !== null && !isStr(u.chainId)) return null; // @req REQ-GJ-91
  if (!isBool(u.chainBonusPaid)) return null; // @req REQ-GJ-92
  if (u.chainCompletedAtMs !== null && u.chainCompletedAtMs !== undefined && !isNum(u.chainCompletedAtMs)) return null; // @req REQ-GJ-92
  return {
    id: u.id, // @req REQ-GJ-89
    title: u.title, // @req REQ-GJ-89
    status, // @req REQ-GJ-89
    createdAtMs: u.createdAtMs, // @req REQ-GJ-89
    chainId: (u.chainId as string | null) ?? null, // @req REQ-GJ-91
    chainBonusPaid: u.chainBonusPaid, // @req REQ-GJ-92
    chainCompletedAtMs: (u.chainCompletedAtMs as number | null | undefined) ?? null, // @req REQ-GJ-92
  };
}

/**
 * Chronik-Eintrag (Phase 4B): append-only Wahrheit, strikte Feldpruefung.
 * // @req REQ-GJ-88
 */
function validateChronicleEntry(u: unknown): GrandGoalChronicleEntry | null {
  if (!isObj(u)) return null; // @req REQ-GJ-88
  if (!isStr(u.goalId) || !isStr(u.title)) return null; // @req REQ-GJ-88
  if (!Array.isArray(u.stageTitles)) return null; // @req REQ-GJ-88
  const stageTitles: string[] = []; // @req REQ-GJ-88
  for (const raw of u.stageTitles) { // @req REQ-GJ-88
    if (!isStr(raw)) return null; // @req REQ-GJ-88
    stageTitles.push(raw); // @req REQ-GJ-88
  }
  if (!isNum(u.startedAtMs) || !isNum(u.completedAtMs)) return null; // @req REQ-GJ-88
  return {
    goalId: u.goalId, // @req REQ-GJ-88
    title: u.title, // @req REQ-GJ-88
    stageTitles, // @req REQ-GJ-88
    startedAtMs: u.startedAtMs, // @req REQ-GJ-88
    completedAtMs: u.completedAtMs, // @req REQ-GJ-88
  };
}

/**
 * Etappen-Kisten-Halt (Phase 4B): Referenz auf Leitstern + Etappe.
 * // @req REQ-GJ-88
 */
function validateGoalCrateHold(u: unknown): GoalCrateHold | null {
  if (!isObj(u)) return null; // @req REQ-GJ-88
  if (!isStr(u.goalId) || !isStr(u.stageId)) return null; // @req REQ-GJ-88
  if (!isNum(u.queuedAtMs)) return null; // @req REQ-GJ-88
  return { goalId: u.goalId, stageId: u.stageId, queuedAtMs: u.queuedAtMs }; // @req REQ-GJ-88
}

/**
 * Quest-Brett-Vorlage (Phase 5A): strikte Feldpruefung einer Angebotszeile —
 * Id/Titel/Hinweis als nicht-leere Strings, Kategorie in der Aufgaben-
 * Domäne, Dauer positiv ganzzahlig. Falsch belegte Zeilen verwerfen den
 * GESAMTEN Stand (keine Legacy-Reste).
 * // @req REQ-GJ-96
 */
function validateQuestBoardTemplate(u: unknown): QuestBoardTemplate | null {
  if (!isObj(u)) return null; // @req REQ-GJ-96
  if (
    !isStr(u.id) || u.id.length === 0 ||
    !isStr(u.title) || u.title.length === 0 ||
    !isStr(u.repeatHint) || u.repeatHint.length === 0
  ) return null; // @req REQ-GJ-96
  if (!isStr(u.category) || !(taskCategories as readonly string[]).includes(u.category)) return null; // @req REQ-GJ-96
  if (!isInt(u.durationMin, 1, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-96
  return {
    id: u.id, // @req REQ-GJ-96
    title: u.title, // @req REQ-GJ-96
    category: u.category as QuestBoardTemplate['category'], // @req REQ-GJ-96
    durationMin: u.durationMin, // @req REQ-GJ-96
    repeatHint: u.repeatHint, // @req REQ-GJ-96
  };
}

/** Striktes ISO-Kalendertag-Muster (yyyy-mm-dd). // @req REQ-GJ-79 */
const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/; // @req REQ-GJ-79

/** Wohlgeformtes ISO-Datum? // @req REQ-GJ-79 */
function isIsoDayString(u: unknown): u is string {
  return isStr(u) && ISO_DAY_PATTERN.test(u); // @req REQ-GJ-79
}

/** Run-Shake (Phase 5B): wohlgeformter aktiver Mission-Run oder null. // @req REQ-GJ-103 */
function validateActiveRun(
  u: unknown,
): { taskId: string; startedAtMs: number; plannedMinutes: number } | null {
  if (!isObj(u)) return null; // @req REQ-GJ-103
  if (!isStr(u.taskId) || u.taskId.length === 0) return null; // @req REQ-GJ-103
  if (!isInt(u.startedAtMs, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-103
  if (!isInt(u.plannedMinutes, 1, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-103
  return { taskId: u.taskId, startedAtMs: u.startedAtMs, plannedMinutes: u.plannedMinutes }; // @req REQ-GJ-103
}

/** Tracker-Shake (Phase 5B): dayKey -> nichtnegative ganzzahlige Minuten. // @req REQ-GJ-104 */
function validateWorkedLedger(u: unknown): Record<string, number> | null {
  if (!isObj(u)) return null; // @req REQ-GJ-104
  const ledger: Record<string, number> = {}; // @req REQ-GJ-104
  for (const [dayKey, value] of Object.entries(u)) { // @req REQ-GJ-104
    if (!isInt(value, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-104
    ledger[dayKey] = value; // @req REQ-GJ-104
  }
  return ledger; // @req REQ-GJ-104
}

/** Ausbau-Slot-Shake (Phase 5B): wohlgeformter Overnight-Bauposten oder null. // @req REQ-GJ-105 */
function validatePendingConstruction(
  u: unknown,
): {
  kind: 'station' | 'research'; // @req REQ-GJ-105
  refId: string; // @req REQ-GJ-105
  targetLevel: number; // @req REQ-GJ-105
  bookedAtDayKey: string; // @req REQ-GJ-105
  readyAtDate: string; // @req REQ-GJ-105
} | null {
  if (!isObj(u)) return null; // @req REQ-GJ-105
  if (u.kind !== 'station' && u.kind !== 'research') return null; // @req REQ-GJ-105
  if (!isStr(u.refId) || u.refId.length === 0) return null; // @req REQ-GJ-105
  if (!isInt(u.targetLevel, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-105
  if (!isStr(u.bookedAtDayKey) || !isIsoDayString(u.bookedAtDayKey)) return null; // @req REQ-GJ-105
  if (!isStr(u.readyAtDate) || u.readyAtDate.length === 0) return null; // @req REQ-GJ-105
  return {
    kind: u.kind, // @req REQ-GJ-105
    refId: u.refId, // @req REQ-GJ-105
    targetLevel: u.targetLevel, // @req REQ-GJ-105
    bookedAtDayKey: u.bookedAtDayKey, // @req REQ-GJ-105
    readyAtDate: u.readyAtDate, // @req REQ-GJ-105
  }; // @req REQ-GJ-105
}

/** Gueltige Tagesebenen (Domäne ventureTypes). // @req REQ-GJ-79 */
const VALID_LAYERS: readonly string[] = ['start', 'kern', 'ausklang']; // @req REQ-GJ-79

/**
 * TCG-Zweig (Stufe 1): strikte Feldpruefung; falsch belegte Felder
 * verwerfen den GESAMTEN Stand (keine Legacy-Reste). Besitz-Maps dulden
 * NUR bekannte Karten-Ids mit ganzzahligen Nichtnegativ-Counts; Ledger-
 * Arrays werden kanonisiert (dedupliziert, Reihenfolge Erst-Sichtung).
 * // @req REQ-TCG-04
 */
function validateTcgState(u: unknown): TcgState | null {
  if (!isObj(u)) return null; // @req REQ-TCG-04
  if (!isInt(u.marks, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
  if (!isInt(u.dust, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
  const validCardIds = new Set(tcgParams.cardSet.map((card) => card.id)); // @req REQ-TCG-04
  const readCountMap = (raw: unknown): Record<string, number> | null => {
    if (!isObj(raw)) return null; // @req REQ-TCG-04
    const map: Record<string, number> = {}; // @req REQ-TCG-04
    for (const [key, value] of Object.entries(raw)) {
      if (!validCardIds.has(key) || !isInt(value, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
      map[key] = value; // @req REQ-TCG-04
    }
    return map; // @req REQ-TCG-04
  };
  const owned = readCountMap(u.owned); // @req REQ-TCG-04
  if (owned === null) return null; // @req REQ-TCG-04
  const foiled = readCountMap(u.foiled); // @req REQ-TCG-04
  if (foiled === null) return null; // @req REQ-TCG-04
  if (!isInt(u.packsOpened, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
  if (!isInt(u.packsSinceEpic, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
  if (!isInt(u.packsSinceLegendary, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
  if (!isInt(u.packsIntoWildCycle, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
  if (!isObj(u.wildcards) || !isInt(u.wildcards.epic, 0, Number.MAX_SAFE_INTEGER) || !isInt(u.wildcards.legendary, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
  if (!isInt(u.prismaticTokens, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
  if (!isInt(u.packSeed, 0, 4294967295)) return null; // @req REQ-TCG-04
  if (!isInt(u.packSeq, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
  const readUnitMap = (raw: unknown): Record<string, number> | null => {
    if (!isObj(raw)) return null; // @req REQ-TCG-04
    const map: Record<string, number> = {}; // @req REQ-TCG-04
    for (const [key, value] of Object.entries(raw)) {
      if (!isIsoDayString(key) || !isInt(value, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-04
      map[key] = value; // @req REQ-TCG-04
    }
    return map; // @req REQ-TCG-04
  };
  const quarterUnitsPaidByDay = readUnitMap(u.quarterUnitsPaidByDay); // @req REQ-TCG-04
  if (quarterUnitsPaidByDay === null) return null; // @req REQ-TCG-04
  const overflowDustUnitsByDay = readUnitMap(u.overflowDustUnitsByDay); // @req REQ-TCG-04
  if (overflowDustUnitsByDay === null) return null; // @req REQ-TCG-04
  const kickoffDays = validateIsoDayList(u.kickoffDays); // @req REQ-TCG-04
  if (kickoffDays === null) return null; // @req REQ-TCG-04
  const pulseDays = validateIsoDayList(u.pulseDays); // @req REQ-TCG-04
  if (pulseDays === null) return null; // @req REQ-TCG-04
  const splitDays = validateFreeStringList(u.splitDays); // @req REQ-TCG-04
  if (splitDays === null) return null; // @req REQ-TCG-04
  const introPackDays = validateIsoDayList(u.introPackDays); // @req REQ-TCG-04
  if (introPackDays === null) return null; // @req REQ-TCG-04
  const merchantSoldKeys = validateFreeStringList(u.merchantSoldKeys); // @req REQ-TCG-04
  if (merchantSoldKeys === null) return null; // @req REQ-TCG-04
  // Stufe 2: Decks, Arena-Fortschritt, Geschenk-Packs, Kartenruecken, Kampf-RNG.
  // // @req REQ-TCG-16
  if (!Array.isArray(u.savedDecks)) return null; // @req REQ-TCG-16
  const savedDecks: { id: string; name: string; cards: string[] }[] = []; // @req REQ-TCG-16
  for (const rawDeck of u.savedDecks) {
    if (!isObj(rawDeck) || !isStr(rawDeck.id) || rawDeck.id.length === 0 || !isStr(rawDeck.name) || rawDeck.name.length === 0) return null; // @req REQ-TCG-16
    if (!Array.isArray(rawDeck.cards) || rawDeck.cards.length !== tcgParams.deckRules.size) return null; // @req REQ-TCG-16
    const cards: string[] = []; // @req REQ-TCG-16
    for (const rawCard of rawDeck.cards) {
      if (!isStr(rawCard) || !validCardIds.has(rawCard)) return null; // @req REQ-TCG-16
      cards.push(rawCard); // @req REQ-TCG-16
    }
    savedDecks.push({ id: rawDeck.id, name: rawDeck.name, cards }); // @req REQ-TCG-16
  }
  if (savedDecks.length > tcgParams.deckRules.savedDeckCap) return null; // @req REQ-TCG-16
  let activeDeckId: string | null = null; // @req REQ-TCG-16
  if (u.activeDeckId !== undefined && u.activeDeckId !== null) {
    if (!isStr(u.activeDeckId) || !savedDecks.some((deck) => deck.id === u.activeDeckId)) return null; // @req REQ-TCG-16
    activeDeckId = u.activeDeckId; // @req REQ-TCG-16
  }
  const bossVictories = validateFreeStringList(u.bossVictories); // @req REQ-TCG-16
  if (bossVictories === null) return null; // @req REQ-TCG-16
  if (!isObj(u.giftPacks) || !isInt(u.giftPacks.standard, 0, Number.MAX_SAFE_INTEGER) || !isInt(u.giftPacks.fraction, 0, Number.MAX_SAFE_INTEGER) || !isInt(u.giftPacks.prismatic, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-16
  const cardBacks = validateFreeStringList(u.cardBacks); // @req REQ-TCG-16
  if (cardBacks === null) return null; // @req REQ-TCG-16
  if (!isInt(u.battleSeed, 0, 4294967295)) return null; // @req REQ-TCG-16
  if (!isInt(u.battleSeq, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-TCG-16
  // Stufe 3: Siegel, Prismatik-Rahmen, Meilensteine, Kopfgeld, Kosmetik-Wahl.
  // // @req REQ-TCG-23
  const sealsWon = validateFreeStringList(u.sealsWon); // @req REQ-TCG-23 — Ledger-Keys `seal:<id>` (String-Disziplin wie bossVictories)
  if (sealsWon === null) return null; // @req REQ-TCG-23
  const prismFrames = validateFreeStringList(u.prismFrames); // @req REQ-TCG-23
  if (prismFrames === null) return null; // @req REQ-TCG-23
  for (const frame of prismFrames) {
    if (!validCardIds.has(frame)) return null; // @req REQ-TCG-23
  }
  const milestoneLedger = validateFreeStringList(u.milestoneLedger); // @req REQ-TCG-23
  if (milestoneLedger === null) return null; // @req REQ-TCG-23
  const bountyDays = validateIsoDayList(u.bountyDays); // @req REQ-TCG-23
  if (bountyDays === null) return null; // @req REQ-TCG-23
  let activeCardBack: string | null = null; // @req REQ-TCG-23
  if (u.activeCardBack !== undefined && u.activeCardBack !== null) {
    if (!isStr(u.activeCardBack) || !(u.activeCardBack in tcgParams.cosmetics.cardBacks)) return null; // @req REQ-TCG-23
    activeCardBack = u.activeCardBack; // @req REQ-TCG-23
  }
  let activeBoardStyle: string | null = null; // @req REQ-TCG-23
  if (u.activeBoardStyle !== undefined && u.activeBoardStyle !== null) {
    if (!isStr(u.activeBoardStyle) || !(u.activeBoardStyle in tcgParams.cosmetics.boardStyles)) return null; // @req REQ-TCG-23
    activeBoardStyle = u.activeBoardStyle; // @req REQ-TCG-23
  }
  return {
    marks: u.marks, // @req REQ-TCG-04
    dust: u.dust, // @req REQ-TCG-04
    owned, // @req REQ-TCG-04
    foiled, // @req REQ-TCG-04
    packsOpened: u.packsOpened, // @req REQ-TCG-04
    packsSinceEpic: u.packsSinceEpic, // @req REQ-TCG-04
    packsSinceLegendary: u.packsSinceLegendary, // @req REQ-TCG-04
    packsIntoWildCycle: u.packsIntoWildCycle, // @req REQ-TCG-04
    wildcards: { epic: u.wildcards.epic, legendary: u.wildcards.legendary }, // @req REQ-TCG-04
    prismaticTokens: u.prismaticTokens, // @req REQ-TCG-04
    packSeed: u.packSeed, // @req REQ-TCG-04
    packSeq: u.packSeq, // @req REQ-TCG-04
    quarterUnitsPaidByDay, // @req REQ-TCG-04
    overflowDustUnitsByDay, // @req REQ-TCG-04
    kickoffDays, // @req REQ-TCG-04
    pulseDays, // @req REQ-TCG-04
    splitDays, // @req REQ-TCG-04
    introPackDays, // @req REQ-TCG-04
    merchantSoldKeys, // @req REQ-TCG-04
    savedDecks, // @req REQ-TCG-16
    activeDeckId, // @req REQ-TCG-16
    bossVictories, // @req REQ-TCG-16
    giftPacks: { standard: u.giftPacks.standard, fraction: u.giftPacks.fraction, prismatic: u.giftPacks.prismatic }, // @req REQ-TCG-16
    cardBacks, // @req REQ-TCG-16
    battleSeed: u.battleSeed, // @req REQ-TCG-16
    battleSeq: u.battleSeq, // @req REQ-TCG-16
    sealsWon, // @req REQ-TCG-23
    prismFrames, // @req REQ-TCG-23
    milestoneLedger, // @req REQ-TCG-23
    bountyDays, // @req REQ-TCG-23
    activeCardBack, // @req REQ-TCG-23
    activeBoardStyle, // @req REQ-TCG-23
  }; // @req REQ-TCG-04
}

/** Gueltige Tagesmodi (Domäne ventureTypes). // @req REQ-GJ-79 */
const VALID_DAY_MODES: readonly string[] = ['normal', 'leicht', 'ruhe', 'eigen']; // @req REQ-GJ-79

/**
 * Tageskonfiguration (Phase 4A): Mode-Pflicht, optionale Eigen-Grenze
 * (strukturell ganzzahlig >= 0; die SEMANTISCHE Clampanwendung passiert
 * beim Lesen via dayLoad.customClampMin/Max) und optionale Blocker-Flags.
 * // @req REQ-GJ-79, REQ-GJ-81
 */
function validateDayConfig(u: unknown): DayConfig | null {
  if (!isObj(u)) return null; // @req REQ-GJ-79
  if (!isStr(u.mode) || !VALID_DAY_MODES.includes(u.mode)) return null; // @req REQ-GJ-79
  const config: DayConfig = { mode: u.mode as DayMode }; // @req REQ-GJ-79
  if (u.customLimit !== undefined) { // @req REQ-GJ-79
    if (!isInt(u.customLimit, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-79
    config.customLimit = u.customLimit; // @req REQ-GJ-79
  }
  if (u.termin !== undefined) { // @req REQ-GJ-81
    if (!isBool(u.termin)) return null; // @req REQ-GJ-81
    config.termin = u.termin; // @req REQ-GJ-81
  }
  if (u.voller !== undefined) { // @req REQ-GJ-81
    if (!isBool(u.voller)) return null; // @req REQ-GJ-81
    config.voller = u.voller; // @req REQ-GJ-81
  }
  return config; // @req REQ-GJ-79
}

/**
 * Tageskonfigurations-Map (Phase 4A): Schluessel muessen ISO-Tage sein,
 * Werte volle Tageskonfigurationen — jedes Defizit verwirft den Stand.
 * // @req REQ-GJ-79
 */
function validateDayConfigs(u: unknown): Record<string, DayConfig> | null {
  if (!isObj(u)) return null; // @req REQ-GJ-79
  const map: Record<string, DayConfig> = {}; // @req REQ-GJ-79
  for (const [dayKey, raw] of Object.entries(u)) { // @req REQ-GJ-79
    if (!isIsoDayString(dayKey)) return null; // @req REQ-GJ-79
    const config = validateDayConfig(raw); // @req REQ-GJ-79
    if (config === null) return null; // @req REQ-GJ-79
    map[dayKey] = config; // @req REQ-GJ-79
  }
  return map; // @req REQ-GJ-79
}

/**
 * ISO-Tagesliste (Phase 4A): dedupliziert in Erst-Sichtungs-Reihenfolge
 * (toleranter Leser, strenge Semantik — Dublikate zaehlen eh nie doppelt).
 * // @req REQ-GJ-83, REQ-GJ-84, REQ-GJ-86
 */
function validateIsoDayList(u: unknown): string[] | null {
  if (!Array.isArray(u)) return null; // @req REQ-GJ-83
  const seen = new Set<string>(); // @req REQ-GJ-83
  for (const raw of u) { // @req REQ-GJ-83
    if (!isIsoDayString(raw)) return null; // @req REQ-GJ-83
    seen.add(raw); // @req REQ-GJ-83
  }
  return [...seen]; // @req REQ-GJ-83
}

/**
 * Freie String-Liste (Phase 4A, z. B. Kapsel-Wochenkeys): String-Disziplin
 * genuegt — das Format "JJJJ-KWww" ist Domäne der Kadenz-Schicht.
 * // @req REQ-GJ-86
 */
function validateFreeStringList(u: unknown): string[] | null {
  if (!Array.isArray(u)) return null; // @req REQ-GJ-86
  const seen = new Set<string>(); // @req REQ-GJ-86
  for (const raw of u) { // @req REQ-GJ-86
    if (!isStr(raw)) return null; // @req REQ-GJ-86
    seen.add(raw); // @req REQ-GJ-86
  }
  return [...seen]; // @req REQ-GJ-86
}

/**
 * Bonus-Ledgers (Phase 4A): drei ISO-Tageslisten (Takt, Kalibrierung,
 * ausgewogene Tage) — falsch belegte verwerfen den GESAMTEN Stand.
 * // @req REQ-GJ-83, REQ-GJ-84, REQ-GJ-86
 */
function validateBonusClaims(u: unknown): CadenceBonusClaims | null {
  if (!isObj(u)) return null; // @req REQ-GJ-83
  const taktDays = validateIsoDayList(u.taktDays); // @req REQ-GJ-83
  if (taktDays === null) return null; // @req REQ-GJ-83
  const calibratedDays = validateIsoDayList(u.calibratedDays); // @req REQ-GJ-84
  if (calibratedDays === null) return null; // @req REQ-GJ-84
  const balancedDays = validateIsoDayList(u.balancedDays); // @req REQ-GJ-86
  if (balancedDays === null) return null; // @req REQ-GJ-86
  return { taktDays, calibratedDays, balancedDays }; // @req REQ-GJ-83
}

/**
 * Strikte Validierung eines v4-Kandidaten: Version-Gate zuerst (nur exakt
 * saveFormat.version), dann Feld-fuer-Feld — jedes Defizit fuehrt zum
 * frischen Start, damit keine Legacy-Reste einsickern. // @req REQ-GJ-56
 */
export function validateVentureState(u: unknown): VentureState | null {
  if (!isObj(u)) return null;
  if (u.v !== saveFormat.version) return null;

  if (!Array.isArray(u.tasks)) return null;
  const tasks: TaskItem[] = [];
  for (const raw of u.tasks) {
    const task = validateTask(raw);
    if (task === null) return null;
    tasks.push(task);
  }

  if (!isObj(u.stations)) return null;
  const stationEntries = (Object.keys(u.stations) as unknown as StationId[]);
  if (stationEntries.length !== 4) return null;
  const stations = {} as Record<StationId, StationState>;
  for (const id of ['generator', 'droneDock', 'workbench', 'starProjector'] as const) {
    const station = validateStation(u.stations[id]);
    if (station === null) return null;
    stations[id] = station;
  }

  if (!isObj(u.resources)) return null;
  if (!isInt(u.resources.parts, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.resources.cells, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.resources.stardust, 0, Number.MAX_SAFE_INTEGER)) return null;

  if (!isInt(u.rank, rankParams.min, rankParams.max)) return null;
  if (!isInt(u.xp, 0, Number.MAX_SAFE_INTEGER)) return null;
  if (!isInt(u.partsAcc, 0, 59)) return null;

  if (!Array.isArray(u.chapters) || u.chapters.length !== 5) return null;
  const chapters: ChapterProgress[] = [];
  for (let i = 0; i < 5; i += 1) {
    const progress = validateChapterProgress(u.chapters[i]);
    if (progress === null || progress.chapter !== i + 1) return null;
    chapters.push(progress);
  }

  const evidence = validateChapterEvidence(u.chapterEvidence);
  if (evidence === null) return null;

  if (!Array.isArray(u.chapterGrants)) return null;
  const chapterGrants: ChapterGrant[] = [];
  for (const raw of u.chapterGrants) {
    const grant = validateChapterGrant(raw);
    if (grant === null) return null;
    chapterGrants.push(grant);
  }

  if (!isObj(u.inventory)) return null;
  const inventory = {} as Record<MaterialId, number>;
  for (const id of Object.keys(materialConfigs) as MaterialId[]) {
    if (!isInt(u.inventory[id], 0, Number.MAX_SAFE_INTEGER)) return null;
    inventory[id] = u.inventory[id];
  }

  if (!Array.isArray(u.modules)) return null;
  const modules: ModuleSlot[] = [];
  const validModuleIds = Object.keys(moduleConfigs) as string[];
  for (const raw of u.modules) {
    if (!isObj(raw)) return null;
    if (!isInt(raw.index, 0, Number.MAX_SAFE_INTEGER)) return null;
    if (raw.moduleId !== null && (!isStr(raw.moduleId) || !validModuleIds.includes(raw.moduleId))) return null;
    modules.push({ index: raw.index, moduleId: raw.moduleId as ModuleId | null });
  }

  if (!Array.isArray(u.relics)) return null;
  const relics: RelicId[] = [];
  for (const raw of u.relics) {
    if (!isStr(raw) || !(raw in relicConfigs)) return null;
    relics.push(raw as RelicId);
  }

  if (!isObj(u.research)) return null;
  const research: Record<number, ResearchNodeState> = {};
  for (const node of researchNodes) {
    const entry = u.research[String(node.id)];
    if (!isObj(entry) || !isBool(entry.unlocked)) return null;
    research[node.id] = { unlocked: entry.unlocked };
  }
  if (Object.keys(u.research).length !== researchNodes.length) return null;

  const offlineReport = u.offlineReport === null ? null : validateOfflineReport(u.offlineReport);
  if (u.offlineReport !== null && offlineReport === null) return null;

  const sensory = u.sensory as Sense;
  if (sensory !== 'calm' && sensory !== 'balanced' && sensory !== 'vivid') return null;
  if (!isBool(u.muted) || !isBool(u.lighterDay)) return null;
  if (!isNum(u.lastSeenMs)) return null;

  // Phase-2-Felder (W3/W5): aeltere v4-Staende laden neutral befüllt —
  // FEHLENDE Felder => idle-Expedition + nextSignalAtMs = 0 (beim Load frisch
  // geplant); falsch belegte Felder verwerfen den ganzen Stand.
  let expedition: ExpeditionsState;
  if (u.expedition === undefined) {
    expedition = freshExpeditionState(); // @req REQ-GJ-65
  } else {
    const validatedExpedition = validateExpeditionState(u.expedition);
    if (validatedExpedition === null) return null; // @req REQ-GJ-65
    expedition = validatedExpedition;
  }
  let nextSignalAtMs: number;
  if (u.nextSignalAtMs === undefined) {
    nextSignalAtMs = 0; // @req REQ-GJ-67 — 0 => beim Load frisch geplant
  } else {
    if (!isInt(u.nextSignalAtMs, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-67
    nextSignalAtMs = u.nextSignalAtMs;
  }

  // Phase-3-Felder (E2): aeltere v4-Staende laden NEUTRAL mit Defaults
  // (leeres Lager, entroostetes Rack, keine Forschung, Zaehler 0, keine
  // gezahlten Boni, keine verworfenen Banner) — Version bleibt 4, nichts
  // wird verworfen. FALSCH belegte Felder verwerfen dagegen den ganzen
  // Stand (keine Legacy-Reste, analog Expedition/Signal).
  // // @req REQ-GJ-71, REQ-GJ-72, REQ-GJ-74, REQ-GJ-76, REQ-GJ-77
  let modulesOwned: Partial<Record<ModuleId, number>>;
  if (u.modulesOwned === undefined) {
    modulesOwned = {}; // @req REQ-GJ-71
  } else {
    const validatedOwned = validateModulesOwned(u.modulesOwned); // @req REQ-GJ-71
    if (validatedOwned === null) return null; // @req REQ-GJ-71
    modulesOwned = validatedOwned; // @req REQ-GJ-71
  }
  let equippedModules: (ModuleId | null)[];
  if (u.equippedModules === undefined) {
    equippedModules = Array.from({ length: MODULE_SLOTS_TOTAL }, (): ModuleId | null => null); // @req REQ-GJ-72
  } else {
    const validatedRack = validateEquippedModules(u.equippedModules); // @req REQ-GJ-72
    if (validatedRack === null) return null; // @req REQ-GJ-72
    equippedModules = validatedRack; // @req REQ-GJ-72
  }
  let researchCompleted: number[];
  if (u.researchCompleted === undefined) {
    researchCompleted = []; // @req REQ-GJ-74
  } else {
    const validatedCompleted = validateResearchCompleted(u.researchCompleted); // @req REQ-GJ-74
    if (validatedCompleted === null) return null; // @req REQ-GJ-74
    researchCompleted = validatedCompleted; // @req REQ-GJ-74
  }
  let taskCellCycleCount: number;
  if (u.taskCellCycleCount === undefined) {
    taskCellCycleCount = 0; // @req REQ-GJ-74
  } else {
    if (!isInt(u.taskCellCycleCount, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-74
    taskCellCycleCount = u.taskCellCycleCount; // @req REQ-GJ-74
  }
  let chapterBonusPaid: number[];
  if (u.chapterBonusPaid === undefined) {
    chapterBonusPaid = []; // @req REQ-GJ-76
  } else {
    const validatedPaid = validateChapterBonusPaid(u.chapterBonusPaid); // @req REQ-GJ-76
    if (validatedPaid === null) return null; // @req REQ-GJ-76
    chapterBonusPaid = validatedPaid; // @req REQ-GJ-76
  }
  let bannerDismissedKeys: string[];
  if (u.bannerDismissedKeys === undefined) {
    bannerDismissedKeys = []; // @req REQ-GJ-77
  } else {
    const validatedKeys = validateBannerDismissedKeys(u.bannerDismissedKeys); // @req REQ-GJ-77
    if (validatedKeys === null) return null; // @req REQ-GJ-77
    bannerDismissedKeys = validatedKeys; // @req REQ-GJ-77
  }

  // Grossziel-Schicht (Phase 4B): aeltere v4-Staende laden NEUTRAL mit
  // Defaults (keine Leitsterne, keine Funken, leere Chronik, kein Park-
  // Bonus-Anker, leere Kisten-Domain) — Version BLEIBT 4, nichts verwor-
  // fen. FALSCH belegte Felder verwerfen den ganzen Stand (keine Legacy-
  // reste). // @req REQ-GJ-87, REQ-GJ-88, REQ-GJ-89, REQ-GJ-90
  let grandGoals: GrandGoal[];
  if (u.grandGoals === undefined) {
    grandGoals = []; // @req REQ-GJ-87
  } else {
    if (!Array.isArray(u.grandGoals)) return null; // @req REQ-GJ-87
    grandGoals = []; // @req REQ-GJ-87
    for (const raw of u.grandGoals) { // @req REQ-GJ-87
      const goal = validateGrandGoal(raw); // @req REQ-GJ-87
      if (goal === null) return null; // @req REQ-GJ-87
      grandGoals.push(goal); // @req REQ-GJ-87
    }
  }
  let activeGrandGoalId: string | null;
  if (u.activeGrandGoalId === undefined) {
    activeGrandGoalId = null; // @req REQ-GJ-87
  } else {
    if (u.activeGrandGoalId !== null && !isStr(u.activeGrandGoalId)) return null; // @req REQ-GJ-87
    activeGrandGoalId = (u.activeGrandGoalId as string | null) ?? null; // @req REQ-GJ-87
  }
  let sparks: SparkEntry[];
  if (u.sparks === undefined) {
    sparks = []; // @req REQ-GJ-89
  } else {
    if (!Array.isArray(u.sparks)) return null; // @req REQ-GJ-89
    sparks = []; // @req REQ-GJ-89
    for (const raw of u.sparks) { // @req REQ-GJ-89
      const spark = validateSpark(raw); // @req REQ-GJ-89
      if (spark === null) return null; // @req REQ-GJ-89
      sparks.push(spark); // @req REQ-GJ-89
    }
  }
  let grandGoalChronicle: GrandGoalChronicleEntry[];
  if (u.grandGoalChronicle === undefined) {
    grandGoalChronicle = []; // @req REQ-GJ-88
  } else {
    if (!Array.isArray(u.grandGoalChronicle)) return null; // @req REQ-GJ-88
    grandGoalChronicle = []; // @req REQ-GJ-88
    for (const raw of u.grandGoalChronicle) { // @req REQ-GJ-88
      const entry = validateChronicleEntry(raw); // @req REQ-GJ-88
      if (entry === null) return null; // @req REQ-GJ-88
      grandGoalChronicle.push(entry); // @req REQ-GJ-88
    }
  }
  let sparkParkBonusDayKey: string | null;
  if (u.sparkParkBonusDayKey === undefined) {
    sparkParkBonusDayKey = null; // @req REQ-GJ-90
  } else {
    if (u.sparkParkBonusDayKey !== null && !isStr(u.sparkParkBonusDayKey)) return null; // @req REQ-GJ-90
    sparkParkBonusDayKey = (u.sparkParkBonusDayKey as string | null) ?? null; // @req REQ-GJ-90
  }
  let goalCrateOnPad: GoalCrateHold | null;
  if (u.goalCrateOnPad === undefined) {
    goalCrateOnPad = null; // @req REQ-GJ-88
  } else {
    if (u.goalCrateOnPad === null) {
      goalCrateOnPad = null; // @req REQ-GJ-88
    } else {
      goalCrateOnPad = validateGoalCrateHold(u.goalCrateOnPad); // @req REQ-GJ-88
      if (goalCrateOnPad === null) return null; // @req REQ-GJ-88
    }
  }
  let goalCrates: GoalCrateHold[];
  if (u.goalCrates === undefined) {
    goalCrates = []; // @req REQ-GJ-88
  } else {
    if (!Array.isArray(u.goalCrates)) return null; // @req REQ-GJ-88
    goalCrates = []; // @req REQ-GJ-88
    for (const raw of u.goalCrates) { // @req REQ-GJ-88
      const hold = validateGoalCrateHold(raw); // @req REQ-GJ-88
      if (hold === null) return null; // @req REQ-GJ-88
      goalCrates.push(hold); // @req REQ-GJ-88
    }
  }
  let goalCrateSeq: number;
  if (u.goalCrateSeq === undefined) {
    goalCrateSeq = 0; // @req REQ-GJ-88
  } else {
    if (!isInt(u.goalCrateSeq, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-88
    goalCrateSeq = u.goalCrateSeq; // @req REQ-GJ-88
  }

  // Kadenz-Schicht (Phase 4A): aeltere v4-Staende laden NEUTRAL mit Defaults
  // (keine Tageskonfigurationen, leere Ledgers, keine Puffer-Ladungen, keine
  // Kapsel-Wochen) — Version BLEIBT 4, nichts verworfen. FALSCH belegte Fel-
  // der verwerfen den ganzen Stand (keine Legacy-Reste).
  // // @req REQ-GJ-79, REQ-GJ-83, REQ-GJ-84, REQ-GJ-85, REQ-GJ-86
  let dayConfigs: Record<string, DayConfig>;
  if (u.dayConfigs === undefined) {
    dayConfigs = {}; // @req REQ-GJ-79
  } else {
    const validatedDayConfigs = validateDayConfigs(u.dayConfigs); // @req REQ-GJ-79
    if (validatedDayConfigs === null) return null; // @req REQ-GJ-79
    dayConfigs = validatedDayConfigs; // @req REQ-GJ-79
  }
  let bonusClaims: CadenceBonusClaims;
  if (u.bonusClaims === undefined) {
    bonusClaims = { taktDays: [], calibratedDays: [], balancedDays: [] }; // @req REQ-GJ-83, REQ-GJ-84, REQ-GJ-86
  } else {
    const validatedClaims = validateBonusClaims(u.bonusClaims); // @req REQ-GJ-83
    if (validatedClaims === null) return null; // @req REQ-GJ-83
    bonusClaims = validatedClaims; // @req REQ-GJ-83
  }
  let bufferCharges: number;
  if (u.bufferCharges === undefined) {
    bufferCharges = 0; // @req REQ-GJ-85
  } else {
    if (!isInt(u.bufferCharges, 0, Number.MAX_SAFE_INTEGER)) return null; // @req REQ-GJ-85
    bufferCharges = u.bufferCharges; // @req REQ-GJ-85
  }
  let capsuleWeeks: string[];
  if (u.capsuleWeeks === undefined) {
    capsuleWeeks = []; // @req REQ-GJ-86
  } else {
    const validatedWeeks = validateFreeStringList(u.capsuleWeeks); // @req REQ-GJ-86
    if (validatedWeeks === null) return null; // @req REQ-GJ-86
    capsuleWeeks = validatedWeeks; // @req REQ-GJ-86
  }

  // Quest-Brett (Phase 5A): aeltere v4-Staende laden NEUTRAL — das Feld
  // bleibt schlicht ABSENT (fehlend = leeres eigenes Brett, identisch zum
  // Frischzustand; Roundtrip-Symmetrie). FALSCH belegte Felder verwerfen
  // den ganzen Stand. Version BLEIBT 4. // @req REQ-GJ-96
  let questBoardTemplates: QuestBoardTemplate[] | undefined;
  if (u.questBoardTemplates === undefined || u.questBoardTemplates === null) {
    questBoardTemplates = undefined; // @req REQ-GJ-96 — neutral ABSENT
  } else {
    if (!Array.isArray(u.questBoardTemplates)) return null; // @req REQ-GJ-96
    questBoardTemplates = []; // @req REQ-GJ-96
    for (const raw of u.questBoardTemplates) { // @req REQ-GJ-96
      const template = validateQuestBoardTemplate(raw); // @req REQ-GJ-96
      if (template === null) return null; // @req REQ-GJ-96
      questBoardTemplates.push(template); // @req REQ-GJ-96
    }
  }

  // Tages-Einstieg (Phase 5A): aeltere v4-Staende laden NEUTRAL — das Feld
  // bleibt schlicht ABSENT (fehlend/null = nie bestaetigt, identisch zum
  // Frischzustand; Roundtrip-Symmetrie). Falsch belegte Felder (kein wohl-
  // geformter ISO-Tag) verwerfen den ganzen Stand. Version BLEIBT 4.
  // // @req REQ-GJ-100
  let dayEntranceDismissedISO: string | undefined;
  if (u.dayEntranceDismissedISO === undefined || u.dayEntranceDismissedISO === null) {
    dayEntranceDismissedISO = undefined; // @req REQ-GJ-100 — neutral ABSENT
  } else {
    if (!isIsoDayString(u.dayEntranceDismissedISO)) return null; // @req REQ-GJ-100
    dayEntranceDismissedISO = u.dayEntranceDismissedISO; // @req REQ-GJ-100
  }

  // Zeit-Oekonomie (Phase 5B): aeltere v4-Staende laden NEUTRAL — kein Run,
  // leerer Tracker, kein Bau, echte Uhr (Felder bleiben ABSENT; Roundtrip-
  // Symmetrie). FALSCH belegte Felder verwerfen den ganzen Stand. Version
  // BLEIBT 4. // @req REQ-GJ-103, REQ-GJ-104, REQ-GJ-105, REQ-GJ-106
  let activeRun: VentureState['activeRun'];
  if (u.activeRun === undefined || u.activeRun === null) {
    activeRun = undefined; // @req REQ-GJ-103 — neutral ABSENT
  } else {
    const validatedRun = validateActiveRun(u.activeRun); // @req REQ-GJ-103
    if (validatedRun === null) return null; // @req REQ-GJ-103
    activeRun = validatedRun; // @req REQ-GJ-103
  }
  let dailyWorkedMinutesByDate: Record<string, number> | undefined;
  if (u.dailyWorkedMinutesByDate === undefined || u.dailyWorkedMinutesByDate === null) {
    dailyWorkedMinutesByDate = undefined; // @req REQ-GJ-104 — neutral ABSENT
  } else {
    const validatedLedger = validateWorkedLedger(u.dailyWorkedMinutesByDate); // @req REQ-GJ-104
    if (validatedLedger === null) return null; // @req REQ-GJ-104
    dailyWorkedMinutesByDate = validatedLedger; // @req REQ-GJ-104
  }
  let pendingConstruction: VentureState['pendingConstruction'];
  if (u.pendingConstruction === undefined || u.pendingConstruction === null) {
    pendingConstruction = undefined; // @req REQ-GJ-105 — neutral ABSENT
  } else {
    const validatedBuild = validatePendingConstruction(u.pendingConstruction); // @req REQ-GJ-105
    if (validatedBuild === null) return null; // @req REQ-GJ-105
    pendingConstruction = validatedBuild; // @req REQ-GJ-105
  }
  let simClockIso: string | undefined;
  if (u.simClockIso === undefined || u.simClockIso === null) {
    simClockIso = undefined; // @req REQ-GJ-106 — neutral ABSENT (echte Uhr)
  } else {
    if (!isStr(u.simClockIso)) return null; // @req REQ-GJ-106
    const trimmed = u.simClockIso.trim(); // @req REQ-GJ-106
    if (trimmed === '' || Number.isNaN(Date.parse(trimmed))) return null; // @req REQ-GJ-106
    simClockIso = trimmed; // @req REQ-GJ-106
  }

  // Aether-Chronik (Stufe 1): aeltere v4-Staende laden NEUTRAL mit einem
  // frischen TCG-Ast (Starter-Deck, alle Zaehler 0); falsch belegte
  // tcg-Felder verwerfen den GESAMTEN Stand (keine Legacy-Reste).
  // // @req REQ-TCG-04
  let tcgBranch: TcgState;
  if (u.tcg === undefined) {
    tcgBranch = createFreshTcgState(0, tcgParams.starterDeck); // @req REQ-TCG-04 — neutraler Leer-Saat
  } else {
    const validatedTcg = validateTcgState(u.tcg); // @req REQ-TCG-04
    if (validatedTcg === null) return null; // @req REQ-TCG-04
    tcgBranch = validatedTcg; // @req REQ-TCG-04
  }
  // Stufe-2-Felder neutral nachfuellen (Alt-v4-Staende ohne die Felder):
  // leere Decks (Starter aktiv), keine Siege, keine Gifts, keine Ruecken.
  // // @req REQ-TCG-16
  if (tcgBranch.savedDecks === undefined) {
    tcgBranch = {
      ...tcgBranch, // @req REQ-TCG-16
      savedDecks: [], // @req REQ-TCG-16
      activeDeckId: null, // @req REQ-TCG-16
      bossVictories: [], // @req REQ-TCG-16
      giftPacks: { standard: 0, fraction: 0, prismatic: 0 }, // @req REQ-TCG-16
      cardBacks: [], // @req REQ-TCG-16
      battleSeed: 0, // @req REQ-TCG-16
      battleSeq: 0, // @req REQ-TCG-16
    };
  }
  // Stufe-3-Felder neutral nachfuellen (Alt-v4-Staende ohne die Felder):
  // keine Siegel, keine Frames, keine Meilensteine, kein Kopfgeld, Klassik.
  // // @req REQ-TCG-23
  if (tcgBranch.sealsWon === undefined) {
    tcgBranch = {
      ...tcgBranch, // @req REQ-TCG-23
      sealsWon: [], // @req REQ-TCG-23
      prismFrames: [], // @req REQ-TCG-23
      milestoneLedger: [], // @req REQ-TCG-23
      bountyDays: [], // @req REQ-TCG-23
      activeCardBack: null, // @req REQ-TCG-23
      activeBoardStyle: null, // @req REQ-TCG-23
    };
  }

  return {
    v: saveFormat.version,
    tasks,
    stations,
    resources: { parts: u.resources.parts, cells: u.resources.cells, stardust: u.resources.stardust },
    rank: u.rank,
    xp: u.xp,
    partsAcc: u.partsAcc,
    chapters,
    chapterEvidence: evidence,
    chapterGrants,
    inventory,
    modules,
    modulesOwned, // @req REQ-GJ-71
    equippedModules, // @req REQ-GJ-72
    researchCompleted, // @req REQ-GJ-74
    taskCellCycleCount, // @req REQ-GJ-74
    chapterBonusPaid, // @req REQ-GJ-76
    bannerDismissedKeys, // @req REQ-GJ-77
    relics,
    research,
    offlineReport,
    sensory,
    muted: u.muted,
    lighterDay: u.lighterDay,
    lastSeenMs: u.lastSeenMs,
    expedition,
    nextSignalAtMs,
    grandGoals, // @req REQ-GJ-87
    activeGrandGoalId, // @req REQ-GJ-87
    sparks, // @req REQ-GJ-89
    grandGoalChronicle, // @req REQ-GJ-88
    sparkParkBonusDayKey, // @req REQ-GJ-90
    goalCrateOnPad, // @req REQ-GJ-88
    goalCrates, // @req REQ-GJ-88
    goalCrateSeq, // @req REQ-GJ-88
    dayConfigs, // @req REQ-GJ-79
    bonusClaims, // @req REQ-GJ-83, REQ-GJ-84, REQ-GJ-86
    bufferCharges, // @req REQ-GJ-85
    capsuleWeeks, // @req REQ-GJ-86
    ...(questBoardTemplates !== undefined ? { questBoardTemplates } : {}), // @req REQ-GJ-96
    ...(dayEntranceDismissedISO !== undefined ? { dayEntranceDismissedISO } : {}), // @req REQ-GJ-100
    ...(activeRun !== undefined ? { activeRun } : {}), // @req REQ-GJ-103
    ...(dailyWorkedMinutesByDate !== undefined ? { dailyWorkedMinutesByDate } : {}), // @req REQ-GJ-104
    ...(pendingConstruction !== undefined ? { pendingConstruction } : {}), // @req REQ-GJ-105
    ...(simClockIso !== undefined ? { simClockIso } : {}), // @req REQ-GJ-106
    tcg: tcgBranch, // @req REQ-TCG-04
  };
}

/** Liest und validiert den Raw-String; unbrauchbar => null. // @req REQ-GJ-56 */
export function parseVentureSave(raw: string | null): VentureState | null {
  if (raw === null) return null;
  try {
    return validateVentureState(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Lade-Pfad: NUR der v4-Key wird gelesen. Fehlender Key, falsche Version
 * oder invalides Gefuege => createFreshVentureState(). Alt-Keys bleiben
 * unberuehrt (weder Lese- noch Loesch- noch Migrationspfad existiert).
 * // @req REQ-GJ-56
 */
export function loadVentureState(storage: StorageLike, nowMs: number, saveKey: string = VENTURE_SAVE_KEY): VentureState {
  const parsed = parseVentureSave(storage.getItem(saveKey));
  return parsed ?? createFreshVentureState(nowMs);
}

/**
 * Reset-Pfad (Phase 6, W3): erzeugt den Frischzustand der Fabrik und über-
 * schreibt den EINEN v4-Save-Key ATOMAR mit seinem Serialized-Blob — genau
 * EIN setItem, kein Remove-Gap zwischen Löschen und Schreiben. Alt-Keys
 * (LEGACY_SAVE_KEYS) bleiben vollständig unberührt (weder Lese- noch Lösch-
 * pfad existiert). Mit übergebenem Scheduler werden zusätzlich ausstehen-
 * de Autosave-Timer gestoppt, Dirty-Flags gelöscht und die interne Multi-
 * Tab-Baseline (lastOwnSerialized) auf den FRISCHEN Blob gesetzt — der
 * nächste Eigen-Schrieb erkennt dadurch keinen Schein-Fremd-Diff (Rebasi-
 * line-Neutralisation), der Alt-Zustand kann nicht revived werden. Rückga-
 * be: der frische State (exakte Semantik der Fabrik).
 * // @req REQ-GJ-113
 */
export function resetVentureSave(
  opts?: { scheduler?: VentureSaveScheduler; storage?: StorageLike },
): VentureState {
  const storage = opts?.storage ?? resolveStorage(); // @req REQ-GJ-113 — Test-Injektion, Default echter Speicher
  const fresh = createFreshVentureState(); // @req REQ-GJ-113 — echte Fabrik-Initialwerte
  const blob = serializeVentureState(fresh); // @req REQ-GJ-113
  storage.setItem(VENTURE_SAVE_KEY, blob); // @req REQ-GJ-113 — EIN atomarer Schrieb
  opts?.scheduler?.rebaseline(blob); // @req REQ-GJ-113 — Autosave-Baseline neutralisiert
  return fresh;
}

// --- Scheduler: Dirty-Tracking + Debounce + Flush ------------------------------

/** Abhaengigkeiten des Save-Schedulers (alles test-injizierbar). // @req REQ-GJ-56 */
export interface VentureSaveSchedulerDeps {
  storage: StorageLike;
  now(): number;
  getState(): VentureState;
  saveKey?: string;
  onWritten?(stamped: VentureState): void;
  debounceMs?: number;
  /** Multi-Tab-Waechter (Rescue-Pass): ein FREMD-Schrieb auf denselben
   * Save-Key wurde vor dem eigenen Schrieb erkannt. KEIN Blind-Rehydrate —
   * nur das dezente Konflikt-Flag. // @req REQ-GJ-56 */
  onForeignWrite?(storedRaw: string): void;
}

/**
 * Dirty-Tracking + Debounce-Autosave: NUR echte Mutationen markieren dirty
 * (LEKTION P2 — kein Blanket-Dirty). Der Timer wird pro erstem pending
 * markDirty EINMAL gesetzt (fuehrende Kante): zwei Mutationen innerhalb des
 * Fensters ergeben EINEN Schrieb, Dauerbetrieb schreibt hoechstens alle
 * ~1500 ms. flush() schreibt ausschliesslich bei dirty — bedingungslose
 * pagehide-Klone gibt es nicht. // @req REQ-GJ-56
 */
export class VentureSaveScheduler {
  private dirty = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private writes = 0;
  private readonly deps: VentureSaveSchedulerDeps;
  private readonly debounceMs: number;
  /** Seriellisiertes Abbild des letzten EIGENEN Schriebs (Multi-Tab-
   * Waechter-Anker; null bis zum ersten Eigen-Schrieb). // @req REQ-GJ-56 */
  private lastOwnSerialized: string | null = null; // @req REQ-GJ-56

  constructor(deps: VentureSaveSchedulerDeps) {
    this.deps = deps;
    this.debounceMs = deps.debounceMs ?? AUTOSAVE_DEBOUNCE_MS;
  }

  /** Echte Mutation angemeldet: startet (hoechstens) den einen Debounce-Timer. */
  markDirty(): void {
    this.dirty = true;
    if (this.timer === null) {
      this.timer = setTimeout(() => {
        this.timer = null;
        this.flush();
      }, this.debounceMs);
    }
  }

  /** Dirty-gepruefter Schrieb (pagehide/versteckt): schweigt ohne Mutation. */
  flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.clearTimer();
    this.performWrite();
  }

  /** Bedingungsloser Dauer-Schrieb — ausschliesslich fuer die initiale
   * Offline-Gutschrift (Credit muss vor Sichtbarkeit dauerhaft sein). */
  writeNow(): void {
    this.dirty = false;
    this.clearTimer();
    this.performWrite();
  }

  isDirty(): boolean {
    return this.dirty;
  }

  writeCount(): number {
    return this.writes;
  }

  /**
   * Oeffentliche Baseline-Lesung (Phase 6, REQ-GJ-113): aktueller Anker-Raw
   * des letzten EIGENEN Schriebs (null bis zum ersten Eigen-Schrieb) —
   * Grundlage der Selbst-Echo-Unterscheidung bei der Storage-Adoption.
   * // @req REQ-GJ-113
   */
  serializedBaseline(): string | null {
    return this.lastOwnSerialized; // @req REQ-GJ-113
  }

  /**
   * Rebaseline (Phase 6, REQ-GJ-113): haelt ausstehende Autosave-Timer an,
   * loescht das Dirty-Flag und setzt die Multi-Tab-Baseline AUF DEN GEGE-
   * BENEN ROHBLOB (Diff-Neutralisation). Nach einem Persistenz-Reset sieht
   * der folgende Eigen-Schrieb den Frisch-Blob als EIGEN an — kein Forei-
   * gnConflict-False-Positive, kein Revival des Alt-Zustands.
   * // @req REQ-GJ-113
   */
  rebaseline(serializedBlob: string): void {
    this.clearTimer(); // @req REQ-GJ-113 — Pending-Timer weg
    this.dirty = false; // @req REQ-GJ-113 — Dirty-Flags zurueckgesetzt
    this.lastOwnSerialized = serializedBlob; // @req REQ-GJ-113 — Diff-Neutralisation
  }

  /** Haelt ausstehende Timer an (Test-Teardown / Store-Dispose). */
  dispose(): void {
    this.clearTimer();
    this.dirty = false;
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private performWrite(): void {
    const nowMs = this.deps.now();
    const stamped: VentureState = { ...this.deps.getState(), lastSeenMs: nowMs };
    const serialized = serializeVentureState(stamped);
    // Multi-Tab-Waechter (Rescue-Pass): FREMD-Schrieb erkennen, OHNE den
    // eigenen autoritativen Stand anzutasten — kein Blind-Rehydrate, nur
    // das dezente Konflikt-Flag (Anzeige baut der UI-Pass). // @req REQ-GJ-56
    const storedRaw = this.deps.storage.getItem(this.deps.saveKey ?? VENTURE_SAVE_KEY); // @req REQ-GJ-56
    if (
      this.lastOwnSerialized !== null &&
      storedRaw !== null &&
      storedRaw !== this.lastOwnSerialized
    ) {
      this.deps.onForeignWrite?.(storedRaw); // @req REQ-GJ-56
    }
    this.deps.storage.setItem(this.deps.saveKey ?? VENTURE_SAVE_KEY, serialized);
    this.lastOwnSerialized = serialized; // @req REQ-GJ-56
    this.writes += 1;
    this.deps.onWritten?.(stamped);
  }
}
