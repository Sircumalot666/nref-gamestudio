// uiBShellGates — Abnahme der reinen Shell-Ableitungen (UI-B W6/W7):
// Kapitel-Fortschritts-Zeile der Top-Bar (ch1/ch2 als Schritte, ch3-5
// ehrlich als Phase 3, kein Fake-Fortschritt) und das Offline-Modal-Gate
// (nur bei echtem Ertrag UND laufendem Generator; 0 Ertrag => kein Modal).
// // @req REQ-GJ-68, REQ-GJ-69

import { describe, expect, it } from 'vitest';
import { chapterProgressText } from '../ui/shell/TopBar.tsx';
import { offlineModalVisible } from '../ui/offline/OfflineModal.tsx';
import type { ChapterProgressData } from '../engine/venture/chapters.ts';
import type { OfflineReport } from '../engine/ventureTypes.ts';

function chapterData(patch: Partial<ChapterProgressData>): ChapterProgressData {
  return { active: 1, steps: 0, totalSteps: 1, phase3: false, title: '', ...patch };
}

function report(patch: Partial<OfflineReport>): OfflineReport {
  return { cappedMs: 0, partsGained: 0, productionMinutes: 0, isCapped: false, ...patch };
}

describe('chapterProgressText: Live-Kapitelzeile der Top-Bar (REQ-GJ-69)', () => {
  it('ch1: "0 von 1 Schritt" (Singular) — Generator-Stufe', () => {
    expect(chapterProgressText(chapterData({ active: 1, steps: 0, totalSteps: 1 }))).toBe(
      '0 von 1 Schritt',
    );
    expect(chapterProgressText(chapterData({ active: 1, steps: 1, totalSteps: 1 }))).toBe(
      '1 von 1 Schritt',
    );
  });

  it('ch2 "Erster Flug": "0 von 2 Schritte" bis "2 von 2 Schritte" (Expedition + Kiste)', () => {
    expect(chapterProgressText(chapterData({ active: 2, steps: 0, totalSteps: 2 }))).toBe(
      '0 von 2 Schritte',
    );
    expect(chapterProgressText(chapterData({ active: 2, steps: 1, totalSteps: 2 }))).toBe(
      '1 von 2 Schritte',
    );
    expect(chapterProgressText(chapterData({ active: 2, steps: 2, totalSteps: 2 }))).toBe(
      '2 von 2 Schritte',
    );
  });

  it('ch3-5: ehrliche Phase-3-Markierung, kein Fake-Fortschritt', () => {
    expect(
      chapterProgressText(chapterData({ active: 3, steps: null, totalSteps: null, phase3: true })),
    ).toBe('Phase 3');
    expect(
      chapterProgressText(chapterData({ active: 5, steps: null, totalSteps: null, phase3: true })),
    ).toBe('Phase 3');
  });
});

describe('offlineModalVisible: Modal-Gate der Abholung (REQ-GJ-68)', () => {
  it('Kein Report oder 0 Ertrag => kein Modal (Engine-Gate)', () => {
    expect(offlineModalVisible(null, 0)).toBe(false);
    expect(offlineModalVisible(null, 3)).toBe(false);
    expect(offlineModalVisible(report({ partsGained: 0 }), 1)).toBe(false);
  });

  it('Echter Ertrag ohne Generator => kein Modal', () => {
    expect(offlineModalVisible(report({ partsGained: 120 }), 0)).toBe(false);
  });

  it('Echter Ertrag MIT Generator >= 1 => genau dann Modal', () => {
    expect(offlineModalVisible(report({ partsGained: 120 }), 1)).toBe(true);
    expect(offlineModalVisible(report({ partsGained: 1 }), 5)).toBe(true);
  });
});
