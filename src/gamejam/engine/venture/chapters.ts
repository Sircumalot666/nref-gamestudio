// chapters — Kapitel-Fortschritt + Station-Ausbau (Phase 1) plus Laufzeit-
// Auswertung (evaluateChapters) und Top-Bar-Fortschritts-Daten
// (chapterProgress). ch1 = Generator >= 1 (Warmbild-Bindung der Buehne);
// ch2 prueft ChapterEvidence (Phase-2-Spielbeweise); Phase 3 (W6) lifet die
// Reservierung: ch3 = Modul geschmiedet UND ausgeruestet (ueber BEIDE Raende),
// ch4 = erste Forschung UND Sektor 2 angeflogen, ch5 = 3 aktive Module UND
// alle 4 Stationen >= Stufe 3. Jede Auszahlung ist ATOMAR und idempotent:
// der Paid-Flag (chapterBonusPaid) wird im SELBEN Schritt gesetzt wie die
// Bonusbuchung; Evaluation prueft den Flag VOR der Bedingung — schwankende
// Gate-Zustaende loesen nie doppelt aus (gezahlt bleibt gezahlt, NREF).
// Bonus-Verbuchung: ch1 (+50 Bauteile, +2 Zellen) bucht sofort auf die
// Ressourcen, ch2+ landen im chapterGrants-Spool; ch2 ("Erster Flug":
// +1 Kupferspule, +1 Messing-Ritzel) materialisiert beim Kisten-OEffnen
// atomar, ch3/ch4/ch5 zahlt die Laufzeit-Stufe 1:1 aus (Universal-Buchung
// der Ressourcen-Anteile, Ehren-Relikt dauerhaft ins Regal, Sektor-Frei-
// gabe liest derived aus dem Grant). stationUpgrade: Kosten
// floor(60·1,55^lvl) via costWithLightDay (Leichter Tag halbiert
// AUSSCHLIESSLICH Kosten — Bauteile UND Zellen —, mindestens 1; Ertraege
// bleiben unberuehrt). Phase 5B (W5): Stufe-1-Ausbauten erfolgen sofort,
// groessere reifen ueber Nacht im pendingConstruction-Slot (Kosten bleiben
// dabei SOFORT fair gebucht). // @req REQ-GJ-56, REQ-GJ-58, REQ-GJ-69, REQ-GJ-76, REQ-GJ-105

import {
  chapters as chapterConfigs,
  lighterDay,
  stationLevel,
  stationUpgradeCost,
} from '../../config/jamParameters.ts';
import {
  buildPendingConstruction,
  evaluatePurchaseTiming,
  type PurchaseTiming,
} from './tempo.ts'; // @req REQ-GJ-105
import type {
  ChapterGrant,
  ChapterProgress,
  MaterialId,
  ModuleId,
  RelicId,
  SectorId,
  StationId,
  VentureState,
} from '../ventureTypes.ts';
import { normalEquippedModules } from '../ventureTypes.ts';

/**
 * Leichter Tag: floor(base · 0,5), MINDESTENS 1 — gilt fuer KOSTEN
 * (Stationen-Bauteile UND Expeditions-Zellen), niemals fuer Ertraege.
 * // @req REQ-GJ-56
 */
export function costWithLightDay(base: number, lighterDayActive: boolean): number {
  if (!lighterDayActive) return base;
  return Math.max(1, Math.floor(base * lighterDay.costFactor)); // @req REQ-GJ-56
}

/** Aktuelle Ausbau-Kosten einer Station in Bauteilen (Leichter Tag inklusive). // @req REQ-GJ-56 */
export function stationUpgradeCostFor(state: VentureState, stationId: StationId): number {
  return costWithLightDay(stationUpgradeCost(state.stations[stationId].level), state.lighterDay);
}

/** Ergebnis eines Stations-Ausbaus. // @req REQ-GJ-56 */
export interface StationUpgradeOutcome {
  state: VentureState;
  paidParts: number;
  upgraded: boolean;
  /** Zeit-Verdict (Phase 5B): abwesend bedeutet still instant. // @req REQ-GJ-105 */
  timing?: PurchaseTiming; // @req REQ-GJ-105
}

/**
 * Naht (Phase 5B, W5): setzt die ABSOLUTE Zielstufe einer Station und
 * evaluiert die Kapitel-Gates im selben Schritt — die EINE Freischalt-
 * logik fuer Sofort-Ausbau UND Morgen-Claim (kein zweiter Wahrheitsbe-
 * reich). // @req REQ-GJ-105
 */
export function applyStationLevel(
  state: VentureState,
  stationId: StationId,
  targetLevel: number,
  nowMs: number,
): VentureState {
  const lifted: VentureState = {
    ...state,
    stations: { ...state.stations, [stationId]: { level: targetLevel } }, // @req REQ-GJ-105
  };
  return evaluateChapters(lifted, nowMs); // @req REQ-GJ-105 — Gates sofort wach
}

/**
 * Zahlt die Upgrade-Kosten (nur Bauteile; Zellen-Kosten gehören Phase-2-
 * Expeditionen) und hebt die Stufe um 1 — inklusive ch1-Trigger, sobald
 * der Generator Stufe 1 erreicht. Unbezahlt/Maximalstufe = No-Op.
 * Phase 5B (W5): die Timing-Entscheidung faellt VOR jeder Freischal-
 * tung — kleine Stufen sofort, groessere reifen ueber Nacht im pending-
 * Construction-Slot (Kosten bleiben dabei SOFORT fair gebucht), ein be-
 * gesetzter Bauplatz blockt freundlich mit null Diff.
 * // @req REQ-GJ-56, REQ-GJ-105
 */
export function stationUpgrade(
  state: VentureState,
  stationId: StationId,
  nowMs: number,
): StationUpgradeOutcome {
  const station = state.stations[stationId];
  if (station.level >= stationLevel.max) {
    return { state, paidParts: 0, upgraded: false };
  }
  const cost = costWithLightDay(stationUpgradeCost(station.level), state.lighterDay);
  if (state.resources.parts < cost) {
    return { state, paidParts: 0, upgraded: false };
  }
  // Ausbau-Timing (Phase 5B, W5): die Entscheidung faellt VOR jeder Frei-
  // schaltung; die Kosten bleiben in JEDEM Fall sofort fair gebucht (Gross-
  // Ausbau zahlt heute, wirkt morgen — nie eine Streckfallen-Frist, nie
  // eine Strafe). // @req REQ-GJ-105
  const timing = evaluatePurchaseTiming('station', {
    targetLevel: station.level + 1, // @req REQ-GJ-105
    rank: 0, // @req REQ-GJ-105 — die Stations-Domain liest die Stufe, nicht den Rang
    busy: state.pendingConstruction !== null && state.pendingConstruction !== undefined, // @req REQ-GJ-105
  });
  if (timing === 'blocked-busy') {
    // Besetzter Bauplatz: freundliche Ablehnung, NULL Diff (auch kein
    // Geld — der Kauf wurde gar nicht angenommen). // @req REQ-GJ-105
    return { state, paidParts: 0, upgraded: false, timing }; // @req REQ-GJ-105
  }
  if (timing === 'overnight') {
    // Ueber-Nacht-Bau: Kosten JETZT fair, Stufe ERST nach der Reifung
    // (claimFinishedConstruction); der Bauposten merkt sich Zielstufe
    // und Folgetag. // @req REQ-GJ-105
    const debited: VentureState = {
      ...state,
      resources: { ...state.resources, parts: state.resources.parts - cost }, // @req REQ-GJ-105
      pendingConstruction: buildPendingConstruction(state, 'station', stationId, station.level + 1), // @req REQ-GJ-105
    };
    return { state: debited, paidParts: cost, upgraded: false, timing }; // @req REQ-GJ-105
  }
  const paid: VentureState = {
    ...state,
    resources: { ...state.resources, parts: state.resources.parts - cost },
  };
  return {
    state: applyStationLevel(paid, stationId, station.level + 1, nowMs), // @req REQ-GJ-105 — EINE Freischalt-Naht
    paidParts: cost,
    upgraded: true,
    timing, // @req REQ-GJ-105
  };
}

/**
 * Aktive Module ueber BEIDE Raender (Phase-3-Rack + Legacy-Werkbank-Slots)
 * als DISTINCT-Id-Menge — EIN Wahrheitsbereich, identisch zur Doppelequip-
 * Regel der Schmiede (forge.ts lokal gespiegelt, kein Import-Zyklus).
 * // @req REQ-GJ-76
 */
function occupiedModuleIds(state: VentureState): Set<ModuleId> {
  const active = new Set<ModuleId>(); // @req REQ-GJ-76
  for (const moduleId of normalEquippedModules(state)) {
    if (moduleId !== null) active.add(moduleId); // @req REQ-GJ-76
  }
  for (const slot of state.modules) {
    if (slot.moduleId !== null) active.add(slot.moduleId); // @req REQ-GJ-76
  }
  return active; // @req REQ-GJ-76
}

/** Bedingungs-Erfuellung eines Kapitels auf Basis des reinen Zustands. // @req REQ-GJ-56 */
export function chapterConditionMet(state: VentureState, chapterId: number): boolean {
  switch (chapterId) {
    case 1:
      return state.stations.generator.level >= 1;
    case 2:
      return state.chapterEvidence.expeditionsCompleted >= 1 && state.chapterEvidence.cratesOpened >= 1;
    case 3:
      // Modul geschmiedet UND (irgendwo) ausgeruestet — Phase-3-Gate (W6).
      return state.chapterEvidence.modulesForged >= 1 && occupiedModuleIds(state).size >= 1; // @req REQ-GJ-76
    case 4:
      return (
        Object.values(state.research).some((r) => r.unlocked) &&
        state.chapterEvidence.sectorsFlown.includes('s2')
      );
    case 5: {
      // 3 AKTIVE Modul-Slots (beide Raender, distinct) UND alle 4 Stationen
      // auf Stufe >= 3 — Phase-3-Gate (W6).
      const activeModules = occupiedModuleIds(state).size; // @req REQ-GJ-76
      const stationsOk = (Object.values(state.stations) as Array<{ level: number }>).every(
        (s) => s.level >= 3,
      );
      return activeModules >= 3 && stationsOk;
    }
    default:
      return false;
  }
}

function bookChapter(state: VentureState, chapterId: number, nowMs: number): VentureState {
  const cfg = chapterConfigs.find((c) => c.id === chapterId);
  if (cfg === undefined) return state;
  const chapters: ChapterProgress[] = state.chapters.map((c) =>
    c.chapter === cfg.id ? { ...c, achieved: true, achievedAtMs: nowMs } : c,
  );
  // Idempotenz-Anker (W6): der Paid-Flag wird IM SELBSTEN Schritt gesetzt
  // wie die Bonus-Buchung — Evaluation prueft ihn VOR der Bedingung, schock-
  // wellende Gate-Zustaende loesen nie doppelt aus (gezahlt bleibt gezahlt).
  // // @req REQ-GJ-76
  const paidSet = new Set(state.chapterBonusPaid); // @req REQ-GJ-76
  paidSet.add(cfg.id); // @req REQ-GJ-76
  const chapterBonusPaid = [...paidSet].sort((a, b) => a - b); // @req REQ-GJ-76
  if (cfg.id === 1) {
    // ch1 ist die Phase-1-lebendige Ressourcen-Domain: sofort buchen.
    return {
      ...state,
      chapters,
      chapterBonusPaid, // @req REQ-GJ-76
      resources: {
        parts: state.resources.parts + (cfg.bonusParts ?? 0),
        cells: state.resources.cells + (cfg.bonusCells ?? 0),
        stardust: state.resources.stardust + (cfg.bonusStardust ?? 0),
      },
    };
  }
  // ch2+ landen im Spool; die Laufzeit materialisiert sie (Feld
  // chapterGrants). Phase 3 (W6) zahlt ch3/ch4/ch5 1:1 aus: die
  // materializeGrants-Stufe verbucht parts/cells/stardust universell,
  // das Ehren-Relikt dauerhaft ins Regal und die Sektor-Freigabe liesst
  // derived direkt aus dem Grant. // @req REQ-GJ-76
  const grant: ChapterGrant = {
    chapter: cfg.id,
    parts: cfg.bonusParts ?? 0,
    cells: cfg.bonusCells ?? 0,
    stardust: cfg.bonusStardust ?? 0,
    materials: cfg.bonusMaterials ?? {},
    moduleSlots: cfg.bonusModuleSlots ?? 0,
    relic: cfg.bonusRelic ?? null,
    unlockSector: (cfg.unlockSector as SectorId | undefined) ?? null,
    grantedAtMs: nowMs,
    materialized: false,
  };
  return { ...state, chapters, chapterBonusPaid, chapterGrants: [...state.chapterGrants, grant] }; // @req REQ-GJ-76
}

/**
 * Prueft alle fuenf Kapitel einmalig (idempotent): neu erreichte Kapitel
 * werden als achieved markiert, der Paid-Flag gesetzt und ihr Bonus in den
 * chapterGrants-Spool gestellt — ch1 direkt auf die Ressourcen. // @req REQ-GJ-56, REQ-GJ-76
 */
export function checkChapters(state: VentureState, nowMs: number): VentureState {
  let next = state;
  for (const cfg of chapterConfigs) {
    const progress = next.chapters.find((c) => c.chapter === cfg.id);
    if (progress === undefined || progress.achieved) continue;
    if (!chapterConditionMet(next, cfg.id)) continue;
    next = bookChapter(next, cfg.id, nowMs);
  }
  return next;
}

/**
 * Phase-3-Laufzeit-Auswertung: ALLE fuenf Kapitel duerfen feuern (die
 * Phase-2-Reservierung von ch3-5 ist mit Phase 3 abgeloetzt). Neu erreich-
 * te Kapitel buchen einmalig (idempotent): ch1 direkt auf die Ressourcen,
 * ch2+ in den Grants-Spool mit SOFORTIGER Materialisierung im selben
 * Schritt — Bonus und Paid-Flag teilen EINE Transaktion (kein Crash-Fen-
 * ster mit Bonus-ohne-Flag). // @req REQ-GJ-69, REQ-GJ-76
 */
export function evaluateChapters(state: VentureState, nowMs: number): VentureState {
  let next = state;
  for (const chapterId of [1, 2, 3, 4, 5] as const) { // @req REQ-GJ-76
    const progress = next.chapters.find((c) => c.chapter === chapterId);
    if (progress === undefined || progress.achieved) continue;
    if (!chapterConditionMet(next, chapterId)) continue;
    next = bookChapter(next, chapterId, nowMs);
  }
  return materializeGrants(next);
}

/**
 * Materialisiert offene Kapitel-Grants ATOMAR im selben Schritt wie die
 * ausloesende Transaktion: Phase 2 verbucht die ch2-MATERIALIEN ins Inven-
 * tar; Phase 3 (W6) zahlt zusaetzlich die Bauteile/Zellen/Sternenstaub-
 * Anteile JEDES Grants universal aus (ch3: +100/+5, ch4: +15 Staub), leiht
 * das Ehren-Relikt DAUERHAFT ins Regal (nie doppelt, nie Verlust — NREF)
 * und belaesst Modul-Slot- sowie Sektor-Freigaben der dynamischen Ableitung
 * (derived liest Grants direkt). Einmalig via materialized-Flag.
 * // @req REQ-GJ-65, REQ-GJ-69, REQ-GJ-76
 */
function materializeGrants(state: VentureState): VentureState {
  let next = state;
  for (const grant of state.chapterGrants) {
    if (grant.materialized) continue;
    const entries = Object.entries(grant.materials);
    const resourceDelta =
      grant.parts !== 0 || grant.cells !== 0 || grant.stardust !== 0; // @req REQ-GJ-76
    const relicPending =
      grant.relic !== null && !next.relics.includes(grant.relic); // @req REQ-GJ-76
    if (entries.length === 0 && !resourceDelta && !relicPending) continue;
    const inventory = { ...next.inventory };
    for (const [materialId, amount] of entries) {
      inventory[materialId as MaterialId] += amount;
    }
    next = {
      ...next,
      inventory,
      resources: {
        ...next.resources,
        parts: next.resources.parts + grant.parts, // @req REQ-GJ-76
        cells: next.resources.cells + grant.cells, // @req REQ-GJ-76
        stardust: next.resources.stardust + grant.stardust, // @req REQ-GJ-76
      },
      relics: relicPending ? [...next.relics, grant.relic as RelicId] : next.relics, // @req REQ-GJ-76
      chapterGrants: next.chapterGrants.map((g) =>
        g === grant ? { ...g, materialized: true } : g,
      ),
    };
  }
  return next;
}

/** Kapitel-Fortschritt der Top-Bar als reine Daten (W7): aktives Kapitel,
 * Schritte (ch1: Generator-Stufe 0/1; ch2: 0/2 Schritte [Expedition,
 * Kiste]) und die ehrliche Phase-3-Markierung fuer ch3-5 — kein Fake-
 * Fortschritt, keine Attrappe. // @req REQ-GJ-69 */
export interface ChapterProgressData {
  active: number; // aktives (erstes offenes) Kapitel 1..5 // @req REQ-GJ-69
  steps: number | null; // erfuellte Schritte; null = Phase-3-Reservat // @req REQ-GJ-69
  totalSteps: number | null; // 1 (ch1) bzw. 2 (ch2); null = Reservat // @req REQ-GJ-69
  phase3: boolean; // ehrliche Markierung ch3-5 (Reservat Phase 3) // @req REQ-GJ-69
  title: string; // Klartext-Titel des aktiven Kapitels // @req REQ-GJ-69
}

/**
 * Kapitel-Fortschritt fuer die Top-Bar: ch1 als Generator-Stufe (0/1),
 * ch2 als Zwei-Schritte-Fortschritt (Expedition abgeschlossen / Kiste
 * geoeffnet), ch3-5 dezent als Phase-3-Reservat markiert — Evidenzen und
 * Bedingungsdaten bleiben sichtbar, ohne vorgetaeuschten Fortschritt.
 * // @req REQ-GJ-69
 */
export function chapterProgress(state: VentureState): ChapterProgressData {
  const firstOpen = state.chapters.find((c) => !c.achieved);
  const active = firstOpen?.chapter ?? 5; // @req REQ-GJ-69
  const cfg = chapterConfigs.find((c) => c.id === active);
  const title = cfg?.title ?? '';
  if (active >= 3) {
    return { active, steps: null, totalSteps: null, phase3: true, title }; // @req REQ-GJ-69
  }
  if (active === 1) {
    const generatorDone = state.stations.generator.level >= 1 ? 1 : 0; // @req REQ-GJ-69
    return { active, steps: generatorDone, totalSteps: 1, phase3: false, title };
  }
  const expeditionDone = state.chapterEvidence.expeditionsCompleted >= 1 ? 1 : 0; // @req REQ-GJ-69
  const crateDone = state.chapterEvidence.cratesOpened >= 1 ? 1 : 0; // @req REQ-GJ-69
  return {
    active,
    steps: expeditionDone + crateDone,
    totalSteps: 2,
    phase3: false,
    title,
  };
}
