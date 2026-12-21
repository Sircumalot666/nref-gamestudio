// venturePhase5aIntegration — Integrations-Abnahme der Zeitblock-Kalender-
// Schicht (Phase 5A, Bergung ENG-C2) quer durch die fertigen Domains:
// (1) Split-Oekonomie: 300-Min-Standard-Quest -> 150+150, die Teil-Ertraege
//     folgen der Floor-Regel (37/1/20), das Hoechst-Index-Mitglied nimmt den
//     Rest (38) summenscharf, und der Finish-Bonus des letzten Teils fällt
//     GENAU EINmal (+4 Sternenstaub, +25 XP) — auch nach Serialize/Parse-
//     Reload zahlt ein erneuter Abschluss-Versuch derselben Gruppe nichts.
// (2) Ungleicher Split 100 -> 40+60: Ertraege [30, 45] summenscharf zur
//     75er-Basis (alle drei Kanaele ohne Drift).
// (3) Brett-Abholung: die Instanz traegt gesetzte estimatedMinutes und
//     sourceTemplateId; die Vorlagenarrays bleiben unangetastet.
// (4) Cascade-Nachschieben: nur Folgebraeume wandern, Split-Summen bleiben
//     unangetastet.
// (5) v4-Persistenz: Roundtrip MIT 5A-Feldern bleibt symmetrisch; ein Alt-
//     Save ohne die neuen Felder laedt neutral; falsch belegte verwerfen
//     den ganzen Stand.
// // @req REQ-GJ-94, REQ-GJ-96, REQ-GJ-97, REQ-GJ-98, REQ-GJ-99

import { describe, expect, it } from 'vitest';
import { completeTask, type TaskBooking } from '../engine/venture/tasks.ts';
import {
  cascadeShiftDayBlocks,
  claimQuestFromBoard,
  splitQuestBlock,
  splitRewardsFor,
} from '../engine/venture/schedule.ts';
import { parseVentureSave, serializeVentureState } from '../persistence/ventureSave.ts';
import { questBoard, taskWeights, timeblocks as tbParams } from '../config/jamParameters.ts';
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

/** Ergebnis des Standard-Split-Durchlaufs (300 -> 150+150, beide Teile fertig). */
interface SplitFlowResult {
  groupId: string;
  first: TaskBooking;
  second: TaskBooking;
  final: VentureState;
}

/**
 * Kanonischer Fluss (a): Standard-Quest mit 300 Minuten Schaetzung wird
 * gesplittet, Teil 1 und Teil 2 werden ueber die BESTEHENDE Abschluss-Route
 * (completeTask) nacheinander gebucht.
 */
function splitFlow(): SplitFlowResult {
  let state = freshState(T_TODAY);
  state = withTasks(state, [
    mkTask('quest', 'standard', { estimatedMinutes: 300, scheduledDate: ISO_TODAY, startMinute: 540 }),
  ]);
  state = splitQuestBlock(state, 'quest', 150, ISO_NEXT, 600);
  const part1 = state.tasks.find((task) => task.id === 'quest-s1');
  const part2 = state.tasks.find((task) => task.id === 'quest-s2');
  if (part1 === undefined || part2 === undefined) throw new Error('Split-Teile fehlen im Snapshot');
  const groupId = part1.splitGroupId ?? '';
  if (groupId.length === 0) throw new Error('Split-Gruppe wurde nicht gemintet');
  const first = completeTask(state, part1.id, T_TODAY + 1);
  const second = completeTask(first.state, part2.id, T_TODAY + 2);
  return { groupId, first, second, final: second.state };
}

describe('Split-Oekonomie: 300 -> 150+150 mit Finish-Bonus (REQ-GJ-98, REQ-GJ-99)', () => {
  it('Teil-Ertraege folgen der Floor-Regel, das Rest-Mitglied rundet summenscharf auf', () => {
    const flow = splitFlow();
    expect(flow.first.parts).toBe(37); // floor(75 * 150/300) // @req REQ-GJ-99
    expect(flow.first.cells).toBe(1); // floor(2 * 150/300)
    expect(flow.first.xp).toBe(20); // floor(40 * 150/300)
    expect(flow.second.parts).toBe(38); // Rest-traeger: 75 - 37 // @req REQ-GJ-99
    expect(flow.second.cells).toBe(1);
    expect(flow.second.xp).toBe(20);
    expect(flow.first.parts + flow.second.parts).toBe(taskWeights.standard.parts); // 75 summenscharf
    expect(flow.first.finishBonusStardust ?? 0).toBe(0); // Gruppe noch offen // @req REQ-GJ-99
    expect(flow.first.splitLedgerKey ?? null).toBeNull();
    expect(flow.first.cycleBonusCell).toBe(0); // Abschluss 1 von taskCellEvery 3 // @req REQ-GJ-74
    expect(flow.second.cycleBonusCell).toBe(0); // Abschluss 2 ebenso // @req REQ-GJ-74
  });

  it('Der Finish-Bonus fällt GENAU EINmal am letzten Teil (+4 Staub, +25 XP)', () => {
    const flow = splitFlow();
    expect(flow.second.finishBonusStardust).toBe(tbParams.splitFinishBonus.stardust); // 4 // @req REQ-GJ-99
    expect(flow.second.finishBonusXp).toBe(tbParams.splitFinishBonus.xp); // 25 // @req REQ-GJ-99
    expect(flow.second.splitLedgerKey).toBe(`split:${flow.groupId}`); // Ledger-Key im Kadenz-Idiom // @req REQ-GJ-99
    expect(flow.final.resources.stardust).toBe(4); // Start 0 + genau EINE Bonuszahlung // @req REQ-GJ-99
    expect(flow.final.xp).toBe(65); // 20 + 20 Kern-Ertrag + 25 Bonus // @req REQ-GJ-99
    expect(flow.final.rank).toBe(1); // 65 XP < 100 Bedarf: kein Rang-Sprung // @req REQ-GJ-62
  });

  it('Reload-Simulation: erneuter Abschluss-Versuch derselben Gruppe zahlt nichts erneut', () => {
    const flow = splitFlow();
    const reparsed = parseVentureSave(serializeVentureState(flow.final));
    expect(reparsed).not.toBeNull();
    // Fokus-Felder sind bewusst EPHEMER (nicht Teil des v4-Saves) — Vergleich
    // auf der persistierbaren Projektion (Muster aus venturePhase4aCadence).
    const { focusActive, focusTaskId, ...persistable } = flow.final;
    expect(reparsed).toEqual(persistable); // done-Statusse und Split-Anker ueberleben // @req REQ-GJ-98
    const loaded = reparsed as VentureState;
    const replay1 = completeTask(loaded, 'quest-s1', T_TODAY + 3);
    expect(replay1.parts).toBe(0); // erledigter Task: friedlicher No-Op // @req REQ-GJ-99
    expect(replay1.cells).toBe(0);
    expect(replay1.xp).toBe(0);
    expect(replay1.finishBonusStardust ?? 0).toBe(0); // KEINE zweite Bonuszahlung // @req REQ-GJ-99
    expect(replay1.state).toBe(loaded); // null Diff — Referenz identisch // @req REQ-GJ-62
    const replay2 = completeTask(replay1.state, 'quest-s2', T_TODAY + 4);
    expect(replay2.parts).toBe(0);
    expect(replay2.finishBonusStardust ?? 0).toBe(0);
    expect(replay2.state).toBe(loaded);
    expect(loaded.resources.stardust).toBe(4); // Staub bleibt exakt bei EINER Zahlung // @req REQ-GJ-99
    expect(loaded.xp).toBe(65); // XP bleibt exakt bei EINER Zahlung // @req REQ-GJ-99
  });
});

describe('Ungleicher Split 100 -> 40+60: Ertraege summenscharf (REQ-GJ-99)', () => {
  it('Anteile [30, 45] treffen die 75er-Basis exakt, alle drei Kanaele ohne Drift', () => {
    let state = freshState(T_TODAY);
    state = withTasks(state, [mkTask('ungleich', 'standard', { estimatedMinutes: 100 })]);
    state = splitQuestBlock(state, 'ungleich', 40, ISO_NEXT);
    const part1 = state.tasks.find((task) => task.id === 'ungleich-s1');
    const part2 = state.tasks.find((task) => task.id === 'ungleich-s2');
    expect(part1?.estimatedMinutes).toBe(40); // @req REQ-GJ-98
    expect(part2?.estimatedMinutes).toBe(60); // @req REQ-GJ-98
    expect(part1?.splitGroupId).toBe(part2?.splitGroupId); // gemeinsame Lineage // @req REQ-GJ-98
    expect(part1?.splitTotalMinutes).toBe(100); // Summen-Anker intakt // @req REQ-GJ-99
    const first = completeTask(state, part1!.id, T_TODAY + 1);
    const second = completeTask(first.state, part2!.id, T_TODAY + 2);
    expect(first.parts).toBe(30); // floor(75 * 40/100) // @req REQ-GJ-99
    expect(second.parts).toBe(45); // Rest-traeger: 75 - 30 // @req REQ-GJ-99
    expect(first.parts + second.parts).toBe(taskWeights.standard.parts); // 75 exakt // @req REQ-GJ-99
    expect(first.cells + second.cells).toBe(taskWeights.standard.cells); // 0 + 2 // @req REQ-GJ-99
    expect(first.xp + second.xp).toBe(taskWeights.standard.xp); // 16 + 24 // @req REQ-GJ-99
    expect(splitRewardsFor([40, 60], taskWeights.standard.parts)).toEqual([30, 45]); // Kreuzprobe der Mathe // @req REQ-GJ-99
  });
});

describe('Brett-Abholung ueber die Action-Naht (REQ-GJ-96)', () => {
  it('Instanz traegt gesetzte estimatedMinutes und sourceTemplateId; Vorlagen bleiben unangetastet', () => {
    const customs: QuestBoardTemplate[] = [
      { id: 'tpl-protokoll', title: 'Protokoll entwerfen', category: 'Studium', durationMin: 45, repeatHint: 'Di + Do' },
    ];
    let state: VentureState = { ...freshState(T_TODAY), questBoardTemplates: customs }; // @req REQ-GJ-96
    state = claimQuestFromBoard(state, 'tpl-vokabeln', ISO_TODAY, 615); // Starter-Vorlage
    const instance = state.tasks[state.tasks.length - 1]!;
    expect(instance.sourceTemplateId).toBe('tpl-vokabeln'); // Quell-Anker gesetzt // @req REQ-GJ-96
    expect(instance.estimatedMinutes).toBe(30); // GESETZT, niemals null // @req REQ-GJ-94, REQ-GJ-96
    expect(instance.estimatedMinutes).not.toBeNull();
    expect(instance.startMinute).toBe(600); // 10:15 -> 10:00 (Raster) // @req REQ-GJ-95, REQ-GJ-96
    expect(instance.scheduledDate).toBe(ISO_TODAY); // @req REQ-GJ-96
    expect(state.questBoardTemplates).toEqual(customs); // eigenes Brett unveraendert // @req REQ-GJ-96
    expect(questBoard.starterTemplates).toHaveLength(3); // Starter-Bestand unangetastet // @req REQ-GJ-96
    state = claimQuestFromBoard(state, 'tpl-protokoll', ISO_TODAY, 900); // eigene Vorlage
    const ownInstance = state.tasks[state.tasks.length - 1]!;
    expect(ownInstance.title).toBe('Protokoll entwerfen'); // eigene zuerst gefunden // @req REQ-GJ-96
    expect(ownInstance.estimatedMinutes).toBe(45); // @req REQ-GJ-94, REQ-GJ-96
    expect(ownInstance.sourceTemplateId).toBe('tpl-protokoll'); // @req REQ-GJ-96
    expect(state.questBoardTemplates).toEqual(customs); // Abholen veraendert die Vorlage nie // @req REQ-GJ-96
  });
});

describe('Cascade-Nachschieben: nur Folgebraeume, Summen unangetastet (REQ-GJ-97)', () => {
  function cascadeScenario(): VentureState {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask('quest', 'standard', { estimatedMinutes: 300, scheduledDate: ISO_TODAY, startMinute: 540 }),
      mkTask('spaet', 'small', { estimatedMinutes: 30, scheduledDate: ISO_TODAY, startMinute: 1260 }),
      mkTask('andertag', 'small', { estimatedMinutes: 30, scheduledDate: ISO_NEXT, startMinute: 800 }),
    ]);
    state = splitQuestBlock(state, 'quest', 150, ISO_TODAY, 720); // beide Teile auf HEUTE: 09:00 + 12:00
    return state;
  }

  it('Nur Blocks >= fromMinute rutschen; Split-Summen und Nachbarn bleiben unangetastet', () => {
    const state = cascadeScenario();
    const s1Before = state.tasks.find((task) => task.id === 'quest-s1');
    const s2Before = state.tasks.find((task) => task.id === 'quest-s2');
    expect(s1Before?.startMinute).toBe(540); // Teil 1 vor fromMinute // @req REQ-GJ-98
    expect(s2Before?.startMinute).toBe(720); // Teil 2 folgt // @req REQ-GJ-98
    const shifted = cascadeShiftDayBlocks(state, ISO_TODAY, 700, 30);
    const byId = new Map(shifted.tasks.map((task) => [task.id, task]));
    expect(byId.get('quest-s1')).toBe(s1Before); // Referenz-Objekt identisch — null Diff // @req REQ-GJ-97
    expect(byId.get('quest-s1')?.startMinute).toBe(540); // @req REQ-GJ-97
    expect(byId.get('quest-s2')?.startMinute).toBe(750); // 12:00 -> 12:30 // @req REQ-GJ-97
    expect(byId.get('spaet')?.startMinute).toBe(1290); // 21:00 -> 21:30, Ende 21:55 <= 22:00 // @req REQ-GJ-97
    expect(byId.get('andertag')?.startMinute).toBe(800); // fremder Tag: unberuehrt // @req REQ-GJ-97
    // Verlustfreiheit: ausser der Startminute veraendert sich GAR nichts.
    expect(byId.get('quest-s2')).toEqual({ ...s2Before, startMinute: 750 }); // @req REQ-GJ-97
    expect(byId.get('spaet')).toEqual({
      ...state.tasks.find((task) => task.id === 'spaet'),
      startMinute: 1290,
    }); // @req REQ-GJ-97
    // Split-Summen unangetastet: Gruppen-Minuten und Anteile ueberstehen den Umzug.
    const groupMembers = shifted.tasks.filter((task) => task.splitGroupId === s1Before?.splitGroupId);
    expect(groupMembers).toHaveLength(2); // @req REQ-GJ-98
    expect(groupMembers.reduce((sum, member) => sum + (member.estimatedMinutes ?? 0), 0)).toBe(300); // @req REQ-GJ-99
    expect(groupMembers.every((member) => member.splitTotalMinutes === 300)).toBe(true); // @req REQ-GJ-99
    expect(groupMembers.every((member) => member.splitTotalParts === 2)).toBe(true); // @req REQ-GJ-98
  });
});

describe('v4-Persistenz: 5A-Felder im Roundtrip, Alt-Save neutral (REQ-GJ-94, REQ-GJ-96, REQ-GJ-97, REQ-GJ-98)', () => {
  const CUSTOM_TEMPLATES: QuestBoardTemplate[] = [
    { id: 'tpl-protokoll', title: 'Protokoll entwerfen', category: 'Studium', durationMin: 45, repeatHint: 'Di + Do' },
    { id: 'tpl-regal', title: 'Regal sortieren', category: 'Alltag', durationMin: 20, repeatHint: 'Samstag' },
  ];

  /** Vollständiger Endzustand: Splitfluss fertig + eigenes Brett + Abholung. */
  function enrichedFinal(): VentureState {
    let state = splitFlow().final;
    state = { ...state, questBoardTemplates: CUSTOM_TEMPLATES }; // @req REQ-GJ-96
    state = claimQuestFromBoard(state, 'tpl-regal', ISO_TODAY, 900);
    return state;
  }

  it('Serialize/Parse-Roundtrip bleibt symmetrisch inklusive 5A-Feldern', () => {
    const state = enrichedFinal();
    const parsed = parseVentureSave(serializeVentureState(state));
    expect(parsed).not.toBeNull();
    const { focusActive, focusTaskId, ...persistable } = state; // ephemer: raus vor dem Vergleich
    expect(parsed).toEqual(persistable); // verlustfrei in BEIDE Richtungen // @req REQ-GJ-98
    const survivor = parsed?.tasks.find((task) => task.id === 'quest-s1');
    expect(survivor?.estimatedMinutes).toBe(150); // @req REQ-GJ-94
    expect(survivor?.splitGroupId).toBe(parsed?.tasks.find((task) => task.id === 'quest-s2')?.splitGroupId); // @req REQ-GJ-98
    expect(survivor?.splitIndex).toBe(1); // @req REQ-GJ-98
    expect(survivor?.splitTotalMinutes).toBe(300); // @req REQ-GJ-99
    expect(parsed?.resources.stardust).toBe(4); // gezahlter Finish-Bonus ueberlebt // @req REQ-GJ-99
    expect(parsed?.questBoardTemplates).toEqual(CUSTOM_TEMPLATES); // Brett-Domain roundtript // @req REQ-GJ-96
    const claimed = parsed?.tasks.find((task) => task.sourceTemplateId === 'tpl-regal');
    expect(claimed?.estimatedMinutes).toBe(20); // Abhol-Instanz mit Anker // @req REQ-GJ-96
  });

  it('ALT-Save ohne neue Felder laedt neutral — kein Wert wird erfunden', () => {
    const raw = JSON.parse(serializeVentureState(enrichedFinal())) as Record<string, unknown>;
    for (const task of raw.tasks as Record<string, unknown>[]) {
      delete task.estimatedMinutes; // @req REQ-GJ-94
      delete task.startMinute; // @req REQ-GJ-97
      delete task.splitGroupId; // @req REQ-GJ-98
      delete task.splitIndex; // @req REQ-GJ-98
      delete task.splitTotalParts; // @req REQ-GJ-98
      delete task.splitTotalMinutes; // @req REQ-GJ-98
      delete task.sourceTemplateId; // @req REQ-GJ-96
    }
    delete raw.questBoardTemplates; // @req REQ-GJ-96
    const parsed = parseVentureSave(JSON.stringify(raw));
    expect(parsed).not.toBeNull(); // Alt-Shape wird AKZEPTIERT, nicht verworfen // @req REQ-GJ-94
    expect(parsed?.tasks.every((task) => task.estimatedMinutes === undefined)).toBe(true); // neutral // @req REQ-GJ-94
    expect(parsed?.tasks.every((task) => task.startMinute === undefined)).toBe(true); // @req REQ-GJ-97
    expect(parsed?.tasks.every((task) => task.splitGroupId === undefined)).toBe(true); // @req REQ-GJ-98
    expect(parsed?.tasks.every((task) => task.sourceTemplateId === undefined)).toBe(true); // @req REQ-GJ-96
    expect(parsed?.questBoardTemplates).toBeUndefined(); // Brett bleibt neutral abwesend // @req REQ-GJ-96
    expect(parsed?.resources.stardust).toBe(4); // Kernstand unangetastet // @req REQ-GJ-99
  });

  it('Randbereiche 15/480 und 0/1439 laden; falsch belegte Felder verwerfen den GESAMTEN Stand', () => {
    let edges = freshState(T_TODAY);
    edges = withTasks(edges, [
      mkTask('rand-unten', 'small', { estimatedMinutes: 15 }), // @req REQ-GJ-94
      mkTask('rand-oben', 'small', { estimatedMinutes: 480, startMinute: 0 }), // @req REQ-GJ-94, REQ-GJ-97
      mkTask('rand-start', 'small', { estimatedMinutes: 30, startMinute: 1439 }), // @req REQ-GJ-97
    ]);
    const edgeParsed = parseVentureSave(serializeVentureState(edges));
    expect(edgeParsed).not.toBeNull();
    expect(edgeParsed?.tasks.map((task) => task.estimatedMinutes)).toEqual([15, 480, 30]); // @req REQ-GJ-94
    expect(edgeParsed?.tasks.map((task) => task.startMinute ?? null)).toEqual([null, 0, 1439]); // @req REQ-GJ-97

    const base = serializeVentureState(enrichedFinal()); // Rohtext als Klondquelle
    const corruptWith = (mutation: (draft: Record<string, unknown>, tasks: Record<string, unknown>[]) => void): string => {
      const draft = JSON.parse(base) as Record<string, unknown>; // frischer Klon je Probe
      mutation(draft, draft.tasks as Record<string, unknown>[]);
      return JSON.stringify(draft);
    };
    expect(parseVentureSave(corruptWith((_d, tasks) => { tasks[0]!.estimatedMinutes = 14; }))).toBeNull(); // < 15 // @req REQ-GJ-94
    expect(parseVentureSave(corruptWith((_d, tasks) => { tasks[0]!.estimatedMinutes = 481; }))).toBeNull(); // > 480 // @req REQ-GJ-94
    expect(parseVentureSave(corruptWith((_d, tasks) => { tasks[0]!.startMinute = 1440; }))).toBeNull(); // @req REQ-GJ-97
    expect(parseVentureSave(corruptWith((_d, tasks) => { tasks[0]!.splitGroupId = ''; }))).toBeNull(); // @req REQ-GJ-98
    expect(parseVentureSave(corruptWith((_d, tasks) => { tasks[0]!.splitIndex = 0; }))).toBeNull(); // @req REQ-GJ-98
    expect(parseVentureSave(corruptWith((_d, tasks) => { tasks[0]!.splitTotalMinutes = 0; }))).toBeNull(); // @req REQ-GJ-98
    expect(parseVentureSave(corruptWith((_d, tasks) => { tasks[0]!.sourceTemplateId = ''; }))).toBeNull(); // @req REQ-GJ-96
    expect(parseVentureSave(corruptWith((draft) => { draft.questBoardTemplates = 'kein-array'; }))).toBeNull(); // @req REQ-GJ-96
    expect(
      parseVentureSave(
        corruptWith((draft) => {
          draft.questBoardTemplates = [{ id: '', title: 'X', category: 'Alltag', durationMin: 20, repeatHint: 'Jedenfalls' }];
        }),
      ),
    ).toBeNull(); // leere Vorlagen-Id // @req REQ-GJ-96
    expect(
      parseVentureSave(
        corruptWith((draft) => {
          draft.questBoardTemplates = [{ id: 'tpl-x', title: 'X', category: 'Urlaub', durationMin: 20, repeatHint: 'Nie' }];
        }),
      ),
    ).toBeNull(); // unbekannte Kategorie // @req REQ-GJ-96
  });
});
