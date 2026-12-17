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

// --- Forschung (6 Knoten: Sternenstaub + Bauteile) ---------------------------------

export interface ResearchNodeConfig {
  id: number; // 1..6 // @req REQ-GJ-55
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

export const researchNodes: readonly ResearchNodeConfig[] = [
  { id: 1, stardust: 15, parts: 100, effect: '+10 % Generator', generatorPct: 10 }, // @req REQ-GJ-55
  { id: 2, stardust: 30, parts: 250, effect: '-10 % Flugzeit', flightTimePct: 10 }, // @req REQ-GJ-55
  { id: 3, stardust: 60, parts: 600, effect: '+5 % Aufgaben-Bauteile', taskPartsPct: 5 }, // @req REQ-GJ-55
  { id: 4, stardust: 120, parts: 1500, effect: '+2 h Offline-Cap', offlineCapHours: 2 }, // @req REQ-GJ-55
  { id: 5, stardust: 240, parts: 4000, effect: '+1 Modul-Slot', moduleSlots: 1 }, // @req REQ-GJ-55
  { id: 6, stardust: 480, parts: 10000, effect: '+10 % Sternenstaub', stardustPct: 10 }, // @req REQ-GJ-55
] as const;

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

// --- Save-Format ------------------------------------------------------------------------

export const saveFormat = {
  version: 4, // v4-Neubau-Startzustand; aeltere v2/v3-Saves laden bewusst neutral // @req REQ-GJ-56
} as const;
