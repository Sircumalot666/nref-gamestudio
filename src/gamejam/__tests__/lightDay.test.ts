// Suite A8 (REQ-GJ-27): Der Leichte Tag halbiert SOFORT nur offene Kosten und
// Dauern der Whitelist; verdiente Assets bleiben unberuehrt; Abschaltung
// stellt die erfassten Originale still und exakt wieder her.

import { describe, expect, it } from 'vitest';
import { expedition, lightDay } from '../config/jamParameters.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import { loadInto, makeV2Save, MemStorage, T0 } from './fixtures.ts';

function makeEngine(memory: MemStorage): JamEngine {
  return new JamEngine({ storage: memory, now: () => T0 });
}

interface Prepared {
  eng: JamEngine;
  memory: MemStorage;
  price0: number;
  ticks0: number;
  flightRemain0: number;
  orderRemain0: number;
}

/** Bringt alle drei Whitelist-Scopes in einen offenen Zustand. */
function prepare(parts = 500): Prepared {
  const memory = new MemStorage();
  loadInto(memory, makeV2Save((s) => {
    s.parts = parts;
    s.iter2.rng.seed = 99;
  }));
  const eng = makeEngine(memory);
  eng.drainEvents();
  const snap0 = eng.getSnapshot();
  const price0 = snap0.modulePrices.werkstatt;
  expect(eng.purchaseModule('werkstatt').ok).toBe(true);
  expect(eng.launchExpedition().ok).toBe(true);
  const snap1 = eng.getSnapshot();
  const modRec = snap1.modulesInstalled.find((m) => m.moduleId === 'werkstatt');
  const flight = snap1.expedition.active;
  const order = snap1.currentOrder;
  expect(modRec?.state).toBe('building');
  expect(flight).not.toBeNull();
  expect(order).not.toBeNull();
  eng.drainEvents(); // Vorbereitungsradau abgreifen — Toggle-Paar soll allein stehen
  return {
    eng,
    memory,
    price0,
    ticks0: modRec?.buildRemainingTicks ?? 0,
    flightRemain0: (flight?.plannedReturnMs ?? 0) - T0,
    orderRemain0: Math.ceil(((order?.expiresAtMs ?? 0) - T0) / 1000),
  };
}

describe('lightDay (REQ-GJ-27)', () => {
  it('halbiert offene Kosten/Dauern — und zwar nur die Whitelist-Posten', () => {
    const p = prepare();
    const eng = p.eng;
    eng.setLightDay(true);
    const snap = eng.getSnapshot();
    expect(snap.lightDayActive).toBe(true);
    expect(snap.modulePrices.werkstatt).toBe(Math.ceil(p.price0 * lightDay.halfFactor));

    const modRec = snap.modulesInstalled.find((m) => m.moduleId === 'werkstatt');
    expect(modRec?.buildRemainingTicks).toBe(Math.max(1, Math.round(p.ticks0 * lightDay.halfFactor)));

    const flight = snap.expedition.active;
    const flightRemain = (flight?.plannedReturnMs ?? 0) - T0;
    expect(flightRemain).toBe(Math.ceil(p.flightRemain0 * lightDay.halfFactor));
    expect(snap.expedition.effectiveLaunchCost).toBe(
      Math.ceil(expedition.launchCostParts * lightDay.halfFactor),
    );

    const order = snap.currentOrder;
    const orderRemain = Math.ceil(((order?.expiresAtMs ?? 0) - T0) / 1000);
    expect(orderRemain).toBe(Math.max(1, Math.round(p.orderRemain0 * lightDay.halfFactor)));
    eng.destroy();
  });

  it('verdiente Assets bleiben unberuehrt', () => {
    const p = prepare(500);
    const eng = p.eng;
    // Zunaechst etwas VERDIENEN: echten Gedanken Born geben, Brocken bergen,
    // Gutschein schmieden.
    const taskId = eng.addTask('Orbitputz') ?? '';
    expect(eng.completeTask(taskId).ok).toBe(true);
    const chunkId = eng.getSnapshot().chunks[0]?.id;
    expect(chunkId).toBeTruthy();
    const partsBeforeCollect = eng.getSnapshot().parts;
    expect(eng.collectDebrisChunk(chunkId ?? '').ok).toBe(true);
    expect(eng.getSnapshot().parts).toBeGreaterThan(partsBeforeCollect);
    expect(eng.forgeNewCoupon('schlicht').ok).toBe(true);
    eng.drainEvents();

    const before = eng.getSnapshot();
    eng.setLightDay(true);
    const after = eng.getSnapshot();
    expect(after.parts).toBe(before.parts); // Konto unveraendert
    expect(after.coupons).toHaveLength(before.coupons.length);
    expect(after.quest.contributedTotal).toBe(before.quest.contributedTotal);
    expect(after.expedition.gallery).toHaveLength(before.expedition.gallery.length);
    const dockedBefore = before.modulesInstalled.filter((m) => m.state === 'docked').length;
    const dockedAfter = after.modulesInstalled.filter((m) => m.state === 'docked').length;
    expect(dockedAfter).toBe(dockedBefore);
    eng.destroy();
  });

  it('Abschaltung stellt Originale still und exakt wieder her', () => {
    const p = prepare();
    const eng = p.eng;
    eng.setLightDay(true);
    eng.setLightDay(false);
    const snap = eng.getSnapshot();
    expect(snap.lightDayActive).toBe(false);
    expect(snap.modulePrices.werkstatt).toBe(p.price0);
    const modRec = snap.modulesInstalled.find((m) => m.moduleId === 'werkstatt');
    expect(modRec?.buildRemainingTicks).toBe(p.ticks0);
    const flight = snap.expedition.active;
    expect((flight?.plannedReturnMs ?? 0) - T0).toBe(p.flightRemain0);
    const order = snap.currentOrder;
    expect(Math.ceil(((order?.expiresAtMs ?? 0) - T0) / 1000)).toBe(p.orderRemain0);

    // Still: ausschliesslich die beiden Umschalt-Ereignisse, sonst nichts.
    const kinds = eng.drainEvents().map((e) => e.kind);
    expect(kinds).toEqual(['lightDayToggled', 'lightDayToggled']);
    expect(snap.notice).toBeNull();

    // Persistiert still: Flag und Werte ueberleben den Reload unveraendert.
    eng.flushSave();
    eng.destroy();
    const eng2 = makeEngine(p.memory);
    const snap2 = eng2.getSnapshot();
    expect(snap2.lightDayActive).toBe(false);
    expect(snap2.modulePrices.werkstatt).toBe(p.price0);
    eng2.destroy();
  });
});
