// ventureOffline — Abnahme W3 (REQ-GJ-57): 12-h-Cap exakt, Cap-Erweiterung
// durch abgeleitete Boni (Summen-Addition, nie multiplikativ), Report-Felder,
// Rest-Disziplin. // @req REQ-GJ-57

import { describe, expect, it } from 'vitest';
import { applyOfflineProgress } from '../engine/venture/offline.ts';
import { deriveBonuses } from '../engine/venture/derived.ts';
import { freshState, withModules, T_TODAY } from './ventureTestUtils.ts';

const HOUR_MS = 60 * 60 * 1000;

/** Generator Stufe 1 (12/min) auf dem frischen Staat. */
function generatorOne(nowMs: number) {
  const state = freshState(nowMs);
  return { ...state, stations: { ...state.stations, generator: { level: 1 } } };
}

function runOffline(state: ReturnType<typeof freshState>, nowMs: number) {
  const boni = deriveBonuses(state);
  return applyOfflineProgress(state, nowMs, 12, boni.offlineCapHours);
}

describe('applyOfflineProgress: Cap-Disziplin (REQ-GJ-57)', () => {
  it('13 h Abwesenheit bei Stufe 1 => GENAU 12 h Ertrag (8640 Bauteile), isCapped', () => {
    const state = generatorOne(T_TODAY);
    const out = runOffline(state, T_TODAY + 13 * HOUR_MS);
    expect(out.report).toEqual({
      cappedMs: 12 * HOUR_MS,
      partsGained: 8640,
      productionMinutes: 720,
      isCapped: true,
    });
    expect(out.state.resources.parts).toBe(8640);
    expect(out.state.offlineReport).toEqual(out.report);
  });

  it('5 h Abwesenheit werden VOLL angerechnet (unterhalb Cap)', () => {
    const state = generatorOne(T_TODAY);
    const out = runOffline(state, T_TODAY + 5 * HOUR_MS);
    expect(out.report).toEqual({
      cappedMs: 5 * HOUR_MS,
      partsGained: 3600,
      productionMinutes: 300,
      isCapped: false,
    });
  });

  it('Cap-Erweiterung Quarz-Speicher: 13 h werden voll angerechnet (Cap 16 h)', () => {
    const state = withModules(generatorOne(T_TODAY), 'quarzSpeicher');
    const out = applyOfflineProgress(state, T_TODAY + 13 * HOUR_MS, 12, deriveBonuses(state).offlineCapHours);
    expect(deriveBonuses(state).offlineCapHours).toBe(16);
    expect(out.report).toEqual({
      cappedMs: 13 * HOUR_MS,
      partsGained: 9360,
      productionMinutes: 780,
      isCapped: false,
    });
  });

  it('Cap-Erweiterungen sind Summen-Addition, NIE multiplikativ: alle Quellen = 20 h', () => {
    let state = withModules(generatorOne(T_TODAY), 'quarzSpeicher');
    state = {
      ...state,
      relics: ['uhrwerk' as const],
      research: { ...state.research, 4: { unlocked: true } },
    };
    // Handgerechnet: 12 + 4 (Quarz-Speicher) + 2 (Messing-Uhrwerk) + 2 (n4) = 20 h.
    expect(deriveBonuses(state).offlineCapHours).toBe(20);
    const out = applyOfflineProgress(state, T_TODAY + 19 * HOUR_MS, 12, 20);
    expect(out.report).toEqual({
      cappedMs: 19 * HOUR_MS,
      partsGained: 19 * 60 * 12, // 1140 Minuten x 12 Bauteile/min
      productionMinutes: 19 * 60,
      isCapped: false,
    });
  });

  it('einzelne Cap-Quellen einzeln: Messing-Uhrwerk +2 h, Forschung n4 +2 h', () => {
    const uhrwerk = { ...generatorOne(T_TODAY), relics: ['uhrwerk' as const] };
    expect(deriveBonuses(uhrwerk).offlineCapHours).toBe(14);
    const n4 = { ...generatorOne(T_TODAY), research: { ...freshState(0).research, 4: { unlocked: true } } };
    expect(deriveBonuses(n4).offlineCapHours).toBe(14);
  });

  it('Cap-Ueberschuss verfaellt spurlos: 25 h => 12 h, nextTickMs = JETZT', () => {
    const state = generatorOne(T_TODAY);
    const now = T_TODAY + 25 * HOUR_MS;
    const out = runOffline(state, now);
    expect(out.report.cappedMs).toBe(12 * HOUR_MS);
    expect(out.report.isCapped).toBe(true);
    expect(out.nextTickMs).toBe(now);
  });

  it('Un-Cap konserviert den Subsekunden-Rest fuer den Laufzeit-Ticker', () => {
    const state = generatorOne(T_TODAY);
    const out = runOffline(state, T_TODAY + 5 * HOUR_MS + 700);
    expect(out.nextTickMs).toBe(T_TODAY + 5 * HOUR_MS);
    // 700 ms Rest: der erste Online-Tick rechnet sie mit, nichts geht verloren.
    // (Beweis im Store-Test: naechster Tick bucht ab nextTickMs weiter.)
  });

  it('Akkumulator-Rest im Save wirkt fort: 48/60 + 5 s offline => 1 Teil, Rest 48', () => {
    const state = { ...generatorOne(T_TODAY), partsAcc: 48 };
    const out = runOffline(state, T_TODAY + 5_000);
    expect(out.report.partsGained).toBe(1);
    expect(out.state.partsAcc).toBe(48);
  });

  it('Null Abwesenheit (Reload sofort) und Generator Stufe 0: Null-Report ohne Strafe', () => {
    const immediate = runOffline(generatorOne(T_TODAY), T_TODAY);
    expect(immediate.report).toEqual({ cappedMs: 0, partsGained: 0, productionMinutes: 0, isCapped: false });
    const cold = freshState(T_TODAY);
    const outCold = applyOfflineProgress(cold, T_TODAY + 20 * HOUR_MS, 0, deriveBonuses(cold).offlineCapHours);
    expect(outCold.report.partsGained).toBe(0);
    expect(outCold.state.resources.parts).toBe(0);
  });
});
