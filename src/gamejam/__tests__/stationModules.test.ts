import { describe, expect, it } from 'vitest';
import { modules } from '../config/jamParameters.ts';
import { modulePrice } from '../engine/systems/pricing.ts';
import {
  advanceConstruction,
  createStationModules,
  isKnownModuleId,
  moduleStatesSummary,
  startModulePurchase,
} from '../engine/systems/stationModules.ts';

describe('stationModules (REQ-GJ-23)', () => {
  it('Kauf startet die sichtbare Bauphase VOR dem Andocken', () => {
    const state = createStationModules();
    const ticks = modules.buildPhaseTicks;

    const bought = startModulePurchase(state, 'greenhouse', 1000);
    expect(bought?.kind).toBe('modulePurchaseStarted');
    expect(bought?.buildPhaseTicks).toBe(ticks);
    expect(bought?.paidPrice).toBe(modules.catalog.greenhouse.basePrice); // erste Kopie
    const record = state.installed[0]!;
    expect(record.state).toBe('building');

    // Während der Bauphase: kein Docken, Zustand bleibt sichtbar im Bau.
    for (let i = 1; i < ticks; i++) {
      advanceConstruction(state, 1000 + i);
      expect(record.state).toBe('building');
      expect(record.buildRemainingTicks).toBe(ticks - i);
    }
    // Letzte Bau-Einheit kippt in den Andockhandshake — noch NICHT gedockt.
    advanceConstruction(state, 1000 + ticks);
    expect(record.state).toBe('docking');

    // Erst der nächste Tick verfestigt und meldet das Andocken.
    const docked = advanceConstruction(state, 1000 + ticks + 1);
    expect(record.state).toBe('docked');
    expect(docked).toHaveLength(1);
    expect(docked[0]?.moduleId).toBe('greenhouse');
    expect(docked[0]?.recordId).toBe(record.id);
    expect(docked[0]?.atMs).toBe(1000 + ticks + 1);
    expect(state.dockedCounts.get('greenhouse')).toBe(1);

    // Unbekannte Kennung: friedlich abgewiesen.
    expect(isKnownModuleId('chalet')).toBe(false);
    expect(startModulePurchase(state, 'chalet' as never, 2000)).toBeNull();
  });

  it('Gedockte Module sind PERMANENT — kein Abbau, kein Reset', () => {
    const state = createStationModules();
    const a = startModulePurchase(state, 'habitat', 0)!;
    const b = startModulePurchase(state, 'antenna', 10)!;
    const ra = state.installed.find((m) => m.id === a.recordId)!;
    const rb = state.installed.find((m) => m.id === b.recordId)!;

    // Beide gleichzeitig hochziehen bis ganz sicher gedockt.
    for (let i = 0; i < modules.buildPhaseTicks + 5; i++) advanceConstruction(state, 100 + i);
    expect(ra.state).toBe('docked');
    expect(rb.state).toBe('docked');

    // Eingefrorene Datensätze: physisch unabänderlich (Abriss unmöglich).
    expect(Object.isFrozen(ra)).toBe(true);
    expect(Object.isFrozen(rb)).toBe(true);

    // Viele weitere Ticks verschieben nichts — keine Demontage, keine Reihenfolgelücke.
    const before = [...state.installed];
    for (let i = 0; i < 500; i++) advanceConstruction(state, 1000 + i);
    expect(state.installed).toHaveLength(before.length);
    expect(state.installed.map((m) => m.id)).toEqual(before.map((m) => m.id));
    expect(state.installed.every((m) => m.state === 'docked')).toBe(true);
    expect(moduleStatesSummary(state)).toEqual({ building: 0, docking: 0, docked: 2 });

    // Zweites Habitat profitiert kontinuierlich vom Degression (Basis = 1 gedockt).
    const again = startModulePurchase(state, 'habitat', 5000)!;
    expect(again.paidPrice).toBeLessThan(modules.catalog.habitat.basePrice);
    expect(again.paidPrice).toBeGreaterThanOrEqual(1);
  });

  it('Preiskurve fällt kontinuierlich, Boden >= 1, keine Rabatt-Cliffs', () => {
    for (const id of Object.keys(modules.catalog) as Array<keyof typeof modules.catalog>) {
      const entry = modules.catalog[id];
      let prev = Infinity;
      for (let n = 0; n <= 60; n++) {
        const p = modulePrice(id, n);
        expect(p).toBeGreaterThanOrEqual(1); // harter Boden — nie Nullpreis
        expect(p).toBeLessThanOrEqual(prev); // monotone Degression
        // Kein Klipp: jeder Schritt bewegt sich höchstens um einen sanften
        // Faktorsprung (ceil-Körnung erlaubt), nie abrupte Halbierungen.
        if (prev !== Infinity) expect(prev / p).toBeLessThanOrEqual(1.2);
        prev = p;
      }
      // Boden erreicht und bleibt: Formel-Konformität am Langheck.
      const settled = Math.max(1, entry.floorPrice);
      expect(modulePrice(id, 500)).toBe(settled);
    }
  });
});
