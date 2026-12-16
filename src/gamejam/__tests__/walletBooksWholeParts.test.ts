// Repair R1 / P3 — Regression: Das Bauteile-Konto (Wallet + Archiv) ist ein
// GANZZAHL-Buch. Beobachtetes Defektbild: „5.2998800000000035 Bauteile" —
// fraktionale Gutstroeme (Offline-Zahlung, Mottentropf, Drohnen-Ladungswert mit
// Spiegelmultiplikator, degressive Tippkurve) wurden ungefiltert gebucht.
//
// Vertrag (Repair R1): Buchhaltung strikt INTEGER; die EINE definierte
// Rundungsstelle ist die Gutschrifts-Settlement der Engine (earnParts,
// Floor-Integration mit Tragguthaben). Die Mindestauszahlung 1 des Leichten
// Tags bleibt unangetastet (computeCompletionYield, REQ-GJ-47). Das ARCHIV
// (lifetimeParts) ist Save-Ebene — daher wird es hier ueber die Platte geprueft.
// // @req REQ-GJ-29, REQ-GJ-47

import { describe, expect, it } from 'vitest';
import { ANCHOR_CORE } from '../config/jamParameters.ts';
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

function bootWith(mutate?: (s: ReturnType<typeof createFreshSaveV2>) => void): {
  eng: JamEngine;
  mem: MemStorage;
} {
  const mem = new MemStorage();
  const s = createFreshSaveV2(T0);
  s.lastSeenAt = T0;
  if (mutate) mutate(s);
  mem.load(JSON.stringify(s));
  return { eng: new JamEngine({ storage: mem, now: () => T0 }), mem };
}

function starFields() {
  return [{ id: 's1', taskId: '', label: 'Erste Wache', azDeg: 10, alt01: 0.5, litAt: T0, hueShift: 0 }];
}

function diskAccounts(mem: MemStorage): { parts: number; lifetimeParts: number } {
  const raw = JSON.parse(mem.dump()) as { parts: number; lifetimeParts: number };
  return { parts: raw.parts, lifetimeParts: raw.lifetimeParts };
}

describe('P3 — Bauteile-Konto bleibt ganzzahlig (Wallet + Archiv)', () => {
  it('Mottentropf (60 s ohne Drohnen) bucht keine Bruchteile', () => {
    const { eng, mem } = bootWith((s) => {
      s.stars = starFields();
    });
    eng.advance(60_000);
    const snap = eng.getSnapshot();
    expect(Number.isInteger(snap.parts)).toBe(true);
    expect(snap.parts).toBe(0); // Gate: Mottentropf zahlt nicht (REQ-GJ-54)
    eng.flushSave();
    const disk = diskAccounts(mem);
    expect(Number.isInteger(disk.parts)).toBe(true);
    expect(Number.isInteger(disk.lifetimeParts)).toBe(true);
  });

  it('Drohnen-Ladungswert mit Spiegel (x1.25) landet ganzzahlig im Konto', () => {
    const { eng, mem } = bootWith((s) => {
      s.upgrades = { eggs: 1, tether: 0, mirror: 1 };
      s.stars = starFields();
    });
    const before = eng.getSnapshot().parts;
    eng.advance(30_000);
    const snap = eng.getSnapshot();
    expect(Number.isInteger(snap.parts)).toBe(true);
    expect(snap.parts).toBe(before); // Gate: Drohnen-Ladung zahlt nicht (REQ-GJ-54)
    eng.flushSave();
    const disk = diskAccounts(mem);
    expect(Number.isInteger(disk.parts)).toBe(true);
    expect(Number.isInteger(disk.lifetimeParts)).toBe(true);
  });

  it('Offline-Zahlung mit unrunden Gap (16,78 min) bucht ganzzahlig', () => {
    const { eng, mem } = bootWith((s) => {
      s.stars = starFields();
      s.lastSeenAt = T0 - 1_007_000; // 16,78 min — 0.6 * 1007 = 604.2 (oberhalb Min-Gap)
    });
    const snap = eng.getSnapshot();
    expect(snap.welcome).not.toBeNull();
    expect(Number.isInteger(snap.parts)).toBe(true);
    eng.flushSave();
    const disk = diskAccounts(mem);
    expect(Number.isInteger(disk.parts)).toBe(true);
    expect(Number.isInteger(disk.lifetimeParts)).toBe(true);
  });

  it('Tipp-Kurve (degressiv, Boden 0.5) bucht ganzzahlig', () => {
    const { eng, mem } = bootWith();
    for (let i = 0; i < 12; i++) eng.tapAt(ANCHOR_CORE.x, ANCHOR_CORE.y);
    const snap = eng.getSnapshot();
    expect(Number.isInteger(snap.parts)).toBe(true);
    expect(snap.parts).toBeGreaterThan(0);
    eng.flushSave();
    const disk = diskAccounts(mem);
    expect(Number.isInteger(disk.parts)).toBe(true);
    expect(Number.isInteger(disk.lifetimeParts)).toBe(true);
  });

  it('Mindestauszahlung 1 beim Leichten Tag bleibt erhalten (nicht verschwaecht)', () => {
    const { eng, mem } = bootWith();
    eng.setWerkstattEasyDay(true);
    const id = eng.addTask('Kalibriere Lupe');
    expect(id).not.toBeNull();
    expect(eng.setActiveTask(id as string)).toBe(true);
    const before = eng.getSnapshot().parts;
    const receipt = eng.completeActiveTask();
    expect(receipt.ok).toBe(true);
    const snap = eng.getSnapshot();
    expect(snap.parts).toBeGreaterThanOrEqual(before + 1);
    expect(Number.isInteger(snap.parts)).toBe(true);
    eng.flushSave();
    expect(Number.isInteger(diskAccounts(mem).lifetimeParts)).toBe(true);
  });
});
