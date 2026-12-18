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
// Serialize/Load-Roundtrip bleibt symmetrisch.
// // @req REQ-GJ-56, REQ-GJ-65, REQ-GJ-67, REQ-GJ-71, REQ-GJ-72, REQ-GJ-74, REQ-GJ-76, REQ-GJ-77

import { saveFormat } from '../config/jamParameters.ts';
import {
  createFreshVentureState,
  freshExpeditionState,
  MODULE_SLOTS_TOTAL,
  type ChapterEvidence,
  type ChapterGrant,
  type ChapterProgress,
  type ChecklistItem,
  type ExpeditionsState,
  type MaterialId,
  type ModuleId,
  type ModuleSlot,
  type OfflineReport,
  type RelicId,
  type ResearchNodeState,
  type SectorId,
  type Sense,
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
  return {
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
