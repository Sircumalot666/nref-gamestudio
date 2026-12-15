// Suite A7 (REQ-GJ-26): Kostenanker folgen den echten Aufwandsgrößen
// (Auflage 7), Gutscheine tragen kein Ablaufdatum, Historie bleibt bestehen,
// Dock-Zeremonie gewährt exakt einen Gratis-Gutschein.

import { describe, expect, it } from 'vitest';
import { forge } from '../config/jamParameters.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import { STANDARD_TEMPLATES, tierCost } from '../engine/systems/forgeCoupons.ts';
import { loadInto, makeV2Save, MemStorage, T0 } from './fixtures.ts';

function makeEngine(memory: MemStorage): JamEngine {
  return new JamEngine({ storage: memory, now: () => T0 });
}

describe('forgeCoupons (REQ-GJ-26)', () => {
  it('Tier-Kosten tracken die Aufwandsanker (Auflage 7) exakt', () => {
    expect(tierCost('schlicht')).toBe(forge.tierCostAnchors.schlicht);
    expect(tierCost('glaenzend')).toBe(forge.tierCostAnchors.glaenzend);
    expect(tierCost('golden')).toBe(forge.tierCostAnchors.golden);
    expect(tierCost('schlicht')).toBeLessThan(tierCost('glaenzend'));
    expect(tierCost('glaenzend')).toBeLessThan(tierCost('golden'));

    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.parts = 100;
    }));
    const eng = makeEngine(memory);
    const rc = eng.forgeNewCoupon('schlicht', 'Eigener Text');
    expect(rc.ok).toBe(true);
    expect(rc.cost).toBe(forge.tierCostAnchors.schlicht);
    expect(eng.getSnapshot().parts).toBe(100 - forge.tierCostAnchors.schlicht);
    const coupon = eng.getSnapshot().coupons[0];
    expect(coupon?.tier).toBe('schlicht');
    expect(coupon?.title).toBe('Eigener Text');
    eng.destroy();
  });

  it('Gutscheine tragen kein Ablaufdatum und bleiben historisch erhalten', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.parts = 100;
    }));
    const eng = makeEngine(memory);
    expect(eng.forgeNewCoupon('glaenzend').ok).toBe(true);
    const coupon = eng.getSnapshot().coupons[0];
    expect(coupon).toBeDefined();
    expect('expiresAt' in (coupon as object)).toBe(false);
    expect('validUntilMs' in (coupon as object)).toBe(false);

    eng.flushSave();
    eng.destroy();
    // Beliebige Spaetter laden den Gutschein unverfallt — Struktur kennt kein Ende.
    const eng2 = makeEngine(memory);
    const survived = eng2.getSnapshot().coupons[0];
    expect(survived?.redeemedAtMs).toBeNull();
    expect(eng2.redeemCouponById(survived?.id ?? '').ok).toBe(true);
    const after = eng2.getSnapshot().coupons;
    expect(after).toHaveLength(1); // Historie bleibt
    expect(after[0]?.redeemedAtMs).not.toBeNull();
    expect(eng2.redeemCouponById(survived?.id ?? '').ok).toBe(false);
    eng2.destroy();
  });

  it('drei Standardvorlagen, leerer Titel faellt auf Vorlage zurueck', () => {
    expect(STANDARD_TEMPLATES).toHaveLength(forge.standardTemplates);
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.parts = 100;
    }));
    const eng = makeEngine(memory);
    eng.forgeNewCoupon('schlicht', '   ');
    expect(eng.getSnapshot().coupons[0]?.title).toBe(STANDARD_TEMPLATES[0]);
    eng.destroy();
  });

  it('Dock-Zeremonie gewaehrleistet genau EINEN Gratis-Gutschein', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.parts = 50;
    }));
    const eng = makeEngine(memory);
    eng.drainEvents();
    expect(eng.defineGoal('Turm der Stille', 10)).toBe(true);
    expect(eng.nameStep('Fundament legen', 10)).toBe(true);
    const sid = eng.getSnapshot().quest.steps[0]?.id ?? '';
    expect(sid).not.toBe('');
    const rc = eng.contributeToStep(sid, 10);
    expect(rc.ok).toBe(true);
    const gifts = eng.drainEvents().filter((e) => e.kind === 'couponForged' && e.grantedFree);
    expect(gifts).toHaveLength(1);
    expect(eng.getSnapshot().coupons[0]?.grantedFree).toBe(true);
    expect(eng.getSnapshot().coupons[0]?.tier).toBe('golden');
    eng.destroy();
  });
});
