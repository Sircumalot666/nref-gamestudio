// Suite A6 (REQ-GJ-25): Chance vor Start fix, flug- und galeriestabil; kein
// Benachrichtigungspfad; Fund wartet unbegrenzt; Same reproduziert den Flug.

import { describe, expect, it } from 'vitest';
import { expedition } from '../config/jamParameters.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import { loadInto, makeV2Save, MemStorage, T0 } from './fixtures.ts';

function makeEngine(memory: MemStorage): JamEngine {
  return new JamEngine({ storage: memory, now: () => T0 });
}

describe('expedition (REQ-GJ-25)', () => {
  it('Chance ist waehrend des Flugs UND in der Galerie unveränderlich', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.parts = 200;
      s.iter2.rng.seed = 12345;
    }));
    const eng = makeEngine(memory);
    eng.drainEvents(); // Boot-Rauschen (Crew-Ankunft) abgreifen

    const rc = eng.launchExpedition();
    expect(rc.ok).toBe(true);
    const chance = expedition.relicChanceBase;
    const active = eng.getSnapshot().expedition.active;
    expect(active).not.toBeNull();
    expect(active?.chanceAtLaunch).toBe(chance);

    // Waehrend des Flugs: Chance wie eingefroren, Outcome ebenfalls.
    eng.advance(60000);
    eng.advance(60000);
    const midFlight = eng.getSnapshot().expedition.active;
    expect(midFlight?.chanceAtLaunch).toBe(chance);
    expect(midFlight?.outcome).toBe(active?.outcome);

    // Bis zur Rueckkehr und darueber hinaus: Galerie fuehrt dieselbe Chance.
    eng.advance(50 * 60 * 1000);
    const gallery = eng.getSnapshot().expedition.gallery;
    expect(gallery).toHaveLength(1);
    expect(gallery[0]?.chanceAtLaunch).toBe(chance);
    expect(gallery[0]?.outcome).toBe(active?.outcome);
    eng.destroy();
  });

  it('kein Benachrichtigungs-Ereignis im gesamten Expeditions-Pfad', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.parts = 200;
      s.iter2.rng.seed = 777;
    }));
    const eng = makeEngine(memory);
    eng.drainEvents();

    expect(eng.launchExpedition().ok).toBe(true);
    expect(eng.getSnapshot().notice).toBeNull();
    eng.advance(50 * 60 * 1000);
    expect(eng.getSnapshot().notice).toBeNull();
    const entry = eng.getSnapshot().expedition.gallery[0];
    expect(entry).toBeDefined();
    const claim = eng.claimExpeditionReward(entry?.id ?? '');
    expect(claim.ok).toBe(true);
    expect(eng.getSnapshot().notice).toBeNull();

    const forbidden = eng.drainEvents().filter((e) => /popup|notif/i.test(e.kind));
    expect(forbidden).toEqual([]);
    eng.destroy();
  });

  it('Fund wartet unbegrenzt — auch über Reload hinweg', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.parts = 200;
      s.iter2.rng.seed = 777;
    }));
    const eng = makeEngine(memory);
    eng.drainEvents();
    eng.launchExpedition();
    eng.advance(50 * 60 * 1000);
    const entryId = eng.getSnapshot().expedition.gallery[0]?.id ?? '';

    // Eine Stunde reines Warten: Anspruch bleibt unangetastet bestehen.
    eng.advance(60 * 60 * 1000);
    eng.flushSave();
    eng.destroy();

    const eng2 = makeEngine(memory);
    const still = eng2.getSnapshot().expedition.gallery[0];
    expect(still?.id).toBe(entryId);
    expect(still?.claimed).toBe(false);
    const claim = eng2.claimExpeditionReward(entryId);
    expect(claim.ok).toBe(true);
    expect(claim.amount ?? 0).toBeGreaterThanOrEqual(0);
    expect(eng2.claimExpeditionReward(entryId).ok).toBe(false);
    eng2.destroy();
  });

  it('gleicher Same würfelt denselben Flug (Journal-Determinismus)', () => {
    const boot = (): { eng: JamEngine; memory: MemStorage } => {
      const memory = new MemStorage();
      loadInto(memory, makeV2Save((s) => {
        s.parts = 200;
        s.iter2.rng.seed = 2024;
      }));
      const eng = makeEngine(memory);
      eng.drainEvents();
      return { eng, memory };
    };
    const a = boot();
    const b = boot();
    a.eng.launchExpedition();
    b.eng.launchExpedition();
    const fa = a.eng.getSnapshot().expedition.active;
    const fb = b.eng.getSnapshot().expedition.active;
    expect(fa?.baseDurationMs).toBe(fb?.baseDurationMs);
    expect(fa?.plannedReturnMs).toBe(fb?.plannedReturnMs);
    expect(fa?.outcome).toBe(fb?.outcome);
    expect(a.eng.rngRecentDraws).toEqual(b.eng.rngRecentDraws);
    a.eng.destroy();
    b.eng.destroy();
  });
});
