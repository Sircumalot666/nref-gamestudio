// research — Forschungs-Domain (Phase 3, W4): die sechs reservierten
// Knoten mit ihren NAMEN (jamParameters.researchNodes), ihrem Abhaengig-
// keitsgraph (jamParameters.researchDependencies: 1 wurzelt frei; 2 <- 1;
// 3 <- 1; 4 <- 2 UND 3; 5 <- 4; 6 <- 5) und dem ATOMAREN Kauf: Dep-Check
// und Kostenpruefung VOR jeder Mutation (null Diff bei jeder Ablehnung,
// NREF: ein gescheiterter Versuch bestraft nie), Bauteile via
// costWithLightDay (Leichter-Tag-Faktor 0,5, floor, Minimum 1), Sternen-
// staub UNVERAENDERT voll (rabattfrei, keine Mischkalkulation). Wirksam
// ist jeder Abschluss SOFORT: research[id].unlocked und die gespiegelte,
// aufsteigende researchCompleted-Liste setzen im selben Schritt — der
// naechste deriveBonuses()-Aufruf reflektiert den Effekt ohne Restart.
// // @req REQ-GJ-74

import {
  researchDependencies,
  researchNodes,
} from '../../config/jamParameters.ts';
import type { VentureState } from '../ventureTypes.ts';
import { costWithLightDay } from './chapters.ts';
import {
  buildPendingConstruction,
  evaluatePurchaseTiming,
  type PurchaseTiming,
} from './tempo.ts'; // @req REQ-GJ-105

/** Freundliche, typisierte Ablehnungsgruende eines Kaufversuchs. // @req REQ-GJ-74 */
export type ResearchRefusal =
  | 'unknownNode' // @req REQ-GJ-74
  | 'alreadyCompleted' // @req REQ-GJ-74
  | 'dependencyMissing' // @req REQ-GJ-74
  | 'missingParts' // @req REQ-GJ-74
  | 'missingStardust' // @req REQ-GJ-74
  | 'constructionBusy' // @req REQ-GJ-105 — Bauplatz belegt: freundlich geblockt
  | 'queuedOvernight'; // @req REQ-GJ-105 — fair bezahlt, Wirkung reift ueber Nacht

/** Ergebnis eines Kaufversuchs (Ablehnung => DIESELBE Referenz, null Diff). // @req REQ-GJ-74 */
export interface ResearchPurchaseOutcome {
  state: VentureState; // @req REQ-GJ-74
  purchased: boolean; // @req REQ-GJ-74
  reason: 'ok' | ResearchRefusal; // @req REQ-GJ-74
  nodeId: number | null; // abgeschlossener Knoten (Erfolg) // @req REQ-GJ-74
  paidParts: number; // gebuchte Bauteilkosten (0 bei reiner Ablehnung) // @req REQ-GJ-74
  paidStardust: number; // gebuchter Sternenstaub (0 bei reiner Ablehnung) // @req REQ-GJ-74
  /** Zeit-Verdict (Phase 5B): abwesend bedeutet still instant. // @req REQ-GJ-105 */
  timing?: PurchaseTiming; // @req REQ-GJ-105
}

/** Konfigurierte Vorgaenger eines Knotens (leer = wurzelt frei). // @req REQ-GJ-74 */
export function researchDependenciesOf(nodeId: number): readonly number[] {
  return researchDependencies[nodeId] ?? []; // @req REQ-GJ-74
}

/** Knoten-Konfiguration oder null (unbekannte Id). // @req REQ-GJ-74 */
export function researchNodeConfig(nodeId: number) {
  return researchNodes.find((node) => node.id === nodeId) ?? null; // @req REQ-GJ-74
}

/** Ist der Knoten bereits abgeschlossen? (Spiegel aus researchCompleted.) // @req REQ-GJ-74 */
export function isResearchCompleted(state: VentureState, nodeId: number): boolean {
  return state.research[nodeId]?.unlocked === true; // @req REQ-GJ-74
}

/**
 * Dep-Pruefung: ALLE konfigurierten Vorgaenger muessen abgeschlossen sein
 * (Knoten 4 verlangt sowohl 2 ALS AUCH 3 — beide Reihenfolgen fuehren
 * gleichermaassen zur Freigabe). // @req REQ-GJ-74
 */
export function areResearchDependenciesMet(state: VentureState, nodeId: number): boolean {
  return researchDependenciesOf(nodeId).every((depId) => isResearchCompleted(state, depId)); // @req REQ-GJ-74
}

/**
 * Kaufbar = bekannt, noch offen und dep-frei erfuellt (Kosten prueft der
 * Kauf selbst). // @req REQ-GJ-74
 */
export function isResearchAvailable(state: VentureState, nodeId: number): boolean {
  const cfg = researchNodeConfig(nodeId); // @req REQ-GJ-74
  if (cfg === null) return false; // @req REQ-GJ-74
  if (isResearchCompleted(state, nodeId)) return false; // @req REQ-GJ-74
  return areResearchDependenciesMet(state, nodeId); // @req REQ-GJ-74
}

/**
 * Rang eines Knotens = Tiefe im Abhaengigkeitsgraph (Wurzel = 1, Kind =
 * tiefster Vorgaenger + 1). Defensiv gegen Konfigurations-Zyklen (Be-
 * suchssatz haelt friedlich unten) und unbekannte Ids (friedliche 1).
 * // @req REQ-GJ-105
 */
export function researchRankOf(nodeId: number): number {
  const seen = new Set<number>(); // @req REQ-GJ-105
  const climb = (id: number): number => {
    if (seen.has(id)) return 1; // @req REQ-GJ-105 — Zyklus: friedlich unten halten
    seen.add(id); // @req REQ-GJ-105
    const deps = researchDependencies[id] ?? []; // @req REQ-GJ-105
    if (deps.length === 0) return 1; // @req REQ-GJ-105 — Wurzel
    let deepest = 0; // @req REQ-GJ-105
    for (const dep of deps) deepest = Math.max(deepest, climb(dep)); // @req REQ-GJ-105
    return deepest + 1; // @req REQ-GJ-105
  };
  return climb(nodeId); // @req REQ-GJ-105
}

/**
 * Naht (Phase 5B, W5): schaltet einen Forschungs-Knoten frei — Forschungs-
 * markierung UND Spiegelliste in EINEM Schritt; die EINE Freischalt-Lo-
 * gik fuer Sofort-Kauf UND Morgen-Claim. Unbekannte Ids bleiben wirkungs-
 * los (Defensiv-Naht, null Diff). // @req REQ-GJ-105
 */
export function applyResearchUnlock(state: VentureState, nodeId: number): VentureState {
  const cfg = researchNodeConfig(nodeId); // @req REQ-GJ-105
  if (cfg === null) return state; // @req REQ-GJ-105 — unbekannt: null Diff
  const mergedCompleted = new Set(state.researchCompleted); // @req REQ-GJ-105
  mergedCompleted.add(nodeId); // @req REQ-GJ-105
  return {
    ...state,
    research: { ...state.research, [nodeId]: { unlocked: true } }, // @req REQ-GJ-105
    researchCompleted: [...mergedCompleted].sort((a, b) => a - b), // @req REQ-GJ-105
  };
}

/**
 * Schliesst einen Forschungs-Knoten ATOMAR ab: Dep-Check und Kostenpruefung
 * gehen jeder Mutation vorausan (Ablehnung => dieselbe Referenz, null
 * Diff); der Erfolg bucht Bauteile (via costWithLightDay, Leichter Tag
 * faktor 0,5, floor, Minimum 1) und Sternenstaub (exakt reserviert, rabatt-
 * frei) in EINEM Schritt und markiert den Knoten in research UND der
 * aufsteigenden researchCompleted-Liste — Sofortwirksamkeit: der naechste
 * deriveBonuses()-Aufruf sieht den Effekt. Phase 5B (W5): die Timing-Ent-
 * scheidung faellt VOR der Freischaltung — Rang 1 sofort, hoehere Raenge
 * reifen ueber Nacht (Kosten bleiben dabei SOFORT fair gebucht), ein be-
 * gesetzter Bauplatz blockt freundlich mit null Diff.
 * // @req REQ-GJ-74, REQ-GJ-105
 */
export function purchaseResearch(state: VentureState, nodeId: number): ResearchPurchaseOutcome {
  const cfg = researchNodeConfig(nodeId); // @req REQ-GJ-74
  if (cfg === null) {
    return { state, purchased: false, reason: 'unknownNode', nodeId: null, paidParts: 0, paidStardust: 0 }; // @req REQ-GJ-74
  }
  if (isResearchCompleted(state, nodeId)) {
    return { state, purchased: false, reason: 'alreadyCompleted', nodeId: null, paidParts: 0, paidStardust: 0 }; // @req REQ-GJ-74
  }
  if (!areResearchDependenciesMet(state, nodeId)) {
    return { state, purchased: false, reason: 'dependencyMissing', nodeId: null, paidParts: 0, paidStardust: 0 }; // @req REQ-GJ-74
  }
  const partsCost = costWithLightDay(cfg.parts, state.lighterDay); // @req REQ-GJ-74
  if (state.resources.parts < partsCost) {
    return { state, purchased: false, reason: 'missingParts', nodeId: null, paidParts: 0, paidStardust: 0 }; // @req REQ-GJ-74
  }
  if (state.resources.stardust < cfg.stardust) {
    return { state, purchased: false, reason: 'missingStardust', nodeId: null, paidParts: 0, paidStardust: 0 }; // @req REQ-GJ-74
  }

  // Ausbau-Timing (Phase 5B, W5): VOR der Freischaltung entscheidet die
  // Reifungs-Regel; die Kosten bleiben in JEDEM Fall sofort fair gebucht
  // (Sternenstaub rabattfrei, Bauteile via Leichtetag). // @req REQ-GJ-105
  const timing = evaluatePurchaseTiming('research', {
    targetLevel: nodeId, // @req REQ-GJ-105 — die Forschung liest den Rang, nicht die Stufe
    rank: researchRankOf(nodeId), // @req REQ-GJ-105
    busy: state.pendingConstruction !== null && state.pendingConstruction !== undefined, // @req REQ-GJ-105
  });
  if (timing === 'blocked-busy') {
    // Besetzter Bauplatz: freundliche Ablehnung, NULL Diff (gar nichts
    // gebucht). // @req REQ-GJ-105
    return { state, purchased: false, reason: 'constructionBusy', nodeId: null, paidParts: 0, paidStardust: 0, timing }; // @req REQ-GJ-105
  }
  if (timing === 'overnight') {
    // Ueber-Nacht-Forschung: Kosten JETZT fair, Freischaltung ERST nach
    // der Reifung (claimFinishedConstruction). Der Schema-Slot traegt die
    // Knoten-Id doppelt kodiert: refId als String, targetLevel als Zahl
    // (das Feld heisst schema-fest targetLevel). // @req REQ-GJ-105
    const debited: VentureState = {
      ...state,
      resources: {
        ...state.resources,
        parts: state.resources.parts - partsCost, // @req REQ-GJ-105
        stardust: state.resources.stardust - cfg.stardust, // @req REQ-GJ-105
      },
      pendingConstruction: buildPendingConstruction(state, 'research', String(nodeId), nodeId), // @req REQ-GJ-105
    };
    return { state: debited, purchased: false, reason: 'queuedOvernight', nodeId: null, paidParts: partsCost, paidStardust: cfg.stardust, timing }; // @req REQ-GJ-105
  }
  // Sofort-Kauf (unveraendertes Verhalten): ATOMARE Buchung — Kostenabzug
  // + Knoten-Markierung + Spiegelliste in EINEM neuen Zustand (kein teil-
  // weise bezahlter Zustand moeglich). // @req REQ-GJ-74, REQ-GJ-105
  const debitedInstant: VentureState = {
    ...state,
    resources: {
      ...state.resources,
      parts: state.resources.parts - partsCost, // @req REQ-GJ-74
      stardust: state.resources.stardust - cfg.stardust, // @req REQ-GJ-74
    },
  };
  return {
    state: applyResearchUnlock(debitedInstant, nodeId), // @req REQ-GJ-105 — EINE Freischalt-Naht
    purchased: true,
    reason: 'ok',
    nodeId,
    paidParts: partsCost,
    paidStardust: cfg.stardust,
    timing, // @req REQ-GJ-105
  };
}
