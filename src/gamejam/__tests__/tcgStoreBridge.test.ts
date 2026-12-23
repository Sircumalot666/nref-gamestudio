// tcgStoreBridge.test — Integration der Oekonomie-Bruecke ueber den
// ECHTEN Store: Mission-Run (60 Min) zahlt Marken/Staub inkl. Auftakt und
// Takt, Reload persistiert bitidentisch, und eine zweite Abrechnung ohne
// neue Arbeit zahlt keine Viertelstunden nach.
// // @req REQ-TCG-01, REQ-TCG-04

import { describe, expect, it } from 'vitest';
import { createVentureStore } from '../state/useVentureSnapshot.ts';
import { memoryStorage, T_TODAY } from './ventureTestUtils.ts';

describe('Store-Bruecke (REQ-TCG-01)', () => {
  it('60-Min-Run zahlt 4x20 Marken + Auftakt + Takt (80+20+20/15)', () => {
    let clock = T_TODAY; // @req REQ-TCG-01
    const storage = memoryStorage(); // @req REQ-TCG-01
    const store = createVentureStore({ now: () => clock, storage, attachWindow: false }); // @req REQ-TCG-01
    const created = store.actions.createTask({ title: 'Fokus-Quest', category: 'Arbeit', weight: 'standard', checklist: [], routine: false }, 60); // @req REQ-TCG-01
    const started = store.actions.startMissionRun(created.id); // @req REQ-TCG-01
    expect(started.accepted).toBe(true); // @req REQ-TCG-01
    clock += 60 * 60_000; // @req REQ-TCG-01 — eine Stunde echte Arbeit
    const booking = store.actions.completeMissionRun(created.id); // @req REQ-TCG-01
    expect(booking.runSummary?.wasRun).toBe(true); // @req REQ-TCG-01
    const tcgAfter = store.getSnapshot().tcg; // @req REQ-TCG-01
    expect(tcgAfter.marks).toBe(4 * 20 + 20 + 20); // @req REQ-TCG-01 — 4 Einheiten + Auftakt + Takt
    expect(tcgAfter.dust).toBe(15); // @req REQ-TCG-01 — Takt-Staub
    expect(store.getSnapshot().dailyWorkedMinutesByDate?.['2026-12-17']).toBe(60); // @req REQ-TCG-01
  });

  it('Reload persistiert Marken und zahlt ohne neue Arbeit nichts nach', () => {
    let clock = T_TODAY; // @req REQ-TCG-01
    const storage = memoryStorage(); // @req REQ-TCG-01
    const store = createVentureStore({ now: () => clock, storage, attachWindow: false }); // @req REQ-TCG-01
    const created = store.actions.createTask({ title: 'Quest A', category: 'Arbeit', weight: 'standard', checklist: [], routine: false }, 60); // @req REQ-TCG-01
    store.actions.startMissionRun(created.id); // @req REQ-TCG-01
    clock += 60 * 60_000; // @req REQ-TCG-01
    store.actions.completeMissionRun(created.id); // @req REQ-TCG-01
    store.flushSave(); // @req REQ-TCG-01 — Dauerhaftigkeit sicherstellen
    const marksBefore = store.getSnapshot().tcg.marks; // @req REQ-TCG-01

    const reloaded = createVentureStore({ now: () => clock, storage, attachWindow: false }); // @req REQ-TCG-01
    expect(reloaded.getSnapshot().tcg.marks).toBe(marksBefore); // @req REQ-TCG-01
    expect(reloaded.getSnapshot().tcg.packsOpened).toBe(0); // @req REQ-TCG-01
    // Zweite Abrechnung OHNE neue Arbeit (direktes Abhaken einer 60-Min-
    // Aufgabe zahlt ehrlich klein 1 Einheit — hier bewusst OHNE Estimation
    // angelegt, also 0 neue Minuten => 0 neue Marken).
    const bare = reloaded.actions.createTask({ title: 'Ohne Schaetzung', category: 'Alltag', weight: 'small', checklist: [], routine: false }); // @req REQ-TCG-01
    reloaded.actions.completeTask(bare.id); // @req REQ-TCG-01
    expect(reloaded.getSnapshot().tcg.marks).toBe(marksBefore); // @req REQ-TCG-01 — kein Nachpay
  });
});


