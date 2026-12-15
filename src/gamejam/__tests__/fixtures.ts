// Geteilte Pruef-Fixtures der Iter-2-Suiten: Speicher-Fassade, Uhr-Anker und
// ein v2-Save-Bauer. Bewusst kleinteilig kopierbar gehalten — keine Magie.

import { createFreshSaveV2, type JamSaveV2 } from '../engine/simTypes.ts';
import type { StorageLike } from '../persistence/saveAdapter.ts';

export const T0 = 1_700_000_000_000;

export class MemStorage implements StorageLike {
  private m = new Map<string, string>();

  getItem(key: string): string | null {
    return this.m.has(key) ? (this.m.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.m.set(key, String(value));
  }

  removeItem(key: string): void {
    this.m.delete(key);
  }

  dump(): string {
    return this.m.get('gamejam.nachtwache.v1') ?? '';
  }

  load(json: string): void {
    this.m.set('gamejam.nachtwache.v1', json);
  }
}

/** Frisches v2-Save mit optionalen Eingriffen (Determinismus: feste Uhr). */
export function makeV2Save(mutate?: (s: JamSaveV2) => void, now: number = T0): JamSaveV2 {
  const s = createFreshSaveV2(now);
  s.lastSeenAt = now;
  if (mutate) mutate(s);
  return s;
}

export function loadInto(memory: MemStorage, save: JamSaveV2): void {
  memory.load(JSON.stringify(save));
}
