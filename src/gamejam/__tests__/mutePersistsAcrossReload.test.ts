// Repair R1 / P1 — Regression: Der Mute-Schalter muss den Reload ueberleben.
// Defekt-Historie: der Legacy-Setter `setMuted` spiegelte NUR st.muted, die
// kanonische Sektion ausbau.audioMuted blieb false — der Boot leitet den
// wirksamen Zustand aber aus der Sektion ab, damit fiel die Einstellung weg.
// Vertrag (REQ-GJ-53): EIN Gate, kanonisch ausbau.audioMuted.

import { describe, expect, it } from 'vitest';
import { JamEngine } from '../engine/JamEngine.ts';
import { selectAudioPrefs } from '../state/useJamSnapshot.ts';
import type { StorageLike } from '../persistence/saveAdapter.ts';

class MemStorage implements StorageLike {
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
}

describe('P1 — Mute ueberlebt Reload (REQ-GJ-53)', () => {
  it('Legacy-Setter setMuted(true) persistiert und hydriert zurueck', () => {
    const mem = new MemStorage();
    const e1 = new JamEngine({ storage: mem, now: () => 1_700_000_000_000 });

    e1.setMuted(true);
    e1.flushSave();

    // Serialize-Ebene: BEIDE Wahrnehmungen muessen auf der Platte stimmen.
    const disk = JSON.parse(mem.dump()) as { settings?: { muted?: boolean }; ausbau?: { audioMuted?: boolean } };
    expect(disk.settings?.muted).toBe(true);
    expect(disk.ausbau?.audioMuted).toBe(true);

    // Hydration-Ebene: neue Engine-Instanz = Reload.
    const e2 = new JamEngine({ storage: mem, now: () => 1_700_000_005_000 });
    const snap = e2.getSnapshot();
    expect(snap.muted).toBe(true);
    expect(selectAudioPrefs(snap).audioMuted).toBe(true);
  });

  it('kanonischer Setter setAudioMuted bleibt referenzstark (keine Verschlechterung)', () => {
    const mem = new MemStorage();
    const e1 = new JamEngine({ storage: mem, now: () => 1_700_000_000_000 });
    e1.setAudioMuted(true);
    e1.flushSave();
    const e2 = new JamEngine({ storage: mem, now: () => 1_700_000_005_000 });
    expect(e2.getSnapshot().muted).toBe(true);
  });

  it('Werkszustand bleibt Ton-an (false) — kein versehentliches Dummschreiben', () => {
    const mem = new MemStorage();
    const e1 = new JamEngine({ storage: mem, now: () => 1_700_000_000_000 });
    expect(e1.getSnapshot().muted).toBe(false);
    e1.flushSave();
    const e2 = new JamEngine({ storage: mem, now: () => 1_700_000_005_000 });
    expect(e2.getSnapshot().muted).toBe(false);
  });
});
