// venturePreview — Abnahme der exakten Belohnungs-Vorschau (REQ-GJ-61):
// previewWeightRewards/previewTaskRewards spiegeln die Buchung von
// completeTask exakt (gleiche Faktoren, gleiche Floor-Stelle) — die Karte
// zeigt niemals Basiswerte, wenn Rang-/Modul-Faktoren wirken. // @req REQ-GJ-61, REQ-GJ-62

import { describe, expect, it } from 'vitest';
import {
  completeTask,
  createTask,
  previewTaskRewards,
  previewWeightRewards,
} from '../engine/venture/tasks.ts';
import type { VentureState } from '../engine/ventureTypes.ts';
import { freshState, withModules, T_TODAY } from './ventureTestUtils.ts';

describe('previewWeightRewards / previewTaskRewards (REQ-GJ-61, REQ-GJ-62)', () => {
  it('Basisgewichte Rang 1 ohne Boni: 30/1/15, 75/2/40, 180/4/100', () => {
    const state = freshState(T_TODAY);
    expect(previewWeightRewards(state, 'small')).toEqual({ parts: 30, cells: 1, xp: 15 });
    expect(previewWeightRewards(state, 'standard')).toEqual({ parts: 75, cells: 2, xp: 40 });
    expect(previewWeightRewards(state, 'big')).toEqual({ parts: 180, cells: 4, xp: 100 });
  });

  it('Rang 3: floor(75 · 1,10) = 82 — niemals Basiswert 75', () => {
    const state: VentureState = { ...freshState(T_TODAY), rank: 3 };
    expect(previewWeightRewards(state, 'standard')).toEqual({ parts: 82, cells: 2, xp: 40 });
  });

  it('Resonanz-Spule: floor(75 · 1,20) = 90 — Zellen bleiben GANZ 2', () => {
    const state = withModules(freshState(T_TODAY), 'resonanzSpule');
    expect(previewWeightRewards(state, 'standard')).toEqual({ parts: 90, cells: 2, xp: 40 });
  });

  it('previewTaskRewards einer angelegten Aufgabe = previewWeightRewards ihres Gewichts', () => {
    const state = createTask(
      freshState(T_TODAY),
      { title: 'Vorschau', category: 'Alltag', weight: 'big', checklist: [], routine: false },
      T_TODAY,
    );
    const [task] = state.tasks;
    expect(previewTaskRewards(state, task)).toEqual(previewWeightRewards(state, 'big'));
  });

  it('Vorschau = spaetere Buchung: completeTask bucht exakt die Vorschau (Invariant ueber Boni-Lagen)', () => {
    const bases: VentureState[] = [
      freshState(T_TODAY),
      { ...freshState(T_TODAY), rank: 3 },
      withModules(freshState(T_TODAY), 'resonanzSpule'),
    ];
    for (const base of bases) {
      for (const weight of ['small', 'standard', 'big'] as const) {
        const state = createTask(
          base,
          { title: 'Invariant', category: 'Arbeit', weight, checklist: [], routine: false },
          T_TODAY,
        );
        const [task] = state.tasks;
        const expected = previewTaskRewards(state, task);
        const booking = completeTask(state, task.id, T_TODAY);
        expect([booking.parts, booking.cells, booking.xp]).toEqual([
          expected.parts,
          expected.cells,
          expected.xp,
        ]);
      }
    }
  });
});
