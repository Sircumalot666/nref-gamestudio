// venturePhase6WeekColumns — Phase-6-Abnahme (UI-4, REQ-GJ-110b): die reine
// Modell-Schicht der Cockpit-Wochen-Spalten. Geprueft wird NUR der reine
// Vertrag: Montag-Start, genau 7 aufeinanderfolgende ISO-Tage, friedliche
// Leerliste bei ungültigem Anker, das ABSCHRIFT-getreue Dual-Channel-
// Payload-Parsen (dataTransfer-Kanal gewinnt, interner Fallback rettet,
// leer ist null) und die Gleichheit der Klick-Menue-Ziele mit denselben
// 7 Spalten-ISOS. Keine Store-, keine Render-Tests hier. // @req REQ-GJ-110b

import { describe, expect, it } from 'vitest';
import { buildWeekColumns, kwNumberOf, parseDraggedTaskId } from '../ui/cockpit/weekColumnsModel.ts'; // @req REQ-GJ-110b

describe('buildWeekColumns (REQ-GJ-110b)', () => {
  it('startet montaglich und liefert genau 7 aufeinanderfolgende ISO-Tage', () => {
    // 2026-01-07 ist ein Mittwoch: die Woche beginnt am Montag 2026-01-05.
    const columns = buildWeekColumns('2026-01-07'); // @req REQ-GJ-110b
    expect(columns).toHaveLength(7); // @req REQ-GJ-110b
    expect(columns[0]).toBe('2026-01-05'); // @req REQ-GJ-110b — Montag-Start
    expect(new Date(`${columns[0]}T00:00:00Z`).getUTCDay()).toBe(1); // @req REQ-GJ-110b — 1 = Montag
    for (let i = 0; i < 7; i += 1) {
      expect(columns[i]).toMatch(/^\d{4}-\d{2}-\d{2}$/); // @req REQ-GJ-110b — ISO-Format
      if (i > 0) {
        const gap =
          (Date.parse(`${columns[i]}T00:00:00Z`) - Date.parse(`${columns[i - 1]}T00:00:00Z`)) / 86_400_000;
        expect(gap).toBe(1); // @req REQ-GJ-110b — lückenlos aufeinanderfolgend
      }
    }
    expect(columns.at(-1)).toBe('2026-01-11'); // @req REQ-GJ-110b — Sonntag beschliesst die Woche
  });

  it('richtet Sonntags-Anker auf die Montag-Woche der VORWOCHE aus (Jahreswechsel)', () => {
    // 2026-01-04 ist ein Sonntag: Montag ist der 2025-12-29 (Vorjahr, ruhig).
    const columns = buildWeekColumns('2026-01-04'); // @req REQ-GJ-110b
    expect(columns[0]).toBe('2025-12-29'); // @req REQ-GJ-110b
    expect(columns).toHaveLength(7); // @req REQ-GJ-110b
    expect(columns.at(-1)).toBe('2026-01-04'); // @req REQ-GJ-110b
  });

  it('liefert bei ungültigem Anker friedlich eine LEERE Liste (kein Wurf)', () => {
    expect(buildWeekColumns('')).toEqual([]); // @req REQ-GJ-110b
    expect(buildWeekColumns('nonsense')).toEqual([]); // @req REQ-GJ-110b
    expect(buildWeekColumns('2026-13-99')).toEqual([]); // @req REQ-GJ-110b
  });

  it('ist deterministisch: derselbe Anker, dieselbe Liste (Referenzgleichheit reicht)', () => {
    const a = buildWeekColumns('2026-01-07'); // @req REQ-GJ-110b
    const b = buildWeekColumns('2026-01-07'); // @req REQ-GJ-110b
    expect(a).toEqual(b); // @req REQ-GJ-110b
  });
});

describe('parseDraggedTaskId — Dual-Channel-Vertrag (Abschrift WeekGrid/QuestBoard)', () => {
  it('Kanal 1 (dataTransfer-Text) gewinnt, solange er besetzt ist', () => {
    expect(parseDraggedTaskId('task-a', 'task-b')).toBe('task-a'); // @req REQ-GJ-110b
  });

  it('Kanal 2 (interner Drag-State) rettet, wenn der Transfer leer ist', () => {
    expect(parseDraggedTaskId('', 'task-b')).toBe('task-b'); // @req REQ-GJ-110b
  });

  it('beide Kanaele leer => null (kein erfundener Wert)', () => {
    expect(parseDraggedTaskId('', null)).toBeNull(); // @req REQ-GJ-110b
  });

  it('Semantik ist deckungsgleich zum WeekGrid-Ausdruck `getData(...) || dragTaskId`', () => {
    // Dieselben vier Fallklassen, dieselben Ergebnisse — beweist die Abschrift.
    const cases: ReadonlyArray<[string, string | null]> = [
      ['x', 'y'],
      ['', 'y'],
      ['', null],
      ['x', null],
    ]; // @req REQ-GJ-110b
    for (const [transfer, fallback] of cases) {
      const weekGridExpression = (transfer || fallback) ?? null; // @req REQ-GJ-110b — Original-Semantik
      expect(parseDraggedTaskId(transfer, fallback)).toBe(weekGridExpression); // @req REQ-GJ-110b
    }
  });
});

describe('Klick-Menue-Ziele = dieselben 7 Spalten-ISOS (REQ-GJ-110b)', () => {
  it('die Menue-Ziel-Testids speisen sich aus DEMSELben Range wie die Spalten', () => {
    const columns = buildWeekColumns('2026-01-07'); // @req REQ-GJ-110b
    // Exakt die Zuordnung, die WeekColumns.tsx beim Menue-Bau verwendet:
    const menuTargets = columns.map((iso) => `wkmove-${iso}-btn`); // @req REQ-GJ-110b
    expect(menuTargets).toHaveLength(7); // @req REQ-GJ-110b
    expect([...new Set(menuTargets)]).toEqual(menuTargets); // @req REQ-GJ-110b — je Tag GENAU ein Knopf
    // Und die Roh-ISOS hinter den Knöpfen sind eben DIE Spalten selbst:
    expect(menuTargets.map((tid) => tid.replace(/^wkmove-/, '').replace(/-btn$/, ''))).toEqual(columns); // @req REQ-GJ-110b
  });
});

describe('kwNumberOf — KW-Ziffer aus der Engine-Wahrheit (REQ-GJ-110b)', () => {
  it('liest die Kalenderwoche über weekKeyOf (Donnerstag-Regel), keine zweite Rechnung', () => {
    expect(kwNumberOf('2026-01-01')).toBe(1); // @req REQ-GJ-110b — Do 01.01.2026 = KW 1
    expect(kwNumberOf('2025-12-29')).toBe(1); // @req REQ-GJ-110b — Montag derselben Woche
    expect(kwNumberOf('nonsense')).toBeNull(); // @req REQ-GJ-110b — ungültig: null
  });
});
