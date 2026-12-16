// AUSBAU-LEDGER (Iteration 6, W2): vier Werkbank-Projekte à `upgrades.partsPerProject`
// Bauteilen. Reinform, kein React, keine Darstellung — Zahlen, Kennungen,
// Freischaltungen. Die Brieftasche (globales Bauteile-Konto) bleibt AUSSEN vor;
// diese Schicht prueft nur Struktur (aktiv, nicht vollendet) und bucht Teile.
// @req REQ-GJ-48

import {
  upgrades as upgradeParams,
  audioDefaults,
  crates as crateParams,
  droneOps,
} from '../../config/jamParameters.ts';
import { hashInt, hashString } from '../rng.ts';
import type {
  AusbauProjectId,
  AusbauProjectProgress,
  AusbauSave,
  DroneRunStatus,
  ReliktId,
} from '../simTypes.ts';

/** Feste Projekte-Reihenfolge (deterministische Listenableitung). @req REQ-GJ-48 */
export const AUSBAU_PROJECT_ORDER: readonly AusbauProjectId[] = [
  'generator',
  'cozyCorner',
  'radioBench',
  'starProjector',
];

export function isValidProject(id: string): id is AusbauProjectId {
  return (AUSBAU_PROJECT_ORDER as readonly string[]).includes(id);
}

/** Ledgersollform: alle vier Projekte bei 0/N, nichts fertig. @req REQ-GJ-48 */
export function createUpgradeLedger(): Record<AusbauProjectId, AusbauProjectProgress> {
  const ledger = {} as Record<AusbauProjectId, AusbauProjectProgress>;
  for (const id of AUSBAU_PROJECT_ORDER) {
    ledger[id] = { placed: 0, total: upgradeParams.partsPerProject, fertig: false };
  }
  return ledger;
}

/** Werks-Ausbau-Sektion (Save-Default inkl. Umgebungsfelder). @req REQ-GJ-47..54 */
export function createAusbauSave(audioMuted: boolean = audioDefaults.muted): AusbauSave {
  return {
    upgrades: createUpgradeLedger(),
    activeUpgradeProject: null,
    droneCargoCharges: 0,
    expedition: { status: 'idle', targetId: null, launchedAtMs: null, etaMs: null },
    cratePending: false,
    relics: [],
    loosePiece: null,
    audioMuted,
    crateSeq: 0,
  };
}

/** Aktives Projekt setzen — nur bekannte Ids, jederzeit frei umwählbar. @req REQ-GJ-48 */
export function setActiveProject(
  ausbau: { activeUpgradeProject: AusbauProjectId | null },
  projectId: string,
): boolean {
  if (!isValidProject(projectId)) return false;
  ausbau.activeUpgradeProject = projectId;
  return true;
}

export type ApplyPartFailure = 'unknownProject' | 'inactiveProject' | 'vollendet';

/**
 * EIN Bauteil ins Projekt verbuchen (Strukturpruefung + Inkrement). Finanz-
 * seite (Wallet/Kiste) verantwortet der Aufrufer — bewusst getrennt, damit
 * Kisten-Bonusteile denselben Weg nutzen können. Bei Erreichen des Totals
 * latcht `fertig` dauerhaft. // @req REQ-GJ-48, REQ-GJ-50
 */
export function applyPart(
  ausbau: {
    upgrades: Record<AusbauProjectId, AusbauProjectProgress>;
    activeUpgradeProject: AusbauProjectId | null;
  },
  projectId: string,
): { ok: true; finished: boolean } | { ok: false; reason: ApplyPartFailure } {
  if (!isValidProject(projectId)) return { ok: false, reason: 'unknownProject' };
  if (ausbau.activeUpgradeProject !== projectId) return { ok: false, reason: 'inactiveProject' };
  const rec = ausbau.upgrades[projectId];
  if (!rec || rec.fertig || rec.placed >= rec.total) return { ok: false, reason: 'vollendet' };
  rec.placed += 1;
  const finished = rec.placed >= rec.total;
  if (finished) rec.fertig = true;
  return { ok: true, finished };
}

/** Landeplattform = Generator fertig (einzige Freischaltkuppelei). @req REQ-GJ-48/49 */
export function isPlatformUnlocked(
  ausbau: { upgrades: Record<AusbauProjectId, AusbauProjectProgress> },
): boolean {
  return ausbau.upgrades.generator?.fertig === true;
}

/** Funktisch fertig? (schaltet Expeditionsziele 2+3 frei). @req REQ-GJ-49 */
export function isRadioBenchDone(
  ausbau: { upgrades: Record<AusbauProjectId, AusbauProjectProgress> },
): boolean {
  return ausbau.upgrades.radioBench?.fertig === true;
}

/** Sichtfortschritt eines Projekts (placed/total) — null Darstellung. @req REQ-GJ-48 */
export function projectProgress(
  ausbau: { upgrades: Record<AusbauProjectId, AusbauProjectProgress> },
  projectId: AusbauProjectId,
): { placed: number; total: number; fertig: boolean } {
  const rec = ausbau.upgrades[projectId];
  return {
    placed: rec?.placed ?? 0,
    total: rec?.total ?? upgradeParams.partsPerProject,
    fertig: rec?.fertig === true,
  };
}

// --- Save-Normalisierung (ganze Ausbau-Sektion, additive Migration) ---------

function reviveProgress(raw: unknown): AusbauProjectProgress {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<AusbauProjectProgress>;
  const total = Math.max(1, Math.floor(Number(r.total) || upgradeParams.partsPerProject));
  const placed = Math.min(total, Math.max(0, Math.floor(Number(r.placed) || 0)));
  return { placed, total, fertig: r.fertig === true || placed >= total };
}

function reviveLedger(raw: unknown): Record<AusbauProjectId, AusbauProjectProgress> {
  const ledger = createUpgradeLedger();
  if (typeof raw !== 'object' || raw === null) return ledger;
  const r = raw as Record<string, unknown>;
  for (const id of AUSBAU_PROJECT_ORDER) {
    if (r[id] !== undefined) ledger[id] = reviveProgress(r[id]);
  }
  return ledger;
}

const RELIKT_ALLE: readonly ReliktId[] = [...crateParams.relicIds];

function reviveRelics(raw: unknown): ReliktId[] {
  if (!Array.isArray(raw)) return [];
  const out: ReliktId[] = [];
  for (const v of raw) {
    if (typeof v === 'string' && (RELIKT_ALLE as readonly string[]).includes(v)) {
      const id = v as ReliktId;
      if (!out.includes(id)) out.push(id); // Doppelbesetzung strukturell unmöglich
    }
  }
  return out;
}

function reviveExp(raw: unknown): AusbauSave['expedition'] {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<{
    status: DroneRunStatus;
    targetId: unknown;
    launchedAtMs: unknown;
    etaMs: unknown;
  }>;
  const status: DroneRunStatus = r.status === 'away' || r.status === 'crateReady' ? r.status : 'idle';
  const numOrNull = (v: unknown): number | null =>
    typeof v === 'number' && Number.isFinite(v) ? v : null;
  return {
    status,
    targetId: typeof r.targetId === 'string' ? r.targetId : null,
    launchedAtMs: numOrNull(r.launchedAtMs),
    etaMs: numOrNull(r.etaMs),
  };
}

function reviveLoose(raw: unknown): AusbauSave['loosePiece'] {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Partial<{ present: unknown; spawnedAtMs: unknown }>;
  if (r.present !== true) return null;
  return {
    present: true,
    spawnedAtMs: typeof r.spawnedAtMs === 'number' && Number.isFinite(r.spawnedAtMs) ? r.spawnedAtMs : 0,
  };
}

/**
 * Defensive Uebernahme der Ausbau-Sektion: fehlend/kaputt = Werksdefaults;
 * `fallbackAudioMuted` greift NUR, wenn die ganze Sektion fehlt (Alt-Save:
 * der alte settings.muted-Schalter wird ehrenvoll uebernommen). // @req REQ-GJ-47..54
 */
export function normalizeAusbauSection(
  raw: unknown,
  fallbackAudioMuted: boolean = audioDefaults.muted,
): AusbauSave {
  if (typeof raw !== 'object' || raw === null) return createAusbauSave(fallbackAudioMuted);
  const r = raw as Partial<AusbauSave> & { crateSeq?: unknown };
  return {
    upgrades: reviveLedger(r.upgrades),
    activeUpgradeProject:
      typeof r.activeUpgradeProject === 'string' && isValidProject(r.activeUpgradeProject)
        ? r.activeUpgradeProject
        : null,
    droneCargoCharges: Math.max(0, Math.floor(Number(r.droneCargoCharges) || 0)),
    expedition: reviveExp(r.expedition),
    cratePending: r.cratePending === true,
    relics: reviveRelics(r.relics),
    loosePiece: reviveLoose(r.loosePiece),
    audioMuted: typeof r.audioMuted === 'boolean' ? r.audioMuted : fallbackAudioMuted,
    crateSeq: Math.max(0, Math.floor(Number(r.crateSeq) || 0)),
  };
}

/** Restpool der noch offenen Relikte (Ziehungsgrundlage, Transparenz). @req REQ-GJ-50 */
export function relicRestPool(owned: readonly ReliktId[]): ReliktId[] {
  return RELIKT_ALLE.filter((id) => !owned.includes(id));
}

/** Stabile Seed-Basis der Kistenziehung aus dem Save-RNG-Seed. @req REQ-GJ-50 */
export function crateSeedBase(saveSeed: number): number {
  return Math.floor(hashInt(saveSeed >>> 0, hashString('fundkiste')) * 4294967296);
}

/** Kapazitaets-Klemme des Ladungslagers (sanfte Saettigung). @req REQ-GJ-47 */
export function clampCargo(charges: number): number {
  return Math.max(0, Math.min(droneOps.cargoCapacityCharges, Math.floor(charges)));
}
