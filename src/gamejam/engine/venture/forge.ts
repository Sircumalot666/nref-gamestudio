// forge — Schmiede-Domain (Phase 3, W1+W2): Materialwirtschaft, Rezept-
// Pruefung (reihenfolgeunabhaengig, Multimengen-faehig), Tier-Gate und
// ATOMARE Craft-Buchung in EINEM Reducer-Schritt (Materialverbrauch +
// Bauteilkosten via costWithLightDay + Modul ins Lager + Craft-XP mit
// Uebertrag + ch3-Evidenz). Jeder Fehlpfad kostet exakt 0 (null Zustands-
// diff, NREF: ein Fehlversuch bestraft nie) und liefert einen freundlichen
// Okafor-Hinweis aus einem rotierenden Pool (kein Sofort-Repeat). Dazu
// das Ausruestungs-Rack: GENAU 4 Steckplaetze, Freischaltung ausschliess-
// lich ueber die kanonische Regel (Werkbank-Schiene + Beschleuniger-Konto,
// hart gedeckelt auf 4), Doppelequip weltweit unmoeglich, Tausch legt das
// alte Modul zurueck ins Lager. Persistenz der neuen Felder folgt in E2 —
// bis dahin leben Lager/Rack speicherintern im Snapshot-Store.
// // @req REQ-GJ-71, REQ-GJ-72

import {
  forge as forgeParams,
  moduleSlotsForWorkbenchLevel,
  moduleSlotsHardCap,
  modules as moduleConfigs,
  researchNodes,
} from '../../config/jamParameters.ts';
import {
  MODULE_SLOTS_TOTAL,
  normalEquippedModules,
  normalModulesOwned,
  type MaterialId,
  type ModuleId,
  type VentureState,
} from '../ventureTypes.ts';
import { costWithLightDay } from './chapters.ts';
import { deriveBonuses } from './derived.ts';
import { applyXpProgress } from './tasks.ts';

// --- Okafor-Hinweis-Pool (fehlversuchs-freundlich, kein Sofort-Repeat) ---------

/**
 * Universeller Eigenhint-Pool (mind. forge.okaforHintVariantMin Varianten):
 * warme Ein-Satz-Hinweise, die fuer Fehlrezept UND Tier-Gleisse passen —
 * ein Fehlversuch kostet nie etwas und mahnt nie. // @req REQ-GJ-71
 */
const OKAFOR_HINT_POOL: readonly string[] = [
  'Diese Paarung will noch nicht recht zusammenpassen — leg sie beruhigt weg, die Teile warten geduldig.',
  'Fast! Die Werkbank braucht fuer dieses Stueck noch etwas mehr Geduld und Ausbau.',
  'Nicht jede Kombination singt im gleichen Ton — probier eine andere Zusammenstellung, ganz ohne Eile.',
  'Der Tisch gibt nichts her, aber auch nichts her: kein Kratzer, kein Verlust. Morgen passt es vielleicht.', // @req REQ-GJ-71
] as const;

/** Waehlt die NAECHSTE Variante ohne Sofort-Repeat (Rotation ueber Index). // @req REQ-GJ-71 */
function nextHint(prevHintIndex: number | undefined): { hint: string; hintIndex: number } {
  const index = (((prevHintIndex ?? -1) + 1) % OKAFOR_HINT_POOL.length + OKAFOR_HINT_POOL.length) %
    OKAFOR_HINT_POOL.length; // @req REQ-GJ-71
  return { hint: OKAFOR_HINT_POOL[index], hintIndex: index }; // @req REQ-GJ-71
}

// --- Rezept-Erkennung (reihenfolgeunabhaengig, Multimengen-semantik) ----------

/** Sortierte Zweier-Multimenge als Vergleichsschluessel. // @req REQ-GJ-71 */
function pairKey(a: MaterialId, b: MaterialId): string {
  return [a, b].sort().join('+'); // @req REQ-GJ-71
}

interface RecipeHit {
  moduleId: ModuleId; // @req REQ-GJ-71
  consumptions: Partial<Record<MaterialId, number>>; // Multimengen-Bedarf // @req REQ-GJ-71
}

/**
 * Findet das Rezept zu einer Materialpaarung in BELIEBIGER Reihenfolge
 * (quarzSpeicher matched auf quarzKern+quarzKern). // @req REQ-GJ-71
 */
function findRecipe(matA: MaterialId, matB: MaterialId): RecipeHit | null {
  const wanted = pairKey(matA, matB); // @req REQ-GJ-71
  for (const [moduleId, cfg] of Object.entries(moduleConfigs) as [ModuleId, typeof moduleConfigs[ModuleId]][]) {
    const [r1, r2] = cfg.recipe; // @req REQ-GJ-71
    if (pairKey(r1, r2) !== wanted) continue; // @req REQ-GJ-71
    const consumptions: Partial<Record<MaterialId, number>> = { [r1]: 1 }; // @req REQ-GJ-71
    consumptions[r2] = (consumptions[r2] ?? 0) + 1; // @req REQ-GJ-71
    return { moduleId, consumptions }; // @req REQ-GJ-71
  }
  return null; // @req REQ-GJ-71
}

// --- Craften ----------------------------------------------------------------------

/** Gruende eines Craft-Versuchs (freundlich, nie strafend). // @req REQ-GJ-71 */
export type ForgeAttemptReason =
  | 'ok' // @req REQ-GJ-71
  | 'invalidRecipe' // @req REQ-GJ-71
  | 'tierLocked' // @req REQ-GJ-71
  | 'missingMaterials' // @req REQ-GJ-71
  | 'missingParts'; // @req REQ-GJ-71

/** Ergebnis eines craftModule-Aufrufs. // @req REQ-GJ-71 */
export interface ForgeAttemptResult {
  state: VentureState; // bei Fehlschlag DIESELBE Referenz (null Diff) // @req REQ-GJ-71
  forged: boolean; // @req REQ-GJ-71
  reason: ForgeAttemptReason; // @req REQ-GJ-71
  hint: string; // leer bei Erfolg // @req REQ-GJ-71
  hintIndex: number; // Kette fuer kein Sofort-Repeat // @req REQ-GJ-71
  moduleId: ModuleId | null; // geschmiedetes Modul (Erfolg) // @req REQ-GJ-71
  paidParts: number; // gebuchte Bauteilkosten (0 bei Fehlschlag) // @req REQ-GJ-71
  gainedXp: number; // gebuchte XP (floor an der Buchungsgrenze) // @req REQ-GJ-71
}

/**
 * Schmiedet ein Modul. Validierung VOR jeder Mutation; der Erfolg bucht
 * ATOMAR in EINER Transformation: Materialverbrauch gemass Rezept-Multi-
 * menge, Bauteilkosten je Tier via costWithLightDay (Leichter Tag faktor
 * 0,5, floor, Minimum 1), Modul ins Lager, XP mit xpPct-Faktor (floor an
 * der Buchungsgrenze, Uebertrag wie Aufgaben-XP) und ch3-Evidenz. Energi-
 * ezellen werden beim Schmieden NICHT verbraucht. // @req REQ-GJ-71
 */
export function craftModule(
  state: VentureState,
  matA: MaterialId,
  matB: MaterialId,
  prevHintIndex?: number,
): ForgeAttemptResult {
  const hit = findRecipe(matA, matB); // @req REQ-GJ-71
  if (hit === null) {
    const note = nextHint(prevHintIndex); // @req REQ-GJ-71
    return { state, forged: false, reason: 'invalidRecipe', hint: note.hint, hintIndex: note.hintIndex, moduleId: null, paidParts: 0, gainedXp: 0 }; // @req REQ-GJ-71
  }

  const tier = forgeParams.tierByModule[hit.moduleId]; // @req REQ-GJ-71
  if (state.stations.workbench.level < tier) {
    const note = nextHint(prevHintIndex); // @req REQ-GJ-71
    return { state, forged: false, reason: 'tierLocked', hint: note.hint, hintIndex: note.hintIndex, moduleId: null, paidParts: 0, gainedXp: 0 }; // @req REQ-GJ-71
  }

  const cost = costWithLightDay(forgeParams.tierPartsCost[tier], state.lighterDay); // @req REQ-GJ-71
  if (state.resources.parts < cost) {
    const note = nextHint(prevHintIndex); // @req REQ-GJ-71
    return { state, forged: false, reason: 'missingParts', hint: note.hint, hintIndex: note.hintIndex, moduleId: null, paidParts: 0, gainedXp: 0 }; // @req REQ-GJ-71
  }

  const inventory = { ...state.inventory }; // @req REQ-GJ-71
  for (const [materialId, amount] of Object.entries(hit.consumptions) as [MaterialId, number][]) {
    if (inventory[materialId] < amount) {
      const note = nextHint(prevHintIndex); // @req REQ-GJ-71
      return { state, forged: false, reason: 'missingMaterials', hint: note.hint, hintIndex: note.hintIndex, moduleId: null, paidParts: 0, gainedXp: 0 }; // @req REQ-GJ-71
    }
  }

  // ATOMARE Buchung: ab hier ist jeder Pfad der Erfolgs-Pfad — EIN neuer
  // State traegt SAEMTLiche Deltas gleichzeitig (kein teilweiser Verbrauch).
  for (const [materialId, amount] of Object.entries(hit.consumptions) as [MaterialId, number][]) {
    inventory[materialId] -= amount; // @req REQ-GJ-71
  }
  const xpBooked = Math.floor(forgeParams.craftXp[tier] * deriveBonuses(state).xpFactor); // @req REQ-GJ-71
  const progressed = applyXpProgress(state, xpBooked); // @req REQ-GJ-71
  const owned = { ...normalModulesOwned(state) }; // @req REQ-GJ-71
  owned[hit.moduleId] = (owned[hit.moduleId] ?? 0) + 1; // @req REQ-GJ-71
  const next: VentureState = {
    ...state,
    resources: { ...state.resources, parts: state.resources.parts - cost }, // @req REQ-GJ-71
    inventory,
    modulesOwned: owned, // @req REQ-GJ-71 // E2:PERSISTENCE
    rank: progressed.rank, // @req REQ-GJ-71
    xp: progressed.xp, // @req REQ-GJ-71
    chapterEvidence: {
      ...state.chapterEvidence,
      modulesForged: state.chapterEvidence.modulesForged + 1, // @req REQ-GJ-71
    },
  };
  return { state: next, forged: true, reason: 'ok', hint: '', hintIndex: prevHintIndex ?? -1, moduleId: hit.moduleId, paidParts: cost, gainedXp: xpBooked }; // @req REQ-GJ-71
}

// --- Modul-Slots & Ausruesten (W2) --------------------------------------------------

/**
 * Beschleuniger-Konto des EINEN Slot-Systems: Forschungsknoten 5 (+1) und
 * der Kapitel-4-Bonus (+1 je Grant) wirken auf DEMSELBEN Konto; der Cap 4
 * deckelt hart. // @req REQ-GJ-72
 */
export function slotAcceleratorBonus(state: Pick<VentureState, 'research' | 'chapterGrants'>): number {
  let bonus = 0; // @req REQ-GJ-72
  if (state.research[5]?.unlocked === true) {
    bonus += researchNodes.find((node) => node.id === 5)?.moduleSlots ?? 0; // @req REQ-GJ-72
  }
  for (const grant of state.chapterGrants) {
    if (grant.chapter === 4) bonus += grant.moduleSlots; // @req REQ-GJ-72
  }
  return bonus; // @req REQ-GJ-72
}

/**
 * Kanonische Freischaltregel (EINE Wahrheit): effektiveSlots =
 * min(4, slotsAusWerkbankStufe + forschungsBonus + kapitelBonus). Die
 * Werkbank-Schiene holt nie doppelt nach, was ein Beschleuniger bereits
 * vorarbeitete — der Cap verhindert Ueberzaehligkeit. // @req REQ-GJ-72
 */
export function effectiveModuleSlots(
  workbenchLevel: number,
  acceleratorBonus: number,
): number {
  const base = moduleSlotsForWorkbenchLevel(workbenchLevel); // @req REQ-GJ-72
  return Math.min(moduleSlotsHardCap, base + acceleratorBonus); // @req REQ-GJ-72
}

/** Effektiv nutzbare Slots eines konkreten Zustands. // @req REQ-GJ-72 */
export function usableModuleSlots(state: VentureState): number {
  return effectiveModuleSlots(state.stations.workbench.level, slotAcceleratorBonus(state)); // @req REQ-GJ-72
}

/** Saemtliche aktuell ausgeruesteten Modul-Ids UEBER BEIDE Raende (Rack +
 * Legacy-Werkbank-Slots der Phase 1/2) — EIN Wahrheitsbereich fuer das
 * Doppelequip-Verbot. // @req REQ-GJ-72 */
export function collectEquippedModuleIds(state: VentureState): Set<ModuleId> {
  const equipped = new Set<ModuleId>(); // @req REQ-GJ-72
  for (const moduleId of normalEquippedModules(state)) {
    if (moduleId !== null) equipped.add(moduleId); // @req REQ-GJ-72
  }
  for (const slot of state.modules) {
    if (slot.moduleId !== null) equipped.add(slot.moduleId); // @req REQ-GJ-72
  }
  return equipped; // @req REQ-GJ-72
}

/** Gruende eines Equip-/Unequip-Versuchs (sanft, nie strafend). // @req REQ-GJ-72 */
export type EquipAttemptReason =
  | 'ok' // @req REQ-GJ-72
  | 'slotOutOfRange' // @req REQ-GJ-72
  | 'slotLocked' // @req REQ-GJ-72
  | 'notOwned' // @req REQ-GJ-72
  | 'duplicate' // @req REQ-GJ-72
  | 'emptyAlready'; // @req REQ-GJ-72

/** Ergebnis eines equipModule-/unequipModule-Aufrufs. // @req REQ-GJ-72 */
export interface EquipOutcome {
  state: VentureState; // bei Ablehnung/No-Op DIESELBE Referenz // @req REQ-GJ-72
  applied: boolean; // @req REQ-GJ-72
  reason: EquipAttemptReason; // @req REQ-GJ-72
  swappedOff: ModuleId | null; // Modul, das den Platz geraeumt hat // @req REQ-GJ-72
}

/** Freies Netz-Bestand eines Moduls (Lager minus überall ausgeruestet). // @req REQ-GJ-72 */
function freeStock(state: VentureState, moduleId: ModuleId): number {
  const owned = normalModulesOwned(state)[moduleId] ?? 0; // @req REQ-GJ-72
  let equippedCount = 0; // @req REQ-GJ-72
  for (const equipped of normalEquippedModules(state)) {
    if (equipped === moduleId) equippedCount += 1; // @req REQ-GJ-72
  }
  for (const slot of state.modules) {
    if (slot.moduleId === moduleId) equippedCount += 1; // @req REQ-GJ-72
  }
  return owned - equippedCount; // @req REQ-GJ-72
}

/**
 * Ruestet ein Modul in einen Rack-Slot ein. Verlangt slotIdx in [0, 3],
 * freigeschalteten Slot, Netto-Bestand >= 1 und KEIN gleiches Modul in
 * einem anderen Slot. Ein Tausch auf belegtem Slot ersetzt atomar: das
 * alte Modul wandert zurueck ins Lager (+1), das neue verlaesst es (−1).
 * // @req REQ-GJ-72
 */
export function equipModule(state: VentureState, slotIdx: number, moduleId: ModuleId): EquipOutcome {
  if (!Number.isInteger(slotIdx) || slotIdx < 0 || slotIdx >= MODULE_SLOTS_TOTAL) {
    return { state, applied: false, reason: 'slotOutOfRange', swappedOff: null }; // @req REQ-GJ-72
  }
  if (slotIdx >= usableModuleSlots(state)) {
    return { state, applied: false, reason: 'slotLocked', swappedOff: null }; // @req REQ-GJ-72
  }
  const equipped = collectEquippedModuleIds(state); // @req REQ-GJ-72
  if (equipped.has(moduleId)) {
    return { state, applied: false, reason: 'duplicate', swappedOff: null }; // @req REQ-GJ-72
  }
  if (freeStock(state, moduleId) < 1) {
    return { state, applied: false, reason: 'notOwned', swappedOff: null }; // @req REQ-GJ-72
  }

  const rack = normalEquippedModules(state); // @req REQ-GJ-72
  const swappedOff = rack[slotIdx]; // @req REQ-GJ-72
  rack[slotIdx] = moduleId; // @req REQ-GJ-72
  const owned = { ...normalModulesOwned(state) }; // @req REQ-GJ-72
  owned[moduleId] = (owned[moduleId] ?? 0) - 1; // @req REQ-GJ-72
  if (swappedOff !== null) {
    owned[swappedOff] = (owned[swappedOff] ?? 0) + 1; // @req REQ-GJ-72
  }
  return {
    state: { ...state, equippedModules: rack, modulesOwned: owned }, // @req REQ-GJ-72 // E2:PERSISTENCE
    applied: true, // @req REQ-GJ-72
    reason: 'ok', // @req REQ-GJ-72
    swappedOff, // @req REQ-GJ-72
  };
}

/**
 * Nimmt ein Modul aus einem Rack-Slot und legt es zurueck ins Lager (+1).
 * Ein leerer Slot ist ein No-Op (wiederholungssicher); gesperrte Slots
 * geben ihr Modul trotzdem still heraus (kein Verlust, NREF).
 * // @req REQ-GJ-72
 */
export function unequipModule(state: VentureState, slotIdx: number): EquipOutcome {
  if (!Number.isInteger(slotIdx) || slotIdx < 0 || slotIdx >= MODULE_SLOTS_TOTAL) {
    return { state, applied: false, reason: 'slotOutOfRange', swappedOff: null }; // @req REQ-GJ-72
  }
  const rack = normalEquippedModules(state); // @req REQ-GJ-72
  const removed = rack[slotIdx]; // @req REQ-GJ-72
  if (removed === null) {
    return { state, applied: false, reason: 'emptyAlready', swappedOff: null }; // @req REQ-GJ-72
  }
  rack[slotIdx] = null; // @req REQ-GJ-72
  const owned = { ...normalModulesOwned(state) }; // @req REQ-GJ-72
  owned[removed] = (owned[removed] ?? 0) + 1; // @req REQ-GJ-72
  return {
    state: { ...state, equippedModules: rack, modulesOwned: owned }, // @req REQ-GJ-72 // E2:PERSISTENCE
    applied: true, // @req REQ-GJ-72
    reason: 'ok', // @req REQ-GJ-72
    swappedOff: removed, // @req REQ-GJ-72
  };
}
