// @req REQ-REI-01
// @req REQ-ZIEL-01
// @req REQ-FOK-01
// @req REQ-ERF-01
// @req REQ-NOT-01
//
// Typisierte Projektion von specs/design-parameters.json.
// Alle Schwellenwerte (Zeitfenster, Multiplikatoren, Degressionskurven) liegen
// ausschließlich hier, nie im Kern-Code (AGENTS.md §2).

import raw from '../../specs/design-parameters.json';

export type BuildMode = 'thesis' | 'full';
export type SensoryMode = 'calm' | 'balanced' | 'vivid';
export type ConfigurableBy = 'user' | 'operator';

export interface NumericParameter {
  default: number;
  min: number;
  max: number;
  configurableBy: ConfigurableBy;
}

export interface SensoryProfileParameter {
  default: SensoryMode;
  options: SensoryMode[];
  configurableBy: ConfigurableBy;
}

export interface DesignParametersSchema {
  version: string;
  parameters: {
    maxActiveMainGoals: NumericParameter;
    degressiveRewardStartCount: NumericParameter;
    degressiveFloorMultiplier: NumericParameter;
    focusSessionDefaultMinutes: NumericParameter;
    defaultSensoryProfile: SensoryProfileParameter;
    // @req REQ-BEL-01 / REQ-BEL-03 — Belohnungs-ökonomische Parameter.
    baseRewardPoints: NumericParameter;
    variableBonusProbability: NumericParameter;
    variableBonusMultiplier: NumericParameter;
    // @req REQ-FOK-02 — Schaetzbonus und Toleranz (ohne Zeitstrafe).
    estimationAccuracyBonusPoints: NumericParameter;
    estimationTolerancePercent: NumericParameter;
    // @req REQ-BEL-04 — Sternwarten-Ausbau (nur full).
    observatoryMaxModuleLevel: NumericParameter;
    observatoryUpgradeCostBase: NumericParameter;
    observatoryUpgradeCostGrowth: NumericParameter;
    // @req REQ-SOZ-02 — Gemeinschaftsexpedition (nur full).
       expeditionCommunityTarget: NumericParameter;
    expeditionSimulatedCommunityBase: NumericParameter;
    // @req REQ-BEL-05 — Passiver Basis-Ertrag (nur full).
    baseYieldPerMinutePerLevel: NumericParameter;
    baseYieldMaxStoreMinutes: NumericParameter;
    // @req REQ-ERF-04 — Schrott-Token je verwertetem Debris-Fragment (nur full).
    debrisSalvageBonus: NumericParameter;
    // @req REQ-BEL-06 — Reaktor-Ritual: Raritaets-Gewichtung und Duplikat-Energie (nur full).
    reactorRarityStandardWeight: NumericParameter;
    reactorRaritySeltenWeight: NumericParameter;
    reactorRarityMythischWeight: NumericParameter;
    reactorDuplicateEnergyStandard: NumericParameter;
    reactorDuplicateEnergySelten: NumericParameter;
    reactorDuplicateEnergyMythisch: NumericParameter;
    // @req REQ-BEL-07 — Dauer-Mini-Bonus je Rate-Relikt (nur full).
    reactorMiniBonusPerMinute: NumericParameter;
    // @req REQ-ERF-05 — Willkommens-Schwelle fuer aufgelaufenen Ertrag (nur full).
    welcomeYieldMinimumEnergy: NumericParameter;
  };
}

// Runtime-Wert aus dem JSON, typisiert. Cast, da JS-JSON kein Literal-Typ kennt.
export const designParameters = raw as unknown as DesignParametersSchema;

// --- Typisierte Zugängsbildefner (Default-Werte + Grenzen) ---

export const MAX_ACTIVE_MAIN_GOALS = designParameters.parameters.maxActiveMainGoals;
export const DEGRESSIVE_REWARD_START_COUNT = designParameters.parameters.degressiveRewardStartCount;
export const DEGRESSIVE_FLOOR_MULTIPLIER = designParameters.parameters.degressiveFloorMultiplier;
export const FOCUS_SESSION_DEFAULT_MINUTES = designParameters.parameters.focusSessionDefaultMinutes;
export const DEFAULT_SENSORY_PROFILE = designParameters.parameters.defaultSensoryProfile;

// --- Hilfsoperationen (reine Funktionen, ohne Zustandsänderung) ---

export function clampNumeric(
  value: number,
  param: NumericParameter,
): number {
  return Math.min(param.max, Math.max(param.min, value));
}

export function isValidSensoryMode(mode: SensoryMode): boolean {
  return DEFAULT_SENSORY_PROFILE.options.includes(mode);
}

// @req REQ-NOT-01 — fixe Dauer der trivialen Notfall-Aufgabe.
export const EMERGENCY_TASK_MINUTES = 2;

// @req REQ-FOK-01 — Standarddauer einer Fokussitzung.
export const FOCUS_SESSION_MINUTES = FOCUS_SESSION_DEFAULT_MINUTES.default;

// @req REQ-ZIEL-01 — Standard-Obergrenze aktiver Hauptziele.
export const DEFAULT_MAX_ACTIVE_MAIN_GOALS = MAX_ACTIVE_MAIN_GOALS.default;

// @req REQ-BEL-03 — Degressions-Start- und Floor-Werte (Abflachung statt Nullstellung).
export const REWARD_DEGRESSIVE_START = DEGRESSIVE_REWARD_START_COUNT.default;
export const REWARD_DEGRESSIVE_FLOOR = DEGRESSIVE_FLOOR_MULTIPLIER.default;

// @req REQ-BEL-01 — Basis-Ertrag und variable Verstärkung (Ferster & Skinner).
export const BASE_REWARD_POINTS = designParameters.parameters.baseRewardPoints.default;
export const VARIABLE_BONUS_PROBABILITY = designParameters.parameters.variableBonusProbability.default;
export const VARIABLE_BONUS_MULTIPLIER = designParameters.parameters.variableBonusMultiplier.default;

// @req REQ-FOK-02 — Schaetzbonus-Punkte und Toleranzband (Prozent der Schaetzung).
export const ESTIMATION_ACCURACY_BONUS_POINTS =
  designParameters.parameters.estimationAccuracyBonusPoints.default;
export const ESTIMATION_TOLERANCE_PERCENT =
  designParameters.parameters.estimationTolerancePercent.default;

// @req REQ-BEL-04 — Sternwarte: Stufen-Cap, Kostenbasis und Wachstumsfaktor.
export const OBSERVATORY_MAX_MODULE_LEVEL =
  designParameters.parameters.observatoryMaxModuleLevel.default;
export const OBSERVATORY_UPGRADE_COST_BASE =
  designParameters.parameters.observatoryUpgradeCostBase.default;
export const OBSERVATORY_UPGRADE_COST_GROWTH =
  designParameters.parameters.observatoryUpgradeCostGrowth.default;

// @req REQ-SOZ-02 — Expeditionsziel und simulierter Gemeinde-Basisanteil.
export const EXPEDITION_COMMUNITY_TARGET =
  designParameters.parameters.expeditionCommunityTarget.default;
export const EXPEDITION_SIMULATED_COMMUNITY_BASE =
  designParameters.parameters.expeditionSimulatedCommunityBase.default;

// @req REQ-BEL-05 — Passiver Basis-Ertrag: Energie pro Minute je Modul-Stufe und
// faire Speicher-Kappe in Minuten (kein Verfall, nur Inflations-Stopp).
export const BASE_YIELD_PER_MINUTE_PER_LEVEL =
  designParameters.parameters.baseYieldPerMinutePerLevel.default;
export const BASE_YIELD_MAX_STORE_MINUTES =
  designParameters.parameters.baseYieldMaxStoreMinutes.default;

// @req REQ-ERF-04 — Fixer, transparenter Schrott-Token beim Verwerten eines Fragments.
export const DEBRIS_SALVAGE_BONUS = designParameters.parameters.debrisSalvageBonus.default;

// @req REQ-BEL-06 — Reaktor: Raritaets-Gewichtung (offen einsehbare Wahrscheinlichkeiten)
// und Duplikat-Umwandlung in direkte Ausbau-Energie je Raritaet.
export const REACTOR_RARITY_STANDARD_WEIGHT =
  designParameters.parameters.reactorRarityStandardWeight.default;
export const REACTOR_RARITY_SELTEN_WEIGHT =
  designParameters.parameters.reactorRaritySeltenWeight.default;
export const REACTOR_RARITY_MYTHISCH_WEIGHT =
  designParameters.parameters.reactorRarityMythischWeight.default;
export const REACTOR_DUPLICATE_ENERGY_STANDARD =
  designParameters.parameters.reactorDuplicateEnergyStandard.default;
export const REACTOR_DUPLICATE_ENERGY_SELTEN =
  designParameters.parameters.reactorDuplicateEnergySelten.default;
export const REACTOR_DUPLICATE_ENERGY_MYTHISCH =
  designParameters.parameters.reactorDuplicateEnergyMythisch.default;

// @req REQ-BEL-07 — Dauerhafter Mini-Bonus je Rate-Relikt-Einheit (Basis-Rate/Minute).
export const REACTOR_MINI_BONUS_PER_MINUTE =
  designParameters.parameters.reactorMiniBonusPerMinute.default;

// @req REQ-ERF-05 — Ab diesem aufgelaufenen Betrag begruesst das Willkommens-Modal.
export const WELCOME_YIELD_MINIMUM_ENERGY =
  designParameters.parameters.welcomeYieldMinimumEnergy.default;
