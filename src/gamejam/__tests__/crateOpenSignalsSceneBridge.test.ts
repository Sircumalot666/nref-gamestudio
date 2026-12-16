// Repair R1 / V-1 — Regression: Das Kisten-Oeffnen braucht eine lebendige
// Bruecke zur Szene. Bislang gab es FUER die Kiste keinen Kanal zum szene-
// eigenen ParticlePool (nur Completion/Breakthrough-Zaehler und der
// Werkstueck-Fensterbus) — vivid blieb 1000 ms raster-leer.
//
// Gewaehlter Weg (dokumentiert, minimal): ZAEHLER-IM-SNAPSHOT. Die Engine
// pflegt einen monotonen `crateOpenedSeq` (Sitzungssignal, nicht persistiert),
// der Selektor reicht ihn durch, die Szene loest am Steig-Interface einen
// Burst an der Plattform aus — derselbe Mechanismus wie beim Werkstueck.
//
// SCHNITTSTELLENVERTRAG: Der Zaehler wird NUR bei vivid (gate.particles >= 2)
// konsumiert; calm bleibt bildstill und still (der Zaehler ruehrt dort
// unbeachtet). // @req REQ-GJ-50

import { describe, expect, it } from 'vitest';
import { JamEngine } from '../engine/JamEngine.ts';
import { selectCrate } from '../state/useJamSnapshot.ts';
import { createFreshSaveV2 } from '../engine/simTypes.ts';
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
  load(json: string): void {
    this.m.set('gamejam.nachtwache.v1', json);
  }
}

const T0 = 1_700_000_000_000;

function platformReadyEngine(): JamEngine {
  const mem = new MemStorage();
  const s = createFreshSaveV2(T0);
  s.lastSeenAt = T0;
  if (s.ausbau) {
  s.ausbau.upgrades.generator = { placed: 3, total: 3, fertig: true };
  s.ausbau.activeUpgradeProject = 'cozyCorner';
  s.ausbau.droneCargoCharges = 3;
  }
  mem.load(JSON.stringify(s));
  return new JamEngine({ storage: mem, now: () => T0 });
}

describe('V-1 — Kisten-Oeffnung signalisiert die Szene (Zaehler-im-Snapshot)', () => {
  it('erste Oeffnung erhoeht crateOpenedSeq genau um 1', () => {
    const eng = platformReadyEngine();
    expect(eng.getSnapshot().ausbau.crateOpenedSeq).toBe(0);
    expect(eng.launchDroneRun('truemerfeld').ok).toBe(true);
    eng.advance(80_000);
    expect(eng.openLandedCrate().ok).toBe(true);
    expect(eng.getSnapshot().ausbau.crateOpenedSeq).toBe(1);
  });

  it('abgewiesene Oeffnung bewegt den Zaehler nicht (kein falscher Burst)', () => {
    const eng = platformReadyEngine();
    expect(eng.launchDroneRun('truemerfeld').ok).toBe(true);
    eng.advance(80_000);
    expect(eng.openLandedCrate().ok).toBe(true);
    expect(eng.openLandedCrate().ok).toBe(false);
    expect(eng.getSnapshot().ausbau.crateOpenedSeq).toBe(1);
  });

  it('Selektor selectCrate fuehrt den Zaehler transparent durch', () => {
    const eng = platformReadyEngine();
    expect(eng.launchDroneRun('truemerfeld').ok).toBe(true);
    eng.advance(80_000);
    eng.openLandedCrate();
    const view = selectCrate(eng.getSnapshot());
    expect(view.openedSeq).toBe(1);
    expect(view.cratePending).toBe(false);
  });
});
