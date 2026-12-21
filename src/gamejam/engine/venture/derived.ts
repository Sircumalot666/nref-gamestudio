// derived — EINE zentrale, reine Funktion leitet saemtliche Multiplikatoren
// ab (Phase 1, W4). Kein anderes Modul rechnet Boni selbst: Alle Prozente
// kommen ausschliesslich aus config/jamParameters.ts (Module, Relikte,
// Forschung, Stationen, Rang). Die Faktoren bleiben intern Float; die EINE
// Rundungsstelle sitzt an der jeweiligen Buchungsgrenze (LEKTION P3):
// Generator-Kanal in generatorRatePerMin, Aufgaben/XP in floor(base*Faktor).
// Phase 3 (W2/W3): das Ausruestungs-Rack speist dieselben Ketten, die
// Slot-Freischaltung folgt der kanonischen Regel (Werkbank-Schiene +
// Beschleuniger-Konto, Cap 4) und der flache Bonus-Material-Kanal kommt
// hinzu. SIGNATUR-STABILITAET FUER E2: Forschungs- und Relikt-Quellen
// haengen spaeter NUR an denselben Ketten an (additive Terme, kein
// zweites Rechzentrum) — das Objekt bleibt offen fuer zusaetzliche
// Kanalfelder ohne Umbau der Aufrufer.
// // @req REQ-GJ-58, REQ-GJ-72, REQ-GJ-73

import {
  cadence as cadenceParams,
  moduleSlotsForWorkbenchLevel,
  moduleSlotsHardCap,
  modules as moduleConfigs,
  offline as offlineParams,
  rank as rankParams,
  relics as relicConfigs,
  researchNodes,
  sectors as sectorConfigs,
  stations as stationParams,
} from '../../config/jamParameters.ts';
import {
  normalEquippedModules,
  type ModuleId,
  type RelicId,
  type SectorId,
  type VentureState,
} from '../ventureTypes.ts';
import { dayIsoOf } from './tasks.ts';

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
  /** Bonus-Material je Flug (flach): Magnet-Greifer +1, sonst 0. // @req REQ-GJ-73 */
  bonusMaterialPerFlight: number;
  /**
   * Signal-Intervall als GANZZAHLIGER Prozentanteil der Basis (40..100):
   * Projektor-Verkuerzung (linear, Boden 40 %) und Sternkarten-Verkuerzung
   * (multiplikativ) wirken GEMEINSAM unter dem EINEN minSignalFactor-Boden.
   * // @req REQ-GJ-75
   */
  skylightIntervalPercent: number;
  /**
   * Material-Chancenzuschlag des Kupfer-Kompasses in Prozentpunkten (flach,
   * additiv je Tabellen-Chance, Cap 100 % beim Verbraucher).
   * // @req REQ-GJ-75
   */
  materialChanceBonusPct: number;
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
 * Resonanz-Faktor des Takt-Bonus (Phase 4A, Staffel B): 1 + resonancePct/100
 * (konfiguriert 15 % -> 1,15), sobald bonusClaims.taktDays den dayKey von
 * nowMs fuehrt, sonst neutral 1. Rein (nur Zustand + Zeitpunkt); die
 * Tagesbegrenzung lebt allein im dayKey-Vergleich (lazy beim Lesen, kein
 * Timer) — am Folgetag ist der Key vorbei und die Resonanz verstummt. Die
 * EINE Rundungsstelle bleibt an der Buchungsgrenze (floor), nicht hier.
 * // @req REQ-GJ-82
 */
function taktResonanceFactor(state: VentureState, nowMs: number): number {
  return state.bonusClaims.taktDays.includes(dayIsoOf(nowMs))
    ? 1 + cadenceParams.taktBonus.resonancePct / 100 // @req REQ-GJ-82
    : 1;
}

/**
 * Reine Bonus-Ableitung: gleicher Input-Zustand erzeugt identisches
 * Boni-Objekt, keine Seiteneffekte. Phase 4A (Staffel B): der optionale
 * Zeitanker `nowMs` aktiviert die Generator-RESONANZ — ist der Takt-Bonus
 * des HEUTIGEN Kalendertags verbucht (bonusClaims.taktDays enthaelt den
 * dayKey), wirken zusaetzlich cadence.taktBonus.resonancePct Prozent auf
 * den Bauteile-pro-Minute-Kanal, MULTIPLIKATIV in die bestehende Faktor-
 * kette (Rang/Module/Forschung) eingefalten; die EINE Rundungsstelle
 * bleibt an der Buchungsgrenze (generatorRatePerMin, floor). Der Effekt
 * wirkt natuerlich bis Tagesende — der dayKey-Vergleich ersetzt jeden
 * Timer; am Folgetag ist der Key vorbei und die Resonanz verstummt. Ohne
 * Zeitanker (oder ohne heutigen Takt-Eintrag) bleibt alles bitidentisch
 * zum bisherigen Verhalten. // @req REQ-GJ-58, REQ-GJ-82
 */
export function deriveBonuses(state: VentureState, nowMs: number = Date.now()): DerivedBoni {
  const active = new Set<ModuleId>();
  for (const slot of state.modules) {
    if (slot.moduleId !== null) active.add(slot.moduleId);
  }
  // Phase-3-Ausruestungs-Rack (W2) fliesst in DENSELBEN Aktivismengriff ein:
  // beide Raender bilden gemeinsam EINEN Wahrheitsbereich (Set dedupliziert).
  // // @req REQ-GJ-72
  for (const moduleId of normalEquippedModules(state)) {
    if (moduleId !== null) active.add(moduleId); // @req REQ-GJ-72
  }
  const owned = new Set<RelicId>(state.relics);
  const researched = (id: number): boolean => state.research[id]?.unlocked === true;
  const node = (id: number) => researchNodes.find((n) => n.id === id);

  const generatorTerms = [
    active.has('kupferRegler') ? 1 + frac(moduleConfigs.kupferRegler.generatorPct) : 1,
    active.has('aetherFokus') ? 1 + frac(moduleConfigs.aetherFokus.generatorPct) : 1,
    researched(1) ? 1 + frac(node(1)?.generatorPct) : 1,
  ]; // @req REQ-GJ-58
  // Generator-Resonanz (Phase 4A, Staffel B): der Takt-Bonus des HEUTIGEN
  // Kalendertags (bonusClaims.taktDays enthaelt den dayKey von nowMs)
  // faellt den Resonanz-Faktor MULTIPLIKATIV an das Ende derselben Fakto-
  // rkette — ohne heutigen Takt-Eintrag liefert der Helper neutral 1 und
  // das Ergebnis bleibt bitidentisch. Die EINE Rundungsstelle bleibt an
  // der Buchungsgrenze (generatorRatePerMin, floor).
  // // @req REQ-GJ-82
  generatorTerms.push(taktResonanceFactor(state, nowMs)); // @req REQ-GJ-82
  const generatorOutputFactor = mul(generatorTerms); // @req REQ-GJ-58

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
  // Kanonische Freischaltregel (W2): EIN Slot-Konto — Werkbank-Schiene als
  // alleinige Basis, Beschleuniger (Forschung n5, Kapitel-4-Grants) additiv
  // auf DEMSELBEN Konto, hart gedeckelt auf moduleSlotsHardCap.
  // // @req REQ-GJ-72
  let acceleratorSlots = researched(5) ? node(5)?.moduleSlots ?? 0 : 0; // @req REQ-GJ-72
  for (const grant of state.chapterGrants) {
    if (grant.chapter === 4) acceleratorSlots += grant.moduleSlots; // @req REQ-GJ-72
  }
  const moduleSlots = Math.min(
    moduleSlotsHardCap,
    moduleSlotsForWorkbenchLevel(wbLevel) + acceleratorSlots, // @req REQ-GJ-72
  );

  const recipeTierCount = stationParams.workbench.recipeTierLevels.filter(
    (needLevel) => wbLevel >= needLevel,
  ).length;

  // Sektor-Freigaben: Dock-Schiene ODER verliehene Kapitel-Freigaben (W6,
  // ch5 unlockSector) — EINE Wahrheit bleibt hier, kein zweites Tor.
  // // @req REQ-GJ-58, REQ-GJ-76
  const grantedSectors = new Set<SectorId>(
    state.chapterGrants.flatMap((grant) => (grant.unlockSector === null ? [] : [grant.unlockSector])),
  ); // @req REQ-GJ-76
  const sectorUnlocks = Object.fromEntries(
    sectorConfigs.map((sector) => [
      sector.id,
      dockLevel >= sector.dockLevel || grantedSectors.has(sector.id), // @req REQ-GJ-76
    ]),
  ) as Record<SectorId, boolean>;

  // Signal-Intervall (W3/W5): Projektor-Verkuerzung (linear je Stufe, Boden
  // 40 %) mal Sternkarten-Verkuerzung (multiplikative Reduktionskette),
  // GEMEINSAM unter dem einen minSignalFactor-Boden — Ganzzahl-Prozent,
  // keine Float-Drift. Ohne Sternenkarte bitgleich zur alten Formel.
  // // @req REQ-GJ-75
  const projectorPercent = Math.max(
    Math.round(stationParams.starProjector.minSignalFactor * 100),
    100 - stationParams.starProjector.signalIntervalReductionPerLevelPct * state.stations.starProjector.level,
  ); // @req REQ-GJ-75
  const mapCutPct = owned.has('sternenkarte') ? relicConfigs.sternenkarte.skylightIntervalPct ?? 0 : 0; // @req REQ-GJ-75
  const skylightIntervalPercent = Math.max(
    Math.round(stationParams.starProjector.minSignalFactor * 100),
    Math.floor((projectorPercent * (100 - mapCutPct)) / 100), // @req REQ-GJ-75
  );

  // Kupfer-Kompass (W3/W5): erhoeht die Material-Chancen additiv um
  // Prozentpunkte (Cap 100 % trifft der Verbraucher in expeditions.ts).
  // // @req REQ-GJ-75
  const materialChanceBonusPct = owned.has('kupferKompass')
    ? relicConfigs.kupferKompass.expeditionLootPct ?? 0 // @req REQ-GJ-75
    : 0;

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
    bonusMaterialPerFlight: active.has('magnetGreifer')
      ? moduleConfigs.magnetGreifer.bonusMaterialPerFlight ?? 0 // @req REQ-GJ-73
      : 0,
    skylightIntervalPercent, // @req REQ-GJ-75
    materialChanceBonusPct, // @req REQ-GJ-75
  };
}
