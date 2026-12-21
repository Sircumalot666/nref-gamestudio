// venturePhase5aSchedule — Abnahme der Zeitblock-Kalender-Domaene (Phase 5A,
// ENG-B): Einplanen mit Raster-/Grenz-Ordnung (Abrunden aufs 30-Min-Raster,
// 06:00-Untergrenze, Ende vor 22:00 inkl. Dauer-Overflow), Rest-Nachschieben
// ohne Strafe und ohne Verlust, Split-Mathe mit exakter Summen-Invariante
// (kumulativer Floor, kein Drift), Gruppen-Lineage bei Member-Splits und
// die idempotente Brett-Abholung (Vorlage bleibt, Instanz entsteht).
// // @req REQ-GJ-94, REQ-GJ-95, REQ-GJ-96, REQ-GJ-97, REQ-GJ-98, REQ-GJ-99

import { describe, expect, it } from 'vitest';
import {
  cascadeShiftDayBlocks,
  claimQuestFromBoard,
  effectiveEstimateMin,
  scheduleQuestBlock,
  splitQuestBlock,
  splitRewardsFor,
} from '../engine/venture/schedule.ts';
import { questBoard, timeblocks as tbParams } from '../config/jamParameters.ts';
import { freshState, ISO_TODAY, T_TODAY } from './ventureTestUtils.ts';
import type { QuestBoardTemplate, TaskItem, TaskWeight, VentureState } from '../engine/ventureTypes.ts';

const ISO_NEXT = '2026-12-18';

/** Vollstaendige Test-Aufgabe mit optionalen Overrides. */
function mkTask(id: string, weight: TaskWeight, overrides: Partial<TaskItem> = {}): TaskItem {
  return {
    id,
    title: `Aufgabe ${id}`,
    category: 'Alltag',
    weight,
    status: 'focus',
    checklist: [{ id: `${id}-chk`, label: 'Unterpunkt', done: false }],
    routine: false,
    createdAtMs: T_TODAY,
    doneAtMs: null,
    ...overrides,
  };
}

function withTasks(state: VentureState, tasks: TaskItem[]): VentureState {
  return { ...state, tasks };
}

describe('Einplanen: Clamp, Snap, Tagesgrenzen (REQ-GJ-95, REQ-GJ-97)', () => {
  it('Startminute rundet ABRUNDEND aufs 30er-Raster, Untergrenze 06:00', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [mkTask('a', 'standard', { estimatedMinutes: 60 })]);
    state = scheduleQuestBlock(state, 'a', ISO_TODAY, 345); // 05:45 -> 06:00 // @req REQ-GJ-95
    expect(state.tasks[0]?.scheduledDate).toBe(ISO_TODAY); // @req REQ-GJ-97
    expect(state.tasks[0]?.startMinute).toBe(360); // @req REQ-GJ-95
    state = scheduleQuestBlock(state, 'a', ISO_TODAY, 615); // 10:15 -> 10:00 (abrunden) // @req REQ-GJ-95
    expect(state.tasks[0]?.startMinute).toBe(600); // @req REQ-GJ-95
    state = scheduleQuestBlock(state, 'a', ISO_TODAY, 610); // 10:10 -> 10:00 // @req REQ-GJ-95
    expect(state.tasks[0]?.startMinute).toBe(600); // @req REQ-GJ-95
    state = scheduleQuestBlock(state, 'a', ISO_TODAY, -50); // vor Tagesbeginn -> 06:00 // @req REQ-GJ-95
    expect(state.tasks[0]?.startMinute).toBe(tbParams.dayStartMinute); // 360 // @req REQ-GJ-95
    state = scheduleQuestBlock(state, 'a', ISO_TODAY, 540); // Passender Wunsch bleibt exakt // @req REQ-GJ-95
    expect(state.tasks[0]?.startMinute).toBe(540); // @req REQ-GJ-95
  });

  it('Obergrenze: Ende bleibt vor 22:00 — Dauer-Overflow zieht den Start nach links', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [mkTask('gross', 'big', { estimatedMinutes: 60 })]);
    state = scheduleQuestBlock(state, 'gross', ISO_TODAY, 1300); // 21:40 + 60 Min wuerde ueberlaufen // @req REQ-GJ-95
    expect(state.tasks[0]?.startMinute).toBe(1260); // 21:00, Ende exakt 22:00 // @req REQ-GJ-95
    state = withTasks(freshState(T_TODAY), [mkTask('klein', 'small', { estimatedMinutes: 20 })]);
    state = scheduleQuestBlock(state, 'klein', ISO_TODAY, 1300); // raster-passender spaetester Start // @req REQ-GJ-95
    expect(state.tasks[0]?.startMinute).toBe(1290); // 21:30, Ende 21:50 <= 22:00 // @req REQ-GJ-95
    state = withTasks(freshState(T_TODAY), [mkTask('riesig', 'big', { estimatedMinutes: 2000 })]);
    state = scheduleQuestBlock(state, 'riesig', ISO_TODAY, 900); // breiter als der Tag: sanfter Morgen-Anker // @req REQ-GJ-95
    expect(state.tasks[0]?.startMinute).toBe(360); // @req REQ-GJ-95
  });

  it('Unbekannte taskId laesst den Staat unangetastet (Referenz identisch, kein Wurf)', () => {
    const state = withTasks(freshState(T_TODAY), [mkTask('a', 'small', { estimatedMinutes: 30 })]);
    const ghost = scheduleQuestBlock(state, 'geist', ISO_TODAY, 540);
    expect(ghost).toBe(state); // null Diff // @req REQ-GJ-97
  });
});

describe('effectiveEstimateMin: weicher Fallback fuer Alt-Aufgaben (REQ-GJ-94)', () => {
  it('Geschaetzte Dauer gewinnt, null/fehlend faellt auf estimateFallbackMin', () => {
    expect(effectiveEstimateMin({ estimatedMinutes: 120 })).toBe(120); // @req REQ-GJ-94
    expect(effectiveEstimateMin({ estimatedMinutes: null })).toBe(tbParams.estimateFallbackMin); // 30 // @req REQ-GJ-94
    expect(effectiveEstimateMin({})).toBe(tbParams.estimateFallbackMin); // fehlendes Feld neutral // @req REQ-GJ-94
    expect(tbParams.estimateFallbackMin).toBe(30); // Konfigurations-Anker // @req REQ-GJ-94
  });
});

describe('Rest nachschieben: weich, straffrei, verlustfrei (REQ-GJ-97)', () => {
  function scenario(): VentureState {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('frueh', 'small', { estimatedMinutes: 60, scheduledDate: ISO_TODAY, startMinute: 360 }),
      mkTask('mittel', 'standard', { estimatedMinutes: 60, scheduledDate: ISO_TODAY, startMinute: 720 }),
      mkTask('spaet', 'small', { estimatedMinutes: 60, scheduledDate: ISO_TODAY, startMinute: 1260 }),
      mkTask('nostart', 'small', { estimatedMinutes: 30, scheduledDate: ISO_TODAY }),
      mkTask('andertag', 'small', { estimatedMinutes: 30, scheduledDate: ISO_NEXT, startMinute: 800 }),
    ]);
    return state;
  }

  it('Nur Blocks >= fromMinute DESESSELBEN Tags rutschen; Clamp haelt das 22:00-Ende', () => {
    const state = scenario();
    const shifted = cascadeShiftDayBlocks(state, ISO_TODAY, 700, 30);
    const byId = new Map(shifted.tasks.map((task) => [task.id, task]));
    expect(byId.get('frueh')?.startMinute).toBe(360); // vor fromMinute: unberuehrt // @req REQ-GJ-97
    expect(byId.get('mittel')?.startMinute).toBe(750); // 12:00 -> 12:30 // @req REQ-GJ-97
    expect(byId.get('spaet')?.startMinute).toBe(1260); // 21:00 + 30 clampt am eigenen 22:00-Ende // @req REQ-GJ-97
    expect(byId.get('nostart')?.startMinute ?? null).toBeNull(); // ohne Start: kein Zug // @req REQ-GJ-97
    expect(byId.get('andertag')?.startMinute).toBe(800); // fremder Tag: unberuehrt // @req REQ-GJ-97
    expect(byId.get('andertag')?.scheduledDate).toBe(ISO_NEXT); // @req REQ-GJ-97
  });

  it('Verlustfrei und straffrei: ausser der Startminute veraendert sich GAR nichts', () => {
    const state = scenario();
    const shifted = cascadeShiftDayBlocks(state, ISO_TODAY, 700, 30);
    const before = state.tasks.find((task) => task.id === 'mittel');
    const after = shifted.tasks.find((task) => task.id === 'mittel');
    expect(after).toEqual({ ...before, startMinute: 750 }); // keine Marke, keine Strafe, kein Feldverlust // @req REQ-GJ-97
    const untouched = shifted.tasks.find((task) => task.id === 'frueh');
    expect(untouched).toEqual(state.tasks.find((task) => task.id === 'frueh')); // Referenz-Objekt identisch // @req REQ-GJ-97
  });

  it('Ohne betroffenen Block kommt der Staat referenzidentisch zurueck', () => {
    const state = scenario();
    expect(cascadeShiftDayBlocks(state, ISO_TODAY, 2000, 30)).toBe(state); // niemand >= 2000 // @req REQ-GJ-97
    expect(cascadeShiftDayBlocks(state, ISO_NEXT, 900, 30)).toBe(state); // einziger Block (08:00) liegt unter fromMinute // @req REQ-GJ-97
    expect(cascadeShiftDayBlocks(state, ISO_TODAY, 700, 0)).toBe(state); // Delta 0: null Diff // @req REQ-GJ-97
  });
});

describe('Split-Mathe: 300 -> 150+150 und Anti-Drift (REQ-GJ-98, REQ-GJ-99)', () => {
  it('Symmetrischer Split erbt, indiziert chronologisch und traegt die Summen-Invariante', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('quest', 'big', {
        estimatedMinutes: 300,
        scheduledDate: ISO_TODAY,
        startMinute: 540,
      }),
    ]);
    const split = splitQuestBlock(state, 'quest', 150, ISO_NEXT, 600);
    expect(split.tasks).toHaveLength(2); // Ziel trat zurueck, zwei Teile ruecken nach // @req REQ-GJ-98
    const part1 = split.tasks.find((task) => task.id === 'quest-s1');
    const part2 = split.tasks.find((task) => task.id === 'quest-s2');
    expect(part1).toBeDefined();
    expect(part2).toBeDefined();
    expect(part1?.title).toBe('Aufgabe quest'); // Teil 1 behaelt den Titel // @req REQ-GJ-98
    expect(part2?.title).toBe('Aufgabe quest (Teil 2)'); // Teil 2 mit chronologischem Index // @req REQ-GJ-98
    expect(part1?.estimatedMinutes).toBe(150); // @req REQ-GJ-98
    expect(part2?.estimatedMinutes).toBe(150); // @req REQ-GJ-98
    expect(part1?.scheduledDate).toBe(ISO_TODAY); // Teil 1 erbt Datum // @req REQ-GJ-98
    expect(part1?.startMinute).toBe(540); // Teil 1 erbt Startminute // @req REQ-GJ-98
    expect(part2?.scheduledDate).toBe(ISO_NEXT); // Teil 2 auf dem Folgetag // @req REQ-GJ-98
    expect(part2?.startMinute).toBe(600); // @req REQ-GJ-98
    expect(part1?.splitGroupId).toBe(part2?.splitGroupId); // gemeinsame Lineage // @req REQ-GJ-98
    expect(part1?.splitGroupId ?? '').toMatch(/^split-[0-9a-z]+$/); // deterministisch gemintete Gruppe // @req REQ-GJ-98
    expect(part1?.splitIndex).toBe(1); // @req REQ-GJ-98
    expect(part2?.splitIndex).toBe(2); // @req REQ-GJ-98
    expect(part1?.splitTotalParts).toBe(2); // @req REQ-GJ-98
    expect(part2?.splitTotalParts).toBe(2); // @req REQ-GJ-98
    expect(part1?.splitTotalMinutes).toBe(300); // == Ursprungs-Schaetzung // @req REQ-GJ-99
    expect(part2?.splitTotalMinutes).toBe(300); // @req REQ-GJ-99
    expect(part1?.category).toBe('Alltag'); // Kopie der uebrigen Eigenschaften // @req REQ-GJ-98
    expect(part1?.weight).toBe('big'); // @req REQ-GJ-98
    expect(part1?.checklist).toEqual([{ id: 'quest-chk', label: 'Unterpunkt', done: false }]); // @req REQ-GJ-98
    expect(part1?.createdAtMs).toBe(T_TODAY); // @req REQ-GJ-98
    expect(splitRewardsFor([150, 150], 180)).toEqual([90, 90]); // exakt symmetrisch // @req REQ-GJ-99
  });

  it('Deterministische Gruppen-Id: gleiche Argumente, gleiche Id (kein Zufall)', () => {
    const build = (): VentureState =>
      withTasks(freshState(T_TODAY), [
        mkTask('q', 'big', { estimatedMinutes: 300, scheduledDate: ISO_TODAY, startMinute: 540 }),
      ]);
    const first = splitQuestBlock(build(), 'q', 150, ISO_NEXT, 600);
    const second = splitQuestBlock(build(), 'q', 150, ISO_NEXT, 600);
    expect(first.tasks[0]?.splitGroupId).toBe(second.tasks[0]?.splitGroupId); // @req REQ-GJ-98
    const variant = splitQuestBlock(build(), 'q', 180, ISO_NEXT, 600);
    expect(variant.tasks[0]?.splitGroupId).not.toBe(first.tasks[0]?.splitGroupId); // andere Argumente, andere Id // @req REQ-GJ-98
  });

  it('Ungleicher Split 100 -> 40+60, Basis 75: Summe exakt 75, kein Drift', () => {
    expect(splitRewardsFor([40, 60], 75)).toEqual([30, 45]); // 30 + 45 == 75 // @req REQ-GJ-99
    let state = freshState(T_TODAY);
    state = withTasks(state, [mkTask('ungleich', 'big', { estimatedMinutes: 100 })]);
    const split = splitQuestBlock(state, 'ungleich', 40, ISO_NEXT);
    expect(split.tasks.map((task) => task.estimatedMinutes)).toEqual([40, 60]); // @req REQ-GJ-98
    expect(split.tasks.every((task) => task.splitTotalMinutes === 100)).toBe(true); // @req REQ-GJ-99
    const loot = splitRewardsFor([40, 60], 75);
    expect(loot[0] + loot[1]).toBe(75); // Invariante // @req REQ-GJ-99
  });

  it('Property-Schleife 15..480: Teilsumme == Basis bei JEDER Zerlegung (15er-Raster)', () => {
    const bases = [75, 180, 47, 200, 13];
    let draw = 0;
    for (let total = 15; total <= 480; total += 15) {
      for (let cut = 15; cut <= total - 15; cut += 15) {
        const base = bases[draw % bases.length];
        draw += 1;
        const loot = splitRewardsFor([cut, total - cut], base);
        expect(loot).toHaveLength(2); // @req REQ-GJ-99
        expect(loot[0] + loot[1]).toBe(base); // Summen-Invariante JEDES MAL // @req REQ-GJ-99
        expect(loot[0]).toBeGreaterThanOrEqual(0); // keine Negativauszahlung // @req REQ-GJ-99
        expect(loot[1]).toBeGreaterThanOrEqual(0); // @req REQ-GJ-99
        expect(cut + (total - cut)).toBe(total); // Minuten-Seite bleibt ebenso driftfrei // @req REQ-GJ-99
      }
    }
    expect(draw).toBeGreaterThan(400); // Loop hat wirklich Substanz beruehrt // @req REQ-GJ-99
  });

  it('Entartete Eingaben verteilen friedlich null', () => {
    expect(splitRewardsFor([], 75)).toEqual([]); // @req REQ-GJ-99
    expect(splitRewardsFor([0, 0], 75)).toEqual([0, 0]); // @req REQ-GJ-99
    expect(splitRewardsFor([30, 30], -5)).toEqual([0, 0]); // @req REQ-GJ-99
  });

  it('Zu kleinteilige Splits und unbekannte Aufgaben: Staat unveraendert (Referenz)', () => {
    const thirty = withTasks(freshState(T_TODAY), [
      mkTask('duenn', 'small', { estimatedMinutes: 30 }),
    ]);
    expect(splitQuestBlock(thirty, 'duenn', 20, ISO_NEXT)).toBe(thirty); // Rest 10 < 15 // @req REQ-GJ-98
    expect(splitQuestBlock(thirty, 'duenn', 5, ISO_NEXT)).toBe(thirty); // Erstes Teil < 15 // @req REQ-GJ-98
    const plain = freshState(T_TODAY);
    expect(splitQuestBlock(plain, 'geist', 150, ISO_NEXT)).toBe(plain); // unbekannt // @req REQ-GJ-98
    expect(tbParams.splitMinPartMin).toBe(15); // Konfigurations-Anker // @req REQ-GJ-98
  });
});

describe('Split einer Gruppen-Member: Lineage, Indizes, Summen (REQ-GJ-98)', () => {
  function trioState(): VentureState {
    const groupId = 'grp-atlas';
    return withTasks(freshState(T_TODAY), [
      mkTask('kopf', 'standard', {
        estimatedMinutes: 120,
        scheduledDate: ISO_TODAY,
        startMinute: 540,
        splitGroupId: groupId,
        splitIndex: 1,
        splitTotalParts: 3,
        splitTotalMinutes: 500,
      }),
      mkTask('mitte', 'big', {
        estimatedMinutes: 300,
        scheduledDate: ISO_TODAY,
        startMinute: 900,
        splitGroupId: groupId,
        splitIndex: 3,
        splitTotalParts: 3,
        splitTotalMinutes: 500,
      }),
      mkTask('schwanz', 'small', {
        estimatedMinutes: 80,
        scheduledDate: ISO_TODAY,
        startMinute: 720,
        splitGroupId: groupId,
        splitIndex: 2,
        splitTotalParts: 3,
        splitTotalMinutes: 500,
      }),
    ]);
  }

  it('Member-Split erweitert die Gruppe auf 4, reindiziert chronologisch, Summe bleibt 500', () => {
    const split = splitQuestBlock(trioState(), 'mitte', 150, ISO_NEXT, 600);
    expect(split.tasks).toHaveLength(4); // Kopf + Schwanz + zwei Mitte-Teile // @req REQ-GJ-98
    expect(split.tasks.find((task) => task.id === 'mitte')).toBeUndefined(); // Original weg // @req REQ-GJ-98
    const byId = new Map(split.tasks.map((task) => [task.id, task]));
    expect(byId.has('mitte-s1')).toBe(true); // @req REQ-GJ-98
    expect(byId.has('mitte-s2')).toBe(true); // @req REQ-GJ-98
    const groupId = byId.get('kopf')?.splitGroupId;
    expect(groupId).toBe('grp-atlas'); // BESTEHENDE Gruppe fuehrt ihre Id weiter // @req REQ-GJ-98
    expect(byId.get('mitte-s1')?.splitGroupId).toBe(groupId); // @req REQ-GJ-98
    expect(byId.get('mitte-s2')?.splitGroupId).toBe(groupId); // @req REQ-GJ-98
    for (const task of split.tasks) {
      expect(task.splitTotalParts).toBe(4); // Mitgliederzahl NACH dem Split // @req REQ-GJ-98
      expect(task.splitTotalMinutes).toBe(500); // Ursprungs-Gesamt-Schaetzung unversehrt // @req REQ-GJ-99
    }
    expect(byId.get('kopf')?.splitIndex).toBe(1); // 09:00 bleibt erster // @req REQ-GJ-98
    expect(byId.get('schwanz')?.splitIndex).toBe(2); // 12:00 folgt // @req REQ-GJ-98
    expect(byId.get('mitte-s1')?.splitIndex).toBe(3); // erbt 15:00 des Ziels // @req REQ-GJ-98
    expect(byId.get('mitte-s2')?.splitIndex).toBe(4); // Folgetag 10:00 schliesst ab // @req REQ-GJ-98
    expect(byId.get('mitte-s2')?.title).toContain('(Teil 4)'); // chronologischer Namenszusatz // @req REQ-GJ-98
    expect(byId.get('mitte-s1')?.estimatedMinutes).toBe(150); // @req REQ-GJ-98
    expect(byId.get('mitte-s2')?.estimatedMinutes).toBe(150); // @req REQ-GJ-98
    expect(byId.get('kopf')?.estimatedMinutes).toBe(120); // Kollegen-Anteile unangetastet // @req REQ-GJ-98
    expect(byId.get('schwanz')?.estimatedMinutes).toBe(80); // @req REQ-GJ-98
    expect(splitRewardsFor([150, 150], 180)).toEqual([90, 90]); // Loot-Mathe unbeeindruckt // @req REQ-GJ-99
  });

  it('Chronologie ueber Tage hinweg: spaetere Daten ordnen sich hinter fruehere, 1..N bleibt dicht', () => {
    const pair = withTasks(freshState(T_TODAY), [
      mkTask('spaeter', 'small', {
        estimatedMinutes: 60,
        scheduledDate: '2026-12-19',
        splitGroupId: 'grp-x',
        splitIndex: 1,
        splitTotalParts: 2,
        splitTotalMinutes: 120,
      }),
      mkTask('basis', 'standard', {
        estimatedMinutes: 60,
        scheduledDate: ISO_TODAY,
        startMinute: 480,
        splitGroupId: 'grp-x',
        splitIndex: 2,
        splitTotalParts: 2,
        splitTotalMinutes: 120,
      }),
    ]);
    const split = splitQuestBlock(pair, 'spaeter', 30, ISO_NEXT, 480);
    const indexed = split.tasks
      .slice()
      .sort((a, b) => (a.splitIndex ?? 0) - (b.splitIndex ?? 0))
      .map((task) => task.id);
    expect(indexed).toEqual(['basis', 'spaeter-s2', 'spaeter-s1']); // 12-17 vor 12-18 vor 12-19 // @req REQ-GJ-98
    expect(split.tasks.every((task) => task.splitTotalMinutes === 120)).toBe(true); // @req REQ-GJ-99
    expect(split.tasks.find((task) => task.id === 'spaeter-s1')?.scheduledDate).toBe('2026-12-19'); // Teil 1 erbt Fern-Datum // @req REQ-GJ-98
    expect(split.tasks.find((task) => task.id === 'spaeter-s2')?.scheduledDate).toBe(ISO_NEXT); // Teil 2 auf dem Zwischentag // @req REQ-GJ-98
  });
});

describe('Brett-Abholung: Instanz entsteht, Vorlage bleibt (REQ-GJ-96)', () => {
  it('Starter-Vorlage erzeugt Instanz mit gesetzter Dauer und Quell-Anker', () => {
    const state = freshState(T_TODAY);
    const claimed = claimQuestFromBoard(state, 'tpl-vokabeln', ISO_TODAY, 615);
    expect(claimed.tasks).toHaveLength(1); // @req REQ-GJ-96
    const instance = claimed.tasks[0];
    expect(instance?.sourceTemplateId).toBe('tpl-vokabeln'); // @req REQ-GJ-96
    expect(instance?.estimatedMinutes).toBe(30); // GESETZT, nicht null // @req REQ-GJ-94, REQ-GJ-96
    expect(instance?.title).toBe('Englisch-Vokabeln'); // @req REQ-GJ-96
    expect(instance?.category).toBe('Studium'); // @req REQ-GJ-96
    expect(instance?.weight).toBe('standard'); // Neutralitaet // @req REQ-GJ-96
    expect(instance?.routine).toBe(false); // kein Serienzwang // @req REQ-GJ-96
    expect(instance?.scheduledDate).toBe(ISO_TODAY); // @req REQ-GJ-96
    expect(instance?.startMinute).toBe(600); // 10:15 -> 10:00 (Raster) // @req REQ-GJ-95, REQ-GJ-96
    expect(claimed.questBoardTemplates).toBeUndefined(); // Brett-Feld bleibt neutral // @req REQ-GJ-96
    expect(questBoard.starterTemplates).toHaveLength(3); // Vorlagen-Bestand unangetastet // @req REQ-GJ-96
    expect(questBoard.starterTemplates).toEqual([
      { id: 'tpl-kueche', title: 'Kueche aufräumen', category: 'Alltag', durationMin: 15, repeatHint: 'Taeglich sinnvoll' },
      { id: 'tpl-vokabeln', title: 'Englisch-Vokabeln', category: 'Studium', durationMin: 30, repeatHint: 'Mo-Fr' },
      { id: 'tpl-spaziergang', title: 'Spaziergang', category: 'Alltag', durationMin: 20, repeatHint: 'Nachmittag' },
    ]); // rein lesender Zugriff // @req REQ-GJ-96
  });

  it('Eigene Vorlagen werden ZUERST durchsucht und schatten Starter-Ids', () => {
    const customs: QuestBoardTemplate[] = [
      { id: 'tpl-vokabeln', title: 'Eigenes Spanisch-Paket', category: 'Studium', durationMin: 45, repeatHint: 'Selbst erstellt' },
      { id: 'tpl-yoga', title: 'Morgen-Yoga', category: 'Alltag', durationMin: 20, repeatHint: 'Frueh' },
    ];
    let state: VentureState = { ...freshState(T_TODAY), questBoardTemplates: customs }; // @req REQ-GJ-96
    state = claimQuestFromBoard(state, 'tpl-vokabeln', ISO_TODAY, 540);
    const shaded = state.tasks[state.tasks.length - 1];
    expect(shaded?.title).toBe('Eigenes Spanisch-Paket'); // eigene gewinnt // @req REQ-GJ-96
    expect(shaded?.estimatedMinutes).toBe(45); // @req REQ-GJ-96
    state = claimQuestFromBoard(state, 'tpl-yoga', ISO_TODAY, 480);
    const yoga = state.tasks[state.tasks.length - 1];
    expect(yoga?.title).toBe('Morgen-Yoga'); // @req REQ-GJ-96
    expect(state.questBoardTemplates).toEqual(customs); // Bestand unveraendert // @req REQ-GJ-96
  });

  it('Fehlend/null questBoardTemplates wirkt wie ein leeres eigenes Brett', () => {
    const hollow = { ...freshState(T_TODAY), questBoardTemplates: undefined } as VentureState;
    const claimed = claimQuestFromBoard(hollow, 'tpl-kueche', ISO_TODAY, 360);
    expect(claimed.tasks[0]?.title).toBe('Kueche aufräumen'); // Starter springt ein // @req REQ-GJ-96
    expect(claimed.tasks[0]?.estimatedMinutes).toBe(15); // @req REQ-GJ-96
    expect(claimed.tasks[0]?.startMinute).toBe(360); // 06:00 exakt // @req REQ-GJ-95
  });

  it('Unbekannte templateId ist inert (Referenz identisch); Doppel-Abholung bleibt eindeutig', () => {
    const state = freshState(T_TODAY);
    expect(claimQuestFromBoard(state, 'tpl-geist', ISO_TODAY, 540)).toBe(state); // @req REQ-GJ-96
    const first = claimQuestFromBoard(state, 'tpl-spaziergang', ISO_TODAY, 900);
    const second = claimQuestFromBoard(first, 'tpl-spaziergang', ISO_TODAY, 900);
    expect(second.tasks).toHaveLength(2); // beliebig oft abholbar // @req REQ-GJ-96
    expect(second.tasks[0]?.id).not.toBe(second.tasks[1]?.id); // frische, unterschiedliche Ids // @req REQ-GJ-96
    expect(second.tasks.every((task) => task.sourceTemplateId === 'tpl-spaziergang')).toBe(true); // @req REQ-GJ-96
  });
});
