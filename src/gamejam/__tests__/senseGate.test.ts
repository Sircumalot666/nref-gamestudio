// Bindende SensoryContext-Matrix (B8) als Test verankert: Eine Quelle, drei
// Profile, keine Ausnahmen ausserhalb des Gates. // @req REQ-GJ-23..29

import { describe, expect, it } from 'vitest';
import { senseGate } from '../engine/render/senseGate.ts';

describe('senseGate — zentrale Reiz-Matrix', () => {
  it('calm ist vollkommen statisch und salienzfrei', () => {
    const g = senseGate('calm');
    expect(g.motion).toBe(false);
    expect(g.ambient).toBe(0);
    expect(g.particles).toBe(0);
    expect(g.salience).toBe(false);
    expect(g.floatStyle).toBe('static');
    expect(g.transitionMs).toBe(0);
  });

  it('balanced bewegt sanft mit wenigen Partikeln (0.25 s Uebergang)', () => {
    const g = senseGate('balanced');
    expect(g.motion).toBe(true);
    expect(g.ambient).toBeGreaterThan(0);
    expect(g.ambient).toBeLessThan(1);
    expect(g.particles).toBe(1);
    expect(g.salience).toBe(true);
    expect(g.transitionMs).toBe(250);
    expect(g.floatStyle).toBe('rise');
  });

  it('vivid faehrt volle Ketten mit Bernsteinsalienz', () => {
    const g = senseGate('vivid');
    expect(g.motion).toBe(true);
    expect(g.ambient).toBe(1);
    expect(g.particles).toBe(2);
    expect(g.salience).toBe(true);
    expect(g.floatStyle).toBe('bounce');
  });

  // --- Iteration 3 (W2d): vier neue Matrix-Zeilen -------------------------------
  it('Namensschilder: calm statisch-matt, balanced ruhig, vivid atmend', () => {
    expect(senseGate('calm').nameplates).toBe('static-muted');
    expect(senseGate('balanced').nameplates).toBe('steady');
    expect(senseGate('vivid').nameplates).toBe('breathing');
  });

  it('Start-Beleuchtung ist in allen Modi identisch und statisch', () => {
    expect(senseGate('calm').startLight).toBe('fixed-atelier');
    expect(senseGate('balanced').startLight).toBe('fixed-atelier');
    expect(senseGate('vivid').startLight).toBe('fixed-atelier');
  });

  it('Glueh-Wesen stuftig: 0 statisch | 1 sanft | 2 lebendig', () => {
    expect(senseGate('calm').relicGlow).toBe(0);
    expect(senseGate('balanced').relicGlow).toBe(1);
    expect(senseGate('vivid').relicGlow).toBe(2);
  });

  it('Andock-Impuls: calm statischer Rahmen, sonst 1-s-Travel', () => {
    expect(senseGate('calm').dockImpulse).toBe('static-frame');
    expect(senseGate('balanced').dockImpulse).toBe('travel-flash');
    expect(senseGate('vivid').dockImpulse).toBe('travel-flash');
  });
});
