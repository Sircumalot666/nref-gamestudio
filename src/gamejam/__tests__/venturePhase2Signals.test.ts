// venturePhase2Signals — Abnahme der Dachfenster-Signale W5 (REQ-GJ-67):
// (e) Intervall-Mathe exakt (Basis 6 min, −8 % je Sternenprojektor-Stufe,
// Minimum 40 %; Projektor-Stufe 3 => 6 · 0,76 = 4,56 min = 273 600 ms),
// atomare Abholung mit ganzzahliger Range [12..24] und Sternenstaub ab
// Projektor-Stufe 2, Idempotenz: verpasste Signale verschwinden still und
// werden neu geplant — NIE mehrfach gleichzeitig, KEIN Nachziehen.
// // @req REQ-GJ-67

import { describe, expect, it } from 'vitest';
import {
  collectSignal,
  onVisibilityChange,
  planNextSignal,
  signalDue,
  signalIntervalMs,
} from '../engine/venture/skylight.ts';
import { hashInt } from '../engine/venture/hash.ts';
import { serializeVentureState } from '../persistence/ventureSave.ts';
import type { VentureState } from '../engine/ventureTypes.ts';
import { freshState, T_TODAY } from './ventureTestUtils.ts';

/** 1 Minute in Millisekunden — mathematische Einheit. */
const MIN = 60_000;

function withProjector(state: VentureState, level: number): VentureState {
  return { ...state, stations: { ...state.stations, starProjector: { level } } };
}

function withSignal(state: VentureState, nextAtMs: number): VentureState {
  return { ...state, nextSignalAtMs: nextAtMs };
}

// --- Intervall-Mathe ----------------------------------------------------------------

describe('signalIntervalMs: exakte Intervall-Mathe (REQ-GJ-67)', () => {
  it('Basis 6 min bei Stufe 0: 360 000 ms', () => {
    expect(signalIntervalMs(freshState(T_TODAY))).toBe(6 * MIN);
  });

  it('Projektor-Stufe 3: 6 min · max(0,4; 1 − 0,08 · 3) = 6 · 0,76 = 4,56 min = 273 600 ms exakt', () => {
    // Exakte Erwartung: 360 000 ms · 0,76 = 273 600 ms — Ganzzahl-Rechnung
    // in Prozent-Einheiten (36 000 000 · 76 / 100), kein Float-Drift.
    expect(signalIntervalMs(withProjector(freshState(T_TODAY), 3))).toBe(273_600);
  });

  it('Stufen 1 und 2 kuerzen planbar: 5,52 min (331 200 ms) bzw. 5,04 min (302 400 ms)', () => {
    // Exakte Erwartung: 360 000 · 92 / 100 = 331 200 bzw. 360 000 · 84 / 100
    // = 302 400 — Ganzzahl-Rechnung in Prozent-Einheiten, kein Float-Drift.
    expect(signalIntervalMs(withProjector(freshState(T_TODAY), 1))).toBe(331_200);
    expect(signalIntervalMs(withProjector(freshState(T_TODAY), 2))).toBe(302_400);
  });

  it('Minimum 40 %: Stufe 8 (1 − 0,64 = 0,36 < 0,4) => 2,4 min = 144 000 ms, nie darunter', () => {
    expect(signalIntervalMs(withProjector(freshState(T_TODAY), 8))).toBe(144_000);
    expect(signalIntervalMs(withProjector(freshState(T_TODAY), 10))).toBe(144_000);
  });

  it('Monotonie: jede zusaetzliche Stufe kuerzt, nie laenger (0 bis 10)', () => {
    let last = Infinity;
    for (let level = 0; level <= 10; level += 1) {
      const interval = signalIntervalMs(withProjector(freshState(T_TODAY), level));
      expect(interval).toBeLessThanOrEqual(last);
      expect(Number.isInteger(interval)).toBe(true);
      last = interval;
    }
  });
});

// --- Abholung ------------------------------------------------------------------------

describe('collectSignal: atomare Abholung (REQ-GJ-67)', () => {
  it('Bauteile ganzzahlig in [12, 24], deterministisch aus hashInt(nextSignalAtMs)', () => {
    const state = withSignal(freshState(T_TODAY), T_TODAY);
    const out = collectSignal(state, T_TODAY);
    expect(out.collected).toBe(true);
    expect(out.parts).toBe(12 + (hashInt(T_TODAY) % 13));
    expect(out.parts).toBeGreaterThanOrEqual(12);
    expect(out.parts).toBeLessThanOrEqual(24);
    expect(out.stardust).toBe(0); // Projektor-Stufe 0
    // Atomare Buchung: Teile + Neuplanung in EINEM State (Diff-Assert).
    expect(out.state.resources.parts).toBe(state.resources.parts + out.parts);
    expect(out.state.resources.stardust).toBe(state.resources.stardust + out.stardust);
    expect(out.state.nextSignalAtMs).toBe(T_TODAY + 6 * MIN);
  });

  it('Range-Audit: 200 Plaene ziehen saemtliche 13 Werte von [12, 24] ganzzahlig', () => {
    for (let plan = 0; plan < 200; plan += 1) {
      const state = withSignal(freshState(T_TODAY), plan);
      const out = collectSignal(state, plan);
      expect(Number.isInteger(out.parts)).toBe(true);
      expect(out.parts).toBeGreaterThanOrEqual(12);
      expect(out.parts).toBeLessThanOrEqual(24);
      expect(out.parts).toBe(12 + (hashInt(plan) % 13));
    }
  });

  it('Sternenstaub: Stufe < 2 => 0; ab Stufe 2: (Stufe − 1) · 2 — flach, ohne Multiplikatoren', () => {
    const base = withSignal(freshState(T_TODAY), T_TODAY);
    expect(collectSignal(base, T_TODAY).stardust).toBe(0); // Stufe 0
    expect(collectSignal(withSignal(withProjector(base, 1), T_TODAY), T_TODAY).stardust).toBe(0);
    expect(collectSignal(withSignal(withProjector(base, 2), T_TODAY), T_TODAY).stardust).toBe(2);
    expect(collectSignal(withSignal(withProjector(base, 3), T_TODAY), T_TODAY).stardust).toBe(4);
    expect(collectSignal(withSignal(withProjector(base, 10), T_TODAY), T_TODAY).stardust).toBe(18);
  });

  it('Nicht faellig: No-Op mit Referenz-Stabilitaet', () => {
    const state = freshState(T_TODAY); // Plan: T_TODAY + 360 000
    const out = collectSignal(state, T_TODAY + 1000);
    expect(out.collected).toBe(false);
    expect(out.state).toBe(state);
    expect(out.parts).toBe(0);
  });

  it('Ganzzahl-Disziplin: serialisiertes Abhol-Ergebnis ohne Dezimalpunkt', () => {
    const out = collectSignal(withSignal(withProjector(freshState(T_TODAY), 2), T_TODAY), T_TODAY);
    expect(serializeVentureState(out.state)).not.toMatch(/\d\.\d/);
  });
});

// --- Sichtbarkeit: verpasst = verpasst (Opt-in) --------------------------------------

describe('Signale und Sichtbarkeit (REQ-GJ-67)', () => {
  it('Faelligkeitspruefung: signalDue respektiert den Plan exakt', () => {
    const state = withSignal(freshState(T_TODAY), T_TODAY + 60_000);
    expect(signalDue(state, T_TODAY)).toBe(false);
    expect(signalDue(state, T_TODAY + 59_999)).toBe(false);
    expect(signalDue(state, T_TODAY + 60_000)).toBe(true);
    expect(signalDue(state, T_TODAY + 120_000)).toBe(true);
  });

  it('Verbergen: faelliges (laufendes) Signal verschwindet still — danach NICHT abholbar', () => {
    let state = withSignal(freshState(T_TODAY), T_TODAY); // faellig
    expect(signalDue(state, T_TODAY)).toBe(true);
    state = onVisibilityChange(state, false, T_TODAY);
    expect(state.nextSignalAtMs).toBe(T_TODAY + 6 * MIN); // neu geplant ab jetzt
    expect(signalDue(state, T_TODAY)).toBe(false);
    expect(collectSignal(state, T_TODAY).collected).toBe(false); // verpasst = verpasst
  });

  it('Wiederkehr: waehrend Abwesenheit geplantes Signal wird NICHT nachgeholt — exakt eine neue Planung', () => {
    // Plan T_TODAY; 2 h unsichtbar; Wiederkehr: der alte Plan ist ueberfaellig.
    let state = withSignal(freshState(T_TODAY), T_TODAY);
    const returnedAt = T_TODAY + 2 * 60 * MIN;
    state = onVisibilityChange(state, true, returnedAt);
    expect(state.nextSignalAtMs).toBe(returnedAt + 6 * MIN);
    expect(signalDue(state, returnedAt)).toBe(false);
    // KEIN Nachziehen: genau EIN Plan in der Zukunft, kein Mehrfach-Spawn.
    expect(state.nextSignalAtMs).toBeGreaterThan(returnedAt);
    expect(collectSignal(state, returnedAt).collected).toBe(false);
  });

  it('Zukuenftige Plaene ueberleben kurzfristiges Verbergen unveraendert (null Nachteil)', () => {
    const plan = T_TODAY + 6 * MIN;
    let state = withSignal(freshState(T_TODAY), plan);
    state = onVisibilityChange(state, false, T_TODAY + MIN);
    expect(state.nextSignalAtMs).toBe(plan); // unangetastet
    state = onVisibilityChange(state, true, T_TODAY + 2 * MIN);
    expect(state.nextSignalAtMs).toBe(plan); // kein Rueckfall, kein Nachteil
    expect(signalDue(state, T_TODAY + 2 * MIN)).toBe(false);
  });

  it('planNextSignal: frische Planung ab jetzt + effektives Intervall (Projektor kuerzt)', () => {
    const state = withProjector(freshState(T_TODAY), 3);
    const planned = planNextSignal(state, T_TODAY);
    expect(planned.nextSignalAtMs).toBe(T_TODAY + 273_600);
    expect(signalDue(planned, T_TODAY + 273_600)).toBe(true);
  });

  it('Abholung plant den NAECHSTEN Spot ab Abhol-Moment (kein Nachruecken im Kadenz-Raster)', () => {
    // Signal war seit 5 Min faellig, wird jetzt abgeholt: der naechste Plan
    // beginnt ab JETZT + Intervall — die ueberfaellige Wartezeit verfaellt
    // sang- und spurlos (Opt-in, KEIN Straf- oder Verfallswort noetig).
    const state = withSignal(freshState(T_TODAY), T_TODAY - 5 * MIN);
    const out = collectSignal(state, T_TODAY);
    expect(out.state.nextSignalAtMs).toBe(T_TODAY + 6 * MIN);
    expect(signalDue(out.state, T_TODAY)).toBe(false);
  });
});
