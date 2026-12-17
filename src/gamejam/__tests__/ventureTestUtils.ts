// ventureTestUtils — gemeinsame Helfer der Venture-Engine-Tests (kein Testfile).

import { createFreshVentureState, type ModuleId, type VentureState } from '../engine/ventureTypes.ts';
import type { StorageLike } from '../persistence/ventureSave.ts';

/** In-Memory-Storage mit optionalem Preset (z. B. Legacy-Blobs). */
export interface MemoryStorage extends StorageLike {
  dump(): Record<string, string>;
}

export function memoryStorage(preset: Record<string, string> = {}): MemoryStorage {
  const mem = new Map<string, string>(Object.entries(preset));
  return {
    getItem: (key) => mem.get(key) ?? null,
    setItem: (key, value) => {
      mem.set(key, value);
    },
    dump: () => Object.fromEntries(mem.entries()),
  };
}

/** Frischer Zustand zum festen Zeitpunkt. */
export function freshState(nowMs: number): VentureState {
  return createFreshVentureState(nowMs);
}

/** Zustand mit aktiven Modul-Slots (Reihenfolge = Slot-Reihenfolge). */
export function withModules(state: VentureState, ...moduleIds: ModuleId[]): VentureState {
  return {
    ...state,
    modules: moduleIds.map((moduleId, index) => ({ index, moduleId })),
  };
}

/** Festes Test-Datum: 2026-12-17T09:00:00Z. */
export const T_TODAY = Date.UTC(2026, 11, 17, 9, 0, 0);
/** Festes Vortages-Datum: 2026-12-16T09:00:00Z. */
export const T_YESTERDAY = T_TODAY - 24 * 60 * 60 * 1000;
/** ISO-Tag des festen Test-Datums. */
export const ISO_TODAY = '2026-12-17';
