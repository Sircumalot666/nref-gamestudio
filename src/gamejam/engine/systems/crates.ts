// FUNDKISTEN (Iteration 6, W4): deterministisches Loot über die vorhandene
// RNG-Familie (hashInt/hashString + mulberry32), Seed = Save-verankerter
// Counter (crateSeq). Roll: Bauteile-Quote vs. Relikt; Relikte ziehen NUR aus
// dem Restpool (Duplikate unmöglich, erschöpfter Pool erzwingt Bauteile).
// Bonus-Bauteile landen im AKTIVEN Projekt; Übersschuss wandert als Zahl
// zurück (nichts verfällt). // @req REQ-GJ-50

import { crates as crateParams } from '../../config/jamParameters.ts';
import { hashInt, hashString, mulberry32 } from '../rng.ts';
import { applyPart } from './upgrades.ts';
import type { AusbauProjectId, AusbauProjectProgress, AusbauSave, CrateResult, ReliktId } from '../simTypes.ts';

export interface CrateRollInput {
  /** Save-verankerte Basis (aus iter2.rng.seed abgeleitet, Reload-stabil). */
  seedBase: number;
  /** Monoton wachsender Ziehungs-Journal (ausbau.crateSeq). */
  nonce: number;
  /** Offene Relikte (ALLE minus besessene) — leer erzwingt Bauteile. */
  relicPool: readonly ReliktId[];
}

/**
 * Reiner Wurf: identisches (seedBase, nonce) ⇒ identisches Ergebnis — über
 * Sessions hinweg, ohne Reroll, ohne versteckte Uhr. Drei Disziplinen:
 * 1) Quote aus `crates.partsChancePercent` (Klartext im UI),
 * 2) Bonusmenge gleichverteilt in [partBonusMin .. partBonusMax],
 * 3) Relikt gleichverteilt aus dem ÜBERGEBENEN Restpool.
 * // @req REQ-GJ-50
 */
export function rollCrate(input: CrateRollInput): CrateResult {
  const mixed = (input.seedBase ^ Math.imul(input.nonce + 1, 0x9e3779b1)) >>> 0;
  const rng = mulberry32(Math.floor(hashInt(mixed, hashString('kisten-zug')) * 4294967296) || 1);
  const u1 = rng();
  const relicMoeglich = input.relicPool.length > 0;
  const partsGewinnt = u1 * 100 < crateParams.partsChancePercent || !relicMoeglich;
  if (partsGewinnt) {
    const spanne = crateParams.partBonusMax - crateParams.partBonusMin + 1;
    const amount = crateParams.partBonusMin + Math.floor(rng() * spanne);
    return { kind: 'parts', amount: Math.max(crateParams.partBonusMin, amount) };
  }
  const relicId = input.relicPool[Math.floor(rng() * input.relicPool.length)];
  return { kind: 'relic', relicId };
}

export interface BonusDeliveryReport {
  /** Projekt, das Bonusteile empfangen hat (null = gar keins möglich). */
  projectId: AusbauProjectId | null;
  /** In Projekte verbuchte Teile. */
  placed: number;
  /** Rest, der weder aktives Projekt noch Platz fand (Wallet-Gutschrift). */
  overflow: number;
}

/**
 * Bonus-Bauteile wandern ins AKTIVE Projekt (direkter Baufortschritt, ohne
 * Wallet-Umweg). Ist kein Projekt aktiv oder wird es unterwegs fertig,
 * läuft der Rest als `overflow` heraus — der Aufrufer gutgeschreibt ihn dem
 * Bauteile-Konto (positiver Boden, nichts verloren). // @req REQ-GJ-50
 */
export function deliverBonusParts(
  ausbau: {
    upgrades: Record<AusbauProjectId, AusbauProjectProgress>;
    activeUpgradeProject: AusbauProjectId | null;
  },
  amount: number,
): BonusDeliveryReport {
  const report: BonusDeliveryReport = { projectId: null, placed: 0, overflow: 0 };
  let rest = Math.max(0, Math.floor(amount));
  const projekt = ausbau.activeUpgradeProject;
  if (projekt === null) {
    report.overflow = rest;
    return report;
  }
  report.projectId = projekt;
  while (rest > 0) {
    const res = applyPart(ausbau, projekt);
    if (!res.ok) {
      report.overflow += rest;
      rest = 0;
      break;
    }
    report.placed += 1;
    rest -= 1;
    if (res.finished) {
      report.overflow += rest;
      rest = 0;
      break;
    }
  }
  return report;
}

/** Werkstück-Helfer (W5) — Zustand wohnt in der Ausbau-Sektion. */

/** Sync-Spawn nach JEDEM echten Abschluss. @req REQ-GJ-51 */
export function spawnLoosePiece(
  ausbau: { loosePiece: AusbauSave['loosePiece'] },
  nowMs: number,
): void {
  ausbau.loosePiece = { present: true, spawnedAtMs: nowMs };
}

/** Fälligkeitsprüfung rein per Zeitvergleich (kein Timer). @req REQ-GJ-51 */
export function loosePieceOverdue(
  piece: AusbauSave['loosePiece'],
  nowMs: number,
  autoCollectMs: number,
): boolean {
  return piece !== null && piece.present && nowMs - piece.spawnedAtMs >= autoCollectMs;
}

/**
 * Einsammeln (Hand oder Szene): räumt ab, liefert true genau wenn etwas lag.
 * Nie blockierend — der Task-Flow wartet nie darauf. // @req REQ-GJ-51
 */
export function takeLoosePiece(
  ausbau: { loosePiece: AusbauSave['loosePiece'] },
): boolean {
  const piece = ausbau.loosePiece;
  if (!piece || !piece.present) return false;
  ausbau.loosePiece = null;
  return true;
}
