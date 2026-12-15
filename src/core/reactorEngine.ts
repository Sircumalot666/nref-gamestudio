// @req REQ-BEL-06
// @req REQ-BEL-07
//
// Pure TypeScript Reaktor- & Relikt-Engine (Sprint 9, Target B `full`).
// Schutzregeln laut specs/sprint-9-reactor-diorama.md:
//  - KEINE NIETEN: Jeder Energie-Kern bringt garantiert ein neues Relikt/Diorama-Objekt
//    (inkl. Lichtstimmung oder dauerhaftem Mini-Bonus) ODER transparente Duplikat-Energie.
//  - 100 % offene Wahrscheinlichkeiten: Die Raritaets-Gewichtung kommt ausschliesslich
//    aus designParameters.ts und ist im Reaktor-UI und im Transparenz-Drawer sichtbar.
//  - Selbstbegrenzung: 0 Kerne = saubere Ablehnung (reason 'no_core'); kein Zeit-Ausgleich.
//  - KEIN Verfall: Kerne und Sammlung verfallen nie; Duplikate sind rein additiv.

import {
  REACTOR_RARITY_STANDARD_WEIGHT,
  REACTOR_RARITY_SELTEN_WEIGHT,
  REACTOR_RARITY_MYTHISCH_WEIGHT,
  REACTOR_DUPLICATE_ENERGY_STANDARD,
  REACTOR_DUPLICATE_ENERGY_SELTEN,
  REACTOR_DUPLICATE_ENERGY_MYTHISCH,
  REACTOR_MINI_BONUS_PER_MINUTE,
} from '../config/designParameters.ts';
import { recordChronicle } from './chronicleEngine.ts';
import type { TaskEngineState } from './taskEngine.ts';

// ---------------------------------------------------------------------------
// Katalog: 8 konkrete Diorama-Relikte
// ---------------------------------------------------------------------------

export type RelicRarity = 'standard' | 'selten' | 'mythisch';

export interface DioramaRelicDef {
  id: string;
  name: string;
  rarity: RelicRarity;
  /** Interner Diorama-Slot-Schluessel (ObservatoryWorldCanvas). */
  slot: string;
  /** Spiel-Sprache: wo das Objekt in der Station steht. */
  slotLabel: string;
  effectKind: 'rate' | 'light';
  /** Dauer-Mini-Bonus in Einheiten von reactorMiniBonusPerMinute (nur 'rate'). */
  rateBonusUnits: number;
  /** Freischaltbare Lichtstimmung (nur 'light'). */
  lightMood?: string;
  blurb: string;
}

export const DIORAMA_RELICS: DioramaRelicDef[] = [
  {
    id: 'drone',
    name: 'Schwebende Drohne',
    rarity: 'standard',
    slot: 'sky-left',
    slotLabel: 'Himmel ueber dem Westhang',
    effectKind: 'rate',
    rateBonusUnits: 1,
    blurb: 'Kreist leise ueber der Kuppel und sammelt Streulicht ein.',
  },
  {
    id: 'prisms',
    name: 'Kristall-Prismen',
    rarity: 'standard',
    slot: 'podest',
    slotLabel: 'Vorplatz des Astrolabiums',
    effectKind: 'rate',
    rateBonusUnits: 1,
    blurb: 'Brechen das Sternenlicht in feine Arbeitstreiben.',
  },
  {
    id: 'lantern',
    name: 'Gewaechshaus-Laterne',
    rarity: 'standard',
    slot: 'biosphere',
    slotLabel: 'Am Gewaechshaus-Fuss',
    effectKind: 'light',
    rateBonusUnits: 0,
    lightMood: 'Warmes GlaSlicht',
    blurb: 'Taucht die Biosphaere in ruhiges, warmes Arbeitslicht.',
  },
  {
    id: 'comet-mirror',
    name: 'Kometen-Spiegel',
    rarity: 'selten',
    slot: 'cliff-right',
    slotLabel: 'Felshang im Osten',
    effectKind: 'rate',
    rateBonusUnits: 2,
    blurb: 'Fokussiert den Schweif vorbeiziehender Kometen.',
  },
  {
    id: 'solar-sail',
    name: 'Solar-Segel',
    rarity: 'selten',
    slot: 'sky-right',
    slotLabel: 'Himmel ueber dem Osthang',
    effectKind: 'rate',
    rateBonusUnits: 2,
    blurb: 'Fangt den Sonnenwind und speist ihn der Basis zu.',
  },
  {
    id: 'resonance-bell',
    name: 'Resonanz-Glocke',
    rarity: 'selten',
    slot: 'dome-tip',
    slotLabel: 'Spitze der Kuppel',
    effectKind: 'rate',
    rateBonusUnits: 2,
    blurb: 'Ihr Ton ordnet die Gedaechtnis-Frequenzen der Station.',
  },
  {
    id: 'star-globe',
    name: 'Sternen-Globus',
    rarity: 'mythisch',
    slot: 'plaza',
    slotLabel: 'Observatoriums-Vorplatz',
    effectKind: 'rate',
    rateBonusUnits: 3,
    blurb: 'Ein kompletter Himmel in Miniatur — kartiert sich selbst.',
  },
  {
    id: 'aurora-projector',
    name: 'Nordlicht-Projektor',
    rarity: 'mythisch',
    slot: 'sky-top',
    slotLabel: 'Hohes Himmelsband',
    effectKind: 'light',
    rateBonusUnits: 0,
    lightMood: 'Nordlicht',
    blurb: 'Spannt ein ruhiges Polarlicht ueber die Sternwarte.',
  },
];

export const DIORAMA_RELIC_IDS = DIORAMA_RELICS.map((r) => r.id);

export function getRelicDef(id: string): DioramaRelicDef | null {
  return DIORAMA_RELICS.find((r) => r.id === id) ?? null;
}

export function getRelicsByRarity(rarity: RelicRarity): DioramaRelicDef[] {
  return DIORAMA_RELICS.filter((r) => r.rarity === rarity);
}

// ---------------------------------------------------------------------------
// 100 % offene Wahrscheinlichkeiten (Parameter aus designParameters.ts)
// ---------------------------------------------------------------------------

export interface RarityChance {
  rarity: RelicRarity;
  /** Normierte Wahrscheinlichkeit 0..1 (Summe exakt 1). */
  probability: number;
  /** Unnormierter Operator-Wert fuer Transparenz-Anzeigen. */
  weight: number;
}

/**
 * @req REQ-BEL-06 / REQ-BEL-02 — Offene Raritaets-Tabelle; defensiv normiert
 * (Summe immer exakt 1, auch wenn Operatoren-Gewichte verandern wurden).
 */
export function getRarityChances(): RarityChance[] {
  const raw: Array<[RelicRarity, number]> = [
    ['standard', REACTOR_RARITY_STANDARD_WEIGHT],
    ['selten', REACTOR_RARITY_SELTEN_WEIGHT],
    ['mythisch', REACTOR_RARITY_MYTHISCH_WEIGHT],
  ];
  const sum = raw.reduce((acc, [, w]) => acc + Math.max(0, w), 0);
  const fallback = sum > 0 ? sum : 1;
  return raw.map(([rarity, weight]) => ({
    rarity,
    weight,
    probability: Math.max(0, weight) / fallback,
  }));
}

/** @req REQ-BEL-07 — Transparente Duplikat-Energie je Raritaet (rein additiv). */
export function getDuplicateEnergy(rarity: RelicRarity): number {
  switch (rarity) {
    case 'mythisch':
      return REACTOR_DUPLICATE_ENERGY_MYTHISCH;
    case 'selten':
      return REACTOR_DUPLICATE_ENERGY_SELTEN;
    case 'standard':
    default:
      return REACTOR_DUPLICATE_ENERGY_STANDARD;
  }
}

/**
 * @req REQ-BEL-07 — Summierter dauerhafter Mini-Bonus besessener Rate-Relikte.
 * Unbekannte IDs tragen 0 bei (Defensiv, kein Wurf).
 */
export function getRelicRateBonusPerMinute(ownedIds: string[]): number {
  const owned = new Set(ownedIds);
  let units = 0;
  for (const def of DIORAMA_RELICS) {
    if (def.effectKind === 'rate' && owned.has(def.id)) {
      units += Math.max(0, def.rateBonusUnits);
    }
  }
  return units * REACTOR_MINI_BONUS_PER_MINUTE;
}

/** @req REQ-BEL-07 — Freigeschaltete Lichtstimmungen (leer, wenn keine besessen). */
export function getUnlockedLightMoods(ownedIds: string[]): string[] {
  const owned = new Set(ownedIds);
  return DIORAMA_RELICS
    .filter((def) => def.effectKind === 'light' && owned.has(def.id))
    .map((def) => def.lightMood ?? def.id);
}

// ---------------------------------------------------------------------------
// Reactor-Aktivierung (reiner Übergang, deterministisch via injiziertem rng)
// ---------------------------------------------------------------------------

export type ReactorActivationResult =
  | { ok: false; reason: 'no_core'; state: TaskEngineState }
  | {
      ok: true;
      kind: 'relic' | 'duplicate';
      rarity: RelicRarity;
      /** Bei 'relic': das NEUE Relikt; bei 'duplicate': das bereits besessene (oder null). */
      relic: DioramaRelicDef | null;
      /** Bei 'duplicate': gutgeschriebene Ausbau-Energie; sonst 0. */
      energyGranted: number;
      state: TaskEngineState;
    };

/**
 * @req REQ-BEL-06 — Reaktor ausloesen: verbraucht exakt 1 Kern und liefert
 * NIE eine Niete. Ablauf:
 *  1. Raritaets-Roll nach der offenen Tabelle (rng injizierbar => deterministisch).
 *  2. Unbesetzte Relikte dieser Raritaet bevorzugen => garantiertes NEUES Relikt.
 *  3. Raritaet vollstaendig gesammelt => transparente Duplikat-Energie.
 *  4. Fund oder Energie wird der Positiv-Chronik hinzugefuegt.
 */
export function activateReactor(
  state: TaskEngineState,
  rng: () => number = Math.random,
  now: number = Date.now(),
): ReactorActivationResult {
  // AK-REACT-02 — Selbstbegrenzung: 0 Kerne => saubere Ablehnung ohne Nebenwirkung.
  if (state.energyCores < 1) {
    return { ok: false, reason: 'no_core', state };
  }

  const spent: TaskEngineState = { ...state, energyCores: state.energyCores - 1 };

  // 1) Raritaets-Roll (kumulierte Wahrscheinlichkeiten; letzter Zweig als Anker).
  const chances = getRarityChances();
  const roll = Math.min(Math.max(rng(), 0), 0.999999);
  let rarity: RelicRarity = chances[chances.length - 1].rarity;
  let acc = 0;
  for (const chance of chances) {
    acc += chance.probability;
    if (roll < acc) {
      rarity = chance.rarity;
      break;
    }
  }

  const owned = new Set(spent.relicCollection);
  const pool = getRelicsByRarity(rarity);
  const unowned = pool.filter((def) => !owned.has(def.id));

  // 2) Neues Relikt — garantiert bisher unbesetzt (kein Duplikat-Verlust, keine Niete).
  if (unowned.length > 0) {
    const pickIndex = Math.min(unowned.length - 1, Math.floor(Math.max(0, rng()) * unowned.length));
    const relic = unowned[pickIndex];
    const next: TaskEngineState = {
      ...spent,
      relicCollection: [...spent.relicCollection, relic.id],
      // @req REQ-ERF-03 — Positiv-Chronik: Relikt-Fund verzeichnen.
      chronicle: recordChronicle(
        spent.chronicle,
        'relic_discovered',
        `Relikt geborgen: ${relic.name}`,
        now,
      ),
    };
    return { ok: true, kind: 'relic', rarity, relic, energyGranted: 0, state: next };
  }

  // 3) Duplikat: Raritaet vollstaendig gesammelt => direkte Ausbau-Energie.
  const energy = getDuplicateEnergy(rarity);
  const dupPick = pool.length > 0
    ? pool[Math.min(pool.length - 1, Math.floor(Math.max(0, rng()) * pool.length))]
    : null;
  const next: TaskEngineState = {
    ...spent,
    points: spent.points + energy,
    // @req REQ-ERF-03 — Positiv-Chronik: Duplikat-Energie verzeichnen.
    chronicle: recordChronicle(
      spent.chronicle,
      'reactor_duplicate',
      `Doppelfund: +${energy} Ausbau-Energie`,
      now,
    ),
  };
  return { ok: true, kind: 'duplicate', rarity, relic: dupPick, energyGranted: energy, state: next };
}

// ---------------------------------------------------------------------------
// Reaktor-Sicht (fuer UI & Transparenz)
// ---------------------------------------------------------------------------

export interface ReactorCollectionEntry {
  def: DioramaRelicDef;
  owned: boolean;
}

export interface ReactorView {
  cores: number;
  chances: RarityChance[];
  collection: ReactorCollectionEntry[];
  ownedCount: number;
  totalCount: number;
  /** Summierter Rate-Mini-Bonus der besessenen Relikte. */
  rateBonusPerMinute: number;
  /** Offene Duplikat-Energie je Raritaet (Transparenz). */
  duplicateEnergy: Record<RelicRarity, number>;
  /** Alle Raritaeten, deren Relikte bereits vollstaendig gesammelt sind. */
  completedRarities: RelicRarity[];
}

/** @req REQ-BEL-06 / REQ-BEL-02 — Reine Projektion fuer Reaktor-UI und Matrix-Drawer. */
export function getReactorView(state: TaskEngineState): ReactorView {
  const owned = new Set(state.relicCollection);
  const collection = DIORAMA_RELICS.map((def) => ({ def, owned: owned.has(def.id) }));
  const completedRarities: RelicRarity[] = (['standard', 'selten', 'mythisch'] as RelicRarity[]).filter(
    (rarity) => getRelicsByRarity(rarity).every((def) => owned.has(def.id)),
  );
  return {
    cores: state.energyCores,
    chances: getRarityChances(),
    collection,
    ownedCount: state.relicCollection.length,
    totalCount: DIORAMA_RELICS.length,
    rateBonusPerMinute: getRelicRateBonusPerMinute(state.relicCollection),
    duplicateEnergy: {
      standard: REACTOR_DUPLICATE_ENERGY_STANDARD,
      selten: REACTOR_DUPLICATE_ENERGY_SELTEN,
      mythisch: REACTOR_DUPLICATE_ENERGY_MYTHISCH,
    },
    completedRarities,
  };
}
