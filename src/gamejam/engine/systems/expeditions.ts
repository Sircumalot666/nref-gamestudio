// DROHNEN-OPERATIONEN (Iteration 6, W3): EINE Sammeldrohne, drei Ziele, kurze
// Echtzeitfenster. Reiner Lifecycle idle → away → crateReady — Ankunft NUR per
// Zeitvergleich (jetzt − Start >= ETA), null setTimeout im Store. Start-Guards
// antworten als TYPED REJECTIONS (kein throw). // @req REQ-GJ-49

import { droneOps } from '../../config/jamParameters.ts';
import { isPlatformUnlocked, isRadioBenchDone } from './upgrades.ts';
import type { AusbauProjectId, AusbauProjectProgress, AusbauSave } from '../simTypes.ts';

export interface DroneTargetDef {
  readonly id: string;
  readonly label: string;
  readonly flightTimeMs: number;
}

/** Maschinable Start-Ablehnungen (UI deutet, Engine urteilt nicht moralisch). */
export type DroneLaunchBlock =
  | 'platformLocked'
  | 'noActiveProject'
  | 'noCharge'
  | 'alreadyAway'
  | 'cratePadBusy'
  | 'targetUnknown'
  | 'targetLocked';

/** Zielsuche per Id (unbekannt = null). @req REQ-GJ-49 */
export function droneTargetById(targetId: string): DroneTargetDef | null {
  return droneOps.targets.find((t) => t.id === targetId) ?? null;
}

/**
 * Freischaltung: Ziel 1 (Index 0) immer; die nächsten
 * `droneOps.unlockedByRadioBenchCount` Ziele brauchen den fertigen Funktisch.
 * // @req REQ-GJ-49
 */
export function isTargetUnlocked(index: number, radioBenchDone: boolean): boolean {
  if (index < 0) return false;
  const alwaysOpen = droneOps.targets.length - droneOps.unlockedByRadioBenchCount;
  return index < alwaysOpen || radioBenchDone;
}

/** Ziel-Sicht für Dialoge: Liste inklusive Unlock-Zustand. @req REQ-GJ-49 */
export function droneTargetsView(
  radioBenchDone: boolean,
): Array<DroneTargetDef & { unlocked: boolean }> {
  return droneOps.targets.map((t, index) => ({
    ...t,
    unlocked: isTargetUnlocked(index, radioBenchDone),
  }));
}

export interface DroneRunHost {
  upgrades: Record<AusbauProjectId, AusbauProjectProgress>;
  activeUpgradeProject: AusbauProjectId | null;
  droneCargoCharges: number;
  expedition: AusbauSave['expedition'];
}

/**
 * Trocken-prüfende Blockursache (Single Source of Truth — startDroneRun nutzt
 * dieselbe Reihenfolge). null = Start wäre erlaubt. // @req REQ-GJ-49
 */
export function launchBlockReason(host: DroneRunHost, targetId: string): DroneLaunchBlock | null {
  if (!isPlatformUnlocked(host)) return 'platformLocked';
  if (host.activeUpgradeProject === null) return 'noActiveProject';
  if (Math.max(0, Math.floor(host.droneCargoCharges)) < 1) return 'noCharge';
  if (host.expedition.status === 'away') return 'alreadyAway';
  if (host.expedition.status === 'crateReady') return 'cratePadBusy';
  const target = droneTargetById(targetId);
  if (!target) return 'targetUnknown';
  const index = droneOps.targets.findIndex((t) => t.id === targetId);
  if (!isTargetUnlocked(index, isRadioBenchDone(host))) return 'targetLocked';
  return null;
}

/**
 * Start: zieht EXAKT 1 Ladung, setzt away(Launch, ETA, Ziel). Alle Guards
 * laufen über launchBlockReason — Ablehnung als typisiertes Resultat. // @req REQ-GJ-49
 */
export function startDroneRun(
  host: DroneRunHost,
  targetId: string,
  nowMs: number,
): { ok: true; etaMs: number } | { ok: false; reason: DroneLaunchBlock } {
  const blocked = launchBlockReason(host, targetId);
  if (blocked !== null) return { ok: false, reason: blocked };
  const target = droneTargetById(targetId);
  if (!target) return { ok: false, reason: 'targetUnknown' };
  host.droneCargoCharges -= 1; // consumeCharge
  host.expedition = {
    status: 'away',
    targetId,
    launchedAtMs: nowMs,
    etaMs: target.flightTimeMs,
  };
  return { ok: true, etaMs: target.flightTimeMs };
}

/**
 * Ankunft AUSSCHLIESSLICH per Zeitvergleich: now − launchedAtMs >= etaMs.
 * Idempotent (Folgeaufrufe no-op); setzt crateReady + cratePending und liefert
 * true genau beim Übergang. // @req REQ-GJ-49
 */
export function resolveDroneArrival(
  host: { expedition: AusbauSave['expedition']; cratePending: boolean },
  nowMs: number,
): boolean {
  const exp = host.expedition;
  if (
    exp.status !== 'away' ||
    exp.launchedAtMs === null ||
    exp.etaMs === null ||
    !(nowMs - exp.launchedAtMs >= exp.etaMs)
  ) {
    return false;
  }
  host.expedition = {
    status: 'crateReady',
    targetId: exp.targetId,
    launchedAtMs: null,
    etaMs: null,
  };
  host.cratePending = true; // die Kiste liegt ab jetzt auf der Plattform
  return true;
}

/** Restliche Flugzeit in ms (nur in away) — sonst null. @req REQ-GJ-49 */
export function remainingFlightMs(exp: AusbauSave['expedition'], nowMs: number): number | null {
  if (exp.status !== 'away' || exp.launchedAtMs === null || exp.etaMs === null) return null;
  return Math.max(0, exp.etaMs - (nowMs - exp.launchedAtMs));
}

/** Kiste abgearbeitet: Drohne kehrt in idle zurück (Plattform wieder frei). @req REQ-GJ-50 */
export function concludeCrateDelivery(host: { expedition: AusbauSave['expedition'] }): void {
  host.expedition = { status: 'idle', targetId: null, launchedAtMs: null, etaMs: null };
}
