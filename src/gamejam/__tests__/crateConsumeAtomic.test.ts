// Repair R1 / P4 — Regression: Kistenverbrauch ist EIN Commit. Der Geist
// entstand, weil die UI anhand eines moeglicherweise veralteten Snapshot-Flags
// (`ausbau.cratePending`) zweigte, waehrend die Engine anders entschied —
// wahrgenommenes Verbrauchtsein ohne Verbuchung (oder umgekehrt).
//
// Neuer Vertrag: DIE Engine entscheidet autoritativ in EINEM Aufruf
// (`openPlatformInteraction`): Kiste oeffnen + Pending-Clear + Idle-Rueckkehr
// ODER gefahrlose Weiterleitung zum Chooser. // @req REQ-GJ-50

import { describe, expect, it } from 'vitest';
import { JamEngine } from '../engine/JamEngine.ts';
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

describe('P4 — Kistenverbrauch atomar, kein cratePending-Geist (REQ-GJ-50)', () => {
  it('offene Kiste: EIN Aufruf oeffnet, raumt Pending und kehrt zu idle zurueck', () => {
    const eng = platformReadyEngine();
    expect(eng.launchDroneRun('truemerfeld').ok).toBe(true);
    eng.advance(80_000); // ETA 75 s ueberschritten
    expect(eng.getSnapshot().ausbau.cratePending).toBe(true);

    const verdict = eng.openPlatformInteraction();
    expect(verdict.kind).toBe('crate');
    if (verdict.kind !== 'crate') return;
    expect(verdict.result).toBeDefined();

    const snap = eng.getSnapshot().ausbau;
    expect(snap.cratePending).toBe(false);
    expect(snap.expedition.status).toBe('idle');
  });

  it('KEIN Phantom: nach Verbrauch routet der naechste Plattform-Kontakt zum Chooser', () => {
    const eng = platformReadyEngine();
    expect(eng.launchDroneRun('truemerfeld').ok).toBe(true);
    eng.advance(80_000);
    expect(eng.openPlatformInteraction().kind).toBe('crate');

    // Auch wenn ein Aufrufer noch an das alte Kisten-Bild glaubt: die Engine
    // liefert NUR noch den Chooser — der Geist ist strukturell tot.
    const second = eng.openPlatformInteraction();
    expect(second.kind).toBe('chooser');
    expect(eng.getSnapshot().ausbau.cratePending).toBe(false);
  });

  it('doppelter openLandedCrate bleibt sauber abgewiesen (Zustand stabil)', () => {
    const eng = platformReadyEngine();
    expect(eng.launchDroneRun('truemerfeld').ok).toBe(true);
    eng.advance(80_000);
    expect(eng.openLandedCrate().ok).toBe(true);
    const retry = eng.openLandedCrate();
    expect(retry.ok).toBe(false);
    expect(eng.getSnapshot().ausbau.cratePending).toBe(false);
    expect(eng.getSnapshot().ausbau.expedition.status).toBe('idle');
  });
});
