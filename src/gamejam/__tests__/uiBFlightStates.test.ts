// uiBFlightStates — Abnahme der reinen Buehnen-Zustandsableitungen
// (UI-B W3/W4): Anfangs-Drohnen-Zustand je Expeditions-Status (Frisch-
// laden mit laufendem Flug OHNE nachgeholte Abflug-Animation) und die
// Zeremonien-Phase (calm ueberspringt den Bewegungsablauf, das Ergebnis
// erscheint statisch; sonst 'reveal' bis zur Reveal-Dauer, dann 'result').
// // @req REQ-GJ-65, REQ-GJ-66

import { describe, expect, it } from 'vitest';
import { initialDroneFlight } from '../ui/workshop/WorkshopScene.tsx';
import { ceremonyPhase } from '../ui/expedition/CrateCeremony.tsx';
import { crateRevealDurationMs } from '../config/jamParameters.ts';

describe('initialDroneFlight: Frisch-Zustand der Drohne (REQ-GJ-65)', () => {
  it('idle -> parked (Bob am Andockplatz)', () => {
    expect(initialDroneFlight('idle')).toBe('parked');
  });

  it('away -> gone (keine nachgeholte Abflug-Animation nach Reload)', () => {
    expect(initialDroneFlight('away')).toBe('gone');
  });

  it('crateReady -> seated (Drohne sitzt ruhig neben der Kiste)', () => {
    expect(initialDroneFlight('crateReady')).toBe('seated');
  });
});

describe('ceremonyPhase: ruhige Zeremonien-Sequenz (REQ-GJ-66)', () => {
  it('calm (instant): Ergebnis erscheint statisch — kein Bewegungsablauf', () => {
    expect(ceremonyPhase(0, crateRevealDurationMs, true)).toBe('result');
    expect(ceremonyPhase(0, 0, true)).toBe('result');
  });

  it('balanced/vivid: erst reveal, nach der Reveal-Dauer das Ergebnis', () => {
    expect(ceremonyPhase(0, crateRevealDurationMs, false)).toBe('reveal');
    expect(ceremonyPhase(crateRevealDurationMs - 1, crateRevealDurationMs, false)).toBe('reveal');
    expect(ceremonyPhase(crateRevealDurationMs, crateRevealDurationMs, false)).toBe('result');
    expect(ceremonyPhase(crateRevealDurationMs + 999, crateRevealDurationMs, false)).toBe('result');
  });

  it('Reveal-Dauer ist der Spec-Startwert 500 ms (balanced)', () => {
    expect(crateRevealDurationMs).toBe(500);
  });
});
