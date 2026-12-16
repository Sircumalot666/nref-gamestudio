// Repair R1 / P2 — Regression: Ein legitim gestarteter Drohnenflug darf durch
// den Exit-Flush einer VERALTETEN zweiten Sitzung nicht verdampfen.
//
// Rekonstruktion des Schadensbildes (Lost-Update-Familie): Zwei Engines teilen
// einen Storage. Sitzung B bootet VOR dem Start; Sitzung A startet danach und
// schreibt sofort (away + Ladung abgezogen). Beim Verlassen der Seite rief der
// Host bislang KONDITIONLOS engine.flushSave() (pagehide) — die schlafende,
// unveraenderte Sitzung B ueberschrieb die Platte mit ihrem Vor-Start-Klon.
//
// Neuer Vertrag: der Exit-Kanal ist `flushSaveIfDirty()` — eine sittlich
// unveraenderte Sitzung schreibt NICHTS, eine tatsaechlich veraenderte schon.
// // @req REQ-GJ-49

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

interface DiskAusbau {
  droneCargoCharges: number;
  expedition: { status: string };
}

function seedPlatformReadySave(): string {
  const s = createFreshSaveV2(T0);
  s.lastSeenAt = T0;
  if (s.ausbau) {
  s.ausbau.upgrades.generator = { placed: 3, total: 3, fertig: true };
  s.ausbau.activeUpgradeProject = 'cozyCorner';
  s.ausbau.droneCargoCharges = 3;
  // Bestehender Besatz (wie nach der ersten Session üblich) — sonst würde der
  // Erstbesatz JEDE Sitzung als inhaltlich veraendert kennzeichnen.
  s.iter2.crew.members = [
    { id: 1, name: 'Okafor', phase: 'linger', phaseSince: T0, phaseUntil: T0, lastWanderAtMs: T0, workAnchorId: 'core' },
  ];
  }
  return JSON.stringify(s);
}

function readDiskAusbau(mem: MemStorage): DiskAusbau {
  return (JSON.parse(mem.dump()) as { ausbau: DiskAusbau }).ausbau;
}

describe('P2 — Expeditionsflug ueberlebt fremden Sitzungs-Exit (REQ-GJ-49)', () => {
  it('unveraenderte Zweit-Sitzung überschreibt den laufenden Flug beim Exit NICHT', () => {
    const mem = new MemStorage();
    mem.load(seedPlatformReadySave());

    // Sitzung B bootet FRUEHER (haelt den Vor-Start-Klon im Speicher) ...
    const _sessB = new JamEngine({ storage: mem, now: () => T0 });
    // ... Sitzung A startet den legitimen Flug und schreibt sofort.
    const sessA = new JamEngine({ storage: mem, now: () => T0 + 500 });
    const receipt = sessA.launchDroneRun('truemerfeld');
    expect(receipt.ok).toBe(true);
    expect(readDiskAusbau(mem).expedition.status).toBe('away');
    expect(readDiskAusbau(mem).droneCargoCharges).toBe(2);

    // Sitzung B geht vom Huegel (pagehide-Aequivalent) — OHNE eigene Aenderung.
    _sessB.flushSaveIfDirty();

    // Der Flug muss die Platte ueberlebt haben.
    expect(readDiskAusbau(mem).expedition.status).toBe('away');
    expect(readDiskAusbau(mem).droneCargoCharges).toBe(2);
  });

  it('tatsaechlich veraenderte Zweit-Sitzung persistiert IHREN Stand weiterhin', () => {
    const mem = new MemStorage();
    mem.load(seedPlatformReadySave());
    const sessA = new JamEngine({ storage: mem, now: () => T0 });
    expect(sessA.launchDroneRun('truemerfeld').ok).toBe(true);

    const sessB = new JamEngine({ storage: mem, now: () => T0 + 500 });
    sessB.setAudioMuted(true); // echte Eigenaenderung => dirty
    sessB.flushSaveIfDirty();

    expect(readDiskAusbau(mem).expedition.status).toBe('away');
    expect(
      (JSON.parse(mem.dump()) as { ausbau: { audioMuted: boolean } }).ausbau.audioMuted,
    ).toBe(true);
  });

  it('explizite Aktions-Flushes bleiben autoritativ (Start schreibt sofort)', () => {
    const mem = new MemStorage();
    mem.load(seedPlatformReadySave());
    const eng = new JamEngine({ storage: mem, now: () => T0 });
    expect(eng.launchDroneRun('truemerfeld').ok).toBe(true);
    expect(readDiskAusbau(mem).expedition.status).toBe('away');
  });
});
