// @req REQ-ERF-03
//
// Pure TypeScript Chronik- & Sicherungs-Engine (Sprint 7, Target B `full`).
//  - Reine POSITIV-Chronik: vier Ereignisarten, KEINE Lueckenanalyse, KEIN Streak,
//    KEINE Inaktivitaetswarnung (solche Funktionen existieren strukturell nicht).
//  - Deterministischer JSON-Export (stabiles Schema, keine Wanduhr im Export)
//    und VALIDIERTER Import: defekte Payloads werden GANZ abgewiesen.

import type { TaskEngineState } from './taskEngine.ts';

export const SAVE_SCHEMA = 'nref.save.v1';

export type ChronicleKind =
  | 'step_completed'
  | 'module_upgraded'
  | 'sector_discovered'
  | 'expedition_deposited'
  // @req REQ-BEL-05 — passiver Basis-Ertrag geborgen (nur full).
  | 'base_yield_collected'
  // @req REQ-ERF-04 — Debris-Fragment verwertet (nur full).
  | 'debris_salvaged'
  // @req REQ-BEL-06 — Reaktor-Duplikat in Energie umgewandelt (nur full).
  | 'reactor_duplicate'
  // @req REQ-BEL-07 — Diorama-Relikt geborgen (nur full).
  | 'relic_discovered';

export interface ChronicleEntry {
  id: string;
  kind: ChronicleKind;
  label: string;
  at: number;
}

const CHRONICLE_CAP = 200;

/** @req REQ-ERF-03 — Additives Voranstellen mit Obergrenze; nur positive Arten. */
export function recordChronicle(
  entries: ChronicleEntry[],
  kind: ChronicleKind,
  label: string,
  at: number,
): ChronicleEntry[] {
  const entry: ChronicleEntry = {
    id: `chr_${at.toString(36)}_${entries.length.toString(36)}`,
    kind,
    label,
    at,
  };
  return [entry, ...entries].slice(0, CHRONICLE_CAP);
}

// ---------------------------------------------------------------------------
// Spielstand-Sicherung
// ---------------------------------------------------------------------------

export interface SaveEnvelope {
  schema: string;
  state: Record<string, unknown>;
}

export type SaveParseResult =
  | { ok: true; state: Record<string, unknown> }
  | { ok: false; reason: 'corrupt_json' | 'wrong_schema' | 'missing_state' | 'invalid_shape' };

/** @req REQ-ERF-03 — Deterministischer Export: stabile Schluesselreihenfolge, keine Uhr. */
export function serializeSave(state: TaskEngineState): string {
  const envelope: SaveEnvelope = {
    schema: SAVE_SCHEMA,
    state: state as unknown as Record<string, unknown>,
  };
  return JSON.stringify(envelope, null, 2);
}

const NUMERIC_KEYS = [
  'points', 'repeatedSmallTaskCount', 'dailySmallTaskCount', 'expeditionPending',
  'expeditionDeposited', 'focusSessionMinutes', 'baseYieldAccrued', 'baseYieldLastTickAt',
  'energyCores',
] as const;
const ARRAY_KEYS = [
  'mainGoals', 'brainDumpInbox', 'discoveredSectors', 'parkedRoutes', 'chronicle',
  'relicCollection',
] as const;
const OBJECT_KEYS = [
  'observatoryLevels', 'focusSession', 'lastSessionEvaluation', 'lastReward', 'emergencyTask',
] as const;
const BOOLEAN_KEYS = ['focusMode', 'emergencyMode'] as const;
const STRING_KEYS = ['activeMainGoalId', 'activeDayKey', 'sensoryMode', 'mode'] as const;

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * @req REQ-ERF-03 — Validierter Import: Diskriminator + Grobtypen je Whitelist-Feld.
 * Fueemde buildModes werden spater vom Aufrufer auf den laufenden Modus normiert.
 */
export function parseSaveEnvelope(raw: string): SaveParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, reason: 'corrupt_json' };
  }
  if (!isPlainObject(parsed)) return { ok: false, reason: 'wrong_schema' };
  if (parsed.schema !== SAVE_SCHEMA) return { ok: false, reason: 'wrong_schema' };
  if (!isPlainObject(parsed.state)) return { ok: false, reason: 'missing_state' };

  const candidate = parsed.state;
  const picked: Record<string, unknown> = {};

  for (const key of NUMERIC_KEYS) {
    const v = candidate[key];
    if (v !== undefined && (typeof v !== 'number' || !Number.isFinite(v))) {
      return { ok: false, reason: 'invalid_shape' };
    }
    if (v !== undefined) picked[key] = v;
  }
  for (const key of ARRAY_KEYS) {
    const v = candidate[key];
    if (v !== undefined && !Array.isArray(v)) return { ok: false, reason: 'invalid_shape' };
    if (v !== undefined) picked[key] = v;
  }
  for (const key of OBJECT_KEYS) {
    const v = candidate[key];
    if (v !== undefined && v !== null && !isPlainObject(v)) {
      return { ok: false, reason: 'invalid_shape' };
    }
    if (v !== undefined) picked[key] = v;
  }
  for (const key of BOOLEAN_KEYS) {
    const v = candidate[key];
    if (v !== undefined && typeof v !== 'boolean') return { ok: false, reason: 'invalid_shape' };
    if (v !== undefined) picked[key] = v;
  }
  for (const key of STRING_KEYS) {
    const v = candidate[key];
    if (v !== undefined && v !== null && typeof v !== 'string') {
      return { ok: false, reason: 'invalid_shape' };
    }
    if (v !== undefined) picked[key] = v;
  }

  return { ok: true, state: picked };
}
