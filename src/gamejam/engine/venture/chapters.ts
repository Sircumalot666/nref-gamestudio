// chapters — Kapitel-Fortschritt + Station-Ausbau (Phase 1) plus Phase-2-
// Laufzeit-Auswertung (evaluateChapters) und Top-Bar-Fortschritts-Daten
// (chapterProgress). ch1 = Generator >= 1 (Warmbild-Bindung der Buehne);
// ch2-5 pruefen ChapterEvidence (Phase-2-Spielbeweise) plus Modul-/
// Forschungs-/Station-Zustand. AUSLOESUNG in Phase 2: NUR ch1/ch2 duerfen
// feuern — ch3-5 sind Phase-3-Reservat: ihre Evidenzen werden aufgezeichnet,
// muessen aber leer bleiben (Reservat-Beweis im Test). Bonus-Verbuchung:
// ch1 (+50 Bauteile, +2 Zellen) bucht sofort auf die Ressourcen, ch2+
// landen im chapterGrants-Spool; ch2 ("Erster Flug": +1 Kupferspule,
// +1 Messing-Ritzel) materialisiert beim Kisten-OEffnen atomar (Phase 2).
// stationUpgrade: Kosten floor(60·1,55^lvl) via costWithLightDay (Leichter
// Tag halbiert AUSSCHLIESSLICH Kosten — Bauteile UND Zellen —, mindestens 1;
// Ertraege bleiben unberuehrt). // @req REQ-GJ-56, REQ-GJ-58, REQ-GJ-69

import {
  chapters as chapterConfigs,
  lighterDay,
  stationLevel,
  stationUpgradeCost,
} from '../../config/jamParameters.ts';
import type {
  ChapterGrant,
  ChapterProgress,
  MaterialId,
  SectorId,
  StationId,
  VentureState,
} from '../ventureTypes.ts';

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
}

/**
 * Zahlt die Upgrade-Kosten (nur Bauteile; Zellen-Kosten gehören Phase-2-
 * Expeditionen) und hebt die Stufe um 1 — inklusive ch1-Trigger, sobald
 * der Generator Stufe 1 erreicht. Unbezahlt/Maximalstufe = No-Op.
 * // @req REQ-GJ-56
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
  const paid: VentureState = {
    ...state,
    resources: { ...state.resources, parts: state.resources.parts - cost },
    stations: { ...state.stations, [stationId]: { level: station.level + 1 } },
  };
  return { state: evaluateChapters(paid, nowMs), paidParts: cost, upgraded: true };
}

/** Bedingungs-Erfuellung eines Kapitels auf Basis des reinen Zustands. // @req REQ-GJ-56 */
export function chapterConditionMet(state: VentureState, chapterId: number): boolean {
  switch (chapterId) {
    case 1:
      return state.stations.generator.level >= 1;
    case 2:
      return state.chapterEvidence.expeditionsCompleted >= 1 && state.chapterEvidence.cratesOpened >= 1;
    case 3:
      return state.chapterEvidence.modulesForged >= 1 && state.modules.some((slot) => slot.moduleId !== null);
    case 4:
      return (
        Object.values(state.research).some((r) => r.unlocked) &&
        state.chapterEvidence.sectorsFlown.includes('s2')
      );
    case 5: {
      const activeModules = state.modules.filter((slot) => slot.moduleId !== null).length;
      const stationsOk = (Object.values(state.stations) as Array<{ level: number }>).every(
        (s) => s.level >= 3,
      );
      return activeModules >= 3 && stationsOk;
    }
    default:
      return false;
  }
}

/**
 * Prueft alle fuenf Kapitel einmalig (idempotent): neu erreichte Kapitel
 * werden als achieved markiert und ihr Bonus gebucht — ch1 direkt auf die
 * Ressourcen, ch2+ in den chapterGrants-Spool. // @req REQ-GJ-56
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

function bookChapter(state: VentureState, chapterId: number, nowMs: number): VentureState {
  const cfg = chapterConfigs.find((c) => c.id === chapterId);
  if (cfg === undefined) return state;
  const chapters: ChapterProgress[] = state.chapters.map((c) =>
    c.chapter === cfg.id ? { ...c, achieved: true, achievedAtMs: nowMs } : c,
  );
  if (cfg.id === 1) {
    // ch1 ist die Phase-1-lebendige Ressourcen-Domain: sofort buchen.
    return {
      ...state,
      chapters,
      resources: {
        parts: state.resources.parts + (cfg.bonusParts ?? 0),
        cells: state.resources.cells + (cfg.bonusCells ?? 0),
        stardust: state.resources.stardust + (cfg.bonusStardust ?? 0),
      },
    };
  }
  // ch2+ landen im Spool; Phase 2/3 materialisiert sie (Feld chapterGrants).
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
  return { ...state, chapters, chapterGrants: [...state.chapterGrants, grant] };
}

/**
 * Phase-2-Laufzeit-Auswertung: NUR Kapitel 1 und 2 duerfen feuern.
 * Kapitel 3-5 sind Phase-3-Reservat — ihre Evidenzen (Module, Forschung,
 * Stationen >= 3) werden aufgezeichnet, loesen aber NIEMALS aus, selbst
 * wenn alle Bedingungen erfuellt waeren (Reservat-Beweis im Test). Neu
 * erreichte Kapitel buchen einmalig (idempotent): ch1 direkt auf die
 * Ressourcen, ch2 in den Grants-Spool mit sofortiger Materialisierung.
 * // @req REQ-GJ-69
 */
export function evaluateChapters(state: VentureState, nowMs: number): VentureState {
  let next = state;
  for (const chapterId of [1, 2] as const) {
    const progress = next.chapters.find((c) => c.chapter === chapterId);
    if (progress === undefined || progress.achieved) continue;
    if (!chapterConditionMet(next, chapterId)) continue;
    next = bookChapter(next, chapterId, nowMs);
  }
  return materializeGrants(next);
}

/**
 * Materialisiert offene Kapitel-Grants: Phase 2 bucht die ch2-Materialien
 * (Kupferspule, Messing-Ritzel) ins Inventar — einmalig via materialized-
 * Flag, atomar mit der ausloesenden Transaktion. Modul-Slots, Relikte und
 * Sektoren-Freigaben der Kapitel 3-5 traegt Phase 3 in die Welt (Reservat).
 * // @req REQ-GJ-65, REQ-GJ-69
 */
function materializeGrants(state: VentureState): VentureState {
  let next = state;
  for (const grant of state.chapterGrants) {
    if (grant.materialized) continue;
    const entries = Object.entries(grant.materials);
    if (entries.length === 0) continue;
    const inventory = { ...next.inventory };
    for (const [materialId, amount] of entries) {
      inventory[materialId as MaterialId] += amount;
    }
    next = {
      ...next,
      inventory,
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
