// Stationsmodule: Kauf startet eine SICHTBARE Bauphase (getickt), erst danach
// folgt der Andockhandshake — gedockte Module sind PERMANENT (kein Abriss, kein
// Reset; es existiert bewusst keine Entfernungs-API). Mehrfachkauf desselben
// Moduls wird ueber die degressive Preisbasis belohnt: kontinuierlich
// sinkende Preise mit Boden >= 1, ohne Rabatt-Stufenklaenge.
// // @req REQ-GJ-23

import { modules } from '../../config/jamParameters.ts';
import { modulePrice } from './pricing.ts';
import type {
  ModuleDockedEvent,
  ModuleId,
  ModulePurchaseStartedEvent,
  StationModule,
  StationModuleStatus,
} from '../simTypes.ts';

export type { ModuleId };

export interface StationModulesState {
  seq: number;
  installed: StationModule[];
  /** Anzahl PERMANENT gedockter Exemplare je Modul — Preis-Degressionsbasis. */
  dockedCounts: Map<ModuleId, number>;
}

export function createStationModules(): StationModulesState {
  return { seq: 0, installed: [], dockedCounts: new Map() };
}

export function isKnownModuleId(candidate: string): candidate is ModuleId {
  return Object.prototype.hasOwnProperty.call(modules.catalog, candidate);
}

/** Effektive Bauphasen: defensively mindestens 1 (Param-Wert regelt die Show). */
function effectiveBuildPhaseTicks(): number {
  return Math.max(1, Math.round(modules.buildPhaseTicks));
}

/**
 * Kauf: legt das Modul IM BAUZUSTAND an und bezahlt den degressiven Preis
 * (Basis = bisher PERMANENT gedockte Exemplare desselben Moduls). Geldabgang
 * ist Sache des Rufers (Ledger) — hier nur Preisermittlung + Baustatus.
 */
export function startModulePurchase(
  state: StationModulesState,
  moduleId: ModuleId,
  nowMs: number,
): ModulePurchaseStartedEvent | null {
  if (!isKnownModuleId(moduleId)) return null;
  const ticks = effectiveBuildPhaseTicks();
  state.seq++;
  const record: StationModule = {
    id: `module-${state.seq}`,
    moduleId,
    state: 'building',
    buildRemainingTicks: ticks,
    purchasedAtMs: nowMs,
  };
  state.installed.push(record);
  return {
    kind: 'modulePurchaseStarted',
    moduleId,
    recordId: record.id,
    buildPhaseTicks: ticks,
    paidPrice: modulePrice(moduleId, state.dockedCounts.get(moduleId) ?? 0),
    atMs: nowMs,
  };
}

/**
 * Ein Bau-Tick: dekrementiert laufende Bauphasen. Erreichen von 0 geht in den
 * kurzen Andockhandshake ('docking'); der darauf folgende Tick verfestigt das
 * Modul PERMANENT ('docked', eingefrorenes Record) und emittiert genau dann
 * das Dock-Ereignis. Rueckgabe: alle in DIESEM Tick gedockten Module.
 */
export function advanceConstruction(state: StationModulesState, nowMs: number): ModuleDockedEvent[] {
  const dockedThisTick: ModuleDockedEvent[] = [];

  for (const record of state.installed) {
    if (record.state === 'building') {
      record.buildRemainingTicks = Math.max(0, record.buildRemainingTicks - 1);
      if (record.buildRemainingTicks === 0) record.state = 'docking';
      continue;
    }
    if (record.state === 'docking') {
      record.state = 'docked';
      record.buildRemainingTicks = 0;
      Object.freeze(record); // Permanent: ab jetzt physisch unabänderlich
      const count = (state.dockedCounts.get(record.moduleId) ?? 0) + 1;
      state.dockedCounts.set(record.moduleId, count);
      dockedThisTick.push({
        kind: 'moduleDocked',
        moduleId: record.moduleId,
        recordId: record.id,
        atMs: nowMs,
      });
    }
  }
  return dockedThisTick;
}

/** Status-Lesehilfe fuer HUD/Welt (rein beschreibend, kein Rendering). */
export function moduleStatesSummary(state: StationModulesState): Record<StationModuleStatus, number> {
  const summary: Record<StationModuleStatus, number> = { building: 0, docking: 0, docked: 0 };
  for (const record of state.installed) summary[record.state]++;
  return summary;
}
