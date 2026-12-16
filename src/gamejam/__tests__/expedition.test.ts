// Suite A6 (REQ-GJ-25): Chance vor Start fix, flug- und galeriestabil; kein
// Benachrichtigungspfad; Fund wartet unbegrenzt; Same reproduziert den Flug.

import { describe, expect, it } from 'vitest';
import { expedition, yieldHierarchy } from '../config/jamParameters.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import { mulberry32 } from '../engine/rng.ts';
import {
  backfillRelicIdentity,
  mintRelicIdentity,
} from '../engine/systems/expedition.ts';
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

  it('Identity-Twin: gleicher Seed muenzt identische Relikt-Tripel (REQ-GJ-32)', () => {
    // Unit-Ebene: derselbe Seed + gleiche Ziehungsposition => identisches Triple.
    const a = mintRelicIdentity(7, 2, mulberry32(4242));
    const b = mintRelicIdentity(7, 2, mulberry32(4242));
    expect(a).toEqual(b);
    expect(a.name.length).toBeGreaterThan(0);
    expect(a.originLine.startsWith('aus ') || a.originLine.startsWith('von ')).toBe(true);
    expect(a.glowTier).toBe(2);

    // Integrations-Ebene: zwei Engines mit gleichem Seed treffen dieselbe Wahl.
    const boot = (): { eng: JamEngine; memory: MemStorage } => {
      const memory = new MemStorage();
      loadInto(memory, makeV2Save((s) => {
        s.parts = 200;
        s.iter2.rng.seed = 2024;
      }));
      const eng = new JamEngine({ storage: memory, now: () => T0 });
      eng.drainEvents();
      return { eng, memory };
    };
    const x = boot();
    const y = boot();
    x.eng.launchExpedition();
    y.eng.launchExpedition();
    const fx = x.eng.getSnapshot().expedition.active;
    const fy = y.eng.getSnapshot().expedition.active;
    expect(fx?.relic ?? null).toEqual(fy?.relic ?? null);
    x.eng.destroy();
    y.eng.destroy();
  });

  it('Legacy-Backfill ist deterministisch und rangtreu (REQ-GJ-32)', () => {
    const first = backfillRelicIdentity('gal-3', 2);
    const second = backfillRelicIdentity('gal-3', 2);
    expect(first).toEqual(second);
    expect(first?.glowTier).toBe(2);
    expect(backfillRelicIdentity('egal-welche-id', null)).toBeNull();
    // Andere Quelle darf anders wuerfeln, bleibt aber selbst-stabil.
    const third = backfillRelicIdentity('gal-9', 1);
    expect(third).toEqual(backfillRelicIdentity('gal-9', 1));
    expect(third?.glowTier).toBe(1);
  });

  it('Oekonomie-Felder sind eingefroren (0.35 / [8,20,60] / 0.25)', () => {
    expect(expedition.relicChanceBase).toBe(0.35);
    expect(expedition.relicValues).toEqual([8, 20, 60]);
    expect(yieldHierarchy.idlePlusExpeditionMaxOfFocus).toBe(0.25);
    expect(yieldHierarchy.windowMs).toBe(90000);
  });

  // @req REQ-GJ-25 — Regressionsanker fuer den QA-Befund (3x reproduziert):
  // Direkt nach dem Start muss der aktive Flug SOFORT auf Platte liegen
  // (kein Debounce-Fenster, in dem ein Leser einen Vor-Start-Stand erntet),
  // den Flush+Reload als AKTIVER Flug ueberleben und spaeter reguliaer als
  // Galerie-Eintrag ankommen.
  it('aktiver Flug ueberlebt Sofort-Flush und Reload als aktiv — kommt als Galerie-Eintrag heim', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.parts = 200;
      s.iter2.rng.seed = 424242;
    }));
    const eng = new JamEngine({ storage: memory, now: () => T0 });
    eng.drainEvents();

    const rc = eng.launchExpedition();
    expect(rc.ok).toBe(true);
    const flown = eng.getSnapshot().expedition.active;
    expect(flown).not.toBeNull();

    // QA-Nachbau: Plattenablesung SOFORT nach dem Start-Klick, ohne Flush-Hilfe.
    const rawJustAfter = memory.dump();
    expect(rawJustAfter).not.toBe('');
    const persisted = JSON.parse(rawJustAfter) as { iter2?: { expeditions?: { active?: unknown } } };
    expect(persisted.iter2?.expeditions?.active ?? null).not.toBeNull();

    eng.flushSave();
    eng.destroy();

    // Reload: derselbe Flug ist weiterhin UNTERWEGS, identitaetsgleich.
    const eng2 = new JamEngine({ storage: memory, now: () => T0 });
    eng2.drainEvents();
    const revived = eng2.getSnapshot().expedition.active;
    expect(revived).not.toBeNull();
    expect(revived?.id).toBe(flown?.id);
    expect(revived?.chanceAtLaunch).toBe(flown?.chanceAtLaunch);
    expect(revived?.outcome).toBe(flown?.outcome);
    expect(revived?.plannedReturnMs).toBe(flown?.plannedReturnMs);

    // Rueckkehr: regelgerechte Landung in die Galerie, gleichrangig verzeichnet.
    const waitMs = (revived?.plannedReturnMs ?? T0) - T0 + 5000;
    eng2.advance(waitMs);
    const gallery = eng2.getSnapshot().expedition.gallery;
    expect(gallery).toHaveLength(1);
    expect(gallery[0]?.flightId).toBe(flown?.id);
    expect(gallery[0]?.outcome).toBe(flown?.outcome);
    expect(gallery[0]?.claimed).toBe(false);
    expect(eng2.getSnapshot().expedition.active).toBeNull();
    eng2.destroy();
  });
});
