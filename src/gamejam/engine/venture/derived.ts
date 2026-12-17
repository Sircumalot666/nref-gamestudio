// derived — EINE zentrale, reine Funktion leitet saemtliche Multiplikatoren
// ab (Phase 1, W4). Kein anderes Modul rechnet Boni selbst: Alle Prozente
// kommen ausschliesslich aus config/jamParameters.ts (Module, Relikte,
// Forschung, Stationen, Rang). Die Faktoren bleiben intern Float; die EINE
// Rundungsstelle sitzt an der jeweiligen Buchungsgrenze (LEKTION P3):
// Generator-Kanal in generatorRatePerMin, Aufgaben/XP in floor(base*Faktor).
// // @req REQ-GJ-58

import {
  modules as moduleConfigs,
  offline as offlineParams,
  rank as rankParams,
  relics as relicConfigs,
  researchNodes,
  sectors as sectorConfigs,
  stations as stationParams,
} from '../../config/jamParameters.ts';
import type { ModuleId, RelicId, SectorId, VentureState } from '../ventureTypes.ts';

/** Saemtliche abgeleiteten Boni-Kanaele des Neubaus. // @req REQ-GJ-58 */
export interface DerivedBoni {
  /** Generator: x(1+0,25 Kupfer-Regler)·(1+0,40 Aether-Fokus)·(1+0,10 n1), multiplikativ. // @req REQ-GJ-58 */
  generatorOutputFactor: number;
  /** Aufgaben-Bauteile: x(1+0,05·(Rang-1))·(1+0,20 Resonanz-Spule)·(1+0,25 Chrono-Kern)·(1+0,05 n3). // @req REQ-GJ-58 */
  taskPartsFactor: number;
  /** Flugzeit: x(1-0,15 Messing-Getriebe)·(1-0,25 Chrono-Kern)·(1-0,06·Dock-Lvl)·(1-0,10 n2), Clamps auf [0,5..1]. // @req REQ-GJ-58 */
  flightTimeFactor: number;
  /** Offline-Cap in Stunden: 12 + 4 Quarz-Speicher + 2 Messing-Uhrwerk + 2 n4 (Summen-Addition). // @req REQ-GJ-58 */
  offlineCapHours: number;
  /** Sternenstaub: x(1+0,35 Sternen-Prisma)·(1+0,10·Projektor-Lvl)·(1+0,15 Bernstein-Prisma)·(1+0,10 n6). // @req REQ-GJ-58 */
  stardustFactor: number;
  /** Aktive Modul-Slots: Werkbank-Stufenplan +1 falls n5. // @req REQ-GJ-58 */
  moduleSlots: number;
  /** Freigeschaltete Rezept-Tiers: 0..3 (Werkbank >= 1/3/5). // @req REQ-GJ-58 */
  recipeTierCount: number;
  /** Sektor-Freigaben nach Dock-Stufe (>= 0/2/4/6). // @req REQ-GJ-58 */
  sectorUnlocks: Record<SectorId, boolean>;
  /** Aufgaben-XP: x(1+0,05 Wollplaid)·(1+0,20 Aether-Fokus). // @req REQ-GJ-58 */
  xpFactor: number;
  /** Zusatz-Chance seltener Funde als Fraktion (0,10 je Projektor-Stufe). // @req REQ-GJ-58 */
  rareChanceBonus: number;
  /** Sternenstaub-Zuschlag je Flug als Fraktion (gleiches Quellen-Set wie stardustFactor). // @req REQ-GJ-58 */
  stardustPerFlightBonus: number;
  /** Expeditionsbeute: x(1+0,10 Kupfer-Kompass). // @req REQ-GJ-58 */
  expeditionLootFactor: number;
  /** Gesamt-Ertrag: x(1+0,10 Ehren-Relikt) — Phase 2 falten. // @req REQ-GJ-58 */
  totalYieldFactor: number;
  /** Flache Bauteile/Minute aus dem Pflanzenterrarium. // @req REQ-GJ-58 */
  flatPartsPerMin: number;
}

/** Prozent-Wert der Konfiguration als Fraktion; unbesetzte Felder sind 0. */
function frac(pct: number | undefined): number {
  return pct === undefined ? 0 : pct / 100;
}

/** Multiplikatives Verkettung aller Terme (leere Liste = Faktor 1). */
function mul(terms: readonly number[]): number {
  return terms.reduce((a, b) => a * b, 1);
}

/**
 * Reine Bonus-Ableitung: gleicher Input-Zustand erzeugt identisches
 * Boni-Objekt, keine Seiteneffekte. // @req REQ-GJ-58
 */
export function deriveBonuses(state: VentureState): DerivedBoni {
  const active = new Set<ModuleId>();
  for (const slot of state.modules) {
    if (slot.moduleId !== null) active.add(slot.moduleId);
  }
  const owned = new Set<RelicId>(state.relics);
  const researched = (id: number): boolean => state.research[id]?.unlocked === true;
  const node = (id: number) => researchNodes.find((n) => n.id === id);

  const generatorOutputFactor = mul([
    active.has('kupferRegler') ? 1 + frac(moduleConfigs.kupferRegler.generatorPct) : 1,
    active.has('aetherFokus') ? 1 + frac(moduleConfigs.aetherFokus.generatorPct) : 1,
    researched(1) ? 1 + frac(node(1)?.generatorPct) : 1,
  ]);

  const taskPartsFactor = mul([
    1 + (rankParams.bonusPerRankPct / 100) * Math.max(0, state.rank - 1),
    active.has('resonanzSpule') ? 1 + frac(moduleConfigs.resonanzSpule.taskPartsPct) : 1,
    active.has('chronoKern') ? 1 + frac(moduleConfigs.chronoKern.taskPartsPct) : 1,
    researched(3) ? 1 + frac(node(3)?.taskPartsPct) : 1,
  ]);

  const dockLevel = state.stations.droneDock.level;
  const rawFlightTime = mul([
    active.has('messingGetriebe') ? 1 - frac(moduleConfigs.messingGetriebe.flightTimePct) : 1,
    active.has('chronoKern') ? 1 - frac(moduleConfigs.chronoKern.flightTimePct) : 1,
    1 - (frac(stationParams.droneDock.flightTimeReductionPerLevelPct) * dockLevel),
    researched(2) ? 1 - frac(node(2)?.flightTimePct) : 1,
  ]);
  const flightTimeFactor = Math.min(1, Math.max(stationParams.droneDock.minFlightTimeFactor, rawFlightTime));

  const offlineCapHours =
    offlineParams.capHours +
    (active.has('quarzSpeicher') ? moduleConfigs.quarzSpeicher.offlineCapHours ?? 0 : 0) +
    (owned.has('uhrwerk') ? relicConfigs.uhrwerk.offlineCapHours ?? 0 : 0) +
    (researched(4) ? node(4)?.offlineCapHours ?? 0 : 0);

  const stardustFactor = mul([
    active.has('sternenPrisma') ? 1 + frac(moduleConfigs.sternenPrisma.stardustPct) : 1,
    1 + frac(stationParams.starProjector.rareChancePerLevelPct) * state.stations.starProjector.level,
    owned.has('bernsteinPrisma') ? 1 + frac(relicConfigs.bernsteinPrisma.stardustPct) : 1,
    researched(6) ? 1 + frac(node(6)?.stardustPct) : 1,
  ]);

  const wbLevel = state.stations.workbench.level;
  const slotsByLevel = stationParams.workbench.moduleSlotsByLevel;
  const wbSlots =
    wbLevel >= 6 ? slotsByLevel[6]
      : wbLevel >= 4 ? slotsByLevel[4]
        : wbLevel >= 2 ? slotsByLevel[2]
          : slotsByLevel[1];
  const moduleSlots = wbSlots + (researched(5) ? node(5)?.moduleSlots ?? 0 : 0);

  const recipeTierCount = stationParams.workbench.recipeTierLevels.filter(
    (needLevel) => wbLevel >= needLevel,
  ).length;

  const sectorUnlocks = Object.fromEntries(
    sectorConfigs.map((sector) => [sector.id, dockLevel >= sector.dockLevel]),
  ) as Record<SectorId, boolean>;

  const xpFactor = mul([
    owned.has('plaid') ? 1 + frac(relicConfigs.plaid.taskXpPct) : 1,
    active.has('aetherFokus') ? 1 + frac(moduleConfigs.aetherFokus.xpPct) : 1,
  ]);

  return {
    generatorOutputFactor,
    taskPartsFactor,
    flightTimeFactor,
    offlineCapHours,
    stardustFactor,
    moduleSlots,
    recipeTierCount,
    sectorUnlocks,
    xpFactor,
    rareChanceBonus: frac(stationParams.starProjector.rareChancePerLevelPct) * state.stations.starProjector.level,
    stardustPerFlightBonus: stardustFactor - 1,
    expeditionLootFactor: owned.has('kupferKompass')
      ? 1 + frac(relicConfigs.kupferKompass.expeditionLootPct)
      : 1,
    totalYieldFactor: owned.has('ehrenRelikt') ? 1 + frac(relicConfigs.ehrenRelikt.totalYieldPct) : 1,
    flatPartsPerMin: owned.has('pflanzenterrarium') ? relicConfigs.pflanzenterrarium.partsPerMin ?? 0 : 0,
  };
}
