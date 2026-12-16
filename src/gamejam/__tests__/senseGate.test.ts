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

  // --- Iteration 4 (K2f): sieben neue Matrix-Zeilen ------------------------------
  it('Crew-Figuren: calm eingefroren, balanced sanfter Loop, vivid lebendig', () => {
    expect(senseGate('calm').crewPose).toBe('static-hold');
    expect(senseGate('balanced').crewPose).toBe('soft-loop');
    expect(senseGate('vivid').crewPose).toBe('alive');
  });

  it('Bio-Anbauten sind in allen Modi statisch eingebrannt', () => {
    expect(senseGate('calm').bioWear).toBe('etched-static');
    expect(senseGate('balanced').bioWear).toBe('etched-static');
    expect(senseGate('vivid').bioWear).toBe('etched-static');
  });

  it('Patina-Schleier stuftig: still | sanft | dezent lebendig', () => {
    expect(senseGate('calm').patinaGlow).toBe('still');
    expect(senseGate('balanced').patinaGlow).toBe('sheen');
    expect(senseGate('vivid').patinaGlow).toBe('rich');
  });

  it('Key-Licht und Korn sind in allen Modi identische statische Stufen', () => {
    for (const s of ['calm', 'balanced', 'vivid'] as const) {
      expect(senseGate(s).keyLight).toBe('staged-fixed');
      expect(senseGate(s).grain).toBe('fixed-static');
    }
  });

  it('Himmelstheater: still gedimmt | statisch hell | Funkeln + Bandleben', () => {
    expect(senseGate('calm').skyTheatre).toBe('still');
    expect(senseGate('balanced').skyTheatre).toBe('bright-static');
    expect(senseGate('vivid').skyTheatre).toBe('alive');
  });

  it('Meteoren: eingefroren | verweilt | zieht seine Bahn', () => {
    expect(senseGate('calm').meteors).toBe('frozen');
    expect(senseGate('balanced').meteors).toBe('held');
    expect(senseGate('vivid').meteors).toBe('streaming');
  });
});
