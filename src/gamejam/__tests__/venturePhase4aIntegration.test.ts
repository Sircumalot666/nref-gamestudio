// venturePhase4aIntegration — Integrations-Abnahme der Kadenz-Schicht
// (Phase 4A, Staffel B) quer durch die fertigen Domains:
// (1) Resonanz: nach claimTaktBonus hebt die Derived-Generator-Rate exakt
//     um floor(Basis * 1,15) an (ganzzahliger Beweis je Generator-Stufe);
//     am Folgetag (anderer dayKey) verstummt sie auf die Basis-Rate.
// (2) Rueckblick-Perioden: today/week/all filtrieren die 4A- und 4B-Zaehler
//     korrekt (heute, Vortag, vorige KW geseedet), die 4B-Zaehler bleiben
//     in 'all' vollzaehlig, Kisten/Module/Rang bleiben ehrliche Gesamtsum-
//     men, weeksReviewState steigt ganzzahlig 0..Schwelle.
// (3) Kalibrierung: Verschiebung auf einen freien Tag ODER Zerlege-Entlas-
//     tung zahlt GENAU 1x (+20 XP) je Tag — beide Wege am selben Tag kulmi-
//     nieren in EINER Zahlung, der Folgetag oeffnet erneut.
// (4) Wochen-Kapsel: 3 ausgewogene Tage loesen GENAU EINE Kiste (60/2/1)
//     ueber die bestehende Rampe; der vierte Tag derselben KW zahlt kein
//     zweites Mal, die neue KW oeffnet erneut.
// (5) Puffer: Abschluss einer UEber-Limit-Aufgabe laedt +1 Ladung (Cap 2)
//     bei UNveraendert vollem regulaerem Ertrag; Einloesung an leicht/ruhe
//     zahlt +1 Zelle/+40 Teile, der normale Tag wird freundlich abgewiesen.
// (6) Fokus: enterFocus/exitFocus stellen straffrei ins Rampenlicht und
//     zurueck; die Presets bleiben [10, 15, 25].
// // @req REQ-GJ-79, REQ-GJ-82, REQ-GJ-83, REQ-GJ-84, REQ-GJ-85, REQ-GJ-86, REQ-GJ-93

import { describe, expect, it } from 'vitest';
import {
  claimTaktBonus,
  registerBalancedDay,
  weekKeyOf,
} from '../engine/venture/cadence.ts';
import { deriveBonuses } from '../engine/venture/derived.ts';
import { generatorRatePerMin } from '../engine/venture/tick.ts';
import { createGrandGoal, SUPPLY_CRATE_STAGE_ID } from '../engine/venture/grandGoal.ts';
import { previewWeightRewards } from '../engine/venture/tasks.ts';
import {
  computeRecapStats,
  computeRecapStatsForPeriod,
  computeWeeksReviewState,
} from '../engine/venture/recap.ts';
import {
  cadence as cdParams,
  generatorPartsPerMin,
  taskWeights,
} from '../config/jamParameters.ts';
import {
  createVentureStore,
  selectFocusPresets,
  selectFocusTimerPresets,
  selectResourceBundle,
  type VentureStoreDeps,
} from '../state/useVentureSnapshot.ts';
import { VENTURE_SAVE_KEY, serializeVentureState, type StorageLike } from '../persistence/ventureSave.ts';
import { freshState, ISO_TODAY, memoryStorage, T_TODAY } from './ventureTestUtils.ts';
import type {
  ChecklistItem,
  GrandGoalChronicleEntry,
  SparkEntry,
  TaskItem,
  TaskWeight,
  VentureState,
} from '../engine/ventureTypes.ts';

// Feste Test-Zeiten (UTC): heute Donnerstagmorgen, Vortag, Dienstag der Vorwoche.
const T_PREV_DAY = T_TODAY - 24 * 60 * 60 * 1000; // 2026-12-16T09:00Z
const T_LAST_WEEK = Date.UTC(2026, 11, 8, 9, 0, 0); // 2026-12-08T09:00Z (vorige KW)
const T_NEXT_DAY = T_TODAY + 24 * 60 * 60 * 1000; // 2026-12-18T09:00Z
const T_NEXT_WEEK = Date.UTC(2026, 11, 23, 9, 0, 0); // Mittwoch der Folgewoche

const ISO_PREV_DAY = '2026-12-16';
const ISO_LAST_WEEK = '2026-12-08';
const ISO_TOMORROW = '2026-12-18';
const ISO_MONDAY = '2026-12-14';
const ISO_OVERNEXT = '2026-12-23';

interface Clock {
  now: number;
}

function makeDeps(clock: Clock, storage: StorageLike = memoryStorage()): VentureStoreDeps {
  return {
    now: () => clock.now,
    storage,
    attachWindow: false,
    todayIso: (ms: number) => new Date(ms).toISOString().slice(0, 10),
  };
}

/** Aufgaben-Id nach Titel (Test-Sicherheit: fehlende Aufgabe bricht laut). */
function taskIdOf(state: VentureState, title: string): string {
  const task = state.tasks.find((candidate) => candidate.title === title);
  if (task === undefined) throw new Error(`Test-Aufgabe "${title}" fehlt im Snapshot`);
  return task.id;
}

interface TaskSeed {
  id: string;
  weight: TaskWeight;
  checklistDone?: boolean[];
  status?: TaskItem['status'];
  scheduledDate?: string | null;
  layer?: TaskItem['layer'];
  doneAtMs?: number | null;
  chainAnchor?: NonNullable<TaskItem['chainAnchor']>;
}

/** Test-Aufgabe mit formtreuem Pflicht-Shape und optionalen Overrides. */
function mkTask(seed: TaskSeed): TaskItem {
  const flags = seed.checklistDone ?? [];
  const checklist: ChecklistItem[] = flags.map((flag, i) => ({
    id: `${seed.id}-chk-${i}`, // synthetische, stabile Unterpunkt-Id
    label: `Unterpunkt ${i + 1}`,
    done: flag,
  }));
  const task: TaskItem = {
    id: seed.id,
    title: `Aufgabe ${seed.id}`,
    category: 'Alltag',
    weight: seed.weight,
    status: seed.status ?? 'focus',
    checklist,
    routine: false,
    createdAtMs: T_TODAY,
    doneAtMs: seed.doneAtMs ?? null,
  };
  if (seed.scheduledDate !== undefined) task.scheduledDate = seed.scheduledDate;
  if (seed.layer !== undefined) task.layer = seed.layer;
  if (seed.chainAnchor !== undefined) task.chainAnchor = seed.chainAnchor;
  return task;
}

function withTasks(state: VentureState, tasks: TaskItem[]): VentureState {
  return { ...state, tasks };
}

describe('Resonanz: Takt-Tag hebt die Generator-Rate exakt um floor(Basis * 1,15) (REQ-GJ-82, REQ-GJ-83)', () => {
  it('Am Takt-Tag gilt floor(Basis * (1 + resonancePct/100)) je Stufe, am Folgetag wieder die Basis-Rate', () => {
    const neutral = freshState(T_TODAY);
    const claimed = claimTaktBonus(neutral, ISO_TODAY, { anyPlannedDone: 1, plannedLoad: 0, limit: 8 });
    expect(claimed.claimed).toBe(true); // @req REQ-GJ-83 — Takt-Tag etabliert
    expect(claimed.state.bonusClaims.taktDays).toEqual([ISO_TODAY]); // @req REQ-GJ-83
    // Ohne Takt-Tag bleibt die Faktorkette bitidentisch 1 — der Resonanzterm startet sauber.
    expect(deriveBonuses(neutral, T_TODAY).generatorOutputFactor).toBe(1); // @req REQ-GJ-82
    const resonance = 1 + cdParams.taktBonus.resonancePct / 100; // 1,15 laut Konfiguration
    expect(cdParams.taktBonus.resonancePct).toBe(15); // @req REQ-GJ-82
    expect(resonance).toBeGreaterThan(1); // @req REQ-GJ-82 — der Hebel ist wirklich an
    for (const level of [1, 2, 3, 4, 7]) {
      const base = generatorPartsPerMin(level); // ganzzahlige Basis-Rate
      const calm = generatorRatePerMin(deriveBonuses(neutral, T_TODAY), level);
      const lifted = generatorRatePerMin(deriveBonuses(claimed.state, T_TODAY), level);
      expect(base).toBeGreaterThanOrEqual(1); // @req REQ-GJ-82 — der Beweis traegt Substanz
      expect(calm).toBe(base); // @req REQ-GJ-82 — ohne Takt-Tag: Basis
      expect(lifted).toBe(Math.floor(base * resonance)); // @req REQ-GJ-82 — exakt floor(Basis * 1,15)
      expect(lifted).toBeGreaterThan(calm); // @req REQ-GJ-82 — der Gewinn ist spuerbar ganzzahlig
    }
    // Am Folgetag (anderer dayKey) ist die Resonanz vorbei — das Ledger bleibt trotzdem wahr.
    const nextMorning = deriveBonuses(claimed.state, T_NEXT_DAY);
    expect(nextMorning.generatorOutputFactor).toBe(1); // @req REQ-GJ-82 — dayKey-Vergleich ersetzt den Timer
    for (const level of [1, 3, 7]) {
      expect(generatorRatePerMin(nextMorning, level)).toBe(generatorPartsPerMin(level)); // @req REQ-GJ-82
    }
    expect(claimed.state.bonusClaims.taktDays).toContain(ISO_TODAY); // @req REQ-GJ-83 — Ledger unangetastet
  });
});

describe('Rueckblick-Perioden: today/week/all filtrieren korrekt, 4B bleibt ganz, weeksReviewState 0..3 (REQ-GJ-86, REQ-GJ-93)', () => {
  /** Reich geseedeter Rueckblicks-State: heute, Vortag, vorige KW. */
  function seededRecapState(): VentureState {
    let state = freshState(T_TODAY);
    state = withTasks(state, [
      mkTask({ id: 'heute', weight: 'small', scheduledDate: ISO_TODAY, status: 'done', doneAtMs: T_TODAY, checklistDone: [true, true] }),
      mkTask({ id: 'vortag', weight: 'standard', scheduledDate: ISO_PREV_DAY, status: 'done', doneAtMs: T_PREV_DAY, checklistDone: [true, false] }),
      mkTask({ id: 'vorwoche', weight: 'big', scheduledDate: ISO_LAST_WEEK, status: 'done', doneAtMs: T_LAST_WEEK, checklistDone: [] }),
      mkTask({ id: 'kettenkopf', weight: 'standard', scheduledDate: ISO_TODAY, status: 'done', doneAtMs: T_TODAY, chainAnchor: { chainId: 'k1', doneCriterion: 'Bericht gepackt', bonusPaid: true } }),
      mkTask({ id: 'offen-heute', weight: 'small', scheduledDate: ISO_TODAY }),
    ]);
    const goal = createGrandGoal(
      state,
      { title: 'Atlas der Werkstatt', stageTitles: ['Skizze', 'Farben', 'Druck', 'Binden'], targetDateMs: null },
      T_LAST_WEEK,
    );
    expect(goal.accepted).toBe(true);
    state = goal.state;
    state = {
      ...state,
      grandGoals: state.grandGoals.map((g) => ({
        ...g,
        stages: g.stages.map((stage, i) =>
          i === 0
            ? { ...stage, done: true, doneAtMs: T_TODAY }
            : i === 1
              ? { ...stage, done: true, doneAtMs: T_LAST_WEEK }
              : stage,
        ),
      })),
    };
    const chronicle: GrandGoalChronicleEntry = {
      goalId: state.grandGoals[0].id,
      title: 'Atlas der Werkstatt',
      stageTitles: ['Skizze', 'Farben', 'Druck', 'Binden'],
      startedAtMs: T_LAST_WEEK,
      completedAtMs: T_PREV_DAY,
    };
    state = { ...state, grandGoalChronicle: [chronicle] };
    const sparks: SparkEntry[] = [
      { id: 'funke-heute', title: 'Randnotiz heute', status: 'funke', createdAtMs: T_TODAY, chainId: null, chainBonusPaid: false },
      { id: 'funke-alt', title: 'Randnotiz alt', status: 'funke', createdAtMs: T_LAST_WEEK, chainId: null, chainBonusPaid: false },
      { id: 'reifung', title: 'Herangereift', status: 'reifung', createdAtMs: T_TODAY, chainId: null, chainBonusPaid: false },
      { id: 'kettenfunke', title: 'Durchzogene Idee', status: 'aktiv', createdAtMs: T_PREV_DAY, chainId: 'k2', chainBonusPaid: true, chainCompletedAtMs: T_PREV_DAY },
    ];
    state = { ...state, sparks };
    state = {
      ...state,
      bonusClaims: {
        taktDays: [ISO_TODAY, ISO_PREV_DAY, ISO_LAST_WEEK],
        calibratedDays: [ISO_PREV_DAY, ISO_LAST_WEEK],
        balancedDays: [],
      },
      chapterEvidence: { expeditionsCompleted: 0, cratesOpened: 2, sectorsFlown: [], modulesForged: 1 },
      capsuleWeeks: ['2026-KW50'],
    };
    return state;
  }

  it("'today', 'week' und 'all' teilen die Zaehler exakt nach Zeitstempel und dayKey", () => {
    const state = seededRecapState();
    const today = computeRecapStatsForPeriod(state, 'today', T_TODAY);
    const week = computeRecapStatsForPeriod(state, 'week', T_TODAY);
    const all = computeRecapStatsForPeriod(state, 'all', T_TODAY);
    // 4A-Zaehler (Zeitstempel-Anker: Aufgaben, Unterpunkte, Brocken).
    expect(today.tasksCompleted).toBe(2); // heute + kettenkopf // @req REQ-GJ-86
    expect(week.tasksCompleted).toBe(3); // + vortag // @req REQ-GJ-86
    expect(all.tasksCompleted).toBe(4); // + vorwoche // @req REQ-GJ-86
    expect(today.checklistDone).toBe(2); // beide Haken der Heut-Aufgabe // @req REQ-GJ-86
    expect(week.checklistDone).toBe(3); // + der eine Haken des Vortags // @req REQ-GJ-86
    expect(all.checklistDone).toBe(3); // @req REQ-GJ-86
    expect(today.brockenCompleted).toBe(0); // @req REQ-GJ-86
    expect(week.brockenCompleted).toBe(0); // @req REQ-GJ-86
    expect(all.brockenCompleted).toBe(1); // der grosse Brocken der Vorwoche // @req REQ-GJ-86
    // 4B-Zaehler (Etappen, Chronik, Funken, Ketten) laufen durch dieselbe Pipeline.
    expect(today.stagesCompleted).toBe(1); // @req REQ-GJ-93
    expect(week.stagesCompleted).toBe(1); // @req REQ-GJ-93
    expect(all.stagesCompleted).toBe(2); // @req REQ-GJ-93
    expect(today.goalsImmortalized).toBe(0); // @req REQ-GJ-93
    expect(week.goalsImmortalized).toBe(1); // Verewigung lag am Vortag // @req REQ-GJ-93
    expect(all.goalsImmortalized).toBe(1); // @req REQ-GJ-93
    expect(today.sparksParked).toBe(1); // @req REQ-GJ-93
    expect(week.sparksParked).toBe(1); // der alte Funke liegt in der VORWOCHE // @req REQ-GJ-93
    expect(all.sparksParked).toBe(2); // @req REQ-GJ-93
    expect(today.chainsCompleted).toBe(1); // Kettenkopf-Anker heute // @req REQ-GJ-93
    expect(week.chainsCompleted).toBe(2); // + Funken-Kette vom Vortag // @req REQ-GJ-93
    expect(all.chainsCompleted).toBe(2); // @req REQ-GJ-93
    // Tages-Ledger filtern im dayKey-Raum.
    expect(today.taktDays).toBe(1); // @req REQ-GJ-83, REQ-GJ-86
    expect(week.taktDays).toBe(2); // @req REQ-GJ-83, REQ-GJ-86
    expect(all.taktDays).toBe(3); // @req REQ-GJ-83, REQ-GJ-86
    expect(today.calibrations).toBe(0); // @req REQ-GJ-84, REQ-GJ-86
    expect(week.calibrations).toBe(1); // @req REQ-GJ-84, REQ-GJ-86
    expect(all.calibrations).toBe(2); // @req REQ-GJ-84, REQ-GJ-86
    // Ehrliche Gesamtsummen: Kisten, Module, Rang kennen kein Zeitfenster.
    for (const slice of [today, week, all]) {
      expect(slice.cratesCollected).toBe(3); // 2 Journal + 1 Kapsel-Woche // @req REQ-GJ-86
      expect(slice.modulesForged).toBe(1); // @req REQ-GJ-86
      expect(slice.currentRank).toBe(1); // @req REQ-GJ-86
    }
    // 4B-Vertrag unveraendert: computeRecapStats ohne Fenster IST die 'all'-Semantik.
    expect(computeRecapStats(state)).toEqual(all); // @req REQ-GJ-93, REQ-GJ-86
  });

  it('weeksReviewState zaehlt ausgewogene Tage der KW ganzzahlig 0..Schwelle (Deckel bei 3)', () => {
    expect(cdParams.weeklyCapsule.thresholdBalancedDays).toBe(3); // @req REQ-GJ-86
    let state = freshState(T_TODAY);
    expect(computeWeeksReviewState(state, T_TODAY)).toBe(0); // @req REQ-GJ-86
    state = registerBalancedDay(state, ISO_MONDAY).state;
    expect(computeWeeksReviewState(state, T_TODAY)).toBe(1); // @req REQ-GJ-86
    state = registerBalancedDay(state, ISO_PREV_DAY).state;
    expect(computeWeeksReviewState(state, T_TODAY)).toBe(2); // @req REQ-GJ-86
    state = registerBalancedDay(state, ISO_TODAY).state;
    expect(computeWeeksReviewState(state, T_TODAY)).toBe(3); // @req REQ-GJ-86
    state = registerBalancedDay(state, ISO_TOMORROW).state; // vierter Tag derselben KW
    expect(computeWeeksReviewState(state, T_TODAY)).toBe(3); // Deckel — keine Ueberschuss-Formulierung // @req REQ-GJ-86
    state = registerBalancedDay(state, ISO_LAST_WEEK).state; // Vorwoche zaehlt nicht hinueber
    expect(computeWeeksReviewState(state, T_TODAY)).toBe(3); // @req REQ-GJ-86
  });
});

describe('Kalibrierung: beide Wege zahlen GENAU 1x (+20 XP) je Tag (REQ-GJ-84)', () => {
  const ANSWERS = {
    doneCriterion: 'Alle Seiten liegen im Ordner',
    firstStepTitle: 'Ordner vom Stapel nehmen',
    nextStepTitles: ['Drucker pruefen', 'Papier nachlegen'],
  };

  it('Verschiebung und Zerlege-Entlastung kulminieren am selben Tag in EINER Zahlung; morgen zahlt es erneut', () => {
    const clock: Clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    // Zwei Brocken und ein Kleinschritt landen im Vorrat (ungeplant — Anlage zahlt nie).
    store.actions.createTask({ title: 'Brocken A', category: 'Projekt', weight: 'big', checklist: [], routine: false });
    store.actions.createTask({ title: 'Klein B', category: 'Alltag', weight: 'small', checklist: [], routine: false });
    store.actions.createTask({ title: 'Brocken C', category: 'Projekt', weight: 'big', checklist: [], routine: false });
    let snap = store.getSnapshot();
    const idA = taskIdOf(snap, 'Brocken A');
    const idB = taskIdOf(snap, 'Klein B');
    const idC = taskIdOf(snap, 'Brocken C');
    expect(selectResourceBundle(snap).xp).toBe(0); // @req REQ-GJ-84 — Start ohne Guthaben
    // Weg 1: beide heute vormerken ...
    store.actions.assignToDay(idA, ISO_TODAY, 'kern');
    store.actions.assignToDay(idB, ISO_TODAY, 'start');
    expect(selectResourceBundle(store.getSnapshot()).xp).toBe(0); // @req REQ-GJ-84 — Vormerken zahlt nicht
    // ... und dann wegverschieben: die Verschiebung HEUTE-geplanter Aufgaben auf freie
    // Tage ist der Kalibrierungs-Anlass (Ziel bleibt innerhalb der Tagesgrenze).
    store.actions.assignToDay(idA, ISO_TOMORROW);
    expect(selectResourceBundle(store.getSnapshot()).xp).toBe(cdParams.calibrationBonusXp); // @req REQ-GJ-84 — genau +20
    expect(store.getSnapshot().bonusClaims.calibratedDays).toEqual([ISO_TODAY]); // @req REQ-GJ-84
    // Zweiter Verschiebe-Trigger AM SELBEN TAG: idempotent, keine zweite Zahlung.
    store.actions.assignToDay(idB, ISO_TOMORROW);
    expect(selectResourceBundle(store.getSnapshot()).xp).toBe(cdParams.calibrationBonusXp); // @req REQ-GJ-84 — weiterhin 20
    expect(store.getSnapshot().bonusClaims.calibratedDays).toEqual([ISO_TODAY]); // @req REQ-GJ-84
    // Weg 2 (derselbe Tag): den heute geplanten Brocken C zerlegen — die Entlastung
    // durch die Zerlege-Kette versucht denselben dayKey und bleibt friedlich leer.
    const chain = store.actions.createChainFromTask(idC, ANSWERS);
    expect(chain.accepted).toBe(true); // @req REQ-GJ-91 — Kette entstanden
    expect(selectResourceBundle(store.getSnapshot()).xp).toBe(cdParams.calibrationBonusXp); // @req REQ-GJ-84 — beide Wege, EIN Bonus
    expect(store.getSnapshot().bonusClaims.calibratedDays).toEqual([ISO_TODAY]); // @req REQ-GJ-84
    // Folgetag: der neue dayKey oeffnet den Anspruch erneut (Weg 1 wiederholt).
    clock.now = T_NEXT_DAY;
    store.actions.createTask({ title: 'Folgetag-Ding', category: 'Alltag', weight: 'small', checklist: [], routine: false });
    const idD = taskIdOf(store.getSnapshot(), 'Folgetag-Ding');
    store.actions.assignToDay(idD, ISO_TOMORROW); // neuer "heute"-Key ist 2026-12-18
    store.actions.assignToDay(idD, ISO_OVERNEXT); // Verschiebung vom neuen Heute
    expect(selectResourceBundle(store.getSnapshot()).xp).toBe(2 * cdParams.calibrationBonusXp); // @req REQ-GJ-84 — erneuter Tag, erneute 20
    expect(store.getSnapshot().bonusClaims.calibratedDays).toEqual([ISO_TODAY, ISO_TOMORROW]); // @req REQ-GJ-84
  });
});

describe('Wochen-Kapsel: GENAU EINE Kiste (60/2/1) je KW, Neue KW oeffnet erneut (REQ-GJ-86)', () => {
  /** State mit drei ausgewogenen Tagen der KW des gegebenen Tags. */
  function stateWithBalancedDays(days: string[], nowMs: number): VentureState {
    let state = freshState(nowMs);
    for (const day of days) {
      state = registerBalancedDay(state, day).state; // @req REQ-GJ-86 — dedupliziert je dayKey
    }
    return state;
  }

  function storeSeededWith(state: VentureState, clock: Clock): ReturnType<typeof createVentureStore> {
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(state) });
    return createVentureStore(makeDeps(clock, storage));
  }

  it('3 ausgewogene Tage buchten die Kiste GENAU 1x; der 4. Tag derselben KW nicht, die neue KW schon', () => {
    const clock: Clock = { now: T_TODAY };
    const seed = stateWithBalancedDays([ISO_MONDAY, ISO_PREV_DAY, ISO_TODAY], T_TODAY);
    expect(seed.bonusClaims.balancedDays).toHaveLength(3); // @req REQ-GJ-86
    const store = storeSeededWith(seed, clock);
    expect(store.getSnapshot().capsuleWeeks).toEqual([]); // @req REQ-GJ-86 — noch nichts geliefert
    // Erstes Oeffnen: freie Rampe nimmt die Versorgungskapsel sofort auf.
    const first = store.actions.openWeeklyCapsule();
    expect(first.weekKey).toBe(weekKeyOf(ISO_TODAY)); // @req REQ-GJ-86
    expect(first.routed).toEqual({ placedOnPad: true, enqueued: false }); // @req REQ-GJ-86
    expect(store.getSnapshot().capsuleWeeks).toEqual([first.weekKey]); // @req REQ-GJ-86 — Ledger GENAU 1 Eintrag
    expect(store.getSnapshot().goalCrates).toHaveLength(0); // @req REQ-GJ-86 — kein FIFO-Second
    // Inhaltsexpress: die Kapsel-Kiste zahlt 60 Teile, 2 Zellen, 1 Material — GENAU einmal.
    const padHold = store.getSnapshot().goalCrateOnPad;
    expect(padHold).not.toBeNull();
    expect(padHold!.stageId).toBe(SUPPLY_CRATE_STAGE_ID); // @req REQ-GJ-86
    const bundleBefore = selectResourceBundle(store.getSnapshot());
    const matsBefore = Object.values(store.getSnapshot().inventory).reduce((a, b) => a + b, 0);
    const opened = store.actions.openGoalCrate();
    expect(opened.opened).toBe(true); // @req REQ-GJ-86
    expect(opened.booked).not.toBeNull();
    expect(opened.booked!.parts).toBe(cdParams.weeklyCapsule.capsuleParts); // 60 // @req REQ-GJ-86
    expect(opened.booked!.stardust).toBe(0); // @req REQ-GJ-86 — die Kapsel zahlt Zellen, keinen Staub
    const bundleAfter = selectResourceBundle(store.getSnapshot());
    expect(bundleAfter.parts).toBe(bundleBefore.parts + cdParams.weeklyCapsule.capsuleParts); // @req REQ-GJ-86
    expect(bundleAfter.cells).toBe(bundleBefore.cells + cdParams.weeklyCapsule.capsuleCells); // +2 // @req REQ-GJ-86
    const matsAfter = Object.values(store.getSnapshot().inventory).reduce((a, b) => a + b, 0);
    expect(matsAfter).toBe(matsBefore + cdParams.weeklyCapsule.capsuleMaterialCount); // +1 // @req REQ-GJ-86
    // Zweites Oeffnen in derselben KW: freundlich leer, null Diff.
    const replay = store.actions.openWeeklyCapsule();
    expect(replay.routed).toBeNull(); // @req REQ-GJ-86 — keine zweite Kiste
    expect(replay.weekKey).toBe(first.weekKey); // @req REQ-GJ-86
    expect(store.getSnapshot().capsuleWeeks).toEqual([first.weekKey]); // @req REQ-GJ-86 — Ledger unangetastet
    expect(store.getSnapshot().goalCrateOnPad).toBeNull(); // @req REQ-GJ-86 — Pad blieb frei
    expect(store.getSnapshot().goalCrates).toHaveLength(0); // @req REQ-GJ-86
    // Neue KW: drei neue ausgewogene Tage, neues Oeffnen moeglich.
    const nextSeed = stateWithBalancedDays(['2026-12-21', '2026-12-22', ISO_OVERNEXT], T_NEXT_WEEK);
    const nextClock: Clock = { now: T_NEXT_WEEK };
    const nextStore = storeSeededWith(nextSeed, nextClock);
    const second = nextStore.actions.openWeeklyCapsule();
    expect(second.routed).toEqual({ placedOnPad: true, enqueued: false }); // @req REQ-GJ-86 — wieder moeglich
    expect(second.weekKey).not.toBe(first.weekKey); // @req REQ-GJ-86 — echter Wochenwechsel
    expect(nextStore.getSnapshot().capsuleWeeks).toEqual([second.weekKey]); // @req REQ-GJ-86
    expect(nextStore.getSnapshot().goalCrateOnPad).not.toBeNull(); // @req REQ-GJ-86 — neue Kiste auf der Rampe
  });
});

describe('Puffer: UEber-Limit-Abschluss laedt bei vollem Ertrag; Einloesung nur leicht/ruhe (REQ-GJ-85)', () => {
  it('Drei UEber-Limit-Abschluesse laden bis Cap 2 bei UNveraendert vollem Ertrag, der Grenzfall laedt nicht', () => {
    const clock: Clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    // Fuenf grosse Brocken heute: Last 20 gegen Limit 8 — jeder Abschluss startet UEber-Limit
    // (solange die Restlast ueber 8 bleibt) und bleibt dennoch IMMER im Voll-Ertrag.
    for (const title of ['Brocken 1', 'Brocken 2', 'Brocken 3', 'Brocken 4', 'Brocken 5']) {
      store.actions.createTask({ title, category: 'Projekt', weight: 'big', checklist: [], routine: false });
      const id = taskIdOf(store.getSnapshot(), title);
      store.actions.assignToDay(id, ISO_TODAY); // ohne Kern-Ebene: der Puffer-Test isoliert die Ladung vom Takt
    }
    const fullExpectation = taskWeights.big; // { 180 Teile, 4 Zellen, 100 XP } — der volle Satz
    const first = store.actions.completeTask(taskIdOf(store.getSnapshot(), 'Brocken 1'));
    expect(first.parts).toBe(fullExpectation.parts); // 180 — Rang 1, null Abschlag durch die Ladung // @req REQ-GJ-85
    expect(first.cells).toBe(fullExpectation.cells); // 4 // @req REQ-GJ-85
    expect(first.xp).toBe(fullExpectation.xp); // 100 // @req REQ-GJ-85
    expect(store.getSnapshot().bufferCharges).toBe(1); // @req REQ-GJ-85 — +1 Ladung
    // Ab Rang 2 wachsen die Ertraege legal ueber den Rang-Kanal (+5 % je Rang) — der
    // Vergleichsmassstab ist deshalb die VORSCHAU desselben Augenblicks: Vorschau und
    // Buchung koennen nie auseinanderlaufen, die Ladung senkt NIEMALS etwas ab.
    const pre2 = store.getSnapshot();
    const pv2 = previewWeightRewards(pre2, 'big');
    const second = store.actions.completeTask(taskIdOf(pre2, 'Brocken 2'));
    expect(second.parts).toBe(pv2.parts); // @req REQ-GJ-85 — voller Momentanertrag
    expect(second.cells).toBe(pv2.cells); // @req REQ-GJ-85
    expect(second.xp).toBe(pv2.xp); // @req REQ-GJ-85
    expect(store.getSnapshot().bufferCharges).toBe(2); // @req REQ-GJ-85 — zweite Ladung
    const pre3 = store.getSnapshot();
    const pv3 = previewWeightRewards(pre3, 'big');
    const third = store.actions.completeTask(taskIdOf(pre3, 'Brocken 3'));
    expect(third.cycleBonusCell).toBe(1); // @req REQ-GJ-74 — 3. Abschluss im Zyklusrhythmus (Separatposten)
    expect(third.parts).toBe(pv3.parts); // @req REQ-GJ-85 — Cap veraendert den Ertrag NICHT
    expect(third.cells).toBe(pv3.cells); // @req REQ-GJ-85
    expect(third.xp).toBe(pv3.xp); // @req REQ-GJ-85
    expect(store.getSnapshot().bufferCharges).toBe(2); // @req REQ-GJ-85 — Cap 2 haelt still
    // Grenzfall: Restlast 8 == Limit 8 ist okay — der Abschluss zahlt voll, laedt aber nicht.
    const pre4 = store.getSnapshot();
    const pv4 = previewWeightRewards(pre4, 'big');
    const fourth = store.actions.completeTask(taskIdOf(pre4, 'Brocken 4'));
    expect(fourth.parts).toBe(pv4.parts); // @req REQ-GJ-85
    expect(store.getSnapshot().bufferCharges).toBe(2); // @req REQ-GJ-85 — Gleichheit laedt nicht
    // Kumulierte Ganzzahl-Bilanz: 180 (Rang 1) plus drei Male 189 (Rang 2, +5 %-Kanal),
    // Zellen Start 3 + 16 Buchungen + 1 Zyklus-Zelle; XP 400 abzgl. Rang 1 (100) und
    // Rang 2 (282) laesst 18 Uebertrag bei Rang 3.
    const bundle = selectResourceBundle(store.getSnapshot());
    expect(bundle.parts).toBe(fullExpectation.parts + 3 * Math.floor(fullExpectation.parts * 1.05)); // 180 + 567 = 747 // @req REQ-GJ-85
    expect(bundle.cells).toBe(3 + 4 * fullExpectation.cells + 1); // Start 3 + 16 + 1 Zyklus // @req REQ-GJ-85
    expect(bundle.xp).toBe(4 * fullExpectation.xp - 100 - 282); // 400 minus Rang 1 und Rang 2 Bedarf // @req REQ-GJ-85
    expect(store.getSnapshot().rank).toBe(3); // @req REQ-GJ-85 — Uebertrag-Vertrag unangetastet
  });

  it('Einloesung: Leicht-Tag zahlt +1 Zelle/+40 Teile, Normal-Tag lehnt freundlich ab, Ruhe-Tag draenet nach', () => {
    const clock: Clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    store.actions.createTask({ title: 'Brocken', category: 'Projekt', weight: 'big', checklist: [], routine: false });
    const id = taskIdOf(store.getSnapshot(), 'Brocken');
    store.actions.assignToDay(id, ISO_TODAY); // ohne Kern-Ebene: kein Takt seitenaus
    store.actions.createTask({ title: 'Ballast 1', category: 'Alltag', weight: 'big', checklist: [], routine: false });
    store.actions.assignToDay(taskIdOf(store.getSnapshot(), 'Ballast 1'), ISO_TODAY);
    store.actions.createTask({ title: 'Ballast 2', category: 'Alltag', weight: 'big', checklist: [], routine: false });
    store.actions.assignToDay(taskIdOf(store.getSnapshot(), 'Ballast 2'), ISO_TODAY);
    // UEber-Laden (12 > 8) und abreissen: eine Ladung landet im Puffer.
    store.actions.completeTask(taskIdOf(store.getSnapshot(), 'Brocken'));
    expect(store.getSnapshot().bufferCharges).toBe(1); // @req REQ-GJ-85
    const afterCompletion = selectResourceBundle(store.getSnapshot());
    // Normal-Tag: freundliche Ablehnung, null Diff.
    store.actions.setDayConfig(ISO_TODAY, { mode: 'normal' });
    const denied = store.actions.redeemBuffer();
    expect(denied.redeemed).toBe(false); // @req REQ-GJ-85
    expect(denied.refusal).toBe('modeLocked'); // @req REQ-GJ-85
    expect(denied.chargesLeft).toBe(1); // @req REQ-GJ-85
    expect(selectResourceBundle(store.getSnapshot())).toEqual(afterCompletion); // @req REQ-GJ-85 — null Diff
    // Leicht-Tag: konstanter Ertrag +1 Zelle, +40 Teile, Ladung verbraucht.
    store.actions.setDayConfig(ISO_TODAY, { mode: 'leicht' });
    const lit = store.actions.redeemBuffer();
    expect(lit.redeemed).toBe(true); // @req REQ-GJ-85
    expect(lit.cells).toBe(cdParams.bufferCell.redeemCells); // 1 // @req REQ-GJ-85
    expect(lit.parts).toBe(cdParams.bufferCell.redeemParts); // 40 // @req REQ-GJ-85
    expect(lit.chargesLeft).toBe(0); // @req REQ-GJ-85
    const afterLit = selectResourceBundle(store.getSnapshot());
    expect(afterLit.parts).toBe(afterCompletion.parts + 40); // @req REQ-GJ-85
    expect(afterLit.cells).toBe(afterCompletion.cells + 1); // @req REQ-GJ-85
    // Ruhe-Tag am Folgetag: neue Ladung verdienen, dann dort einloesen.
    clock.now = T_NEXT_DAY;
    // Zwei weitere Brocken morgen machen den Tag ueberladen (4 + 4 + 4 = 12 > 8).
    store.actions.createTask({ title: 'Neue Last', category: 'Alltag', weight: 'big', checklist: [], routine: false });
    store.actions.assignToDay(taskIdOf(store.getSnapshot(), 'Neue Last'), ISO_TOMORROW);
    store.actions.createTask({ title: 'Extra 1', category: 'Alltag', weight: 'big', checklist: [], routine: false });
    store.actions.assignToDay(taskIdOf(store.getSnapshot(), 'Extra 1'), ISO_TOMORROW);
    store.actions.createTask({ title: 'Extra 2', category: 'Alltag', weight: 'big', checklist: [], routine: false });
    store.actions.assignToDay(taskIdOf(store.getSnapshot(), 'Extra 2'), ISO_TOMORROW);
    store.actions.completeTask(taskIdOf(store.getSnapshot(), 'Neue Last'));
    expect(store.getSnapshot().bufferCharges).toBe(1); // @req REQ-GJ-85 — neuer Tag, neue Ladung
    store.actions.setDayConfig(ISO_TOMORROW, { mode: 'ruhe' });
    const rested = store.actions.redeemBuffer();
    expect(rested.redeemed).toBe(true); // @req REQ-GJ-85 — Ruhe-Tag oeffnet ebenso
    expect(rested.cells).toBe(1); // @req REQ-GJ-85
    expect(rested.parts).toBe(40); // @req REQ-GJ-85
    // Leerer Puffer: friedliche Ablehnung statt Fehler.
    const dry = store.actions.redeemBuffer();
    expect(dry.redeemed).toBe(false); // @req REQ-GJ-85
    expect(dry.refusal).toBe('empty'); // @req REQ-GJ-85
    expect(dry.chargesLeft).toBe(0); // @req REQ-GJ-85
  });
});

describe('Fokus: enterFocus/exitFocus straffrei, Presets [10, 15, 25] (REQ-GJ-79, REQ-GJ-82)', () => {
  it('Betreten und Verlassen kosten nichts, Wiederholungen sind referenzstabile No-Ops', () => {
    expect(selectFocusPresets()).toEqual([10, 15, 25]); // @req REQ-GJ-82
    expect(selectFocusTimerPresets()).toEqual(cdParams.focusTimersMin); // @req REQ-GJ-82
    const clock: Clock = { now: T_TODAY };
    const store = createVentureStore(makeDeps(clock));
    store.actions.createTask({ title: 'Rampenlicht', category: 'Studium', weight: 'standard', checklist: ['Lesen'], routine: false });
    store.actions.createTask({ title: 'Zweitlicht', category: 'Studium', weight: 'small', checklist: [], routine: false });
    const first = taskIdOf(store.getSnapshot(), 'Rampenlicht');
    const second = taskIdOf(store.getSnapshot(), 'Zweitlicht');
    const baseline = selectResourceBundle(store.getSnapshot());
    const tasksBefore = store.getSnapshot().tasks;
    store.actions.enterFocus(first);
    const lit = store.getSnapshot();
    expect(lit.focusActive).toBe(true); // @req REQ-GJ-79
    expect(lit.focusTaskId).toBe(first); // @req REQ-GJ-79
    expect(selectResourceBundle(lit)).toEqual(baseline); // @req REQ-GJ-79 — keine Kosten, keine Strafe
    expect(lit.tasks).toEqual(tasksBefore); // @req REQ-GJ-79 — Aufgaben unangetastet
    // Wiederholung mit derselben Aufgabe: kein Commit, identische Snapshot-Referenz.
    const frozen = store.getSnapshot();
    store.actions.enterFocus(first);
    expect(store.getSnapshot()).toBe(frozen); // @req REQ-GJ-79 — idempotent, null Diff
    // Wechsel zu einer anderen Aufgabe bleibt straffrei.
    store.actions.enterFocus(second);
    expect(store.getSnapshot().focusTaskId).toBe(second); // @req REQ-GJ-79
    expect(selectResourceBundle(store.getSnapshot())).toEqual(baseline); // @req REQ-GJ-79
    // Verlassen: straffrei, Felder geraeumt; erneutes Verlassen ist ein No-Op.
    store.actions.exitFocus();
    const exited = store.getSnapshot();
    expect(exited.focusActive).toBe(false); // @req REQ-GJ-79
    expect(exited.focusTaskId).toBeNull(); // @req REQ-GJ-79
    expect(selectResourceBundle(exited)).toEqual(baseline); // @req REQ-GJ-79 — Verlassen kostet nichts
    store.actions.exitFocus();
    expect(store.getSnapshot()).toBe(exited); // @req REQ-GJ-79 — doppelt verlassen: null Diff
    // Der ephemere Sitzungskanal bleibt davon unberuehrt (eigene Fokus-Schicht).
    expect(store.focusSnapshot()).toEqual({ active: false, taskId: null, durationMs: null, startedAtMs: null }); // @req REQ-GJ-82
  });
});
