// packs — Pack-Engine der Aether-Chronik (Stufe 1): deterministische,
// seed-basierte Ziehungen mit hartem Pity, 100%-Duplikatschutz bis zum
// Playset, Sofort-Schmelze von Ueberkopien, Foil-Wahrsystem und dem
// 5-Pack-Siegelring. GLEICHER Stand + GLEICHE Seq => GLEICHE Karten
// (Journal-Idiom wie das Expeditions-Loot); kein versteckter Zufallszweig.
// // @req REQ-TCG-03

import { tcg } from '../../config/jamParameters.ts';
import {
  acquireCopy,
  cardById,
  cardsOfRarity,
  incompleteOfRarity,
  registerFoil,
} from './collection.ts';
import type { TcgPackKind, TcgPackOpening, TcgPull, TcgRarity, TcgState } from './tcgTypes.ts';

// --- Deterministischer Strom (Mulberry32-Familie) ------------------------------

/** Mulberry32-PRNG: kompakt, schnell, reproduzierbar. // @req REQ-TCG-03 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0; // @req REQ-TCG-03
  return (): number => {
    a |= 0; // @req REQ-TCG-03
    a = (a + 0x6d2b79f5) | 0; // @req REQ-TCG-03
    let t = Math.imul(a ^ (a >>> 15), 1 | a); // @req REQ-TCG-03
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; // @req REQ-TCG-03
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; // @req REQ-TCG-03
  };
}

/** FNV-1a-ähnlicher String-Hash (Haendler-Rotation, dayKey -> uint32). // @req REQ-TCG-05 */
export function hashString(text: string): number {
  let h = 0x811c9dc5; // @req REQ-TCG-05
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i); // @req REQ-TCG-05
    h = Math.imul(h, 0x01000193); // @req REQ-TCG-05
  }
  return h >>> 0; // @req REQ-TCG-05
}

/** Der EINE Ziehungs-Strom: Seed + Seq bestimmen jede Pack-Oeffnung. // @req REQ-TCG-03 */
export function rngForPack(packSeed: number, packSeq: number): () => number {
  return mulberry32((packSeed ^ Math.imul(packSeq + 1, 0x9e3779b9)) >>> 0); // @req REQ-TCG-03
}

// --- Ziehungs-Helfer ------------------------------------------------------------

/** Uniformer Index-Zugriff auf ein Array. // @req REQ-TCG-03 */
function pickUniform<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length) % list.length]; // @req REQ-TCG-03
}

/** Rollt eine Seltenheit nach Gewichtstabelle (%-Summen beliebig normiert). // @req REQ-TCG-03 */
function rollRarity(rng: () => number, weights: Readonly<Record<TcgRarity, number>>): TcgRarity {
  const total = weights.common + weights.rare + weights.epic + weights.legendary; // @req REQ-TCG-03
  let cursor = rng() * total; // @req REQ-TCG-03
  for (const rarity of ['common', 'rare', 'epic', 'legendary'] as const) {
    cursor -= weights[rarity]; // @req REQ-TCG-03
    if (cursor < 0) return rarity; // @req REQ-TCG-03
  }
  return 'common'; // @req REQ-TCG-03
}

/** Mindestseltenheit einer Floor-Stufe. // @req REQ-TCG-03 */
function meetsFloor(rarity: TcgRarity, floor: 'any' | 'rarePlus' | 'epicPlus' | 'legendary'): boolean {
  if (floor === 'legendary') return rarity === 'legendary'; // @req REQ-TCG-03
  if (floor === 'epicPlus') return rarity === 'epic' || rarity === 'legendary'; // @req REQ-TCG-03
  if (floor === 'rarePlus') return rarity !== 'common'; // @req REQ-TCG-03
  return true; // @req REQ-TCG-03
}

/** Hebt eine gerollte Seltenheit AUF den Floor an (kleinste erfuellende). // @req REQ-TCG-03 */
function liftToFloor(rarity: TcgRarity, floor: 'any' | 'rarePlus' | 'epicPlus' | 'legendary'): TcgRarity {
  if (meetsFloor(rarity, floor)) return rarity; // @req REQ-TCG-03
  if (floor === 'rarePlus') return 'rare'; // @req REQ-TCG-03
  if (floor === 'epicPlus') return 'epic'; // @req REQ-TCG-03
  return 'legendary'; // @req REQ-TCG-03
}

/** Basis-Gewichte der Standard-Slots (Slot 1/2) und Flex-Slot (Slot 4). // @req REQ-TCG-03 */
const SLOT_ANY_WEIGHTS: Readonly<Record<TcgRarity, number>> = {
  common: 70, rare: 25, epic: 4, legendary: 1, // @req REQ-TCG-03
};
const SLOT_FLEX_WEIGHTS: Readonly<Record<TcgRarity, number>> = {
  common: 55, rare: 30, epic: 11, legendary: 4, // @req REQ-TCG-03 — Upgrade-Chance des Flex-Slots
};

/**
 * EINE Karte ziehen: Seltenheit rollen, Floor anheben, Duplikatschutz
 * anwenden (unvollstaendige Karten bevorzugt; volles Bucket => Ueberkopie
 * schmilzt). // @req REQ-TCG-03
 */
function drawOnce(
  rng: () => number,
  collection: Pick<TcgState, 'owned'>,
  poolFilter: ((card: { faction: string }) => boolean) | null,
  floor: 'any' | 'rarePlus' | 'epicPlus' | 'legendary',
  forceRarity: TcgRarity | null,
  foilRollAllowed: boolean,
  flexWeights: boolean,
  includeWave2: boolean,
): { pull: TcgPull; hitRarity: TcgRarity } {
  const rolled = forceRarity ?? rollRarity(rng, flexWeights ? SLOT_FLEX_WEIGHTS : SLOT_ANY_WEIGHTS); // @req REQ-TCG-03
  const rarity = liftToFloor(rolled, floor); // @req REQ-TCG-03
  // Duplikatschutz: unvollstaendige Karten des Buckets bevorzugt.
  let incomplete = incompleteOfRarity(collection, rarity, includeWave2); // @req REQ-TCG-03, REQ-TCG-18
  if (poolFilter !== null) incomplete = incomplete.filter(poolFilter); // @req REQ-TCG-03
  let chosenId: string; // @req REQ-TCG-03
  let melted = false; // @req REQ-TCG-03
  if (incomplete.length > 0) {
    chosenId = pickUniform(rng, incomplete).id; // @req REQ-TCG-03
  } else {
    // Ganzes Bucket voll: repraesentative Ueberkopie ziehen und schmelzen.
    let bucket = cardsOfRarity(rarity, includeWave2); // @req REQ-TCG-03, REQ-TCG-18
    if (poolFilter !== null) bucket = bucket.filter(poolFilter); // @req REQ-TCG-03
    if (bucket.length === 0) bucket = cardsOfRarity(rarity, includeWave2); // @req REQ-TCG-03, REQ-TCG-18 — Fraktions-Bucket leer: Global-Fallback
    chosenId = pickUniform(rng, bucket).id; // @req REQ-TCG-03
    melted = true; // @req REQ-TCG-03
  }
  const foil = foilRollAllowed && Math.floor(rng() * 100) < tcg.packs.foilChancePct; // @req REQ-TCG-03
  const card = cardById(chosenId); // @req REQ-TCG-03
  const dustGained = melted && card !== null ? tcg.meltDust[card.rarity] : 0; // @req REQ-TCG-03
  return {
    pull: { cardId: chosenId, foil, melted, dustGained }, // @req REQ-TCG-03
    hitRarity: rarity, // @req REQ-TCG-03
  };
}

/** Input-Sicht einer Pack-Oeffnung (nur die tcg-Felder, kein any). // @req REQ-TCG-03 */
export type PackSource = Readonly<{
  owned: Record<string, number>;
  foiled: Record<string, number>;
  packsOpened: number;
  packsSinceEpic: number;
  packsSinceLegendary: number;
  packsIntoWildCycle: number;
  wildcards: { epic: number; legendary: number };
  packSeed: number;
  packSeq: number;
}>;

/**
 * OEFFNET ein Pack (PURE): 4 Zuege nach Floors, Pity-Overrides (Pack #1
 * Epic; 6er-Fenster Legendary; harte Gaep), Foil-Wuerfel, Siegelring-
 * Zyklus. Die Sammlung des INPUTS bleibt unangetastet; das Ergebnis
 * enthaelt die neuen owned/foiled-Records, Pity-Zaehler und Staub.
 * // @req REQ-TCG-03
 */
export function openTcgPackPure(
  source: PackSource,
  kind: TcgPackKind,
  faction: 'bastion' | 'kaskade' | 'schwarm' | null,
  includeWave2 = false, // @req REQ-TCG-18 — Welle II erst nach Boss-5-Sieg
): { state: PackSource; opening: TcgPackOpening } {
  const rng = rngForPack(source.packSeed, source.packSeq); // @req REQ-TCG-03
  const pulls: TcgPull[] = []; // @req REQ-TCG-03
  let dustGained = 0; // @req REQ-TCG-03
  let sawEpicPlus = false; // @req REQ-TCG-03
  let sawLegendary = false; // @req REQ-TCG-03
  let working: PackSource = { ...source, owned: { ...source.owned }, foiled: { ...source.foiled } }; // @req REQ-TCG-03

  const poolFilter: ((card: { faction: string }) => boolean) | null =
    kind === 'fraction' && faction !== null ? (card) => card.faction === faction : null; // @req REQ-TCG-03

  // Pity-Entscheidung VOR den Zuegen: Legendary-Kräfte dominieren Epic-Kräfte.
  const firstEver = source.packsOpened === 0; // @req REQ-TCG-03
  const earlyLegendDue =
    source.packsOpened < tcg.pity.earlyLegendaryWindow &&
    source.packsSinceLegendary >= tcg.pity.earlyLegendaryWindow - 1 - source.packsOpened; // @req REQ-TCG-03
  const hardLegendDue = source.packsSinceLegendary >= tcg.pity.legendaryGapMax; // @req REQ-TCG-03
  const hardEpicDue = source.packsSinceEpic >= tcg.pity.epicGapMax; // @req REQ-TCG-03
  let forcedLegendary = earlyLegendDue || hardLegendDue; // @req REQ-TCG-03
  let forcedEpic = firstEver || hardEpicDue; // @req REQ-TCG-03
  if (kind === 'prismatic') forcedEpic = true; // @req REQ-TCG-03 — garantiert >=1 Epic/L

  for (let slot = 0; slot < tcg.packs.size; slot += 1) {
    let floor: 'any' | 'rarePlus' | 'epicPlus' | 'legendary' = 'any'; // @req REQ-TCG-03
    let flexWeights = false; // @req REQ-TCG-03
    if (slot === 2) floor = 'rarePlus'; // @req REQ-TCG-03 — Slot 3 garantiert Rare+
    if (slot === 3) flexWeights = true; // @req REQ-TCG-03 — Slot 4 Flex mit Upgrade-Chance
    if (kind === 'prismatic' && slot === 0) floor = 'epicPlus'; // @req REQ-TCG-03
    let forceRarity: TcgRarity | null = null; // @req REQ-TCG-03
    if (forcedLegendary) {
      forceRarity = 'legendary'; // @req REQ-TCG-03
      forcedLegendary = false; // @req REQ-TCG-03
    } else if (forcedEpic) {
      forceRarity = 'epic'; // @req REQ-TCG-03
      forcedEpic = false; // @req REQ-TCG-03
    }
    const { pull, hitRarity } = drawOnce(rng, working, poolFilter, floor, forceRarity, kind !== 'prismatic', flexWeights, includeWave2); // @req REQ-TCG-03
    if (hitRarity === 'epic' || hitRarity === 'legendary') sawEpicPlus = true; // @req REQ-TCG-03
    if (hitRarity === 'legendary') sawLegendary = true; // @req REQ-TCG-03
    dustGained += pull.dustGained; // @req REQ-TCG-03
    if (!pull.melted) {
      const acquired = acquireCopy(working, pull.cardId); // @req REQ-TCG-03
      working = { ...working, owned: acquired.owned }; // @req REQ-TCG-03
    }
    if (pull.foil) {
      working = { ...working, foiled: registerFoil(working, pull.cardId) }; // @req REQ-TCG-03
    }
    pulls.push(pull); // @req REQ-TCG-03
  }

  // Prismatic-Garantie Foil: falls kein Wuerfel traf, foil die erste Karte.
  if (kind === 'prismatic' && !pulls.some((p) => p.foil)) {
    const target = pulls[0]; // @req REQ-TCG-03
    const patched: TcgPull = { ...target, foil: true }; // @req REQ-TCG-03
    pulls[0] = patched; // @req REQ-TCG-03
    working = { ...working, foiled: registerFoil(working, patched.cardId) }; // @req REQ-TCG-03
  }

  // Pity-Zaehler fortschreiben.
  const packsOpened = source.packsOpened + 1; // @req REQ-TCG-03
  const packsSinceEpic = sawEpicPlus ? 0 : source.packsSinceEpic + 1; // @req REQ-TCG-03
  const packsSinceLegendary = sawLegendary ? 0 : source.packsSinceLegendary + 1; // @req REQ-TCG-03

  // Siegelring: alle N Packs eine Wunsch-Wildcard (Zyklus E->E->L).
  let wildcardWon: TcgRarity | null = null; // @req REQ-TCG-03
  let packsIntoWildCycle = source.packsIntoWildCycle + 1; // @req REQ-TCG-03
  let wildcards = working.wildcards; // @req REQ-TCG-03
  if (packsIntoWildCycle >= tcg.wildcard.everyNPacks) {
    packsIntoWildCycle = 0; // @req REQ-TCG-03
    const ordinal = Math.floor(packsOpened / tcg.wildcard.everyNPacks) - 1; // @req REQ-TCG-03
    const cyclePos = ((ordinal % tcg.wildcard.cycle.length) + tcg.wildcard.cycle.length) % tcg.wildcard.cycle.length; // @req REQ-TCG-03
    wildcardWon = tcg.wildcard.cycle[cyclePos]; // @req REQ-TCG-03
    wildcards =
      wildcardWon === 'legendary'
        ? { ...wildcards, legendary: wildcards.legendary + 1 } // @req REQ-TCG-03
        : { ...wildcards, epic: wildcards.epic + 1 }; // @req REQ-TCG-03
  }

  working = {
    ...working,
    packsOpened, // @req REQ-TCG-03
    packsSinceEpic, // @req REQ-TCG-03
    packsSinceLegendary, // @req REQ-TCG-03
    packsIntoWildCycle, // @req REQ-TCG-03
    wildcards, // @req REQ-TCG-03
    packSeq: source.packSeq + 1, // @req REQ-TCG-03 — Journal-Position verbraucht
  };

  return { state: working, opening: { pulls, dustGained, wildcardWon } }; // @req REQ-TCG-03
}

