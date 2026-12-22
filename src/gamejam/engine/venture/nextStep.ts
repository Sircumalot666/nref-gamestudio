// nextStep — Werkstatt-"Naechster Schritt"-Leiter (Phase 7, W1): reine,
// testbare Domäne ohne React. computeNextWorkshopStep spiegelt die Sig-
// nale des Cockpit-HeaderHubs 1:1 (Kisten-Bereitschaft, fertiger Ausbau,
// laufende Mission/Expedition, offene Forschung, Puffer/Leicht-Ruhe) in
// eine deterministische 7-Stufen-Prioritaetenleiter und liefert EINEN
// Deskripor {stepId, kind, label, targetKind, altReadyCount} — KEINE neue
// Business-Logik, nur die bekannten Approximationen der Kopfzeile.
//
// Leiter (hoechste Prioritaet zuerst):
//   1 stations-claim        — fertiger Ausbau wartet auf der Buehne
//   2 crate                 — Fundkiste bereit auf dem Pad
//   3 mission-bar (running) — Mission-Run läuft (Restminuten, ceil)
//   4 forge                 — ein Rezept ist schmiedbereit
//   5 expeditions (running) — Drohne unterwegs (Restminuten, ceil)
//   6 upgrade-or-research   — Forschung offen ODER guenstiger Ausbau
//   7 cockpit-quest         — ruhiger Fallback (Puffer-Hinweis inklusive)
//
// altReadyCount zaehlt NUR wahr handlungsfaehige Alternativen unter den
// Stufen 1,2,4,5,6 (Stufe 3/5 als running schliessen aus; der Fallback
// geht nie als Alternative ein), angezeigt bis NEXT_STEP_ALT_READY_CAP.
// // @req REQ-GJ-115

import {
  forge as forgeParams,
  modules as moduleConfigs,
  researchDependencies,
  researchNodes,
  stationLevel,
  stationUpgradeCost,
  stations as stationParams,
} from '../../config/jamParameters.ts'; // @req REQ-GJ-115 — Parameter nur lesen
import { costWithLightDay } from './chapters.ts'; // @req REQ-GJ-115 — EINE Kosten-Naht
import { todayKeyOf } from './tempo.ts'; // @req REQ-GJ-115 — Bridge-getriebener Tag
import type { MaterialId, ModuleId, StationId, VentureState } from '../ventureTypes.ts'; // @req REQ-GJ-115

/** Zielfächer des Sprungpunkts (UI verdrahtet daraus Drawer/Ansicht). // @req REQ-GJ-115 */
export type NextStepTargetKind =
  | 'stations-claim' // @req REQ-GJ-115
  | 'crate' // @req REQ-GJ-115
  | 'mission-bar' // @req REQ-GJ-115
  | 'forge' // @req REQ-GJ-115
  | 'expeditions' // @req REQ-GJ-115
  | 'upgrade-or-research' // @req REQ-GJ-115
  | 'cockpit-quest'; // @req REQ-GJ-115

/** Deskriptor des naechsten Werkstatt-Schritts (UI-Vertrag). // @req REQ-GJ-115 */
export interface NextStepDescriptor {
  stepId: string; // @req REQ-GJ-115
  kind: 'action' | 'running'; // @req REQ-GJ-115
  label: string; // @req REQ-GJ-115
  targetKind?: NextStepTargetKind; // @req REQ-GJ-115
  /** Zusaetzliche wahre Bereitschaften (Stufen 1,2,4,5,6), Cap-begrenzt. // @req REQ-GJ-115 */
  altReadyCount: number; // @req REQ-GJ-115
}

/** Anzeige-Obergrenze paralleler Alternativen (ruhige Kopfzeile). // @req REQ-GJ-115 */
export const NEXT_STEP_ALT_READY_CAP = 2; // @req REQ-GJ-115

const MINUTE_MS = 60_000; // @req REQ-GJ-115

/**
 * Ganzzahlige Restlaufzeit in Minuten (AUFRUNDEN, Minimum 1 solange das
 * Fenster existiert) — ehrliches "~X min" ohne Float-Drift. Ueberfaellig
 * geglaubte Fenster zeigen friedlich 1 statt Negatives. // @req REQ-GJ-115
 */
export function wholeRemainingMinutes(endMs: number, nowMs: number): number {
  return Math.max(1, Math.ceil((endMs - nowMs) / MINUTE_MS)); // @req REQ-GJ-115
}

// --- Gespiegelte Signale (Approximations-Paritaet mit HeaderHub) ----------

/** Wirkt heute ein Einloesen? (Leicht- oder Ruhe-Modus) — Kopie HeaderHub. // @req REQ-GJ-115 */
function bufferEligible(state: VentureState, todayIso: string): boolean {
  const mode = state.dayConfigs[todayIso]?.mode; // @req REQ-GJ-85 — Domäne bewacht den Rest
  return mode === 'leicht' || mode === 'ruhe' || state.lighterDay === true; // @req REQ-GJ-115
}

/** Existiert mindestens ein DEPS-offener, unbezahlter UND bezahlbarer Knoten? — Kopie HeaderHub. // @req REQ-GJ-115 */
function researchOfferOpen(state: VentureState): boolean {
  const bundle = state.resources; // @req REQ-GJ-74 — Approximation wie HeaderHub (Selektor-Spiegel)
  for (const node of researchNodes) {
    if (state.research[node.id]?.unlocked === true) continue; // @req REQ-GJ-115
    const deps = researchDependencies[node.id] ?? []; // @req REQ-GJ-115
    if (!deps.every((depId) => state.research[depId]?.unlocked === true)) continue; // @req REQ-GJ-115
    if (bundle.stardust >= node.stardust && bundle.parts >= node.parts) return true; // @req REQ-GJ-115
  }
  return false; // @req REQ-GJ-115
}

/** Gibt es einen bezahlbaren Stations-Ausbau unter der Maximalstufe? // @req REQ-GJ-115 */
function affordableStationUpgradeExists(state: VentureState): boolean {
  const ids = Object.keys(state.stations) as StationId[]; // @req REQ-GJ-115
  for (const id of ids) {
    const level = state.stations[id]?.level ?? stationLevel.min; // @req REQ-GJ-115
    if (level >= stationLevel.max) continue; // @req REQ-GJ-115
    const cost = costWithLightDay(stationUpgradeCost(level), state.lighterDay); // @req REQ-GJ-115
    if (state.resources.parts >= cost) return true; // @req REQ-GJ-115
  }
  return false; // @req REQ-GJ-115
}

/** Ist ein Rezept-Tier an der Werkbank freigeschaltet UND voll bezahlbar? // @req REQ-GJ-115 */
function forgeReady(state: VentureState): boolean {
  const workbenchLevel = state.stations.workbench?.level ?? stationLevel.min; // @req REQ-GJ-115
  if (workbenchLevel < stationParams.workbench.recipeTierLevels[0]) return false; // @req REQ-GJ-115 — Stufe 0: kein Tier
  const moduleIds = Object.keys(moduleConfigs) as ModuleId[]; // @req REQ-GJ-115
  for (const moduleId of moduleIds) {
    const tier = forgeParams.tierByModule[moduleId]; // @req REQ-GJ-115
    if (workbenchLevel < tier) continue; // @req REQ-GJ-115 — Tier gesperrt
    const partsCost = costWithLightDay(forgeParams.tierPartsCost[tier], state.lighterDay); // @req REQ-GJ-115
    if (state.resources.parts < partsCost) continue; // @req REQ-GJ-115
    const recipe = moduleConfigs[moduleId].recipe; // @req REQ-GJ-115
    const needed = new Map<MaterialId, number>(); // @req REQ-GJ-115 — Paar-Zählung (auch doppelt)
    for (const materialId of recipe) {
      needed.set(materialId, (needed.get(materialId) ?? 0) + 1); // @req REQ-GJ-115
    }
    let covered = true; // @req REQ-GJ-115
    for (const [materialId, amount] of needed) {
      if ((state.inventory[materialId] ?? 0) < amount) covered = false; // @req REQ-GJ-115
    }
    if (covered) return true; // @req REQ-GJ-115
  }
  return false; // @req REQ-GJ-115
}

/** Effektiver Pad-Zustand: ein verstrichener Flug ist STILL angekommen (Spiegel selectExpedition). // @req REQ-GJ-115 */
function padStatusOf(state: VentureState, nowMs: number): 'idle' | 'away' | 'crateReady' {
  const expedition = state.expedition; // @req REQ-GJ-115
  if (
    expedition.launchedAtMs !== null &&
    expedition.etaMs !== null &&
    nowMs >= expedition.etaMs
  ) {
    return 'crateReady'; // @req REQ-GJ-115 — Transition-Mirror der Pad-Domain
  }
  return expedition.status; // @req REQ-GJ-115
}

/** Fertiger Ausbau abreif-gereift? (Datumsspalt via Bridge, wie hasClaimableConstruction). // @req REQ-GJ-115 */
function constructionReadyMirror(state: VentureState, nowMs: number): boolean {
  const pending = state.pendingConstruction; // @req REQ-GJ-105
  if (pending === null || pending === undefined) return false; // @req REQ-GJ-115
  return todayKeyOf(nowMs) >= pending.readyAtDate; // @req REQ-GJ-115 — Folgetag-Reifung
}

// --- Leiter-Auswertung -------------------------------------------------------------

/** Interne Boolesche Signaltabelle der sieben Stufen. // @req REQ-GJ-115 */
interface StageSignals {
  claimReady: boolean; // @req REQ-GJ-115
  crateReady: boolean; // @req REQ-GJ-115
  missionRunning: boolean; // @req REQ-GJ-115
  missionRestMin: number; // @req REQ-GJ-115
  forgePrepared: boolean; // @req REQ-GJ-115
  expeditionFlying: boolean; // @req REQ-GJ-115
  expeditionRestMin: number; // @req REQ-GJ-115
  upgradeOrResearch: boolean; // @req REQ-GJ-115
  researchLabelWins: boolean; // @req REQ-GJ-115 — Label-Disambiguierung Stufe 6
  bufferReady: boolean; // @req REQ-GJ-115
}

function collectSignals(state: VentureState, nowMs: number): StageSignals {
  const todayIso = todayKeyOf(nowMs); // @req REQ-GJ-106 — Bridge gewinnt
  const activeRun = state.activeRun ?? null; // @req REQ-GJ-103
  const missionRestMin =
    activeRun === null
      ? 0
      : wholeRemainingMinutes(activeRun.startedAtMs + activeRun.plannedMinutes * MINUTE_MS, nowMs); // @req REQ-GJ-115 — Math.ceil-Muster
  const flying = padStatusOf(state, nowMs) === 'away'; // @req REQ-GJ-65
  const expeditionRestMin =
    flying && state.expedition.etaMs !== null
      ? wholeRemainingMinutes(state.expedition.etaMs, nowMs) // @req REQ-GJ-115 — Math.ceil-Muster
      : 0;
  const researchOpen = researchOfferOpen(state); // @req REQ-GJ-74 — Kopie HeaderHub
  return {
    claimReady: constructionReadyMirror(state, nowMs), // @req REQ-GJ-105
    crateReady: padStatusOf(state, nowMs) === 'crateReady', // @req REQ-GJ-65
    missionRunning: activeRun !== null, // @req REQ-GJ-103
    missionRestMin, // @req REQ-GJ-115
    forgePrepared: forgeReady(state), // @req REQ-GJ-115
    expeditionFlying: flying, // @req REQ-GJ-115
    expeditionRestMin, // @req REQ-GJ-115
    upgradeOrResearch: researchOpen || affordableStationUpgradeExists(state), // @req REQ-GJ-115
    researchLabelWins: researchOpen, // @req REQ-GJ-115
    bufferReady: bufferEligible(state, todayIso) && state.bufferCharges > 0, // @req REQ-GJ-85
  };
}

/**
 * Der EINE naechste Werkstatt-Schritt nach REQ-GJ-115: hoechste wahrge
 * Stufe gewinnt, alles Niedrigere wird ignoriert (Dominanzprinzip),
 * laufende Fenster liefern ganzzahlige Restminuten und zaehlen nicht
 * als Alternativen, der Fallback ergaenzt nie eine Alternative.
 * // @req REQ-GJ-115
 */
export function computeNextWorkshopStep(state: VentureState, nowMs: number): NextStepDescriptor {
  const signals = collectSignals(state, nowMs); // @req REQ-GJ-115

  // Alternativen-Pool: NUR handlungsfaehige Stufen 1,2,4,6 — Stufe 5 ist
  // als laufender Flug definitionsgemaess nie "bereit"; Stufe 3 (running)
  // und Stufe 7 (Fallback) scheiden von Haus aus aus. // @req REQ-GJ-115
  const actionPool: boolean[] = [
    signals.claimReady, // Stufe 1 // @req REQ-GJ-115
    signals.crateReady, // Stufe 2 // @req REQ-GJ-115
    signals.forgePrepared, // Stufe 4 // @req REQ-GJ-115
    signals.upgradeOrResearch, // Stufe 6 // @req REQ-GJ-115
  ]; // @req REQ-GJ-115

  const clampAlts = (selfTrue: boolean): number => {
    const total = actionPool.filter(Boolean).length - (selfTrue ? 1 : 0); // @req REQ-GJ-115
    return Math.max(0, Math.min(total, NEXT_STEP_ALT_READY_CAP)); // @req REQ-GJ-115
  };

  if (signals.claimReady) {
    return {
      stepId: 'ns-stations-claim', // @req REQ-GJ-115
      kind: 'action', // @req REQ-GJ-115
      label: 'Ausbau fertig — Abnehmen', // @req REQ-GJ-115 — Wortlaut wie HeaderHub
      targetKind: 'stations-claim', // @req REQ-GJ-115
      altReadyCount: clampAlts(true), // @req REQ-GJ-115
    };
  }
  if (signals.crateReady) {
    return {
      stepId: 'ns-crate', // @req REQ-GJ-115
      kind: 'action', // @req REQ-GJ-115
      label: 'Kiste bereit', // @req REQ-GJ-115 — Wortlaut wie HeaderHub
      targetKind: 'crate', // @req REQ-GJ-115
      altReadyCount: clampAlts(true), // @req REQ-GJ-115
    };
  }
  if (signals.missionRunning) {
    return {
      stepId: 'ns-mission-bar', // @req REQ-GJ-115
      kind: 'running', // @req REQ-GJ-115
      label: `Mission läuft · ${signals.missionRestMin} min`, // @req REQ-GJ-115
      targetKind: 'mission-bar', // @req REQ-GJ-115
      altReadyCount: clampAlts(false), // @req REQ-GJ-115 — running schliesst aus
    };
  }
  if (signals.forgePrepared) {
    return {
      stepId: 'ns-forge', // @req REQ-GJ-115
      kind: 'action', // @req REQ-GJ-115
      label: 'Schmiede bereit', // @req REQ-GJ-115
      targetKind: 'forge', // @req REQ-GJ-115
      altReadyCount: clampAlts(true), // @req REQ-GJ-115
    };
  }
  if (signals.expeditionFlying) {
    return {
      stepId: 'ns-expeditions', // @req REQ-GJ-115
      kind: 'running', // @req REQ-GJ-115
      label: `Expedition unterwegs · ${signals.expeditionRestMin} min`, // @req REQ-GJ-115
      targetKind: 'expeditions', // @req REQ-GJ-115
      altReadyCount: clampAlts(false), // @req REQ-GJ-115 — running schliesst aus
    };
  }
  if (signals.upgradeOrResearch) {
    return {
      stepId: 'ns-upgrade-or-research', // @req REQ-GJ-115
      kind: 'action', // @req REQ-GJ-115
      label: signals.researchLabelWins ? 'Forschung offen' : 'Ausbau möglich', // @req REQ-GJ-115 — 'Forschung offen' wie HeaderHub
      targetKind: 'upgrade-or-research', // @req REQ-GJ-115
      altReadyCount: clampAlts(true), // @req REQ-GJ-115
    };
  }
  // Stufe 7 — ruhiger Fallback: nie als Alternative, nie dominant. // @req REQ-GJ-115
  return {
    stepId: 'ns-cockpit-quest', // @req REQ-GJ-115
    kind: 'action', // @req REQ-GJ-115
    label: signals.bufferReady ? 'Puffer-Zelle einlösen' : 'Cockpit-Quest', // @req REQ-GJ-115 — Puffer/Leicht-Ruhe-Spiegel
    targetKind: 'cockpit-quest', // @req REQ-GJ-115
    altReadyCount: 0, // @req REQ-GJ-115 — Fallback zaehlt nie
  };
}
