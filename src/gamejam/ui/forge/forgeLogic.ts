// forgeLogic — reine Praesentions-Helfer der Schmiede (Phase 3, W1/W2/W8):
// Rezept-Voraussage (reihenfolgeunabhaengig, Multimengen), Autofill-Pruef-
//ung, Tier-Beschriftung und die Stat-Zeilen des Live-Blocks. Alles rein,
// ohne Seiteneffekte; Bonus-ZAHLEN kommen ausschliesslich aus derived.ts
// (Import-Audit REQ-GJ-78) — hier wird nur gegliedert und formatiert.
// // @req REQ-GJ-71, REQ-GJ-72, REQ-GJ-78

import { costWithLightDay } from '../../engine/venture/chapters.ts';
import {
  forge as forgeParams,
  materials as materialConfigs,
  modules as moduleConfigs,
  stations as stationParams,
} from '../../config/jamParameters.ts';
import type { DerivedBoni } from '../../engine/venture/derived.ts';
import { normalEquippedModules, type MaterialId, type ModuleId, type VentureState } from '../../engine/ventureTypes.ts';

/** Stabile Anzeige-Reihenfolge der fuenf Materialien. // @req REQ-GJ-71 */
export const FORGE_MATERIAL_ORDER: readonly MaterialId[] = [
  'kupferspule',
  'messingRitzel',
  'quarzKern',
  'sternenglas',
  'aetherLinse',
];

/** Sortierte Zweier-Multimenge als Rezept-Schluessel (wie die Engine). */
function pairKey(a: MaterialId, b: MaterialId): string {
  return [a, b].sort().join('+');
}

/**
 * Voraussage: Welches Modul entspricht dieser Paarung (beliebige Reihen-
 * folge, quarzSpeicher matched auf zweimal quarzKern)? null = kein Rezept.
 * // @req REQ-GJ-71
 */
export function findRecipeForPair(matA: MaterialId, matB: MaterialId): ModuleId | null {
  const wanted = pairKey(matA, matB);
  for (const [moduleId, cfg] of Object.entries(moduleConfigs) as Array<[ModuleId, (typeof moduleConfigs)[ModuleId]]>) {
    if (pairKey(cfg.recipe[0], cfg.recipe[1]) === wanted) return moduleId;
  }
  return null;
}

/** Mehrmengen-Bedarf eines Rezepts (quarzSpeicher verlangt 2 Quarz-Kerne). // @req REQ-GJ-71 */
export function recipeConsumption(moduleId: ModuleId): Partial<Record<MaterialId, number>> {
  const [r1, r2] = moduleConfigs[moduleId].recipe;
  const consumption: Partial<Record<MaterialId, number>> = { [r1]: 1 };
  consumption[r2] = (consumption[r2] ?? 0) + 1;
  return consumption;
}

/** Werkbank-Stufe, ab der ein Rezept freigeschaltet ist (= sein Tier). // @req REQ-GJ-71 */
export function tierNeedLevel(moduleId: ModuleId): number {
  return forgeParams.tierByModule[moduleId];
}

/** Kurzes Tier-Wort fuer kompakte Zeilen. // @req REQ-GJ-71 */
export function tierWord(tier: number): string {
  if (tier <= 1) return 'Basis';
  if (tier <= 3) return 'Fein';
  return 'Meister';
}

/** Angezeigte Bauteilkosten eines Tiers inkl. Leichtem Tag (floor, min 1). // @req REQ-GJ-71 */
export function tierDisplayPartsCost(tier: number, lighterDay: boolean): number {
  const base = forgeParams.tierPartsCost[tier as 1 | 3 | 5];
  return costWithLightDay(base, lighterDay);
}

/** Kann der Bestand samt aktueller Sockel-Belegung den Bedarf decken? // @req REQ-GJ-71 */
export function canCoverDemand(
  inventory: Record<MaterialId, number>,
  demand: Partial<Record<MaterialId, number>>,
  reservedInSockets: Partial<Record<MaterialId, number>> = {},
): boolean {
  for (const [materialId, amount] of Object.entries(demand) as Array<[MaterialId, number]>) {
    const reserved = reservedInSockets[materialId] ?? 0;
    if ((inventory[materialId] ?? 0) - reserved < amount) return false;
  }
  return true;
}

/** Freundliche Fehlbetrag-Zeile (violetter Ruhezustand, keine Mahnung). // @req REQ-GJ-71 */
export function missingDemandText(
  inventory: Record<MaterialId, number>,
  demand: Partial<Record<MaterialId, number>>,
  reservedInSockets: Partial<Record<MaterialId, number>> = {},
): string | null {
  const gaps: string[] = [];
  for (const [materialId, amount] of Object.entries(demand) as Array<[MaterialId, number]>) {
    const reserve = reservedInSockets[materialId] ?? 0;
    const lacking = amount - ((inventory[materialId] ?? 0) - reserve);
    if (lacking > 0) gaps.push(`${lacking} ${materialConfigs[materialId].name}`);
  }
  if (gaps.length === 0) return null;
  return `Es fehlen noch ${gaps.join(', ')}`;
}

/**
 * Netto-Verfuegbarkeit eines Moduls: Lagerbestand minus ueber BEIDE Raende
 * (Legacy-Werkbank-Slots + Ausruestungs-Rack) ausgeruestete Stuecke —
 * reine Bestandsdarstellung, keine Bonusrechnung. // @req REQ-GJ-72
 */
export function netAvailability(state: VentureState, moduleId: ModuleId): number {
  let equippedCount = 0;
  for (const equipped of normalEquippedModules(state)) {
    if (equipped === moduleId) equippedCount += 1;
  }
  for (const slot of state.modules) {
    if (slot.moduleId === moduleId) equippedCount += 1;
  }
  return (state.modulesOwned[moduleId] ?? 0) - equippedCount;
}

/** Beschriftung eines Rack-Platzes fuer Screenreader. // @req REQ-GJ-72 */
export function rackSlotAria(index: number, usableSlots: number, occupant: ModuleId | null): string {
  if (index >= usableSlots) return `Platz ${index + 1}: geschlossen`;
  if (occupant === null) return `Platz ${index + 1}: leer`;
  return `Platz ${index + 1}: ${moduleConfigs[occupant].name} besetzt`;
}

// --- Aktive Boni (W8): Gliederung + Ganzzahl-Format, Quelle derived.ts ---------

export interface StatRow {
  id: string;
  label: string;
  value: string;
  title: string;
}

function pctText(deltaPct: number): string {
  const whole = Math.floor(Math.abs(deltaPct));
  return deltaPct <= 0 ? `${whole} %` : `+${whole} %`;
}

/**
 * Sechs Zeilen des Blocks „Aktive Boni“ — ausschliesslich aus dem derived-
 * Objekt gelesen, Math.floor-Anzeige, keine Klammer-Badges. // @req REQ-GJ-78
 */
export function statRows(boni: DerivedBoni): StatRow[] {
  return [
    {
      id: 'generator',
      label: 'Generator',
      value: pctText((boni.generatorOutputFactor - 1) * 100),
      title: 'Multiplikativ: aktive Module und Forschung auf der Generatorleistung.',
    },
    {
      id: 'flighttime',
      label: 'Flugzeit',
      value: `-${Math.floor((1 - boni.flightTimeFactor) * 100)} %`,
      title: 'Netto-Reduktion: Module, Dock-Stufe und Forschung, Boden bei der Haelfte.',
    },
    {
      id: 'tasks',
      label: 'Aufgaben',
      value: pctText((boni.taskPartsFactor - 1) * 100),
      title: 'Multiplikativ: Rang, aktive Module und Forschung auf Aufgaben-Bauteile.',
    },
    {
      id: 'stardust',
      label: 'Sternenstaub',
      value: pctText((boni.stardustFactor - 1) * 100),
      title: 'Multiplikativ: aktive Module, Projektor-Stufe, Relikte und Forschung.',
    },
    {
      id: 'xp',
      label: 'XP',
      value: pctText((boni.xpFactor - 1) * 100),
      title: 'Multiplikativ: Wollplaid und aktive Module auf alle XP-Buchungen.',
    },
    {
      id: 'offcap',
      label: 'Offline-Cap',
      value: `${Math.floor(boni.offlineCapHours)} h`,
      title: 'Zwoelf Stunden Basis plus flache Zugaegen aus Modulen, Forschung und Uhrwerk.',
    },
  ];
}

/** Gruppenkoepfe des kompakten Rezeptbuchs aus der reservierten Tier-Skala. */
export function cookGroups(): Array<{ tier: number; label: string }> {
  return stationParams.workbench.recipeTierLevels.map((tier) => ({
    tier,
    label: `${tierWord(tier)} · Werkbank Stufe ${tier}`,
  }));
}
