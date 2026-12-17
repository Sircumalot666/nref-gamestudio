// ventureTasks — Abnahme W7/W8 der Aufgaben-Domaene (REQ-GJ-61, REQ-GJ-62):
// CRUD, Buchung exakt nach Konfiguration (75/2/40 bei Standard, Rang 1 ohne
// Boni), Unterpunkte +10/+5, Routine-Rollover ohne Strafe, Listenfuehrung.
// // @req REQ-GJ-61, REQ-GJ-62

import { describe, expect, it } from 'vitest';
import {
  checkSubItem,
  completeTask,
  createTask,
  dayIsoOf,
  deleteTask,
  editTask,
  moveTaskDown,
  moveTaskUp,
  promoteBacklog,
  rolloverRoutines,
  type TaskInput,
} from '../engine/venture/tasks.ts';
import type { VentureState } from '../engine/ventureTypes.ts';
import { freshState, withModules, ISO_TODAY, T_TODAY, T_YESTERDAY } from './ventureTestUtils.ts';

function withTask(
  state: VentureState,
  ...overrides: Array<Partial<TaskInput> & { createdAtMs?: number }>
): VentureState {
  let s = state;
  for (const o of overrides) {
    s = createTask(
      s,
      {
        title: o.title ?? 'Aufgabe',
        category: o.category ?? 'Arbeit',
        weight: o.weight ?? 'standard',
        checklist: o.checklist ?? [],
        routine: o.routine ?? false,
        status: o.status,
      },
      o.createdAtMs ?? T_TODAY,
    );
  }
  return s;
}

function taskIds(state: VentureState, status?: 'focus' | 'backlog' | 'done'): string[] {
  return state.tasks
    .filter((t) => status === undefined || t.status === status)
    .map((t) => t.title);
}

describe('createTask / editTask / deleteTask (REQ-GJ-61)', () => {
  it('createTask: Standard-Felder, Heute-Default, stabile eindeutige Ids', () => {
    const state = createTask(
      freshState(T_TODAY),
      { title: 'Doku', category: 'Studium', weight: 'big', checklist: ['Lesen', 'Zusammenfassen'], routine: true },
      T_TODAY,
    );
    const task = state.tasks[0];
    expect(task.status).toBe('focus');
    expect(task.routine).toBe(true);
    expect(task.checklist).toHaveLength(2);
    expect(task.checklist[0].done).toBe(false);
    expect(new Set([task.id, ...task.checklist.map((c) => c.id)]).size).toBe(3);
    expect(task.doneAtMs).toBeNull();
  });

  it('createTask in den Vorrat (status backlog)', () => {
    const state = withTask(freshState(T_TODAY), { title: 'Backlog-Sache', status: 'backlog' });
    expect(state.tasks[0].status).toBe('backlog');
  });

  it('editTask: Titel, Gewicht, Routine; Checklisten-Ersatz setzt Haken bewusst zurueck', () => {
    let state = withTask(freshState(T_TODAY), { title: 'Alt', checklist: ['A', 'B'] });
    const task = state.tasks[0];
    state = checkSubItem(state, task.id, task.checklist[0].id).state;
    expect(state.tasks[0].checklist[0].done).toBe(true);
    const edited = editTask(state, task.id, { title: 'Neu', weight: 'big', checklistLabels: ['A', 'B'] }, T_TODAY + 1);
    expect(edited.tasks[0].title).toBe('Neu');
    expect(edited.tasks[0].weight).toBe('big');
    expect(edited.tasks[0].checklist.every((c) => !c.done)).toBe(true);
  });

  it('deleteTask: nur offene; Erledigt-Log bleibt unantastbar', () => {
    let state = withTask(freshState(T_TODAY), { title: 'Offen' }, { title: 'Fertig' });
    const done = state.tasks[1];
    state = completeTask(state, done.id, T_TODAY + 10).state;
    const afterDelete = deleteTask(state, done.id);
    expect(afterDelete).toBe(state); // erledigte nicht loeschbar
    const open = state.tasks.find((t) => t.title === 'Offen');
    const removed = deleteTask(state, open!.id);
    expect(removed.tasks.map((t) => t.title)).toEqual(['Fertig']);
  });
});

describe('completeTask: Buchung exakt (REQ-GJ-62)', () => {
  it('Standard Rang 1 ohne Boni: +75 Bauteile, +2 Zellen, +40 XP (exakt)', () => {
    const state = withTask(freshState(T_TODAY), { title: 'Standard' });
    const booking = completeTask(state, state.tasks[0].id, T_TODAY + 5);
    expect(booking.parts).toBe(75);
    expect(booking.cells).toBe(2);
    expect(booking.xp).toBe(40);
    expect(booking.rankedUp).toBe(false);
    expect(booking.state.resources).toEqual({ parts: 75, cells: 5, stardust: 0 });
    expect(booking.state.xp).toBe(40);
  });

  it('Kleiner Schritt +30/1/15, Grosser Brocken +180/4/100', () => {
    const s = withTask(freshState(T_TODAY), { weight: 'small' });
    const bSmall = completeTask(s, s.tasks[0].id, T_TODAY);
    expect([bSmall.parts, bSmall.cells, bSmall.xp]).toEqual([30, 1, 15]);
    const big = withTask(freshState(T_TODAY), { weight: 'big' });
    const bBig = completeTask(big, big.tasks[0].id, T_TODAY);
    expect([bBig.parts, bBig.cells, bBig.xp]).toEqual([180, 4, 100]);
  });

  it('Rang 3: floor(75 · 1,10) = 82 Bauteile, Zellen GANZ 2, XP floor(40 · 1) = 40', () => {
    const state = withTask({ ...freshState(T_TODAY), rank: 3 }, { title: 'Standard' });
    const booking = completeTask(state, state.tasks[0].id, T_TODAY);
    expect(booking.parts).toBe(82);
    expect(booking.cells).toBe(2);
    expect(booking.xp).toBe(40);
  });

  it('Resonanz-Spule: floor(75 · 1,20) = 90 — Zellen bleiben GANZ 2', () => {
    const state = withTask(withModules(freshState(T_TODAY), 'resonanzSpule'), { title: 'Standard' });
    const booking = completeTask(state, state.tasks[0].id, T_TODAY);
    expect(booking.parts).toBe(90);
    expect(booking.cells).toBe(2);
  });

  it('Rang-Aufstieg bei XP-Ueberschreitung mit Uebertrag (100/282/...)', () => {
    let state = freshState(T_TODAY);
    for (let i = 0; i < 3; i += 1) {
      state = withTask(state, { title: `T${i}` });
      state = completeTask(state, state.tasks[i].id, T_TODAY + i).state;
    }
    // 3 x 40 = 120 XP: 100 fuer Rang 1 => Rang 2 mit 20 XP Rest.
    expect(state.rank).toBe(2);
    expect(state.xp).toBe(20);
  });

  it('Erledigt-Log chronologisch, neueste zuerst; Abschluss aus dem Vorrat moeglich', () => {
    let state = withTask(freshState(T_TODAY), { title: 'A' }, { title: 'B', status: 'backlog' });
    state = completeTask(state, state.tasks[0].id, T_TODAY + 1).state;
    state = completeTask(state, state.tasks[1].id, T_TODAY + 2).state;
    expect(taskIds(state, 'done')).toEqual(['B', 'A']);
    expect(state.tasks[0].doneAtMs).toBe(T_TODAY + 2);
    expect(state.tasks[1].doneAtMs).toBe(T_TODAY + 1);
  });

  it('Doppel-Abschluss und unbekannte Id sind No-Ops', () => {
    const state = withTask(freshState(T_TODAY), { title: 'A' });
    const once = completeTask(state, state.tasks[0].id, T_TODAY);
    const twice = completeTask(once.state, state.tasks[0].id, T_TODAY + 1);
    expect(twice.state).toBe(once.state);
    expect(completeTask(state, 'gibts-nicht', T_TODAY).state).toBe(state);
  });
});

describe('checkSubItem: +10/+5 mit Aufgaben-Blockung (REQ-GJ-62)', () => {
  it('Basis: +10 Bauteile, +5 XP, KEINE Zellen', () => {
    const state = withTask(freshState(T_TODAY), { checklist: ['Eins', 'Zwei'] });
    const item = state.tasks[0].checklist[0];
    const booking = checkSubItem(state, state.tasks[0].id, item.id);
    expect(booking.parts).toBe(10);
    expect(booking.xp).toBe(5);
    expect(booking.cells).toBe(0);
    expect(booking.state.resources).toEqual({ parts: 10, cells: 3, stardust: 0 });
    expect(booking.state.tasks[0].checklist[0].done).toBe(true);
  });

  it('Resonanz-Spule: floor(10 · 1,20) = 12; Aether-Fokus XP: floor(5 · 1,20) = 6', () => {
    const state = withTask(withModules(freshState(T_TODAY), 'resonanzSpule', 'aetherFokus'), { checklist: ['Eins'] });
    const item = state.tasks[0].checklist[0];
    const booking = checkSubItem(state, state.tasks[0].id, item.id);
    expect(booking.parts).toBe(12);
    expect(booking.xp).toBe(6);
  });

  it('Doppeltes Abhaken ist ein No-Op; un-finish existiert nicht', () => {
    const state = withTask(freshState(T_TODAY), { checklist: ['Eins'] });
    const item = state.tasks[0].checklist[0];
    const once = checkSubItem(state, state.tasks[0].id, item.id);
    const twice = checkSubItem(once.state, state.tasks[0].id, item.id);
    expect(twice.state).toBe(once.state);
    expect(twice.parts).toBe(0);
  });
});

describe('Routine-Rollover ohne Strafe (REQ-GJ-61)', () => {
  it('offene Routine von gestern kehrt heute in den Vorrat zurueck', () => {
    const state = withTask(freshState(T_TODAY), {
      title: 'Routine',
      routine: true,
      createdAtMs: T_YESTERDAY,
    });
    const out = rolloverRoutines(state, ISO_TODAY);
    expect(out.changed).toBe(true);
    expect(out.state.tasks[0].status).toBe('backlog');
    expect(out.state.tasks[0].routine).toBe(true);
  });

  it('Nicht-Routinen bleiben im Fokus; erledigte Routinen bleiben im Log', () => {
    let state = withTask(
      freshState(T_TODAY),
      { title: 'Frei', createdAtMs: T_YESTERDAY },
      { title: 'Routine-Fertig', routine: true, createdAtMs: T_YESTERDAY },
    );
    const done = state.tasks[1];
    state = completeTask(state, done.id, T_YESTERDAY + 100).state;
    const out = rolloverRoutines(state, ISO_TODAY);
    expect(out.changed).toBe(false);
    expect(taskIds(out.state, 'focus')).toEqual(['Frei']);
    expect(taskIds(out.state, 'done')).toEqual(['Routine-Fertig']);
  });

  it('heute angelegte Routinen bleiben heute im Fokus (kein vorzeitiger Rollover)', () => {
    const state = withTask(freshState(T_TODAY), { title: 'Heute-Routine', routine: true });
    const out = rolloverRoutines(state, ISO_TODAY);
    expect(out.changed).toBe(false);
    expect(out.state.tasks[0].status).toBe('focus');
  });

  it('idempotent: zweiter Lauf am selben Tag aendert nichts (Referenz bleibt)', () => {
    const state = withTask(freshState(T_TODAY), { title: 'Routine', routine: true, createdAtMs: T_YESTERDAY });
    const first = rolloverRoutines(state, ISO_TODAY);
    const second = rolloverRoutines(first.state, ISO_TODAY);
    expect(second.changed).toBe(false);
    expect(second.state).toBe(first.state);
  });

  it('keine Straf- oder Streak-Felder im Ergebnis-Zustand (NREF)', () => {
    const out = rolloverRoutines(withTask(freshState(T_TODAY), { routine: true, createdAtMs: T_YESTERDAY }), ISO_TODAY);
    const keys = new Set(Object.keys(out.state));
    for (const banned of ['streak', 'penalty', 'decay', 'verfall', 'punished']) {
      expect(keys.has(banned)).toBe(false);
    }
  });

  it('dayIsoOf bildet UTC-Tage ab', () => {
    expect(dayIsoOf(T_TODAY)).toBe(ISO_TODAY);
    expect(dayIsoOf(T_YESTERDAY)).toBe('2026-12-16');
  });
});

describe('moveTaskUp/Down + promoteBacklog: Listenfuehrung (REQ-GJ-61)', () => {
  it('moveTaskUp/Down tauschen Positionen NUR in der Heute-Liste', () => {
    const state = withTask(freshState(T_TODAY), { title: 'A' }, { title: 'B' }, { title: 'C' });
    const a = state.tasks[0];
    const b = state.tasks[1];
    const c = state.tasks[2];
    expect(taskIds(moveTaskUp(state, b.id), 'focus')).toEqual(['B', 'A', 'C']);
    expect(taskIds(moveTaskDown(state, b.id), 'focus')).toEqual(['A', 'C', 'B']);
    expect(taskIds(moveTaskUp(state, c.id), 'focus')).toEqual(['A', 'C', 'B']);
    expect(taskIds(moveTaskUp(state, a.id), 'focus')).toEqual(['A', 'B', 'C']); // erster: No-Op
    expect(taskIds(moveTaskDown(state, c.id), 'focus')).toEqual(['A', 'B', 'C']); // letzter: No-Op
  });

  it('Grenzen: erster hoch / letzter runter sind No-Ops (Referenz-Stabilitaet)', () => {
    const state = withTask(freshState(T_TODAY), { title: 'A' }, { title: 'B' });
    expect(moveTaskUp(state, state.tasks[0].id)).toBe(state);
    expect(moveTaskDown(state, state.tasks[1].id)).toBe(state);
  });

  it('promoteBacklog: 1 Klick, ans ENDE der Heute-Liste', () => {
    const state = withTask(
      freshState(T_TODAY),
      { title: 'A' },
      { title: 'B', status: 'backlog' },
      { title: 'C' },
      { title: 'D', status: 'backlog' },
    );
    const promoted = promoteBacklog(state, state.tasks[1].id);
    expect(taskIds(promoted, 'focus')).toEqual(['A', 'C', 'B']);
    const promotedD = promoteBacklog(promoted, state.tasks[3].id);
    expect(taskIds(promotedD, 'focus')).toEqual(['A', 'C', 'B', 'D']);
  });

  it('promoteBacklog auf Focus-Aufgabe ist ein No-Op', () => {
    const state = withTask(freshState(T_TODAY), { title: 'A' });
    expect(promoteBacklog(state, state.tasks[0].id)).toBe(state);
  });

  it('Bewegungen in Vorrat/Erledigt sind No-Ops (nur Heute-Liste sortierbar)', () => {
    let state = withTask(freshState(T_TODAY), { title: 'B1', status: 'backlog' }, { title: 'B2', status: 'backlog' });
    expect(moveTaskUp(state, state.tasks[0].id)).toBe(state);
    expect(moveTaskDown(state, state.tasks[0].id)).toBe(state);
    const done = withTask(state, { title: 'Fertig' });
    const completed = completeTask(done, done.tasks[2].id, T_TODAY).state;
    expect(moveTaskUp(completed, completed.tasks[0].id)).toBe(completed);
  });
});
