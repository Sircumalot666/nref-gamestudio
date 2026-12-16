// Integrations-Tests der JamEngine: Onboarding, Funken-Audit, Erhaltung,
// Erschoepfung, Fokus-Restore und Offline-Zahlung.

import { beforeEach, describe, expect, it } from 'vitest';
import { ANCHOR_CORE } from '../config/jamParameters.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import {
  selectChunks,
  selectCoupons,
  selectCrew,
  selectExpedition,
  selectLightDayActive,
  selectModules,
  selectQuest,
  selectSessionIntensityLevel,
} from '../state/useJamSnapshot.ts';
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

function makeEngine(clock: { t: number }, storage?: MemStorage): JamEngine {
  return new JamEngine({ storage: storage ?? new MemStorage(), now: () => clock.t });
}

describe('JamEngine — Integration', () => {
  let clock: { t: number };
  let storage: MemStorage;

  beforeEach(() => {
    clock = { t: 1_700_000_000_000 };
    storage = new MemStorage();
  });

  it('Onboarding: erster Kern-Tap gruendet den Lehrstern und schreitet fort', () => {
    const eng = makeEngine(clock);
    expect(eng.getSnapshot().beat).toBe(1);
    expect(eng.tapAt(ANCHOR_CORE.x, ANCHOR_CORE.y)).toBe(true);
    expect(eng.getSnapshot().starsLit).toBe(1);
    expect(eng.getSnapshot().beat).toBe(2);
    eng.advance(1500);
    expect(eng.getSnapshot().beat).toBe(3);
    eng.destroy();
  });

  it('Funken-Audit: 25 Abschluesse erzeugen exakt 35 Funken (5 Meilensteine)', () => {
    const eng = makeEngine(clock);
    eng.tapAt(ANCHOR_CORE.x, ANCHOR_CORE.y);
    for (let i = 0; i < 25; i++) {
      const id = eng.addTask(`Aufgabe ${i}`);
      expect(id).not.toBeNull();
      const rc = eng.completeTask(id as string);
      expect(rc.ok).toBe(true);
    }
    const snap = eng.getSnapshot();
    expect(snap.sparks).toBe(35);
    expect(snap.starsLit).toBe(26); // 25 + Lehrstern
    expect(snap.tasksDoneCount).toBe(25);
    eng.destroy();
  });

  it('Durchsatz: Motten vor, Drohnen nach dem Kauf — messbarer Sprung', () => {
    const eng = makeEngine(clock);
    eng.tapAt(ANCHOR_CORE.x, ANCHOR_CORE.y); // Gratis-Impuls + 3 Photonen
    // 9 weitere verteilte Taps (Fenster via Sim-Time abgelaufen) -> 27 Photonen.
    for (let i = 0; i < 9; i++) {
      eng.advance(12500);
      eng.tapAt(ANCHOR_CORE.x, ANCHOR_CORE.y);
    }
    // 30 Taps + Mottenregen 0.5 x 112.5 s = 86.25.
    expect(eng.getSnapshot().photons).toBeCloseTo(86.25, 1);
    const buy = eng.buy('eggs');
    expect(buy.ok).toBe(true);
    expect(eng.getSnapshot().drones).toBe(1);

    eng.advance(120000);
    const snap = eng.getSnapshot();
    const producedUpper = (112.5 + 120) * 1.0; // Lehrstern, Stufe 0
    // Unterer Pol: der Drohnenkauf hat den Abfluss messbar verbessert.
    expect(snap.photons).toBeGreaterThan(30 - 25 + 50);
    // Oberer Pol: Flow kann Produktion nie uebertreffen (plus Transit-Puffer).
    expect(snap.photons).toBeLessThan(30 - 25 + producedUpper + 1);
    expect(eng.queueTotal).toBeLessThan(producedUpper);
    eng.destroy();
  });

  it('Brutstaette ist bei 6 Drohnen ehrlich erschöpft', () => {
    storage.load(
      JSON.stringify({
        v: 1,
        createdAt: clock.t,
        lastSeenAt: clock.t,
        photons: 10000,
        sparks: 0,
        lifetimePhotons: 10000,
        tasksDoneCount: 0,
        tasks: [],
        stars: [],
        upgrades: { eggs: 0, tether: 0, mirror: 0 },
        ignitionStage: 0,
        focus: null,
        onboardingBeat: 6,
        settings: {},
        reserved: { otherGuardiansOnline: 0 },
      }),
    );
    const eng = makeEngine(clock, storage);
    for (let i = 0; i < 6; i++) {
      expect(eng.buy('eggs').ok).toBe(true);
    }
    expect(eng.getSnapshot().drones).toBe(6);
    const seventh = eng.buy('eggs');
    expect(seventh.ok).toBe(false);
    expect(seventh.reason).toContain('6');
    eng.destroy();
  });

  it('Fokus ueberlebt Reload (AC-Q5)', () => {
    const eng1 = makeEngine(clock, storage);
    const id = eng1.addTask('Kapitel schreiben');
    eng1.startFocus(id as string);
    eng1.flushSave();
    eng1.destroy();

    clock.t += 5000;
    const eng2 = makeEngine(clock, storage);
    const snap = eng2.getSnapshot();
    expect(snap.focus).not.toBeNull();
    expect(snap.focus?.label).toBe('Kapitel schreiben');
    expect(snap.focus?.fill01).toBeGreaterThan(0);
    eng2.destroy();
  });

  it('Offline-Zahlung bei 2 h Abwesenheit: 4320 Photonen, neutral formuliert', () => {
    const eng1 = makeEngine(clock, storage);
    eng1.tapAt(ANCHOR_CORE.x, ANCHOR_CORE.y);
    eng1.flushSave();
    eng1.destroy();

    const raw = JSON.parse(storage.dump()) as { lastSeenAt: number };
    raw.lastSeenAt = clock.t - 7_200_000;
    storage.load(JSON.stringify(raw));

    const eng2 = makeEngine(clock, storage);
    const snap = eng2.getSnapshot();
    expect(snap.welcome).not.toBeNull();
    expect(snap.welcome?.gapMin).toBe(120);
    expect(snap.welcome?.amount).toBeCloseTo(1.0 * 0.6 * 7200, 0);
    eng2.destroy();
  });

  it('Abgeschlossene Aufgaben sind immutabel (AC-Q6)', () => {
    const eng = makeEngine(clock, storage);
    const id = eng.addTask('Fix schreiben') as string;
    eng.completeTask(id);
    eng.deleteTask(id);
    expect(eng.getSnapshot().tasksOpen.length).toBe(0);
    expect(eng.getSnapshot().starsLit).toBe(1);
    eng.destroy();
  });

  it('Iteration 2: gleiche Skripte erzeugen identische Ereignisfolgen (Determinismus)', () => {
    const runScripted = (): { kinds: string[]; parts: number; orderId: string | null } => {
      const mem = new MemStorage();
      const eng = makeEngine(clock, mem);
      eng.drainEvents(); // Boot-Rauschen abgreifen
      eng.tapAt(ANCHOR_CORE.x, ANCHOR_CORE.y);
      const id = eng.addTask('Bauplan ordnen') as string;
      eng.completeTask(id);
      eng.advance(1000);
      const snap = eng.getSnapshot();
      const kinds = eng.drainEvents().map((e) => e.kind);
      const out = { kinds, parts: snap.parts, orderId: snap.currentOrder?.id ?? null };
      eng.destroy();
      return out;
    };
    const a = runScripted();
    const b = runScripted();
    expect(a.kinds).toEqual(b.kinds);
    expect(a.parts).toBe(b.parts);
    expect(a.orderId).toBe(b.orderId);
    expect(a.parts).toBeGreaterThan(0); // Spiegelkonto lebt mit
  });

  it('Iteration 2: Snapshot-traegt alle semantischen Sichten fuer Paket B/C', () => {
    const eng = makeEngine(clock, storage);
    const snap = eng.getSnapshot();
    expect(Array.isArray(selectChunks(snap))).toBe(true);
    expect(selectQuest(snap).steps).toEqual([]);
    expect(selectModules(snap).prices.werkstatt).toBeGreaterThan(0);
    expect(Array.isArray(selectCrew(snap))).toBe(true);
    expect(selectExpedition(snap).gallery).toEqual([]);
    expect(selectCoupons(snap)).toEqual([]);
    expect(selectLightDayActive(snap)).toBe(false);
    expect(selectSessionIntensityLevel(snap)).toBe(0);
    expect(typeof snap.parts).toBe('number');
    eng.destroy();
  });

  it('REQ-GJ-30: Receipt-Splits ueber 12 Abschluesse — Bonus am 5er-Rhythmus', () => {
    const eng = makeEngine(clock, storage);
    let bonusSum = 0;
    let baseSum = 0;
    for (let i = 1; i <= 12; i++) {
      const id = eng.addTask(`Split ${i}`) as string;
      const rc = eng.completeTask(id);
      expect(rc.ok).toBe(true);
      expect(rc.totalEarned).toBe(rc.baseEarned + rc.milestoneBonus);
      baseSum += rc.baseEarned;
      bonusSum += rc.milestoneBonus;
      if (i % 5 === 0) {
        expect(rc.milestoneBonus).toBe(2);
        expect(rc.totalEarned).toBe(3);
      } else {
        expect(rc.milestoneBonus).toBe(0);
        expect(rc.totalEarned).toBe(1);
      }
    }
    expect(baseSum).toBe(12);
    expect(bonusSum).toBe(4); // Meilensteine bei 5 und 10
    expect(eng.getSnapshot().sparks).toBe(16);
    eng.destroy();
  });

  it('REQ-GJ-30: Blitz rechnet in derselben Receipt-FORM ab (Paritaet)', () => {
    const eng = makeEngine(clock, storage);
    const blitzRc = eng.completeCurrentBlitz();
    expect(blitzRc.ok).toBe(true);
    expect(blitzRc.milestoneBonus).toBe(0);
    expect(blitzRc.totalEarned).toBe(blitzRc.baseEarned);
    expect(blitzRc.totalEarned).toBeGreaterThan(0);

    const id = eng.addTask('Form-Vergleich') as string;
    const taskRc = eng.completeTask(id);
    expect(Object.keys(taskRc).sort()).toEqual(Object.keys(blitzRc).sort());

    // Verstrichenes Fenster: folgenlos (NREF), trotzdem wohlgeformte FORM.
    eng.advance(10 * 60 * 1000);
    const stale = eng.completeCurrentBlitz();
    expect(stale.ok).toBe(false);
    expect(stale.totalEarned).toBe(0);
    expect(stale.reason).toBeTruthy();
    eng.destroy();
  });

  it('REQ-GJ-31: assignWorkAnchor persistiert ueber Reload', () => {
    const eng1 = makeEngine(clock, storage);
    const memberId = eng1.getSnapshot().crew[0]?.id;
    expect(typeof memberId).toBe('number');
    expect(eng1.assignWorkAnchor(memberId as number, 'labor-bank')).toBe(true);
    eng1.flushSave();
    eng1.destroy();

    const eng2 = makeEngine(clock, storage);
    const kept = eng2.getSnapshot().crew.find((m) => m.id === memberId);
    expect(kept?.workAnchorId).toBe('labor-bank');
    // Idempotenz: erneutes Setzen desselben Ankers bleibt stiller Erfolg.
    expect(eng2.assignWorkAnchor(memberId as number, 'labor-bank')).toBe(true);
    expect(kept?.workAnchorId).toBe('labor-bank');
    eng2.destroy();
  });

  it('REQ-GJ-31: assignWorkAnchor weist Unbekanntes ab (Anker wie Mitglied)', () => {
    const eng = makeEngine(clock, storage);
    const memberId = eng.getSnapshot().crew[0]?.id as number;
    const before = eng.getSnapshot().crew[0]?.workAnchorId;

    expect(eng.assignWorkAnchor(memberId, 'mars-kantine')).toBe(false);
    expect(eng.assignWorkAnchor(-1, 'labor-bank')).toBe(false);
    expect(eng.getSnapshot().crew[0]?.workAnchorId).toBe(before);
    eng.destroy();
  });
});
