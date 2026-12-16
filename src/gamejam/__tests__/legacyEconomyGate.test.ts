// REQ-GJ-54 — Gate-Regression: geparkte Legacy-Wirtschaft zahlt NULL Bauteile.
// Beobachtetes Defektbild: trotz legacyStation.enabled=false flossen autonome
// Zufluesse (Offline-Zahlung, Mottentropf, Drohnen-Ladungswert) wirtschaftlich
// weiter — Fortschritt ohne echte Aufgaben (GAME_VISION §6). Diese Suite pinnt
// den Stillstand fest UND beweist per Gate-AUF-Lauf, dass die Rohre selbst
// intakt blieben (nichts gekappt, nur ventiliert).
//
// Praezisionsvertrag: die NEUE Werkstatt-Oekonomie (Completion-Yield nach
// REQ-GJ-47, Kistenboni nach REQ-GJ-50) geht NICHT durch earnPassiveParts und
// muss unter geschlossenem Gate unverändert zahlen.

import { afterEach, describe, expect, it } from 'vitest';
import { legacyStation } from '../config/jamParameters.ts';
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
}

const T0 = 1_700_000_000_000;
const SAVE_KEY = 'gamejam.nachtwache.v1';

/** Test-Manipulator: legacyStation ist absichtlich ein beschreibbares Objekt. */
const gate = legacyStation as unknown as { enabled: boolean };
const gateInitially = gate.enabled;

afterEach(() => {
  gate.enabled = gateInitially;
});

/**
 * Frischer Speicherstand MIT Lehrstern (aktiviert den Mottentropf-Pfad) und
 * OHNE Drohnen (eggs=0) — exakt das Idyll, in dem die Alt-Wirtschaft friss.
 */
function bootedEngine(): JamEngine {
  const mem = new MemStorage();
  const s = createFreshSaveV2(T0);
  s.lastSeenAt = T0; // kein Offline-Gap — Boot-Zahlung darf hier mischen
  s.stars = [
    { id: 's1', taskId: '', label: 'Lehrstern', azDeg: 10, alt01: 0.5, litAt: T0, hueShift: 0 },
  ];
  mem.setItem(SAVE_KEY, JSON.stringify(s));
  return new JamEngine({ storage: mem, now: () => T0 });
}

describe('REQ-GJ-54 — Legacy-Wirtschaft steht still bei geschlossenem Gate', () => {
  it('Gate ZU (Default): 2 min Idle-Ticks zahlen 0 Bauteile und 0 Ladungen', () => {
    expect(gate.enabled).toBe(false); // Parameter-Default unveraendert
    const eng = bootedEngine();
    const before = eng.getSnapshot();
    eng.advance(120_000);
    const after = eng.getSnapshot();
    expect(after.parts).toBe(before.parts);
    expect(after.parts).toBe(0); // absolut: null Fortschritt ohne Aufgabe
    expect(after.ausbau.cargoCharges).toBe(before.ausbau.cargoCharges);
    eng.destroy();
  });

  it('Gate ZU: Werkstatt-Completion-Yield zahlt unverändert (Praezision)', () => {
    const eng = bootedEngine();
    const before = eng.getSnapshot();
    const id = eng.addTask('Lupe kalibrieren');
    expect(id).not.toBeNull();
    expect(eng.setActiveTask(id as string)).toBe(true);
    const rc = eng.completeActiveTask();
    expect(rc.ok).toBe(true);
    const after = eng.getSnapshot();
    expect(after.parts).toBeGreaterThanOrEqual(before.parts + 1);
    expect(after.ausbau.cargoCharges).toBeGreaterThan(before.ausbau.cargoCharges);
    eng.destroy();
  });

  it('Gate AUF: autonome Alt-Rohre leben wieder (Passthru bewiesen)', () => {
    gate.enabled = true;
    const eng = bootedEngine();
    const before = eng.getSnapshot();
    eng.advance(60_000);
    expect(eng.getSnapshot().parts).toBeGreaterThan(before.parts);
    eng.destroy();
  });
});
