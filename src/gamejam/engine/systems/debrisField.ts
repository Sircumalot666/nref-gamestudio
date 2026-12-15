// Schrottorbit aus ECHTEN Tasks: Composer-Gedanke schleudert einen Brocken in
// die Orbitbahn. Sichtbarkeit gedeckelt (Auflage 5) — Ueberlauf wird WEITERGEZAHLT,
// bleibt aber unsichtbar/still (keine Objektanlage, nur Bilanz). Nah-Gluehen
// waechst ausschliesslich mit dem Alter des einzelnen Brockens, nie mit der
// Haufengroesse. // @req REQ-GJ-20

import { debris } from '../../config/jamParameters.ts';
import { hashInt } from '../rng.ts';
import type { ChunkCollectedEvent, DebrisZone, DebrisFieldStats, OrbitChunk } from '../simTypes.ts';

export type { DebrisFieldStats };

const GOLDEN_SPACING_DEG = 137.507764; // Phyllotaxis-Abstand — gleichmaessige Bahnbesetzung
const MS_PER_MIN = 60000;
const BAUTEILE_PER_CHUNK_DEFAULT = 1; // kleines Nebenkostereum — Sammelbetrag bleibt Caller-kontrolliert

export interface DebrisFieldState {
  seq: number;
  chunks: OrbitChunk[];
  stats: DebrisFieldStats;
}

export function createDebrisField(): DebrisFieldState {
  return {
    seq: 0,
    chunks: [],
    stats: { totalSpawned: 0, visibleCount: 0, silentSurplus: 0, collectedCount: 0 },
  };
}

export interface SpawnOptions {
  /** Override nur fuer Tests; Produktion liest debris.maxVisibleChunks. */
  maxVisibleChunks?: number;
}

export interface SpawnResult {
  accepted: boolean;
  zone: DebrisZone; // 'visible' bei Platzierung, 'silent' bei gezaehltem Ueberlauf
  chunk: OrbitChunk | null;
}

/**
 * Spawnt einen Brocken aus einem echten Task. Bei vollem Sichtbarkeits-Deckel
 * wird der Gedanke still als Ueberlauf weitergezaehlt — ohne Objekt, ohne Vorwurf.
 */
export function spawnChunkFromTask(
  field: DebrisFieldState,
  taskId: string,
  nowMs: number,
  opts: SpawnOptions = {},
): SpawnResult {
  const cap = opts.maxVisibleChunks ?? debris.maxVisibleChunks;
  field.seq++;
  field.stats.totalSpawned++;
  const index = field.seq;
  if (field.chunks.length >= cap) {
    field.stats.silentSurplus++;
    return { accepted: false, zone: 'silent', chunk: null };
  }
  const angleDeg =
    (index * GOLDEN_SPACING_DEG + (hashInt(index, 31) * 14 - 7) + 360) % 360;
  const radius01 = 0.58 + 0.34 * hashInt(index, 77);
  const chunk: OrbitChunk = {
    id: `chunk-${index}`,
    taskId,
    pos: { angleDeg, radius01, spinDir: index % 2 === 0 ? 1 : -1 },
    spawnedAtMs: nowMs,
    ageMinutes: 0,
    zone: 'visible',
  };
  field.chunks.push(chunk);
  field.stats.visibleCount = field.chunks.length;
  return { accepted: true, zone: 'visible', chunk };
}

/** Lazy-Refresh-Kontrakt: vor dem Lesen von `ageMinutes` einmal je Tick aufrufen. */
export function refreshChunkAges(field: DebrisFieldState, nowMs: number): void {
  for (const c of field.chunks) {
    c.ageMinutes = Math.max(0, (nowMs - c.spawnedAtMs) / MS_PER_MIN);
  }
}

/**
 * Waerme 0..1: 0 solange jung (unter der Schwelle), danach lineare Rampe,
 * gesaettigt bei doppelter Schwelle. Rein altersgetrieben — Haufengroesse egal.
 */
export function forgetGlowHeat(
  chunk: OrbitChunk,
  nowMs: number,
  nearGlowAfterMin: number = debris.nearGlowAfterMin,
): number {
  const ageMin = Math.max(0, (nowMs - chunk.spawnedAtMs) / MS_PER_MIN);
  if (ageMin <= nearGlowAfterMin) return 0;
  const span = Math.max(1e-6, nearGlowAfterMin); // volle Waerme nach weiteren `span` Minuten
  return Math.min(1, (ageMin - nearGlowAfterMin) / span);
}

/**
 * Einsammeln: entfernt den Brocken, gibt seinen Orbitplatz frei und liefert das
 * rein semantische Ereignis (Betrag + Ursprung, null Darstellungsanteile).
 */
export function collectChunk(
  field: DebrisFieldState,
  chunkId: string,
  nowMs: number,
  amount: number = BAUTEILE_PER_CHUNK_DEFAULT,
): ChunkCollectedEvent | null {
  const idx = field.chunks.findIndex((c) => c.id === chunkId);
  if (idx < 0) return null;
  const removed = field.chunks[idx];
  if (!removed) return null;
  field.chunks.splice(idx, 1);
  field.stats.collectedCount++;
  field.stats.visibleCount = field.chunks.length;
  return {
    kind: 'chunkCollected',
    chunkId: removed.id,
    taskId: removed.taskId,
    amount,
    origin: 'orbitDebris',
    atMs: nowMs,
  };
}
