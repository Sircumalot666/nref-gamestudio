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

/** Freundliche, typisierte Ablehnungsgruende eines Kaufversuchs. // @req REQ-GJ-74 */
export type ResearchRefusal =
  | 'unknownNode' // @req REQ-GJ-74
  | 'alreadyCompleted' // @req REQ-GJ-74
  | 'dependencyMissing' // @req REQ-GJ-74
  | 'missingParts' // @req REQ-GJ-74
  | 'missingStardust'; // @req REQ-GJ-74

/** Ergebnis eines Kaufversuchs (Ablehnung => DIESELBE Referenz, null Diff). // @req REQ-GJ-74 */
export interface ResearchPurchaseOutcome {
  state: VentureState; // @req REQ-GJ-74
  purchased: boolean; // @req REQ-GJ-74
  reason: 'ok' | ResearchRefusal; // @req REQ-GJ-74
  nodeId: number | null; // abgeschlossener Knoten (Erfolg) // @req REQ-GJ-74
  paidParts: number; // gebuchte Bauteilkosten (0 bei Ablehnung) // @req REQ-GJ-74
  paidStardust: number; // gebuchter Sternenstaub (0 bei Ablehnung) // @req REQ-GJ-74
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
 * Schliesst einen Forschungs-Knoten ATOMAR ab: Dep-Check und Kostenpruefung
 * gehen jeder Mutation vorausan (Ablehnung => dieselbe Referenz, null
 * Diff); der Erfolg bucht Bauteile (via costWithLightDay, Leichter Tag
 * faktor 0,5, floor, Minimum 1) und Sternenstaub (exakt reserviert, rabatt-
 * frei) in EINEM Schritt und markiert den Knoten in research UND der
 * aufsteigenden researchCompleted-Liste — Sofortwirksamkeit: der naechste
 * deriveBonuses()-Aufruf sieht den Effekt. // @req REQ-GJ-74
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

  // ATOMARE Buchung: Kostenabzug + Knoten-Markierung + Spiegelliste in
  // EINEM neuen Zustand (kein teilweise bezahlter Zustand moeglich).
  const mergedCompleted = new Set(state.researchCompleted); // @req REQ-GJ-74
  mergedCompleted.add(nodeId); // @req REQ-GJ-74
  const next: VentureState = {
    ...state,
    resources: {
      ...state.resources,
      parts: state.resources.parts - partsCost, // @req REQ-GJ-74
      stardust: state.resources.stardust - cfg.stardust, // @req REQ-GJ-74
    },
    research: { ...state.research, [nodeId]: { unlocked: true } }, // @req REQ-GJ-74
    researchCompleted: [...mergedCompleted].sort((a, b) => a - b), // @req REQ-GJ-74
  };
  return { state: next, purchased: true, reason: 'ok', nodeId, paidParts: partsCost, paidStardust: cfg.stardust }; // @req REQ-GJ-74
}
