// jamParameters — EINZIGES WAHRHEITSZENTRUM aller Spiel-Parameter des
// VentureQIDLE-x-NREF-Neubaus (Phase 1, studio/ITERATIONS.md §1 W1).
// ALLE Kosten, Produktionsraten, Zeiten, XP-Kurven, Dropraten und Boni
// liegen ausschliesslich hier; Logik- und UI-Module lesen nur.
// Struktur: sauber typisierte camelCase-Bloecke, JEDER Key traegt seine
// Anforderungs-ID (REQ-GJ-55; Save-Formate REQ-GJ-56). Kein `any`, keine
// Logik — Formeln sind reine, seiteneffektfreie Funktionen.
// // @req REQ-GJ-55

import type {
  MaterialId,
  ModuleId,
  RelicId,
  SectorId,
  TaskCategory,
  TaskWeight,
} from '../engine/ventureTypes.ts';
import type { TcgCardConfig } from '../engine/tcg/tcgTypes.ts';

// --- Aufgabengewichte (transparente Belohnungsvorschau) ----------------------

export interface TaskWeightEntry {
  parts: number; // Bauteile je Abschluss // @req REQ-GJ-55
  cells: number; // Energiezellen je Abschluss // @req REQ-GJ-55
  xp: number; // XP je Abschluss // @req REQ-GJ-55
}

export const taskWeights: Record<TaskWeight, TaskWeightEntry> = {
  // @req REQ-GJ-55 — „Kleiner Schritt"
  small: { parts: 30, cells: 1, xp: 15 }, // @req REQ-GJ-55
  // @req REQ-GJ-55 — „Standard"
  standard: { parts: 75, cells: 2, xp: 40 }, // @req REQ-GJ-55
  // @req REQ-GJ-55 — „Grosser Brocken"
  big: { parts: 180, cells: 4, xp: 100 }, // @req REQ-GJ-55
} as const;

// --- Checklisten-Ertrag --------------------------------------------------------

export const checklistYield = {
  parts: 10, // je abgehaktem Unterpunkt // @req REQ-GJ-55
  xp: 5, // je abgehaktem Unterpunkt // @req REQ-GJ-55
} as const;

// --- Aufgaben-Kategorien --------------------------------------------------------

export const taskCategories = ['Arbeit', 'Studium', 'Alltag', 'Projekt'] as const satisfies readonly TaskCategory[]; // @req REQ-GJ-55

// --- Start-Ressourcen ------------------------------------------------------------

export const startResources = {
  parts: 0, // Bauteile // @req REQ-GJ-55
  cells: 3, // Energiezellen — sofortiger Expeditions-Einstieg // @req REQ-GJ-55
  stardust: 0, // Sternenstaub // @req REQ-GJ-55
} as const;

// --- Werkstatt-Rang (1 bis 20) ---------------------------------------------------

export const rank = {
  min: 1, // Start-Rang // @req REQ-GJ-55
  max: 20, // Hoechster Rang // @req REQ-GJ-55
  bonusPerRankPct: 5, // +5 % Bauteil-Ertrag je Rang ueber 1 // @req REQ-GJ-55
} as const;

/** XP-Bedarf fuer den naechsten Rang: floor(100 · r^1.5). // @req REQ-GJ-55 */
export function xpForNextRank(r: number): number {
  return Math.floor(100 * Math.pow(r, 1.5)); // @req REQ-GJ-55
}

// --- Offline ---------------------------------------------------------------------

export const offline = {
  capHours: 12, // maximale Gutschrift abwesender Zeit // @req REQ-GJ-55
} as const;

// --- Leichter Tag ----------------------------------------------------------------

export const lighterDay = {
  costFactor: 0.5, // halbiert AUSSCHLIESSLICH Kosten (Stationen, Expeditionen) // @req REQ-GJ-55
  scopeNote: 'Kosten halbiert, Erträge voll', // @req REQ-GJ-55
} as const;

// --- Stationen (Stufe 0 bis 10) ----------------------------------------------------

export const stationLevel = {
  min: 0, // @req REQ-GJ-55
  max: 10, // @req REQ-GJ-55
} as const;

/** Upgrade-Kosten JE Station und Stufe: floor(60 · 1.55^lvl) Bauteile. // @req REQ-GJ-55 */
export function stationUpgradeCost(level: number): number {
  return Math.floor(60 * Math.pow(1.55, level)); // @req REQ-GJ-55
}

/**
 * Generator-Produktion in Bauteilen/min: Stufe 0 = 0; ab Stufe 1
 * floor(12 · lvl^1.35). Ganzzahlig per Definition, kein Float-Drift.
 * // @req REQ-GJ-55
 */
export function generatorPartsPerMin(level: number): number {
  return level <= 0 ? 0 : Math.floor(12 * Math.pow(level, 1.35)); // @req REQ-GJ-55
}

export const stations = {
  /** Generator: passive Bauteil-Produktion; Stufe 1 schaltet das Warmbild frei. */
  generator: {
    productionPerMin: generatorPartsPerMin, // @req REQ-GJ-55
  },
  /** Drohnen-Dock: -6 % Expeditionsdauer pro Stufe (max. -50 %), Sektoren-Freigabe. */
  droneDock: {
    flightTimeReductionPerLevelPct: 6, // @req REQ-GJ-55
    minFlightTimeFactor: 0.5, // @req REQ-GJ-55
    sectorUnlockLevels: { s1: 0, s2: 2, s3: 4, s4: 6 } as const satisfies Record<SectorId, number>, // @req REQ-GJ-55
  },
  /** Werkbank: Rezept-Tiers und aktive Modul-Slots nach Stufe. */
  workbench: {
    recipeTierLevels: [1, 3, 5] as const, // Stufe fuer Basis/Fein/Meister // @req REQ-GJ-55
    moduleSlotsByLevel: { 1: 1, 2: 2, 4: 3, 6: 4 } as const, // @req REQ-GJ-55
  },
  /** Sternenprojektor: seltene Funde und verkuerzte Dachfenster-Signale. */
  starProjector: {
    rareChancePerLevelPct: 10, // @req REQ-GJ-55
    signalIntervalReductionPerLevelPct: 8, // @req REQ-GJ-55
    minSignalFactor: 0.4, // @req REQ-GJ-55
  },
} as const;

// --- Buehnen-Leben (Phase 2 W1): Okafor-Zyklus & Drohnen-Schweben ------------------
// Startwerte zum Ausprobieren; der calm-Modus ignoriert sie saemtlich
// (Stillstand-Gesetz: Bank-Pose, null Bewegung, null Spiegelungswechsel).
// // @req REQ-GJ-63

export const okafor = {
  benchMs: 60000, // Werkbank-Verweildauer vor jedem Gang // @req REQ-GJ-63
  walkMs: 22000, // Dauer des Gangs hinaus und zurueck // @req REQ-GJ-63
} as const;

export const drone = {
  bobMs: 2800, // Schwebewelle: volle Auf-Ab-Dauer // @req REQ-GJ-63
  bobPx: 4, // Schweben-Amplitude in CSS-Pixeln // @req REQ-GJ-63
} as const;

// --- Dachfenster-Signale (W5) ------------------------------------------------------
// Startwerte der Signal-Wirtschaft; Verkuerzung (8 % je Sternenprojektor-
// Stufe) und Boden (40 % der Basis) referenzieren die bestehenden Keys
// unter stations.starProjector — hier liegen NUR die neuen Basis-Werte.
// // @req REQ-GJ-67

/** Basis-Intervall der Dachfenster-Signale in Minuten. // @req REQ-GJ-67 */
export const signalIntervalBaseMin = 6; // @req REQ-GJ-67
/** Untere Grenze der Signal-Bauteil-Ziehung (inklusiv). // @req REQ-GJ-67 */
export const signalBasePartsMin = 12; // @req REQ-GJ-67
/** Obere Grenze der Signal-Bauteil-Ziehung (inklusiv). // @req REQ-GJ-67 */
export const signalBasePartsMax = 24; // @req REQ-GJ-67
/** Sternenstaub je Sternenprojektor-Stufe ueber 1: (Stufe - 1) · 2, ab Stufe 2. // @req REQ-GJ-67 */
export const signalStardustPerProjectorLevel = 2; // @req REQ-GJ-67

// --- Kisten-Enthuellung (W4) --------------------------------------------------------
// Dauer der ruhigen Deckel-Oeffnung im Kisten-Overlay (balanced); im calm-
// Modus erscheint das Ergebnis statisch ohne Bewegungsablauf, vivid zusaetz-
// lich mit einem dezenten Funkenstoss ueber den ParticlePool. // @req REQ-GJ-66

/** Dauer der Kisten-Enthuellung in Millisekunden. // @req REQ-GJ-66 */
export const crateRevealDurationMs = 500; // @req REQ-GJ-66

/**
 * Mindestseitenabstand der Fundkiste zum Buehnenrand in CSS-Pixeln: Bei
 * schmalen Viewports (bis 360 px) wird der Kisten-Anker horizontal so
 * geklemmt, dass Motiv UND Klickzone voll sichtbar und klickbar bleiben.
 * // @req REQ-GJ-66
 */
export const crateViewportMarginPx = 12; // @req REQ-GJ-66

// --- Sektoren (Expeditions-Sockel + Beutespannen) --------------------------------

export interface SectorMaterialDrop {
  material: MaterialId; // @req REQ-GJ-55
  chancePct: number; // Fund-Chance in Prozent // @req REQ-GJ-55
}

export interface SectorConfig {
  id: SectorId; // @req REQ-GJ-55
  name: string; // @req REQ-GJ-55
  dockLevel: number; // noetige Dock-Stufe // @req REQ-GJ-55
  cells: number; // Energiezellen-Kosten je Flug // @req REQ-GJ-55
  durationSec: number; // Basis-Flugzeit in Sekunden // @req REQ-GJ-55
  parts: readonly [number, number]; // Bauteil-Beutespanne // @req REQ-GJ-55
  materials: readonly SectorMaterialDrop[]; // Materialbeute + Chancen // @req REQ-GJ-55
  stardust: readonly [number, number] | null; // Sternenstaub-Spanne (null = keine) // @req REQ-GJ-55
  relicChancePct: number; // Relikt-Chance (0 = keine) // @req REQ-GJ-55
}

export const sectors: readonly SectorConfig[] = [
  {
    // @req REQ-GJ-55 — S1 Trümmergürtel
    id: 's1', name: 'Trümmergürtel', dockLevel: 0, cells: 1, durationSec: 20, // @req REQ-GJ-55
    parts: [40, 70], // @req REQ-GJ-55
    materials: [{ material: 'kupferspule', chancePct: 55 }, { material: 'messingRitzel', chancePct: 45 }], // @req REQ-GJ-55
    stardust: null, // @req REQ-GJ-55
    relicChancePct: 0, // @req REQ-GJ-55
  },
  {
    // @req REQ-GJ-55 — S2 Eisnebel-Station
    id: 's2', name: 'Eisnebel-Station', dockLevel: 2, cells: 2, durationSec: 45, // @req REQ-GJ-55
    parts: [90, 160], // @req REQ-GJ-55
    materials: [{ material: 'quarzKern', chancePct: 50 }, { material: 'sternenglas', chancePct: 50 }], // @req REQ-GJ-55
    stardust: [1, 3], // @req REQ-GJ-55
    relicChancePct: 0, // @req REQ-GJ-55
  },
  {
    // @req REQ-GJ-55 — S3 Relais-Turm
    id: 's3', name: 'Relais-Turm', dockLevel: 4, cells: 3, durationSec: 90, // @req REQ-GJ-55
    parts: [150, 260], // @req REQ-GJ-55
    materials: [{ material: 'sternenglas', chancePct: 40 }, { material: 'aetherLinse', chancePct: 60 }], // @req REQ-GJ-55
    stardust: [2, 5], // @req REQ-GJ-55
    relicChancePct: 10, // @req REQ-GJ-55
  },
  {
    // @req REQ-GJ-55 — S4 Tiefraum-Observatorium
    id: 's4', name: 'Tiefraum-Observatorium', dockLevel: 6, cells: 5, durationSec: 180, // @req REQ-GJ-55
    parts: [280, 450], // @req REQ-GJ-55
    materials: [{ material: 'aetherLinse', chancePct: 100 }], // @req REQ-GJ-55
    stardust: [5, 12], // @req REQ-GJ-55
    relicChancePct: 25, // @req REQ-GJ-55
  },
] as const;

// --- Materialien (5 IDs) -----------------------------------------------------------

export interface MaterialConfig {
  name: string; // Anzeigename // @req REQ-GJ-55
}

export const materials: Record<MaterialId, MaterialConfig> = {
  kupferspule: { name: 'Kupferspule' }, // @req REQ-GJ-55
  messingRitzel: { name: 'Messing-Ritzel' }, // @req REQ-GJ-55
  quarzKern: { name: 'Quarz-Kern' }, // @req REQ-GJ-55
  sternenglas: { name: 'Sternenglas' }, // @req REQ-GJ-55
  aetherLinse: { name: 'Aether-Linse' }, // @req REQ-GJ-55
} as const;

// --- Module (8 Rezepte, je 2 Materialien; Schmiede folgt in Phase 2) ----------------

export interface ModuleConfig {
  name: string; // Anzeigename // @req REQ-GJ-55
  recipe: readonly [MaterialId, MaterialId]; // exakt 2 Materialien // @req REQ-GJ-55
  effect: string; // Klartext-Effekt // @req REQ-GJ-55
  generatorPct?: number; // +X % Generator // @req REQ-GJ-55
  taskPartsPct?: number; // +X % Aufgaben-Bauteile // @req REQ-GJ-55
  xpPct?: number; // +X % XP // @req REQ-GJ-55
  flightTimePct?: number; // -X % Flugzeit // @req REQ-GJ-55
  stardustPct?: number; // +X % Sternenstaub // @req REQ-GJ-55
  offlineCapHours?: number; // +X h Offline-Cap // @req REQ-GJ-55
  bonusMaterialPerFlight?: number; // +X Bonus-Material je Flug // @req REQ-GJ-55
}

export const modules: Record<ModuleId, ModuleConfig> = {
  kupferRegler: { name: 'Kupfer-Regler', recipe: ['kupferspule', 'messingRitzel'], effect: '+25 % Generator', generatorPct: 25 }, // @req REQ-GJ-55
  messingGetriebe: { name: 'Messing-Getriebe', recipe: ['messingRitzel', 'quarzKern'], effect: '-15 % Flugzeit', flightTimePct: 15 }, // @req REQ-GJ-55
  resonanzSpule: { name: 'Resonanz-Spule', recipe: ['kupferspule', 'sternenglas'], effect: '+20 % Aufgaben-Bauteile', taskPartsPct: 20 }, // @req REQ-GJ-55
  quarzSpeicher: { name: 'Quarz-Speicher', recipe: ['quarzKern', 'quarzKern'], effect: '+4 h Offline-Cap', offlineCapHours: 4 }, // @req REQ-GJ-55
  magnetGreifer: { name: 'Magnet-Greifer', recipe: ['kupferspule', 'quarzKern'], effect: '+1 Material/Flug', bonusMaterialPerFlight: 1 }, // @req REQ-GJ-55
  sternenPrisma: { name: 'Sternen-Prisma', recipe: ['sternenglas', 'aetherLinse'], effect: '+35 % Sternenstaub', stardustPct: 35 }, // @req REQ-GJ-55
  aetherFokus: { name: 'Aether-Fokus', recipe: ['aetherLinse', 'quarzKern'], effect: '+40 % Generator, +20 % XP', generatorPct: 40, xpPct: 20 }, // @req REQ-GJ-55
  chronoKern: { name: 'Chrono-Kern', recipe: ['aetherLinse', 'messingRitzel'], effect: '-25 % Flugzeit, +25 % Aufgaben-Bauteile', flightTimePct: 25, taskPartsPct: 25 }, // @req REQ-GJ-55
} as const;

// --- Schmiede (Phase 3, W1): Rezept-Tiers, Bauteilkosten, Craft-XP -------------
// Tier-Schluessel sind die Werkbank-Freigabe-Stufen (1/3/5) aus
// stations.workbench.recipeTierLevels — dieselbe Skala, keine zweite
// Nummerierung. Bauteilkosten fallen unter den Leichten-Tag-Faktor
// (lighterDay.costFactor, floor, Minimum 1); Material- und XP-Ertraege
// bleiben ungeschmaeht. // @req REQ-GJ-71

/** Rezept-Tier = Werkbank-Stufe, ab der das Rezept freigeschaltet ist. // @req REQ-GJ-71 */
export type ForgeTier = (typeof stations)['workbench']['recipeTierLevels'][number]; // @req REQ-GJ-71

/**
 * Tier-Zuordnung je Modul (Soll-Wert, W1): Basis = Kupfer-Regler,
 * Messing-Getriebe, Resonanz-Spule · Fein = Quarz-Speicher, Magnet-Greifer,
 * Sternen-Prisma · Meister = Aether-Fokus, Chrono-Kern. // @req REQ-GJ-71
 */
export const forge = {
  tierByModule: {
    kupferRegler: 1,
    messingGetriebe: 1,
    resonanzSpule: 1,
    quarzSpeicher: 3,
    magnetGreifer: 3,
    sternenPrisma: 3,
    aetherFokus: 5,
    chronoKern: 5,
  } as const satisfies Record<ModuleId, ForgeTier>, // @req REQ-GJ-71
  /** Bauteilkosten je Rezept-Tier (vor Leichtem Tag). // @req REQ-GJ-71 */
  tierPartsCost: { 1: 60, 3: 140, 5: 320 } as const satisfies Record<ForgeTier, number>, // @req REQ-GJ-71
  /** Craft-XP je Rezept-Tier (Basis vor xpPct-Faktor, floor an der Buchung). // @req REQ-GJ-71 */
  craftXp: { 1: 20, 3: 50, 5: 120 } as const satisfies Record<ForgeTier, number>, // @req REQ-GJ-71
  /** Mindestanzahl Okafor-Hinweis-Varianten (kein Sofort-Repeat). // @req REQ-GJ-71 */
  okaforHintVariantMin: 4, // @req REQ-GJ-71
} as const; // @req REQ-GJ-71

/**
 * Kanonische Werkbank-Slot-Schiene (EINE Wahrheit, W2): Basisslots
 * ausschliesslich nach Werkbank-Stufe ueber moduleSlotsByLevel.
 * // @req REQ-GJ-72
 */
export function moduleSlotsForWorkbenchLevel(level: number): number {
  const slotsByLevel = stations.workbench.moduleSlotsByLevel; // @req REQ-GJ-72
  if (level >= 6) return slotsByLevel[6]; // @req REQ-GJ-72
  if (level >= 4) return slotsByLevel[4]; // @req REQ-GJ-72
  if (level >= 2) return slotsByLevel[2]; // @req REQ-GJ-72
  return slotsByLevel[1]; // @req REQ-GJ-72
}

/**
 * Hartes Cap des EINEN Slot-Kontos: additive Beschleuniger (Forschung n5,
 * Kapitel-4-Bonus) heben frueher, aber niemals ueber 4 Basisslots hinaus.
 * // @req REQ-GJ-72
 */
export const moduleSlotsHardCap = 4; // @req REQ-GJ-72

// --- Relikte (6 Regal-Relikte + Kapitel-5-Ehren-Relikt) ---------------------------

export interface RelicConfig {
  name: string; // Anzeigename // @req REQ-GJ-55
  effect: string; // Klartext-Effekt // @req REQ-GJ-55
  expeditionLootPct?: number; // +X % Expeditionsbeute // @req REQ-GJ-55
  stardustPct?: number; // +X % Sternenstaub // @req REQ-GJ-55
  partsPerMin?: number; // +X Bauteile/min // @req REQ-GJ-55
  skylightIntervalPct?: number; // -X % Dachfenster-Intervall // @req REQ-GJ-55
  offlineCapHours?: number; // +X h Offline-Cap // @req REQ-GJ-55
  taskXpPct?: number; // +X % Aufgaben-XP // @req REQ-GJ-55
  totalYieldPct?: number; // +X % Gesamt-Ertrag // @req REQ-GJ-55
  honorary?: boolean; // Kapitel-5-Ehren-Relikt (kein Beuteweg) // @req REQ-GJ-55
}

export const relics: Record<RelicId, RelicConfig> = {
  kupferKompass: { name: 'Kupfer-Kompass', effect: '+10 % Expeditionsbeute', expeditionLootPct: 10 }, // @req REQ-GJ-55
  bernsteinPrisma: { name: 'Bernstein-Prismenglas', effect: '+15 % Sternenstaub', stardustPct: 15 }, // @req REQ-GJ-55
  pflanzenterrarium: { name: 'Kleines Pflanzenterrarium', effect: '+1 Bauteil/min', partsPerMin: 1 }, // @req REQ-GJ-55
  sternenkarte: { name: 'Alte Sternenkarte', effect: '-15 % Dachfenster-Intervall', skylightIntervalPct: 15 }, // @req REQ-GJ-55
  uhrwerk: { name: 'Messing-Uhrwerk', effect: '+2 h Offline-Cap', offlineCapHours: 2 }, // @req REQ-GJ-55
  plaid: { name: 'Wollplaid', effect: '+5 % Aufgaben-XP', taskXpPct: 5 }, // @req REQ-GJ-55
  ehrenRelikt: { name: 'Kapitel-5-Ehren-Relikt', effect: '+10 % Gesamt-Ertrag', totalYieldPct: 10, honorary: true }, // @req REQ-GJ-55
} as const;

/**
 * Relikt-Heimat-Sektoren (W5, Soll-Zuordnung der Fundquellen): S3 Relais-
 * Turm (Relikt-Chance 10 %) birgt Kupfer-Kompass, Bernstein-Prismenglas
 * und Kleines Pflanzenterrarium; S4 Tiefraum-Observatorium (25 %) birgt
 * Alte Sternenkarte, Messing-Uhrwerk und Wollplaid. Das Ehren-Relikt ist
 * bewusst ABWESEND — es ist kein Beuteweg und erscheint nie in einem Pool.
 * // @req REQ-GJ-75
 */
export const relicHomeSector: Readonly<Record<Exclude<RelicId, 'ehrenRelikt'>, SectorId>> = {
  kupferKompass: 's3',
  bernsteinPrisma: 's3',
  pflanzenterrarium: 's3',
  sternenkarte: 's4',
  uhrwerk: 's4',
  plaid: 's4',
} as const; // @req REQ-GJ-75

// --- Forschung (6 Knoten: Sternenstaub + Bauteile) ---------------------------------

export interface ResearchNodeConfig {
  id: number; // 1..6 // @req REQ-GJ-55
  name: string; // vorgegebener Knoten-Name (W4-Zuordnung) // @req REQ-GJ-74
  stardust: number; // Kosten Sternenstaub // @req REQ-GJ-55
  parts: number; // Kosten Bauteile // @req REQ-GJ-55
  effect: string; // Klartext-Effekt // @req REQ-GJ-55
  generatorPct?: number; // +X % Generator // @req REQ-GJ-55
  flightTimePct?: number; // -X % Flugzeit // @req REQ-GJ-55
  taskPartsPct?: number; // +X % Aufgaben-Bauteile // @req REQ-GJ-55
  offlineCapHours?: number; // +X h Offline-Cap // @req REQ-GJ-55
  moduleSlots?: number; // +X Modul-Slots // @req REQ-GJ-55
  stardustPct?: number; // +X % Sternenstaub // @req REQ-GJ-55
}

/**
 * Namens-Zuordnung der sechs reservierten Knoten (W4): 1 Basis-Kalibrierung,
 * 2 Schnellstart-Rampe, 3 Aufgaben-Synergie, 4 Zweiter Laderaum, 5 Meister-
 * Schmiede, 6 Tiefraum-Antenne. Kosten und Effekte bleiben UNVERÄNDERT.
 * // @req REQ-GJ-74
 */
export const researchNodes: readonly ResearchNodeConfig[] = [
  { id: 1, name: 'Basis-Kalibrierung', stardust: 15, parts: 100, effect: '+10 % Generator', generatorPct: 10 }, // @req REQ-GJ-55, REQ-GJ-74
  { id: 2, name: 'Schnellstart-Rampe', stardust: 30, parts: 250, effect: '-10 % Flugzeit', flightTimePct: 10 }, // @req REQ-GJ-55, REQ-GJ-74
  { id: 3, name: 'Aufgaben-Synergie', stardust: 60, parts: 600, effect: '+5 % Aufgaben-Bauteile', taskPartsPct: 5 }, // @req REQ-GJ-55, REQ-GJ-74
  { id: 4, name: 'Zweiter Laderaum', stardust: 120, parts: 1500, effect: '+2 h Offline-Cap', offlineCapHours: 2 }, // @req REQ-GJ-55, REQ-GJ-74
  { id: 5, name: 'Meister-Schmiede', stardust: 240, parts: 4000, effect: '+1 Modul-Slot', moduleSlots: 1 }, // @req REQ-GJ-55, REQ-GJ-74
  { id: 6, name: 'Tiefraum-Antenne', stardust: 480, parts: 10000, effect: '+10 % Sternenstaub', stardustPct: 10 }, // @req REQ-GJ-55, REQ-GJ-74
] as const;

/**
 * Forschungs-Graph (W4): 1 wurzelt frei; 2 <- 1; 3 <- 1; 4 <- 2 UND 3;
 * 5 <- 4; 6 <- 5. Ein Knoten ist kaufbar erst, wenn ALLE Vorgaenger
 * abgeschlossen sind. // @req REQ-GJ-74
 */
export const researchDependencies: Readonly<Record<number, readonly number[]>> = {
  1: [],
  2: [1],
  3: [1],
  4: [2, 3],
  5: [4],
  6: [5],
} as const; // @req REQ-GJ-74

/**
 * Bonus-Energiezellen-Zyklus (W4, Sondermechanik an Knoten 3): der persis-
 * tente Aufgaben-Zaehler zahlt an JEDEM durch taskCellEvery teilbaren
 * Abschluss zusatzlich taskCellBonus Energiezellen (modulo-3-Rhythmus,
 * Reload-fest, monotone Zaehlung JEDES echten Aufgaben-Abschlusses).
 * // @req REQ-GJ-74
 */
export const research = {
  taskCellEvery: 3, // jede 3. abgeschlossene Aufgabe // @req REQ-GJ-74
  taskCellBonus: 1, // zahlt +1 Bonus-Energiezelle // @req REQ-GJ-74
} as const; // @req REQ-GJ-74

// --- Kapitel (5 Stationen des roten Fadens) -------------------------------------------

export interface ChapterConfig {
  id: number; // 1..5 // @req REQ-GJ-55
  title: string; // Kapitel-Titel // @req REQ-GJ-55
  condition: string; // Bedingung wörtlich aus GAME_VISION §4 // @req REQ-GJ-55
  bonus: string; // Bonus wörtlich aus GAME_VISION §4 // @req REQ-GJ-55
  bonusParts?: number; // @req REQ-GJ-55
  bonusCells?: number; // @req REQ-GJ-55
  bonusStardust?: number; // @req REQ-GJ-55
  bonusMaterials?: Partial<Record<MaterialId, number>>; // @req REQ-GJ-55
  bonusModuleSlots?: number; // @req REQ-GJ-55
  bonusRelic?: RelicId; // @req REQ-GJ-55
  unlockSector?: SectorId; // @req REQ-GJ-55
}

export const chapters: readonly ChapterConfig[] = [
  {
    // @req REQ-GJ-55 — Notstrom beenden
    id: 1, title: 'Notstrom beenden', // @req REQ-GJ-55
    condition: 'Generator auf Stufe 1 ausbauen', // @req REQ-GJ-55
    bonus: '+50 Bauteile, +2 Energiezellen', // @req REQ-GJ-55
    bonusParts: 50, bonusCells: 2, // @req REQ-GJ-55
  },
  {
    // @req REQ-GJ-55 — Erster Flug
    id: 2, title: 'Erster Flug', // @req REQ-GJ-55
    condition: 'Eine Drohnen-Expedition abschließen und Kiste auf der Rampe öffnen', // @req REQ-GJ-55
    bonus: '+1 Kupferspule, +1 Messing-Ritzel', // @req REQ-GJ-55
    bonusMaterials: { kupferspule: 1, messingRitzel: 1 }, // @req REQ-GJ-55
  },
  {
    // @req REQ-GJ-55 — Erstes Werkstück
    id: 3, title: 'Erstes Werkstück', // @req REQ-GJ-55
    condition: 'Ein Modul an der Werkbank schmieden und ausrüsten', // @req REQ-GJ-55
    bonus: '+100 Bauteile, +5 Sternenstaub', // @req REQ-GJ-55
    bonusParts: 100, bonusStardust: 5, // @req REQ-GJ-55
  },
  {
    // @req REQ-GJ-55 — Horizont erweitern
    id: 4, title: 'Horizont erweitern', // @req REQ-GJ-55
    condition: 'Erste Forschung abschließen und Sektor 2 anfliegen', // @req REQ-GJ-55
    bonus: '2. Modul-Slot frei, +15 Sternenstaub', // @req REQ-GJ-55
    bonusModuleSlots: 1, bonusStardust: 15, // @req REQ-GJ-55
  },
  {
    // @req REQ-GJ-55 — Vollbetrieb
    id: 5, title: 'Vollbetrieb', // @req REQ-GJ-55
    condition: '3 aktive Module ausrüsten und alle 4 Stationen mindestens auf Stufe 3 bringen', // @req REQ-GJ-55
    bonus: 'Sektor 4 offen, Ehren-Relikt', // @req REQ-GJ-55
    unlockSector: 's4', bonusRelic: 'ehrenRelikt', // @req REQ-GJ-55
  },
] as const;

// --- Rang-/Kapitel-Banner (W7) -------------------------------------------------------

/**
 * Fade-Dauer des Banner-Overlays im balanced-Modus in Millisekunden
 * (calm: 0 Bewegung, statische Karte; vivid: dezenter Glanzsaum, kein
 * Burst — das Banner ist Information, kein Feuerwerk).
 * // @req REQ-GJ-77
 */
export const banner = {
  fadeMsBalanced: 250, // @req REQ-GJ-77
} as const; // @req REQ-GJ-77

// --- Loot-Grenzwall (Rescue-Pass) ---------------------------------------------------

/**
 * Weiche Grenzkante der Kaufmoeglichkeits-Pruefung in der Expeditions-
 * Oekonomie: ein Kisten-Roll gilt als kaufnah, wenn roll >= preis -
 * softFloorDelta. NREF-freundliche Entschaerfung an der Grenzkante —
 * KEINE Ertragserhoehung, kein Zuschuss, keine Nachzahlung; die
 * tatsaechlichen Buchungen bleiben unberuehrt. // @req REQ-GJ-65
 */
export const loot = {
  softFloorDelta: 2, // @req REQ-GJ-65 — Grenzkante entschaerft, Ertraege unangetastet
} as const;

// --- Grossziel-Schicht (Phase 4B): Leitstern, Funken-Speicher, Zerlege-Werkbank ------
// Startwerte zum Ausprobieren — Designentscheidungen, nicht belegt
// (studio/ITERATIONS.md Phase 4B §3). Die Logik-Module unter
// engine/venture/{grandGoal,sparkBank,breakdown}.ts lesen NUR hier.
// // @req REQ-GJ-87, REQ-GJ-88, REQ-GJ-89, REQ-GJ-90, REQ-GJ-91, REQ-GJ-92

/**
 * Leitstern (Grossziel-Schicht): genau EIN aktives Grossziel, 4-6 frei
 * benennbare Etappen, feste transparente Etappen-Kisten-Werte und der
 * Abschluss-Bonus des vollendeten Leitsterns. Der Etappen-Materialpool
 * bleibt bewusst auf S1/S2-Materialien beschraenkt (Progressionsschutz:
 * Sternenglas und Aether-Linse bleiben Expeditions-Lohn).
 * // @req REQ-GJ-87, REQ-GJ-88
 */
export const grandGoal = {
  /** Genau EIN aktives Grossziel (WIP-Limit). // @req REQ-GJ-87 */
  activeLimit: 1, // @req REQ-GJ-87
  /** Mindestanzahl Etappen beim Anlegen. // @req REQ-GJ-87 */
  stagesMin: 4, // @req REQ-GJ-87
  /** Maximale Etappenzahl beim Anlegen (und beim Ergaenzen). // @req REQ-GJ-87 */
  stagesMax: 6, // @req REQ-GJ-87
  /** Bauteile je Etappen-Kiste (fest, transparent). // @req REQ-GJ-88 */
  stageCrateParts: 120, // @req REQ-GJ-88
  /** Sternenstaub je Etappen-Kiste (fest, transparent). // @req REQ-GJ-88 */
  stageCrateStardust: 3, // @req REQ-GJ-88
  /** Materialien je Etappen-Kiste (immer genau 1 aus dem Pool). // @req REQ-GJ-88 */
  stageCrateMaterialCount: 1, // @req REQ-GJ-88
  /** Transparenter Etappen-Pool, je 1/3 Klartext-Quote VOR dem Oeffnen. // @req REQ-GJ-88 */
  stageCrateMaterialPool: ['kupferspule', 'messingRitzel', 'quarzKern'] as const satisfies readonly MaterialId[], // @req REQ-GJ-88
  /** Abschluss-Bonus des vollendeten Leitsterns (EXAKT einmal). // @req REQ-GJ-88 */
  completionBonus: {
    parts: 300, // @req REQ-GJ-88
    cells: 3, // @req REQ-GJ-88
    stardust: 10, // @req REQ-GJ-88
    materials: 1, // @req REQ-GJ-88 — Materialien aus dem Etappen-Pool
    xp: 150, // @req REQ-GJ-88
  } as const, // @req REQ-GJ-88
} as const; // @req REQ-GJ-87, REQ-GJ-88

/**
 * Funken-Speicher: Park-Bonus der ERSTEN Park-Aktion je Kalendertag
 * (idempotent ueber dayIsoOf-DayKey) plus warmer Okafor-Spruch ohne
 * Sofort-Repeat (Rotation, Analog okaforHintVariantMin).
 * // @req REQ-GJ-90
 */
export const sparkBank = {
  /** XP der ersten Park-Aktion je Kalendertag. // @req REQ-GJ-90 */
  parkBonusXp: 10, // @req REQ-GJ-90
  /** Warme Okafor-Sprueche ohne Sofort-Repeat (mind. 4 Varianten). // @req REQ-GJ-90 */
  okaforParkSayings: [
    'Gut, dass der Gedanke jetzt auf Papier liegt — er muss nicht mehr im Kreis laufen.', // @req REQ-GJ-90
    'Geerntet und eingelagert. Der Kopf dankt es dir später, versprochen.', // @req REQ-GJ-90
    'Ein Funke im Glas verliert sich nicht. Wenn du ihn brauchst, leuchtet er noch.', // @req REQ-GJ-90
    'Das war genug für diesen Augenblick. Der Rest darf warten, ohne böse zu werden.', // @req REQ-GJ-90
  ] as const satisfies readonly string[], // @req REQ-GJ-90
} as const; // @req REQ-GJ-90

/**
 * Zerlege-Werkbank: progressive Sichtbarkeit der Kettenschritte im
 * Heute-Tab, Kettengroesse und der einmalige Ketten-Abschluss-Bonus.
 * // @req REQ-GJ-91, REQ-GJ-92
 */
export const breakdown = {
  /** Maximal sichtbare offene Kettenschritte im Heute-Tab (Rest ruht). // @req REQ-GJ-92 */
  maxVisibleChainSteps: 3, // @req REQ-GJ-92
  /** Maximale Schrittzahl je Zerlege-Kette (freundliche Ablehnung darueber). // @req REQ-GJ-91 */
  maxStepsPerChain: 12, // @req REQ-GJ-91
  /** Sternenstaub des einmaligen Ketten-Abschluss-Bonus. // @req REQ-GJ-92 */
  chainBonusStardust: 5, // @req REQ-GJ-92
  /** Materialien des einmaligen Ketten-Abschluss-Bonus (Etappen-Pool). // @req REQ-GJ-92 */
  chainBonusMaterialCount: 1, // @req REQ-GJ-92
} as const; // @req REQ-GJ-91, REQ-GJ-92

/**
 * Tageslast (Phase 4A): Last-Gewichte je Aufgabengewicht, Tagesgrenzen der
 * Modi, Eigen-Clamp und Blocker-Abzuege. Die Last eines Tags ist die Summe
 * der OFFENEN geplanten Aufgaben nach Gewicht abzueglich der Blocker des
 * Tages, unten bei 0 begrenzt (Math.floor-Disziplin, niemals negativ).
 * Ruhende Kettenschritte belasten bewusst NICHT (Kontinuitaet zu REQ-GJ-92).
 * // @req REQ-GJ-79, REQ-GJ-80, REQ-GJ-81
 */
export const dayLoad = {
  /** Lastpunkte je Aufgabengewicht: kleiner Schritt 1, Standard 2, Brocken 4. // @req REQ-GJ-80 */
  loadWeights: { small: 1, standard: 2, big: 4 } as const satisfies Record<TaskWeight, number>, // @req REQ-GJ-80
  /**
   * Tagesgrenzen je Modus: normal 8, Leichter Tag 4, Ruhe-Tag 2. Die
   * LEICHT-Grenze gilt automatisch (ohne eigene Tageskonfiguration), sobald
   * der globale Leichte-Tag-Schalter des States an ist.
   * // @req REQ-GJ-79
   */
  limits: { normal: 8, leicht: 4, ruhe: 2 } as const, // @req REQ-GJ-79
  /** Unterer Clamp des Eigen-Modus — die Selbst-Einschaetzung bleibt tragfaehig. // @req REQ-GJ-79 */
  customClampMin: 2, // @req REQ-GJ-79
  /** Oberer Clamp des Eigen-Modus — Schutz vor unrealistischem Selbstdruck. // @req REQ-GJ-79 */
  customClampMax: 12, // @req REQ-GJ-79
  /** Blocker-Abzuege: langer Termin ent-lastet um 2, voller Tag um 4 Punkte. // @req REQ-GJ-81 */
  blockers: { langerTermin: -2, vollerTag: -4 } as const, // @req REQ-GJ-81
  /**
   * Suchhorizont der UI-Entlastung («Sanft entlasten», Staffel A-2): wie
   * viele Kalendertage nach vorn nach einem freien Wochentag gesucht wird,
   * bevor still auf die Zerlege-Werkbank ausgewichen wird. // @req REQ-GJ-84
   */
  relaxHorizonDays: 14, // @req REQ-GJ-84
} as const; // @req REQ-GJ-79, REQ-GJ-80, REQ-GJ-81

/**
 * Kadenz (Phase 4A): Fokus-Timer-Stufen, Takt-Bonus, Kalibrierungs-Bonus,
 * Puffer-Zellen und die Wochen-Kapsel. Ausschliesslich Ganzzahl-Oekonomie;
 * jeder Bonus ist idempotent je Kalendertag (Ledger dayKey) bzw. die Kapsel
 * je Kalenderwoche (Ledger Wochenkey) — doppelt gezahlt wird nie.
 * // @req REQ-GJ-82, REQ-GJ-83, REQ-GJ-84, REQ-GJ-85, REQ-GJ-86
 */
export const cadence = {
  /** Angebots-Stufen der Fokus-Timer in Minuten (Auswahl, kein Zwang). // @req REQ-GJ-82 */
  focusTimersMin: [10, 15, 25] as const, // @req REQ-GJ-82
  /**
   * Takt-Bonus des Tages: Kernarbeit geschafft und der Plan hielt — genau
   * EIN Mal je Kalendertag. resonancePct ist der Anteil, mit dem die
   * Derived-Resonanz-Schicht (Staffel B) den Takt beruecksichtigt.
   * // @req REQ-GJ-83
   */
  taktBonus: {
    cells: 1, // Energiezellen des Takt-Bonus // @req REQ-GJ-83
    stardust: 3, // Sternenstaub des Takt-Bonus // @req REQ-GJ-83
    resonancePct: 15, // Resonanz-Beteiligung in Prozent (Derived-Schicht liest) // @req REQ-GJ-83
  } as const, // @req REQ-GJ-83
  /** Kalibrierungs-Bonus in XP: Plan auf freien Tag verschoben oder entlastet, 1x/Tag. // @req REQ-GJ-84 */
  calibrationBonusXp: 20, // @req REQ-GJ-84
  /**
   * Puffer-Zelle: maximal 2 Ladungen halten gute Tage vor; eingelöst wird
   * AUSSCHLIESSLICH an Leichten Tagen oder Ruhe-Tagen (Ertrag pro Zelle
   * konstant, keine Skalierung, keine Strafe).
   * // @req REQ-GJ-85
   */
  bufferCell: {
    cap: 2, // maximale Ladungen // @req REQ-GJ-85
    redeemCells: 1, // Energiezellen pro Einloesung // @req REQ-GJ-85
    redeemParts: 40, // Bauteile pro Einloesung // @req REQ-GJ-85
  } as const, // @req REQ-GJ-85
  /**
   * Wochen-Kapsel: 3 ausgewogene Tage innerhalb EINER Kalenderwoche fuellen
   * genau DIE eine Kiste der Woche (GENAU 1x je KW, Reset durch den natuer-
   * lichen Wochenwechsel).
   * // @req REQ-GJ-86
   */
  weeklyCapsule: {
    thresholdBalancedDays: 3, // ausgewogene Tage je KW fuer die Kiste // @req REQ-GJ-86
    capsuleParts: 60, // Bauteile der Kisten-Kapsel // @req REQ-GJ-86
    capsuleCells: 2, // Energiezellen der Kisten-Kapsel // @req REQ-GJ-86
    capsuleMaterialCount: 1, // Materialien der Kisten-Kapsel // @req REQ-GJ-86
  } as const, // @req REQ-GJ-86
} as const; // @req REQ-GJ-82, REQ-GJ-83, REQ-GJ-84, REQ-GJ-85, REQ-GJ-86

/**
 * Tages-Zeitbloecke (Phase 5A): Schaetz-Presets, weicher Fallback, Tages-
 * rahmen und Split-Oekonomie. Der Fallback dient AUSSCHLIESSLICH als sanfter
 * Startwert fuer Alt-Aufgaben OHNE gespeicherte Dauer — er erzwingt nichts
 * und straft nie (Schaetzen bleibt Angebot). Tagesrahmen und Slot-Raster
 * ordnen nur das Brett, es gibt keinerlei Sanktionsmechanismus.
 * // @req REQ-GJ-94, REQ-GJ-95, REQ-GJ-98, REQ-GJ-99
 */
export const timeblocks = {
  /** Preset-Chips der Schaetz-Werkbank in Minuten (Auswahl, kein Zwang). // @req REQ-GJ-94 */
  estimatePresetsMin: [15, 30, 60, 90, 120, 180, 300] as const, // @req REQ-GJ-94
  /** Untere Grenze des freien Schaetzfeldes in Minuten. // @req REQ-GJ-94 */
  estimateFreeMinMin: 15, // @req REQ-GJ-94
  /** Obere Grenze des freien Schaetzfeldes in Minuten. // @req REQ-GJ-94 */
  estimateFreeMinMax: 480, // @req REQ-GJ-94
  /**
   * Weicher Fallback NUR fuer Alt-Aufgaben ohne Dauer: sanfter Startwert beim
   * ersten Oeffnen, KEINE Strafe und kein stiller Zwang. // @req REQ-GJ-94
   */
  estimateFallbackMin: 30, // @req REQ-GJ-94
  /** Fruehester Brett-Slot: 06:00 Uhr. // @req REQ-GJ-95 */
  dayStartMinute: 360, // @req REQ-GJ-95 (06:00)
  /** Spaetestes Brett-Slot-Ende: 22:00 Uhr. // @req REQ-GJ-95 */
  dayEndMinute: 1320, // @req REQ-GJ-95 (22:00)
  /** Raster-Feinheit der Brett-Slots in Minuten. // @req REQ-GJ-95 */
  slotGranularityMin: 30, // @req REQ-GJ-95
  /** Voreinstellung neuer Slots: 09:00 Uhr. // @req REQ-GJ-95 */
  defaultStartMinute: 540, // @req REQ-GJ-95 (09:00)
  /** Kleinste sinnvolle Teilstueck-Dauer beim Splitten in Minuten. // @req REQ-GJ-98 */
  splitMinPartMin: 15, // @req REQ-GJ-98
  /** Abschluss-Bonus des letzten Split-Teilstuecks (idempotent je Gruppe). // @req REQ-GJ-99 */
  splitFinishBonus: { stardust: 4, xp: 25 } as const, // @req REQ-GJ-99
} as const; // @req REQ-GJ-94, REQ-GJ-95, REQ-GJ-98, REQ-GJ-99

/**
 * Quest-Brett (Phase 5A): reines ANGEBOT ohne Serienzwang; das Abholen einer
 * Vorlage erzeugt eine Aufgabe-INSTANZ, die Vorlage selbst bleibt im Brett
 * bestehen (beliebig oft abholbar, kein Auto-Reappear).
 * // @req REQ-GJ-96
 */
export const questBoard = {
  /** Starter-Vorlagen des Bretts (Kategorie entspricht TaskCategory). // @req REQ-GJ-96 */
  starterTemplates: [
    { id: 'tpl-kueche', title: 'Kueche aufräumen', category: 'Alltag', durationMin: 15, repeatHint: 'Taeglich sinnvoll' }, // @req REQ-GJ-96
    { id: 'tpl-vokabeln', title: 'Englisch-Vokabeln', category: 'Studium', durationMin: 30, repeatHint: 'Mo-Fr' }, // @req REQ-GJ-96
    { id: 'tpl-spaziergang', title: 'Spaziergang', category: 'Alltag', durationMin: 20, repeatHint: 'Nachmittag' }, // @req REQ-GJ-96
  ], // @req REQ-GJ-96
} as const; // @req REQ-GJ-96

/**
 * Tages-Pacing (Phase 5B): Zeit-Oekonomie der Mission-Runs — Viertelstunde
 * als Referenzeinheit, ehrlich kleiner Sofort-Ertrag beim nackten Abhaken,
 * Tages-Ausbeute-Deckel mit Puffer-Umleitung (Anreiz-Umlenkung, nie Verbot,
 * nie Nullstellung), Ueber-Nacht-Regeln fuer grosse Ausbauten sowie die
 * deterministische Uhr-Bruecke: simulierte Zeit ist Teil des Spielstands
 * und allein spielwirksam (kein Netzeffekt).
 * // @req REQ-GJ-101, REQ-GJ-102, REQ-GJ-105, REQ-GJ-106
 */
export const pacing = {
  /** Referenz-Einheit der Zeit-Oekonomie in Minuten. // @req REQ-GJ-101 */
  quarterHourUnitMin: 15, // @req REQ-GJ-101
  /** Reines Abhaken ohne Zeitlauf zahlt hoechstens diese Einheiten (ehrlich klein). // @req REQ-GJ-101 */
  instantCheckoffUnitsCap: 1, // @req REQ-GJ-101
  /** Bis dahin gearbeitete Minuten zahlen vollen Ertrag. // @req REQ-GJ-102 */
  dailyFullYieldMinutes: 240, // @req REQ-GJ-102
  /**
   * Ueberschuss laedt Puffer-Zellen (im Rahmen des bestehenden Caps 2 aus
   * cadence.bufferCell) und zahlt ruhige Bonus-XP — NIEMALS Nullung,
   * NIEMALS Strafe. // @req REQ-GJ-102
   */
  overflowRedirect: { bufferChargePerOverflowUnit: 1, bonusXpPerOverflowUnit: 5 } as const, // @req REQ-GJ-102
  /**
   * Ausbau-Reifung: Generator Stufe 1 und Forschung bis Werkstatt-Rang 1
   * erfolgen sofort; ALLES darueber reift ueber Nacht; genau EIN laufender
   * Gross-Ausbau gleichzeitig. // @req REQ-GJ-105
   */
  construction: { instantUntilStationLevel: 1, instantUntilRank: 1, maxConcurrentProjects: 1 } as const, // @req REQ-GJ-105
  /** Deterministische Uhr-Quelle: simClockIso gewinnt vor Date.now(). // @req REQ-GJ-106 */
  clockBridge: { enabledInProd: true } as const, // @req REQ-GJ-106
} as const; // @req REQ-GJ-101, REQ-GJ-102, REQ-GJ-105, REQ-GJ-106

// --- Cockpit (Phase 6) --------------------------------------------------------------------

export const cockpit = {
  /** Stapelbruch: CockpitView liest dies als MatchMedia-(max-width: px − 1)-Query. // @req REQ-GJ-108 */
  stackBelowPx: 960, // @req REQ-GJ-108 Cockpit-Arbeitsbereich: Stapelung unter diesem Viewport
} as const; // @req REQ-GJ-108

// --- Clarity (Phase 7): Kompass-Takt & Bereit-Zaehler-Cap ---------------------------------

export const clarity = {
  /** Refresh-Takt des Orientierungs-Kompasses in Millisekunden (1-s-Rhythmus). // @req REQ-GJ-120 */
  compassRefreshMs: 1000, // @req REQ-GJ-120
  /** Maximale Zahl im passiven Bereit-Zaehler-Chip (darueber: 'mehrere bereit'). // @req REQ-GJ-120 */
  altReadyCounterCap: 3, // @req REQ-GJ-120
} as const; // @req REQ-GJ-120

// --- Aether-Chronik (Stufe 1): Treibstoff-Bruecke, Kernset, Packs, Haendler --
// EINZIGES Wahreitszentrum aller TCG-Werte. Zauber-Karten tragen ihre Wir-
// kungsstaerke als Magnitude im `attack`-Feld (health = 0); der formale
// Budget-Check `2*Kosten+2` gilt fuer Wesen UND Zauber identisch auf der
// Stat-Summe (Delta-Deckel: C/R +0.5, E/L +1.0 — Unterschreiten erlaubt).
// // @req REQ-TCG-01, REQ-TCG-02, REQ-TCG-03, REQ-TCG-05

/** Budget einer Karte: 2*Kosten+2 (Vanilla-Gesetz). // @req REQ-TCG-02 */
export function tcgStatBudget(cost: number): number {
  return 2 * Math.max(0, Math.floor(cost)) + 2; // @req REQ-TCG-02
}

/** Erlaubtes Delta ueber dem Budget je Seltenheit. // @req REQ-TCG-02 */
export const tcgBudgetSlack: Record<TcgCardConfig['rarity'], number> = {
  common: 0.5, // @req REQ-TCG-02
  rare: 0.5, // @req REQ-TCG-02
  epic: 1.0, // @req REQ-TCG-02
  legendary: 1.0, // @req REQ-TCG-02
};

/** NWO-Textlimit je Seltenheit (Woerter). // @req REQ-TCG-02 */
export const tcgTextLimits: Record<TcgCardConfig['rarity'], number> = {
  common: 15, // @req REQ-TCG-02
  rare: 20, // @req REQ-TCG-02
  epic: 30, // @req REQ-TCG-02
  legendary: 30, // @req REQ-TCG-02
};

const BASTION_CARDS: readonly TcgCardConfig[] = [
  { id: 'bastion-wachposten', name: 'Wachposten der Kuppel', faction: 'bastion', rarity: 'common', kind: 'creature', cost: 2, attack: 3, health: 3, keywords: ['waechter'], text: 'Waechter.' },
  { id: 'bastion-maurer', name: 'Treppenaufgang-Maurer', faction: 'bastion', rarity: 'common', kind: 'creature', cost: 1, attack: 0, health: 4, keywords: ['waechter'], text: 'Waechter.' },
  { id: 'bastion-bohrschanze', name: 'Bohrschanze', faction: 'bastion', rarity: 'common', kind: 'creature', cost: 3, attack: 3, health: 4, keywords: [], text: '' },
  { id: 'bastion-signalhorn', name: 'Signalhorn der Wachhabung', faction: 'bastion', rarity: 'common', kind: 'spell', cost: 2, attack: 4, health: 0, keywords: [], text: 'Deine Kreaturen erhalten in diesem Zug +1 ATK.' },
  { id: 'bastion-schildgeist', name: 'Schildgeist', faction: 'bastion', rarity: 'common', kind: 'creature', cost: 4, attack: 4, health: 6, keywords: ['waechter'], text: 'Waechter.' },
  { id: 'bastion-reparatur', name: 'Bleistift-Reparatur', faction: 'bastion', rarity: 'common', kind: 'spell', cost: 1, attack: 4, health: 0, keywords: [], text: 'Heilt 4 Leben.' },
  { id: 'bastion-frontlinie', name: 'Frontlinie am Tor', faction: 'bastion', rarity: 'common', kind: 'creature', cost: 3, attack: 3, health: 5, keywords: ['waechter'], text: 'Waechter.' },
  { id: 'bastion-phalanx', name: 'Phalanx der Sternwarte', faction: 'bastion', rarity: 'rare', kind: 'creature', cost: 4, attack: 4, health: 6, keywords: ['waechter'], text: 'Waechter.' },
  { id: 'bastion-belagerungsrampe', name: 'Belagerungsrampe', faction: 'bastion', rarity: 'rare', kind: 'creature', cost: 5, attack: 6, health: 5, keywords: ['durchschlag'], text: 'Durchschlag.' },
  { id: 'bastion-kommandantin', name: 'Kommandantin Ilva', faction: 'bastion', rarity: 'rare', kind: 'creature', cost: 3, attack: 3, health: 4, keywords: ['aura'], text: 'Aura: Angrenzende Kreaturen erhalten +1 ATK.' },
  { id: 'bastion-mauerdurchbruch', name: 'Mauerdurchbruch', faction: 'bastion', rarity: 'rare', kind: 'spell', cost: 2, attack: 5, health: 0, keywords: [], text: 'Verursacht 5 Schaden.' },
  { id: 'bastion-feldscher', name: 'Feldscher Bram', faction: 'bastion', rarity: 'rare', kind: 'creature', cost: 2, attack: 2, health: 3, keywords: ['echo'], text: 'Echo: Heilt 2 Leben.' },
  { id: 'bastion-aegiskuppel', name: 'Aegis-Kuppel', faction: 'bastion', rarity: 'epic', kind: 'spell', cost: 4, attack: 9, health: 0, keywords: [], text: 'Deine Kreaturen erhalten +4 Ruestung.' },
  { id: 'bastion-leviathan', name: 'Leviathan von Ordan', faction: 'bastion', rarity: 'epic', kind: 'creature', cost: 6, attack: 7, health: 8, keywords: ['waechter'], text: 'Waechter.' },
  { id: 'bastion-arkturbatterie', name: 'Arkthur-Batterie', faction: 'bastion', rarity: 'epic', kind: 'creature', cost: 5, attack: 5, health: 6, keywords: ['durchschlag'], text: 'Durchschlag.' },
  { id: 'bastion-chronistin', name: 'Chronistin Mavel', faction: 'bastion', rarity: 'epic', kind: 'creature', cost: 3, attack: 2, health: 5, keywords: ['aura'], text: 'Aura: Angrenzende Kreaturen erhalten +1 HP.' },
  { id: 'bastion-obsidanwacht', name: 'Obsidan-Wacht', faction: 'bastion', rarity: 'legendary', kind: 'creature', cost: 7, attack: 8, health: 9, keywords: ['waechter', 'echo'], text: 'Waechter. Echo: Verursacht 4 Schaden.' },
  { id: 'bastion-sonnenthrone', name: 'Sonnenthron', faction: 'bastion', rarity: 'legendary', kind: 'creature', cost: 6, attack: 5, health: 7, keywords: ['aura', 'waechter'], text: 'Waechter. Aura: Angrenzende Kreaturen erhalten +2 ATK.' },
];

const KASKADE_CARDS: readonly TcgCardConfig[] = [
  { id: 'kaskade-quellnymphe', name: 'Quellnymphe', faction: 'kaskade', rarity: 'common', kind: 'creature', cost: 1, attack: 1, health: 2, keywords: [], text: '' },
  { id: 'kaskade-sturzstrom', name: 'Sturzstrom', faction: 'kaskade', rarity: 'common', kind: 'spell', cost: 2, attack: 6, health: 0, keywords: [], text: 'Verursacht 3 Schaden. Zieht 1 Karte.' },
  { id: 'kaskade-eiskristall', name: 'Eiskristall-Laeufer', faction: 'kaskade', rarity: 'common', kind: 'creature', cost: 2, attack: 2, health: 2, keywords: ['kaskade'], text: 'Kaskade: Bonus ab der 2. Karte im Zug.' },
  { id: 'kaskade-nebelweber', name: 'Nebelweber', faction: 'kaskade', rarity: 'common', kind: 'creature', cost: 3, attack: 2, health: 4, keywords: ['echo'], text: 'Echo: Heilt 2 Leben.' },
  { id: 'kaskade-brandungslaeufer', name: 'Brandungslaeufer', faction: 'kaskade', rarity: 'common', kind: 'creature', cost: 3, attack: 4, health: 3, keywords: [], text: '' },
  { id: 'kaskade-tiefenpirsche', name: 'Tiefenpirsche', faction: 'kaskade', rarity: 'common', kind: 'creature', cost: 4, attack: 4, health: 5, keywords: [], text: '' },
  { id: 'kaskade-heiltrank', name: 'Heiltrank', faction: 'kaskade', rarity: 'common', kind: 'spell', cost: 1, attack: 3, health: 0, keywords: [], text: 'Heilt 3 Leben.' },
  { id: 'kaskade-gezeitenspeer', name: 'Gezeitenspeer', faction: 'kaskade', rarity: 'rare', kind: 'spell', cost: 3, attack: 7, health: 0, keywords: [], text: 'Verursacht 7 Schaden.' },
  { id: 'kaskade-strudelrufer', name: 'Strudelrufer', faction: 'kaskade', rarity: 'rare', kind: 'creature', cost: 4, attack: 4, health: 5, keywords: ['kaskade'], text: 'Kaskade: Bonus ab der 2. Karte im Zug.' },
  { id: 'kaskade-monsoonpriesterin', name: 'Monsoon-Priesterin Yara', faction: 'kaskade', rarity: 'rare', kind: 'creature', cost: 5, attack: 5, health: 6, keywords: ['aura'], text: 'Aura: Angrenzende Kreaturen erhalten +1 ATK.' },
  { id: 'kaskade-echoschleier', name: 'Echoschleier', faction: 'kaskade', rarity: 'rare', kind: 'spell', cost: 2, attack: 5, health: 0, keywords: [], text: 'Verursacht 5 Schaden.' },
  { id: 'kaskade-glaciargauntlet', name: 'Glaciaer-Gauntlet', faction: 'kaskade', rarity: 'rare', kind: 'creature', cost: 6, attack: 6, health: 7, keywords: ['durchschlag'], text: 'Durchschlag.' },
  { id: 'kaskade-tsunaedikt', name: 'Tsunami-Edikt', faction: 'kaskade', rarity: 'epic', kind: 'spell', cost: 5, attack: 10, health: 0, keywords: [], text: 'Verursacht 10 Schaden auf allen gegnerischen Kreaturen.' },
  { id: 'kaskade-tiefseekolonie', name: 'Tiefsee-Kolonie', faction: 'kaskade', rarity: 'epic', kind: 'creature', cost: 6, attack: 6, health: 8, keywords: ['echo'], text: 'Echo: Zieht 2 Karten.' },
  { id: 'kaskade-aetherbrunnen', name: 'Aether-Brunnen', faction: 'kaskade', rarity: 'epic', kind: 'creature', cost: 3, attack: 1, health: 6, keywords: ['aura', 'kaskade'], text: 'Aura: Angrenzende Kreaturen erhalten +1 HP. Kaskade: Bonus ab der 2. Karte im Zug.' },
  { id: 'kaskade-zeitfluss', name: 'Zeitfluss', faction: 'kaskade', rarity: 'epic', kind: 'spell', cost: 4, attack: 10, health: 0, keywords: [], text: 'Zieht 2 Karten. Heilt 4 Leben.' },
  { id: 'kaskade-oceanarchivarin', name: 'Ocean-Archivarin Sylphe', faction: 'kaskade', rarity: 'legendary', kind: 'creature', cost: 7, attack: 7, health: 9, keywords: ['kaskade', 'aura'], text: 'Kaskade: Bonus ab der 2. Karte im Zug. Aura: Angrenzende Kreaturen erhalten +1 ATK.' },
  { id: 'kaskade-urquell', name: 'Urquell Leviant', faction: 'kaskade', rarity: 'legendary', kind: 'creature', cost: 6, attack: 6, health: 8, keywords: ['echo'], text: 'Echo: Heilt 6 Leben.' },
];

const SCHWARM_CARDS: readonly TcgCardConfig[] = [
  { id: 'schwarm-sporenling', name: 'Sporenling', faction: 'schwarm', rarity: 'common', kind: 'creature', cost: 1, attack: 2, health: 1, keywords: [], text: '' },
  { id: 'schwarm-beisser', name: 'Kavernen-Beisser', faction: 'schwarm', rarity: 'common', kind: 'creature', cost: 2, attack: 3, health: 2, keywords: [], text: '' },
  { id: 'schwarm-mykelfront', name: 'Mykel-Front', faction: 'schwarm', rarity: 'common', kind: 'creature', cost: 3, attack: 4, health: 3, keywords: [], text: '' },
  { id: 'schwarm-gifthieb', name: 'Gifthieb', faction: 'schwarm', rarity: 'common', kind: 'spell', cost: 2, attack: 5, health: 0, keywords: [], text: 'Verursacht 5 Schaden.' },
  { id: 'schwarm-nagetreiber', name: 'Nagentreiber', faction: 'schwarm', rarity: 'common', kind: 'creature', cost: 1, attack: 1, health: 1, keywords: ['aura'], text: 'Aura: Angrenzende Kreaturen erhalten +1 ATK.' },
  { id: 'schwarm-brutgrube', name: 'Brutgrube', faction: 'schwarm', rarity: 'common', kind: 'spell', cost: 3, attack: 7, health: 0, keywords: [], text: 'Beschwoert 2 Sporenlinge (1/1).' },
  { id: 'schwarm-fluegelschar', name: 'Fluegelschar', faction: 'schwarm', rarity: 'common', kind: 'creature', cost: 4, attack: 5, health: 4, keywords: ['durchschlag'], text: 'Durchschlag.' },
  { id: 'schwarm-parasier', name: 'Parasier', faction: 'schwarm', rarity: 'rare', kind: 'creature', cost: 2, attack: 3, health: 2, keywords: ['echo'], text: 'Echo: Verursacht 1 Schaden.' },
  { id: 'schwarm-herdstimme', name: 'Herdstimme', faction: 'schwarm', rarity: 'rare', kind: 'creature', cost: 3, attack: 3, health: 4, keywords: ['aura'], text: 'Aura: Angrenzende Kreaturen erhalten +1 ATK.' },
  { id: 'schwarm-sauresprenge', name: 'Saueres Prenge', faction: 'schwarm', rarity: 'rare', kind: 'spell', cost: 4, attack: 9, health: 0, keywords: [], text: 'Verursacht 9 Schaden.' },
  { id: 'schwarm-klingenkasten', name: 'Klingenkasten', faction: 'schwarm', rarity: 'rare', kind: 'creature', cost: 5, attack: 6, health: 5, keywords: ['kaskade', 'durchschlag'], text: 'Kaskade: Bonus ab der 2. Karte im Zug. Durchschlag.' },
  { id: 'schwarm-schwarmspitz', name: 'Schwarm-Spitz', faction: 'schwarm', rarity: 'rare', kind: 'creature', cost: 6, attack: 7, health: 6, keywords: [], text: '' },
  { id: 'schwarm-koeniginwisper', name: 'Koenigin-Wisper', faction: 'schwarm', rarity: 'epic', kind: 'creature', cost: 5, attack: 5, health: 7, keywords: ['echo'], text: 'Echo: Beschwoert 2 Brutlinge (2/1).' },
  { id: 'schwarm-vegetativesnetz', name: 'Vegetatives Netz', faction: 'schwarm', rarity: 'epic', kind: 'creature', cost: 4, attack: 3, health: 6, keywords: ['aura'], text: 'Aura: Angrenzende Kreaturen erhalten +1 HP.' },
  { id: 'schwarm-implosionsritus', name: 'Implosions-Ritus', faction: 'schwarm', rarity: 'epic', kind: 'spell', cost: 6, attack: 13, health: 0, keywords: [], text: 'Verursacht 10 Schaden. Zieht 1 Karte.' },
  { id: 'schwarm-infestationselementar', name: 'Infestations-Elementar', faction: 'schwarm', rarity: 'epic', kind: 'creature', cost: 3, attack: 3, health: 4, keywords: ['kaskade'], text: 'Kaskade: Bonus ab der 2. Karte im Zug.' },
  { id: 'schwarm-mutterschwarm', name: 'Mutterschwarm Veska', faction: 'schwarm', rarity: 'legendary', kind: 'creature', cost: 7, attack: 8, health: 8, keywords: ['echo'], text: 'Echo: Beschwoert 3 Brutlinge (2/1).' },
  { id: 'schwarm-assimilator', name: 'Assimilator Threx', faction: 'schwarm', rarity: 'legendary', kind: 'creature', cost: 6, attack: 6, health: 7, keywords: ['durchschlag', 'kaskade'], text: 'Durchschlag. Kaskade: Bonus ab der 2. Karte im Zug.' },
];

const NEUTRAL_CARDS: readonly TcgCardConfig[] = [
  { id: 'neutral-sternwartenkadett', name: 'Sternwarten-Kadett', faction: 'neutral', rarity: 'common', kind: 'creature', cost: 2, attack: 2, health: 3, keywords: [], text: '' },
  { id: 'neutral-teleskoptechniker', name: 'Teleskop-Techniker', faction: 'neutral', rarity: 'common', kind: 'creature', cost: 3, attack: 2, health: 4, keywords: ['aura'], text: 'Aura: Angrenzende Kreaturen erhalten +1 HP.' },
  { id: 'neutral-versorgungsdrohne', name: 'Versorgungs-Drohne', faction: 'neutral', rarity: 'common', kind: 'creature', cost: 1, attack: 0, health: 2, keywords: ['echo'], text: 'Echo: Zieht 1 Karte.' },
  { id: 'neutral-observatoriumswaechter', name: 'Observatoriums-Waechter', faction: 'neutral', rarity: 'rare', kind: 'creature', cost: 4, attack: 4, health: 5, keywords: ['waechter'], text: 'Waechter.' },
  { id: 'neutral-aetherlinse', name: 'Aether-Linse', faction: 'neutral', rarity: 'rare', kind: 'spell', cost: 3, attack: 7, health: 0, keywords: [], text: 'Zieht 2 Karten.' },
  { id: 'neutral-chronometer', name: 'Chronometer-Uhrwerk', faction: 'neutral', rarity: 'rare', kind: 'creature', cost: 5, attack: 4, health: 7, keywords: ['kaskade'], text: 'Kaskade: Bonus ab der 2. Karte im Zug.' },
];

const WAVE2_BASTION: readonly TcgCardConfig[] = [
  { id: 'w2-bastion-turmwaechter', name: 'Turmwaechter', faction: 'bastion', rarity: 'common', kind: 'creature', cost: 3, attack: 3, health: 4, keywords: ['waechter'], text: 'Waechter.', wave: 2 },
  { id: 'w2-bastion-ritterrufer', name: 'Ritter-Ruf', faction: 'bastion', rarity: 'common', kind: 'spell', cost: 4, attack: 8, health: 0, keywords: [], text: 'Beschwoert 2 Turmwachen (2/2).', wave: 2 },
  { id: 'w2-bastion-panzerwagen', name: 'Panzerwagen', faction: 'bastion', rarity: 'rare', kind: 'creature', cost: 5, attack: 5, health: 7, keywords: ['waechter'], text: 'Waechter.', wave: 2 },
  { id: 'w2-bastion-ramschart', name: 'Ramschwert', faction: 'bastion', rarity: 'rare', kind: 'spell', cost: 4, attack: 6, health: 0, keywords: [], text: 'Verursacht 6 Schaden.', wave: 2 },
  { id: 'w2-bastion-kathedrale', name: 'Aegis-Kathedrale', faction: 'bastion', rarity: 'epic', kind: 'creature', cost: 6, attack: 6, health: 8, keywords: ['aura', 'waechter'], text: 'Waechter. Aura: Angrenzende Kreaturen erhalten +1 HP.', wave: 2 },
  { id: 'w2-bastion-gildenmeister', name: 'Gildenmeister Aldric', faction: 'bastion', rarity: 'legendary', kind: 'creature', cost: 5, attack: 6, health: 6, keywords: ['echo'], text: 'Echo: Zieht 2 Karten.', wave: 2 },
  { id: 'w2-bastion-immobilis', name: 'Immobilis, der Wachturm', faction: 'bastion', rarity: 'legendary', kind: 'creature', cost: 7, attack: 8, health: 9, keywords: ['durchschlag', 'waechter'], text: 'Waechter. Durchschlag.', wave: 2 },
];

const WAVE2_KASKADE: readonly TcgCardConfig[] = [
  { id: 'w2-kaskade-quellspiegel', name: 'Quellspiegel', faction: 'kaskade', rarity: 'common', kind: 'creature', cost: 2, attack: 2, health: 3, keywords: [], text: '', wave: 2 },
  { id: 'w2-kaskade-nebelruf', name: 'Nebel-Ruf', faction: 'kaskade', rarity: 'common', kind: 'spell', cost: 3, attack: 7, health: 0, keywords: [], text: 'Zieht 2 Karten.', wave: 2 },
  { id: 'w2-kaskade-gezeitenwacht', name: 'Gezeiten-Wacht', faction: 'kaskade', rarity: 'rare', kind: 'creature', cost: 4, attack: 4, health: 5, keywords: ['waechter'], text: 'Waechter.', wave: 2 },
  { id: 'w2-kaskade-sturmbruder', name: 'Sturmbrueter', faction: 'kaskade', rarity: 'rare', kind: 'creature', cost: 5, attack: 6, health: 6, keywords: ['kaskade'], text: 'Kaskade: Bonus ab der 2. Karte im Zug.', wave: 2 },
  { id: 'w2-kaskade-maelstrom', name: 'Maehlstrom', faction: 'kaskade', rarity: 'epic', kind: 'spell', cost: 5, attack: 6, health: 0, keywords: [], text: 'Verursacht 6 Schaden auf allen gegnerischen Kreaturen.', wave: 2 },
  { id: 'w2-kaskade-tiefenkoenigin', name: 'Tiefenkoenigin Nerida', faction: 'kaskade', rarity: 'legendary', kind: 'creature', cost: 6, attack: 6, health: 8, keywords: ['aura'], text: 'Aura: Angrenzende Kreaturen erhalten +2 HP.', wave: 2 },
  { id: 'w2-kaskade-ewigquell', name: 'Ewig-Quell', faction: 'kaskade', rarity: 'legendary', kind: 'creature', cost: 7, attack: 8, health: 9, keywords: ['echo'], text: 'Echo: Heilt 8 Leben.', wave: 2 },
];

const WAVE2_SCHWARM: readonly TcgCardConfig[] = [
  { id: 'w2-schwarm-raupling', name: 'Raupling', faction: 'schwarm', rarity: 'common', kind: 'creature', cost: 1, attack: 2, health: 1, keywords: [], text: '', wave: 2 },
  { id: 'w2-schwarm-giftwolke', name: 'Giftwolke', faction: 'schwarm', rarity: 'common', kind: 'spell', cost: 3, attack: 3, health: 0, keywords: [], text: 'Verursacht 3 Schaden auf allen gegnerischen Kreaturen.', wave: 2 },
  { id: 'w2-schwarm-panzerkrabbler', name: 'Panzerkrabbler', faction: 'schwarm', rarity: 'rare', kind: 'creature', cost: 4, attack: 3, health: 6, keywords: ['waechter'], text: 'Waechter.', wave: 2 },
  { id: 'w2-schwarm-saeurespucker', name: 'Saeurespucker', faction: 'schwarm', rarity: 'rare', kind: 'spell', cost: 5, attack: 8, health: 0, keywords: [], text: 'Verursacht 8 Schaden.', wave: 2 },
  { id: 'w2-schwarm-brutkoenig', name: 'Brutkoenig Vrax', faction: 'schwarm', rarity: 'epic', kind: 'creature', cost: 6, attack: 7, health: 7, keywords: ['echo'], text: 'Echo: Beschwoert 2 Brutlinge (2/1).', wave: 2 },
  { id: 'w2-schwarm-vernichter', name: 'Vernichter Skarn', faction: 'schwarm', rarity: 'legendary', kind: 'creature', cost: 6, attack: 7, health: 7, keywords: ['durchschlag'], text: 'Durchschlag.', wave: 2 },
  { id: 'w2-schwarm-ewigmutter', name: 'Ewigmutter Ulvara', faction: 'schwarm', rarity: 'legendary', kind: 'creature', cost: 7, attack: 8, health: 9, keywords: ['aura', 'echo'], text: 'Aura: Angrenzende Kreaturen erhalten +1 ATK. Echo: Beschwoert 3 Brutlinge (2/1).', wave: 2 },
];

const WAVE2_NEUTRAL: readonly TcgCardConfig[] = [
  { id: 'w2-neutral-sternkarte', name: 'Alte Sternkarte', faction: 'neutral', rarity: 'common', kind: 'spell', cost: 2, attack: 5, health: 0, keywords: [], text: 'Zieht 1 Karte. Heilt 2 Leben.', wave: 2 },
  { id: 'w2-neutral-observatori', name: 'Observatori Prime', faction: 'neutral', rarity: 'rare', kind: 'creature', cost: 4, attack: 4, health: 6, keywords: [], text: '', wave: 2 },
  { id: 'w2-neutral-aetherschleier', name: 'Aether-Schleier', faction: 'neutral', rarity: 'epic', kind: 'spell', cost: 5, attack: 9, health: 0, keywords: [], text: 'Deine Kreaturen erhalten +3 Ruestung.', wave: 2 },
];

/**
 * Das 60-Karten-Kernset: 3 Fraktionen je 18 (7 C, 5 R, 4 E, 2 L) + 6
 * Neutrale (3 C, 3 R). Playsets: C/R/E x2, L x1 => 114 Kopien.
 * // @req REQ-TCG-02
 */
export const tcg = {
  cardSet: [...BASTION_CARDS, ...KASKADE_CARDS, ...SCHWARM_CARDS, ...NEUTRAL_CARDS, ...WAVE2_BASTION, ...WAVE2_KASKADE, ...WAVE2_SCHWARM, ...WAVE2_NEUTRAL] as const satisfies readonly TcgCardConfig[], // @req REQ-TCG-02, REQ-TCG-18
  /** Playset-Groesse je Seltenheit. // @req REQ-TCG-02 */
  playsetSize: { common: 2, rare: 2, epic: 2, legendary: 1 } as const, // @req REQ-TCG-02
  /** Starter-Deck: exakt 15 Karten (6 C x2, 1 R x2, 1 E x1). // @req REQ-TCG-02 */
  starterDeck: [
    'bastion-wachposten', 'bastion-wachposten',
    'bastion-maurer', 'bastion-maurer',
    'bastion-bohrschanze', 'bastion-bohrschanze',
    'bastion-signalhorn', 'bastion-signalhorn',
    'bastion-reparatur', 'bastion-reparatur',
    'bastion-frontlinie', 'bastion-frontlinie',
    'bastion-phalanx', 'bastion-phalanx',
    'bastion-arkturbatterie',
  ] as const satisfies readonly string[], // @req REQ-TCG-02
  /** Oekonomie-Bruecke: Verdienstrate und Tagesboni. // @req REQ-TCG-01 */
  earn: {
    quarterUnitMin: 15, // Referenzeinheit der Quest-Zeit // @req REQ-TCG-01
    marksPerQuarter: 20, // 80 Marken/Stunde // @req REQ-TCG-01
    kickoff: { thresholdMin: 15, marks: 20 } as const, // Endowed Progress, 1x/Tag // @req REQ-TCG-01
    pulse: { thresholdMin: 45, marks: 20, dust: 15 } as const, // 1x/Tag im Lastlimit // @req REQ-TCG-01
    splitFinish: { marks: 30, dust: 10 } as const, // letztes Teilstueck // @req REQ-TCG-01
    stagePrismaticBoosters: 1, // Leitstern-Etappe -> Prismatic // @req REQ-TCG-01
    overflow: { dustPerUnit: 10, extraCapMin: 60 } as const, // gedeckt bis +60 Min // @req REQ-TCG-01
    bufferRedeemMarks: 60, // je eingelöster Puffer-Zelle // @req REQ-TCG-01
    ceiling: { normalFullMin: 240, lightFullMin: 120 } as const, // Vollarbeit-Deckel // @req REQ-TCG-01
  }, // @req REQ-TCG-01
  /** Pack-Stufen (je 4 Karten, 0 Fueller). // @req REQ-TCG-03 */
  packs: {
    standardCost: 110, // @req REQ-TCG-03
    fractionCost: 160, // @req REQ-TCG-03
    prismaticCost: 240, // @req REQ-TCG-03
    size: 4, // @req REQ-TCG-03
    foilChancePct: 7, // je Karte in Standard/Fraktion // @req REQ-TCG-03
    introPackPrice: 55, // Math.floor(110 * 0.5), 1x je Leichter Tag // @req REQ-TCG-01
  }, // @req REQ-TCG-03
  /** Anti-Frust-Netz: Pity-Fenster (harz, transparent). // @req REQ-TCG-03 */
  pity: {
    firstPackGuaranteedEpic: true, // Pack #1 garantiert Epic // @req REQ-TCG-03
    earlyLegendaryWindow: 6, // erste 6 Packs enthalten >=1 Legendary // @req REQ-TCG-03
    epicGapMax: 4, // Epic spaetestens nach 4 Packs // @req REQ-TCG-03
    legendaryGapMax: 12, // Legendary spaetestens nach 12 Packs // @req REQ-TCG-03
  }, // @req REQ-TCG-03
  /** 5-Pack-Siegelring: Wildcard-Zyklus. // @req REQ-TCG-03 */
  wildcard: {
    everyNPacks: 5, // @req REQ-TCG-03
    cycle: ['epic', 'epic', 'legendary'] as const, // @req REQ-TCG-03
  }, // @req REQ-TCG-03
  /** Ueberkopien-Schmelze zu Staub. // @req REQ-TCG-03 */
  meltDust: { common: 15, rare: 40, epic: 100, legendary: 200 } as const, // @req REQ-TCG-03
  /** Staub-Crafting fehlender Karten. // @req REQ-TCG-05 */
  craftDust: { common: 40, rare: 100, epic: 240, legendary: 480 } as const, // @req REQ-TCG-05
  /** Tages-Haendler: 0-RNG-Einzelkarten-Preise. // @req REQ-TCG-05 */
  merchant: {
    offersPerDay: 3, // 1 je Seltenheit R/E/L // @req REQ-TCG-05
    priceByRarity: { common: 0, rare: 90, epic: 180, legendary: 300 } as const, // @req REQ-TCG-05
  }, // @req REQ-TCG-05
  /** Deckbau-Regeln (Stufe 2). // @req REQ-TCG-09 */
  deckRules: {
    size: 15, // exakt 15 Karten // @req REQ-TCG-09
    maxCopies: { common: 2, rare: 2, epic: 2, legendary: 1 } as const, // je Karte // @req REQ-TCG-09
    maxLegendariesTotal: 2, // @req REQ-TCG-09
    maxFactions: 2, // Fraktionen neben Neutral // @req REQ-TCG-09
    savedDeckCap: 3, // Speicher-Slots // @req REQ-TCG-09
  }, // @req REQ-TCG-09
  /** Kampf-Konstanten (Stufe 2). // @req REQ-TCG-10, REQ-TCG-11 */
  combat: {
    playerHp: 25, // @req REQ-TCG-10
    slotsPerSide: 3, // Links/Mitte/Rechts // @req REQ-TCG-11
    openingHand: 4, // @req REQ-TCG-10
    mulligans: 1, // selektiv, einmalig // @req REQ-TCG-10
    energyStart: 2, // @req REQ-TCG-10
    energyPerTurn: 1, // @req REQ-TCG-10
    energyMax: 7, // @req REQ-TCG-10
    reserveCap: 2, // Reserve-Kristalle // @req REQ-TCG-10
    overchargeAtk: 2, // +2 ATK je 1 Reserve // @req REQ-TCG-10
    handCap: 8, // Ueberlauf verfaellt ehrlich // @req REQ-TCG-10
    firstTurnDraw: false, // kein Extrazug in Zug 1 // @req REQ-TCG-10
    cascadeBonus: 1, // ab 2. Karte im Zug // @req REQ-TCG-11
    brickRatePermilleCap: 20, // Turn-1-Brick-Rate < 2 % // @req REQ-TCG-10
  }, // @req REQ-TCG-10, REQ-TCG-11
  /** Boss-Leiter 1-4 (Stufe 2): HP, Muster, Tips, Erst-Sieg-Belohnungen. // @req REQ-TCG-12, REQ-TCG-13 */
  bosses: [
    {
      id: 'boss1', name: 'Schrott-Waechter', hp: 24, // @req REQ-TCG-12
      cycle: ['attack4', 'attack4'] as const, // @req REQ-TCG-12
      intentLabels: { attack4: 'Schlaegt zu: 4 Schaden' } as const, // @req REQ-TCG-12
      tip: 'Waechter-Kreaturen absorbieren die Schlaege — erst tanken, dann kontern.', // @req REQ-TCG-12
      tip2: 'Mit dem Starter-Deck reichen 5-8 Zuege: Kreaturen breit spielen, Boss fokussieren.', // @req REQ-TCG-12
      reward: { standardPacks: 1, fractionPacks: 0, prismaticPacks: 0, dust: 40, cardBack: null } as const, // @req REQ-TCG-13
    },
    {
      id: 'boss2', name: 'Schwarm-Mutter', hp: 30, // @req REQ-TCG-12
      cycle: ['summonDrone', 'attack5', 'buffDrones', 'attack5'] as const, // @req REQ-TCG-12
      intentLabels: {
        summonDrone: 'Ruft eine Flanken-Drohne (2/2)',
        attack5: 'Schlaegt zu: 5 Schaden',
        buffDrones: 'Staerkt ihre Drohnen: +1 ATK',
      } as const, // @req REQ-TCG-12
      tip: 'Die Flanken-Drohnen zuerst entfernen — sie blocken deine Angriffslinien.', // @req REQ-TCG-12
      tip2: 'Durchschlag-Karten schlagen direkt zum Boss durch, egal was davor steht.', // @req REQ-TCG-12
      reward: { standardPacks: 0, fractionPacks: 1, prismaticPacks: 0, dust: 0, cardBack: 'ruecken1' } as const, // @req REQ-TCG-13
    },
    {
      id: 'boss3', name: 'Aegis-Koloss', hp: 36, // @req REQ-TCG-12
      cycle: ['armor4', 'attack6', 'armor4', 'attack6'] as const, // @req REQ-TCG-12
      intentLabels: {
        armor4: 'Härtet: +4 Rüstung (stapelbar)',
        attack6: 'Schmettert: 6 Schaden',
      } as const, // @req REQ-TCG-12
      tip: 'Ruestung stapelt sich — Durchschlag und hohe ATK schlagen durch den Panzer.', // @req REQ-TCG-12
      tip2: 'Zaehe Kreaturen (Waechter) halten die 6er-Schlaege, während dein Board wächst.', // @req REQ-TCG-12
      reward: { standardPacks: 0, fractionPacks: 1, prismaticPacks: 0, dust: 80, cardBack: null } as const, // @req REQ-TCG-12
    },
    {
      id: 'boss4', name: 'Chrono-Stoerer', hp: 42, // @req REQ-TCG-12
      cycle: ['escalate', 'attack'] as const, // @req REQ-TCG-12
      intentLabels: {
        escalate: 'Verdreht die Zeit: +1 ATK dauerhaft',
        attack: 'Schlaegt zu mit eskalierender Staerke',
      } as const, // @req REQ-TCG-12
      tip: 'Je laenger der Kampf dauert, desto härter trifft er — schnell gewinnen!', // @req REQ-TCG-12
      tip2: 'Reserve-Energie fuer Ueberladung nutzen: +2 ATK entscheiden die kurzen Kämpfe.', // @req REQ-TCG-12
      reward: { standardPacks: 0, fractionPacks: 0, prismaticPacks: 1, dust: 0, cardBack: null } as const, // @req REQ-TCG-12
    },
    {
      id: 'boss5', name: 'Spiegel-Konstrukt', hp: 48, // @req REQ-TCG-17
      cycle: ['mirrorMiddle', 'attack4'] as const, // @req REQ-TCG-17
      intentLabels: {
        mirrorMiddle: 'Spiegelt deine Mitte: Klone erscheint gegenüber',
        attack4: 'Schlaegt zu: 4 Schaden',
      } as const, // @req REQ-TCG-17
      tip: 'Was in deine Mitte kommt, spiegelt sich gegenüber — fülle die Mitte weise.', // @req REQ-TCG-17
      tip2: 'Den Spiegel-Klon sofort eliminieren, bevor er zuschlagen kann.', // @req REQ-TCG-17
      reward: { standardPacks: 0, fractionPacks: 0, prismaticPacks: 0, dust: 0, cardBack: null, unlocksWave2: true } as const, // @req REQ-TCG-17
    },
    {
      id: 'boss6', name: 'Aether-Architekt', hp: 56, // @req REQ-TCG-17
      cycle: ['armor4', 'attack5'] as const, // @req REQ-TCG-17 — Phase 1 (Bastion)
      stormCycle: ['stormSurge', 'escalateStorm'] as const, // @req REQ-TCG-17 — Phase 2 (Kaskaden-Sturm)
      phaseThresholdHp: 28, // @req REQ-TCG-17 — Phasenwechsel bei <= 28 HP
      intentLabels: {
        armor4: 'Errichtet Bastion: +4 Ruestung',
        attack5: 'Schlaegt zu: 5 Schaden',
        stormSurge: 'Kaskaden-Sturm: 5+ATK an dir, 2 auf alle deine Kreaturen',
        escalateStorm: 'Der Sturm intensiviert: +1 ATK',
      } as const, // @req REQ-TCG-17
      tip: 'Ab halben HP kippt er in den Sturm — halte dein Board breit und geheilt.', // @req REQ-TCG-17
      tip2: 'Durchschlag schlägt durch die Bastion-Ruestung — Timing vor dem Phasenwechsel.', // @req REQ-TCG-17
      reward: { standardPacks: 0, fractionPacks: 0, prismaticPacks: 0, dust: 0, cardBack: null, unlocksSeals: true } as const, // @req REQ-TCG-17
    },
  ] as const, // @req REQ-TCG-12, REQ-TCG-17
  /** Herausforderungs-Siegel (Stufe 3, nach Boss 6). // @req REQ-TCG-19 */
  seals: [
    { id: 'stahlhaut', name: 'Stahlhaut', effect: 'Boss startet mit +6 Ruestung, seine Kreaturen mit +1.' }, // @req REQ-TCG-19
    { id: 'fruehsturm', name: 'Fruehsturm', effect: 'Boss-ATK +2 ab Beginn; Eskalation wirkt JEDEN Zug.' }, // @req REQ-TCG-19
    { id: 'schmalerStart', name: 'Schmaler Start', effect: 'Deine Starthand hat nur 3 Karten, Start-Energie 1.' }, // @req REQ-TCG-19
  ] as const, // @req REQ-TCG-19
  /** Album-Meilensteine (Stufe 3). // @req REQ-TCG-20 */
  milestones: [
    { id: 'unique20', kind: 'unique', threshold: 20, rewardDust: 30, rewardCardBack: 'ruecken2', rewardBoardStyle: null }, // @req REQ-TCG-20
    { id: 'unique40', kind: 'unique', threshold: 40, rewardDust: 60, rewardCardBack: null, rewardBoardStyle: 'stil2' }, // @req REQ-TCG-20
    { id: 'unique60', kind: 'unique', threshold: 60, rewardDust: 100, rewardCardBack: 'ruecken3', rewardBoardStyle: null }, // @req REQ-TCG-20
  ] as const, // @req REQ-TCG-20
  /** Staub je KOMPLETTER Fraktion (Playset voll). // @req REQ-TCG-20 */
  factionCompleteDust: 50, // @req REQ-TCG-20
  /** Taegliches Boss-Kopfgeld. // @req REQ-TCG-21 */
  bounty: { dust: 25 } as const, // @req REQ-TCG-21
  /** Kosmetik-Katalog (Ruecken/Brett-Stile). // @req REQ-TCG-20 */
  cosmetics: {
    cardBacks: { ruecken1: 'Kartenruecken I', ruecken2: 'Kartenruecken II', ruecken3: 'Kartenruecken III' }, // @req REQ-TCG-20
    boardStyles: { klassisch: 'Klassisch', stil2: 'Nebel-Stil' }, // @req REQ-TCG-20
  }, // @req REQ-TCG-20
} as const; // @req REQ-TCG-01, REQ-TCG-02, REQ-TCG-03, REQ-TCG-05

// --- Save-Format ------------------------------------------------------------------------

export const saveFormat = {
  version: 4, // v4-Neubau-Startzustand; aeltere v2/v3-Saves laden bewusst neutral // @req REQ-GJ-56
} as const;
