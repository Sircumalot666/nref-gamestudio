// @req REQ-BEL-04
// @req REQ-BEL-05
//
// Pure TypeScript Sternwarten-Engine (Sprint 5, Target B `full`).
// Schutzregeln laut specs/sprint-5-observatory-world.md und sprint-8-game-reboot-core.md:
//  - KEIN Gebaeudeverfall: es existiert keine Funktion, die Stufen senkt; keine Wanduhr.
//  - KEINE kuenstlichen Wartezeiten: Upgrades wirken sofort.
//  - Transparente Kosten: Formel oeffentlich, Parameter nur aus designParameters.ts.
//  - Passiver Efekt pro Stufe vor Kauf einsehbar (Modulkatalog unten).
//  - REQ-BEL-05: Passiver Ertrag ist rein additiv, ohne Verfall; die Speicher-Kappe
//    stoppt nur die Inflation, sie nimmt NIE etwas bereits Angelaufenes weg.

import {
  OBSERVATORY_MAX_MODULE_LEVEL,
  OBSERVATORY_UPGRADE_COST_BASE,
  OBSERVATORY_UPGRADE_COST_GROWTH,
  BASE_YIELD_PER_MINUTE_PER_LEVEL,
  BASE_YIELD_MAX_STORE_MINUTES,
} from '../config/designParameters.ts';

export type ObservatoryModuleId = 'telescope' | 'astrolabe' | 'relay' | 'biosphere';

export interface ObservatoryModuleDef {
  id: ObservatoryModuleId;
  name: string;
  blurb: string;
  /** Passiver, rein atmosphaerischer Weltzuwachs je Stufe (Index 1..3). */
  levelEffects: string[];
}

export const OBSERVATORY_MODULES: ObservatoryModuleDef[] = [
  {
    id: 'telescope',
    name: 'Fernrohr',
    blurb: 'Das Herz der Kuppel — richtet den Blick.',
    levelEffects: [
      'Der Tubus oeffnet sich und sucht seine erste Achse.',
      'Ein feiner Zielfaden stabilisiert die Richtung.',
      'Tiefenstarke Sterntiefe: ferne Lichtpunkte treten hervor.',
    ],
  },
  {
    id: 'astrolabe',
    name: 'Astrolabium',
    blurb: 'Messinstrument der Bahnen — ordnet die Nacht.',
    levelEffects: [
      'Der erste Messring legt sich um das Podest.',
      'Eine zweite Ringbahn kreuzt die Bahn des ersten.',
      'Kalibrierglanz: die Skalen werfen klares Licht zurueck.',
    ],
  },
  {
    id: 'relay',
    name: 'Relaisstation',
    blurb: 'Brücke zu fernen Stationen — nimmt Signale auf.',
    levelEffects: [
      'Der Mast ragt ruhig ueber den Hang.',
      'Ein Parabolspiegel faengt Streifen aus der Ferne.',
      'Bei Empfgang blinkt ein Pulslicht — kurz, freundlich.',
    ],
  },
  {
    id: 'biosphere',
    name: 'Biosphaere',
    blurb: 'Gewaechshaus am Fuss — haelt Leben fernab der Sterne.',
    levelEffects: [
      'Der Rahmen der Kuppel steht.',
      'Glaspaneele schirmen das Innere.',
      'Warmes Innenlicht signalisiert: hier waechst etwas.',
    ],
  },
];

export const OBSERVATORY_MODULE_IDS = OBSERVATORY_MODULES.map((m) => m.id);

export type ObservatoryLevels = Record<ObservatoryModuleId, number>;

export function createObservatoryLevels(): ObservatoryLevels {
  const levels = {} as ObservatoryLevels;
  for (const id of OBSERVATORY_MODULE_IDS) levels[id] = 0;
  return levels;
}

export function getModuleDefinition(id: ObservatoryModuleId): ObservatoryModuleDef | null {
  return OBSERVATORY_MODULES.find((m) => m.id === id) ?? null;
}

export function getMaxModuleLevel(): number {
  return OBSERVATORY_MAX_MODULE_LEVEL;
}

/**
 * @req REQ-BEL-04 — Transparente Kosten: ceil(costBase * growth^level).
 * level ist die CURRENT Stufe; die Kosten gelten fuer den Sprung auf level+1.
 */
export function getUpgradeCost(currentLevel: number): number {
  return Math.ceil(OBSERVATORY_UPGRADE_COST_BASE * Math.pow(OBSERVATORY_UPGRADE_COST_GROWTH, currentLevel));
}

export interface UpgradeCheck {
  ok: boolean;
  reason: 'unknown_module' | 'max_level' | 'insufficient_energy' | 'ok';
  cost: number;
}

/**
 * @req REQ-BEL-04 — Validierung ohne Seiteneffekt. Kein Zeitbezug, kein Decay.
 */
export function checkUpgrade(
  levels: ObservatoryLevels,
  moduleId: string,
  energyPool: number,
): UpgradeCheck {
  const def = getModuleDefinition(moduleId as ObservatoryModuleId);
  if (!def) return { ok: false, reason: 'unknown_module', cost: 0 };
  const current = levels[moduleId as ObservatoryModuleId] ?? 0;
  if (current >= getMaxModuleLevel()) return { ok: false, reason: 'max_level', cost: 0 };
  const cost = getUpgradeCost(current);
  if (energyPool < cost) return { ok: false, reason: 'insufficient_energy', cost };
  return { ok: true, reason: 'ok', cost };
}

/**
 * @req REQ-BEL-04 — Reine Stufenerhoehung (+1, cap-beschuetzt). Senkungen unmoeglich.
 */
export function raiseLevel(
  levels: ObservatoryLevels,
  moduleId: ObservatoryModuleId,
): ObservatoryLevels {
  const current = levels[moduleId] ?? 0;
  if (current >= getMaxModuleLevel()) return levels;
  return { ...levels, [moduleId]: current + 1 };
}

// ---------------------------------------------------------------------------
// Passiver Basis-Ertrag (REQ-BEL-05) — additiv, transparent, ohne Verfall
// ---------------------------------------------------------------------------

/** @req REQ-BEL-05 — Energie/Minute einer einzelnen Modul-Stufe (linear, transparent). */
export function getModuleYieldPerMinute(level: number): number {
  return BASE_YIELD_PER_MINUTE_PER_LEVEL * Math.max(0, level);
}

/**
 * @req REQ-BEL-05 / REQ-BEL-07 — Deterministische Gesamt-Rate:
 * perLevel * Summe aller Stufen PLUS dauerhafter Relikt-Mini-Bonus.
 * Stufe 0 traegt nichts bei; die Rate kann strukturell nur steigen (No-Decay).
 */
export function getPassiveYieldPerMinute(
  levels: ObservatoryLevels,
  relicBonusPerMinute = 0,
): number {
  const sum = OBSERVATORY_MODULE_IDS.reduce(
    (acc, id) => acc + (levels[id] ?? 0),
    0,
  );
  return getModuleYieldPerMinute(sum) + Math.max(0, relicBonusPerMinute);
}

/**
 * @req REQ-BEL-05 — Faire Speicher-Kappe: rate * maxStoreMinutes. Bei Rate 0 ist
 * auch der Speicher 0 (nichts gebaut, nichts angelaufen). Die Kappe begrenzt NUR
 * das Weitere-Anwachsen; bereits angeladener Betrag wird nie weggenommen.
 */
export function getBaseYieldMaxStore(ratePerMinute: number): number {
  return Math.max(0, ratePerMinute) * BASE_YIELD_MAX_STORE_MINUTES;
}

export interface BaseYieldSettlement {
  /** Neuer angelaufener (uncollecteder) Betrag, immer >= Eingangs-`accrued`. */
  accrued: number;
  /** Neuer Tick-Zeitstempel (immer `now`). */
  lastTickAt: number;
  /** Aktuell gueltige Speicher-Kappe. */
  maxStore: number;
  /** Verstrichene Minuten seit dem letzten Tick (0 bei lazy-Init). */
  elapsedMinutes: number;
}

/**
 * @req REQ-BEL-05 — Settlement: rechnet den angelaufenen Ertrag bis `now` fort.
 *  - `lastTickAt <= 0` gilt als lazy-Init (frischer/alter Spielstand): elapsed = 0,
 *    es wird NICHT rueckwirkend angerechnet — kein Inflations-Sprung beim ersten Oeffnen.
 *  - Monotonie: das Ergebnis ist NIEMALS kleiner als der Eingangs-`accrued`
 *    (kein Decay, keine Wegnahme, auch nicht bei Operator-Parameterwechsel).
 *  - Kappe: `accrued` waechst hoechstens bis `maxStore` und bleibt dort ruhig stehen.
 */
export function settleBaseYield(
  accrued: number,
  ratePerMinute: number,
  lastTickAt: number,
  now: number,
): BaseYieldSettlement {
  const safeAccrued = Number.isFinite(accrued) ? Math.max(accrued, 0) : 0;
  const maxStore = getBaseYieldMaxStore(ratePerMinute);
  const elapsedMinutes =
    lastTickAt > 0 && now > lastTickAt ? (now - lastTickAt) / 60000 : 0;
  const grown = safeAccrued + Math.max(0, ratePerMinute) * elapsedMinutes;
  const capped = Math.min(grown, Math.max(maxStore, safeAccrued));
  return { accrued: capped, lastTickAt: now, maxStore, elapsedMinutes };
}
