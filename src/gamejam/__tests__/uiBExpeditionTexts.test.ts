// uiBExpeditionTexts — Abnahme der reinen Expeditions-UI-Ableitungen
// (UI-B W3): Flugdauer und Restzeit strikt ganzzahlig (Math.floor, nie
// negativ, Menschenworte), Flug-Fortschritt geclampt und die ALLGEMEINE
// Beute-Beschreibung aus der oeffentlichen Sektortabelle (NUR das konkrete
// Kistenergebnis ist Spoiler-verboten — Spannen/Moeglichkeiten sind
// oeffentliche Daten). // @req REQ-GJ-65

import { describe, expect, it } from 'vitest';
import {
  flightProgress01,
  formatFlightDuration,
  formatRestzeit,
  sectorLootText,
} from '../ui/expedition/expeditionTexts.ts';
import { sectors as sectorConfigs } from '../config/jamParameters.ts';
import { T_TODAY } from './ventureTestUtils.ts';

describe('formatFlightDuration: Flugdauer in Menschenworten (REQ-GJ-65)', () => {
  it('Sekunden-Basen: 20 -> "20 Sekunden", 45 -> "45 Sekunden", 0 -> "0 Sekunden"', () => {
    expect(formatFlightDuration(20)).toBe('20 Sekunden');
    expect(formatFlightDuration(45)).toBe('45 Sekunden');
    expect(formatFlightDuration(0)).toBe('0 Sekunden');
  });

  it('Minuten-Basen: 90 -> "1 Minute 30 Sekunden", 180 -> "3 Minuten", 60 -> "1 Minute"', () => {
    expect(formatFlightDuration(90)).toBe('1 Minute 30 Sekunden');
    expect(formatFlightDuration(180)).toBe('3 Minuten');
    expect(formatFlightDuration(60)).toBe('1 Minute');
  });

  it('Ganzzahl-Disziplin: Dezimal-Eingabe wird gefloort (20.9 -> "20 Sekunden")', () => {
    expect(formatFlightDuration(20.9)).toBe('20 Sekunden');
  });
});

describe('formatRestzeit: Restzeit ganzzahlig absteigend, nie negativ (REQ-GJ-65)', () => {
  it('Millisekunden -> ganze Sekunden via Math.floor (43 210 ms -> "43 Sekunden")', () => {
    expect(formatRestzeit(43_210)).toBe('43 Sekunden');
    expect(formatRestzeit(20_000)).toBe('20 Sekunden');
    expect(formatRestzeit(59_999)).toBe('59 Sekunden');
  });

  it('Minuten: 72 000 ms -> "1 Minute 12 Sekunden"', () => {
    expect(formatRestzeit(72_000)).toBe('1 Minute 12 Sekunden');
    expect(formatRestzeit(179_999)).toBe('2 Minuten 59 Sekunden');
  });

  it('Negativ-Eingabe klemmt auf "0 Sekunden" (Flug faellig, Tick folgt)', () => {
    expect(formatRestzeit(-5_000)).toBe('0 Sekunden');
    expect(formatRestzeit(0)).toBe('0 Sekunden');
  });
});

describe('sectorLootText: ALLGEMEINE Beute-Beschreibung (REQ-GJ-65)', () => {
  it('S1: Bauteil-Spanne + Material-Alternativen, ohne jede Chance-Prosa', () => {
    expect(sectorLootText(sectorConfigs[0])).toBe(
      'Bauteile 40 bis 70, dazu Kupferspule oder Messing-Ritzel',
    );
  });

  it('S2: zusaetzliche Sternenstaub-Spanne', () => {
    expect(sectorLootText(sectorConfigs[1])).toBe(
      'Bauteile 90 bis 160, dazu Quarz-Kern oder Sternenglas, Sternenstaub 1 bis 3',
    );
  });

  it('S3: Relikt-Chance als ruhiger Hinweis, S4: einzige Material-Alternative', () => {
    expect(sectorLootText(sectorConfigs[2])).toBe(
      'Bauteile 150 bis 260, dazu Sternenglas oder Aether-Linse, Sternenstaub 2 bis 5, gelegentlich ein Relikt',
    );
    expect(sectorLootText(sectorConfigs[3])).toBe(
      'Bauteile 280 bis 450, dazu Aether-Linse, Sternenstaub 5 bis 12, gelegentlich ein Relikt',
    );
  });
});

describe('flightProgress01: verstrichene Zeit geclampt (REQ-GJ-65)', () => {
  it('Ohne Zeitstempel 0; Mitte 0,5; darueber 1', () => {
    const launched = T_TODAY;
    const eta = T_TODAY + 20_000;
    expect(flightProgress01(null, eta, T_TODAY)).toBe(0);
    expect(flightProgress01(launched, null, T_TODAY)).toBe(0);
    expect(flightProgress01(launched, eta, T_TODAY + 10_000)).toBe(0.5);
    expect(flightProgress01(launched, eta, T_TODAY + 25_000)).toBe(1);
    expect(flightProgress01(launched, eta, T_TODAY - 3_000)).toBe(0);
  });

  it('Nicht-positive Spanne (defensiv): vollstaendig', () => {
    expect(flightProgress01(T_TODAY, T_TODAY, T_TODAY)).toBe(1);
    expect(flightProgress01(T_TODAY, T_TODAY - 5_000, T_TODAY)).toBe(1);
  });
});
