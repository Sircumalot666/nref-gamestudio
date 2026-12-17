// venturePhase2Offline — Abnahme der sanften Abholung W6 (REQ-GJ-68):
// (f) collectOffline: idempotent (Report-Leerung im selben Commit),
// 0 => No-Op, Doppel-Aufruf => No-Op, KEINE Doppel-Buchung (Buchung ist
// ladungsseitig, testgebundene Phase-1-Basis), Reload nach Abholung zeigt
// keinen Report mehr. Dauer-Formatierung als reine Funktion mit allen
// Grenzfaellen (< 1 min, 12 h). // @req REQ-GJ-68

import { describe, expect, it } from 'vitest';
import {
  applyOfflineProgress,
  collectOffline,
  formatOfflineDuration,
} from '../engine/venture/offline.ts';
import { deriveBonuses } from '../engine/venture/derived.ts';
import { generatorRatePerMin } from '../engine/venture/tick.ts';
import type { OfflineReport, VentureState } from '../engine/ventureTypes.ts';
import { freshState, withModules, T_TODAY } from './ventureTestUtils.ts';

/** 1 Stunde in Millisekunden — mathematische Einheit. */
const HOUR = 60 * 60 * 1000;
/** 1 Minute in Millisekunden — mathematische Einheit. */
const MIN = 60_000;

function generatorOne(nowMs: number): VentureState {
  const state = freshState(nowMs);
  return { ...state, stations: { ...state.stations, generator: { level: 1 } } };
}

/** Ladepfad wie im Store: echte Rate aus Stationsstand + Boni, Cap inklusive. */
function offlineReported(state: VentureState, nowMs: number): VentureState {
  return applyOfflineProgress(
    state,
    nowMs,
    generatorRatePerMin(deriveBonuses(state), state.stations.generator.level),
    deriveBonuses(state).offlineCapHours,
  ).state;
}

function report(overrides: Partial<OfflineReport> = {}): OfflineReport {
  return { cappedMs: 5 * HOUR, partsGained: 3600, productionMinutes: 300, isCapped: false, ...overrides };
}

describe('collectOffline: sanfte Abholung (REQ-GJ-68)', () => {
  it('Abholung: Report wird im selben Commit geleert (exakt 1x)', () => {
    const state = { ...offlineReported(generatorOne(T_TODAY), T_TODAY + 5 * HOUR) };
    expect(state.offlineReport).not.toBeNull();
    const out = collectOffline(state);
    expect(out.collected).toBe(true);
    expect(out.report).toEqual(state.offlineReport);
    expect(out.state.offlineReport).toBeNull(); // geleert im selben Commit
  });

  it('Idempotenz: Doppel-Aufruf ist No-Op', () => {
    const state = { ...offlineReported(generatorOne(T_TODAY), T_TODAY + 5 * HOUR) };
    const first = collectOffline(state);
    const second = collectOffline(first.state);
    expect(second.collected).toBe(false);
    expect(second.state).toBe(first.state);
    expect(second.report).toBeNull();
  });

  it('0 Ertrag: keine Aktion — Report bleibt unberuehrt, collected false', () => {
    // Generator-Stufe-0-Abwesenheit: partsGained 0 => kein Abholen noetig.
    const state = offlineReported(freshState(T_TODAY), T_TODAY + 3 * HOUR);
    const zeroReport = state.offlineReport;
    expect(zeroReport?.partsGained).toBe(0);
    const out = collectOffline(state);
    expect(out.collected).toBe(false);
    expect(out.state).toBe(state); // Referenz-Stabilitaet: keine Aktion
  });

  it('KEINE Doppel-Buchung: Ressourcen vor/nach Abholung identisch (Buchung ist ladungsseitig)', () => {
    const state = offlineReported(generatorOne(T_TODAY), T_TODAY + 5 * HOUR);
    const partsBefore = state.resources.parts;
    const out = collectOffline(state);
    expect(out.state.resources.parts).toBe(partsBefore); // exakt einmal gebucht
    expect(out.state.resources.parts).toBe(3600);
  });

  it('Leerer Report (null): No-Op', () => {
    const state = { ...freshState(T_TODAY), offlineReport: null };
    const out = collectOffline(state);
    expect(out.collected).toBe(false);
    expect(out.state).toBe(state);
  });

  it('Handgesetzter Report (persistierter Stand): Abholung leert, Werte bleiben Quittung', () => {
    // Ein gespeicherter, unabgeholter Report ueberlebt den Reload und wird
    // exakt einmal quittiert — die Report-Daten gehen als Zeremonie-Daten mit.
    const state: VentureState = { ...freshState(T_TODAY), offlineReport: report() };
    const out = collectOffline(state);
    expect(out.collected).toBe(true);
    expect(out.report?.partsGained).toBe(3600);
    expect(out.state.offlineReport).toBeNull();
  });

  it('Offline > 12 h bleibt auf Cap gestutzt (Bestands-Basis unveraendert)', () => {
    // Der Cap-Beweis von Phase 1 (applyOfflineProgress) bleibt Grundlage.
    const state = offlineReported(generatorOne(T_TODAY), T_TODAY + 25 * HOUR);
    expect(state.offlineReport).toEqual(report({
      cappedMs: 12 * HOUR,
      partsGained: 8640,
      productionMinutes: 720,
      isCapped: true,
    }));
  });
});

describe('formatOfflineDuration: Menschen-Worte (REQ-GJ-68)', () => {
  it('unter einer Minute (0 ms und 59 999 ms): „weniger als eine Minute"', () => {
    expect(formatOfflineDuration(0)).toBe('weniger als eine Minute');
    expect(formatOfflineDuration(59_999)).toBe('weniger als eine Minute');
  });

  it('genau 1 Minute: „0 Std 1 Min"', () => {
    expect(formatOfflineDuration(60_000)).toBe('0 Std 1 Min');
  });

  it('„3 Std 12 Min" (11 520 000 ms): exakter Wortlaut', () => {
    expect(formatOfflineDuration(3 * HOUR + 12 * MIN)).toBe('3 Std 12 Min');
  });

  it('12-h-Cap-Grenze: „12 Std 0 Min" — ganzzahlig gerundete Minuten (floor)', () => {
    expect(formatOfflineDuration(12 * HOUR)).toBe('12 Std 0 Min');
    expect(formatOfflineDuration(12 * HOUR + 59_999)).toBe('12 Std 0 Min'); // Restsekunde abgerundet
    expect(formatOfflineDuration(12 * HOUR + MIN)).toBe('12 Std 1 Min');
  });
});

describe('Offline-Quittung im Kap-Kontext (REQ-GJ-68)', () => {
  it('Cap-Erweiterung (Quarz-Speicher) aendert die Quittung, nicht die Abholung', () => {
    const state = withModules(generatorOne(T_TODAY), 'quarzSpeicher');
    const reported = offlineReported(state, T_TODAY + 13 * HOUR);
    expect(reported.offlineReport?.isCapped).toBe(false);
    const out = collectOffline(reported);
    expect(out.collected).toBe(true);
    expect(out.state.resources.parts).toBe(9360); // 13 h · 12/min, einmalig
  });
});
