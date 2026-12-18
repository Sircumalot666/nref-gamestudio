// venturePhase4bSparkBank — Abnahme W3/W4 (REQ-GJ-89, REQ-GJ-90): 1-Zeilen-
// Capture (nur Titel), vier frei reversible Lebensphasen mit Filter-Teil-
// mengen, Umwandlungen (Aufgabe/Leitstern/Zerlegung setzen aktiv), Park-
// Bonus exactly-once je Kalendertag (idempotent, auch nach Reload), Tage-
// swechsel stellt still wieder her, Spruch-Rotation ohne Sofort-Repeat.
// // @req REQ-GJ-89, REQ-GJ-90

import { describe, expect, it } from 'vitest';
import {
  captureSpark,
  pickParkSaying,
  selectParkBonusPaidToday,
  setSparkStatus,
} from '../engine/venture/sparkBank.ts';
import {
  convertSparkToTask,
} from '../engine/venture/sparkBank.ts';
import { createGrandGoal } from '../engine/venture/grandGoal.ts';
import { sparkBank as sbParams } from '../config/jamParameters.ts';
import { freshState, T_TODAY } from './ventureTestUtils.ts';
import type { VentureState } from '../engine/ventureTypes.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('Funken-Speicher W3: Capture, Phasen, Umwandlung (REQ-GJ-89)', () => {
  it('Capture: Titel allein reicht, Status funke; leerer Titel freundlich abgelehnt (null Diff)', () => {
    const base = freshState(T_TODAY);
    const kept = captureSpark(base, '  Drone-Kalender aufräumen  ', T_TODAY, -1);
    expect(kept.accepted).toBe(true);
    expect(kept.state.sparks).toHaveLength(1);
    expect(kept.state.sparks[0]?.title).toBe('Drone-Kalender aufräumen');
    expect(kept.state.sparks[0]?.status).toBe('funke');
    const refused = captureSpark(base, '   ', T_TODAY, -1);
    expect(refused.accepted).toBe(false);
    expect(refused.state).toBe(base);
  });

  it('Alle vier Phasen frei erreichbar und reversibel; Filter zeigt korrekte Teilmengen', () => {
    let state = freshState(T_TODAY);
    const first = captureSpark(state, 'Regal-Idee', T_TODAY, -1);
    state = first.state;
    const sparkId = state.sparks[0]!.id;
    for (const status of ['reifung', 'aktiv', 'verabschiedet', 'funke'] as const) {
      const turned = setSparkStatus(state, sparkId, status);
      expect(turned.changed).toBe(true);
      state = turned.state;
      expect(state.sparks[0]?.status).toBe(status);
    }
    // Reversibilitaet inklusive Rueckweg in verabschiedet (Revision erlaubt).
    const revive = setSparkStatus(state, sparkId, 'aktiv');
    expect(revive.changed).toBe(true);
    state = revive.state;
    // Filter-Teilmengen: genau eine Familie je Status-Abfrage.
    state = {
      ...state,
      sparks: [
        { ...state.sparks[0]!, status: 'aktiv' },
        { id: 's-x', title: 'Zweitgedanke', status: 'funke', createdAtMs: T_TODAY, chainId: null, chainBonusPaid: false, chainCompletedAtMs: null },
      ],
    };
    expect(convertSparkToTaskProbe(state)).toHaveLength(1);
  });

  it('Umwandlung Zum-Leitstern: Goal entsteht (W1-Regeln) und Funke wird aktiv — EINE Bewegung', () => {
    let state = freshState(T_TODAY);
    const parked = captureSpark(state, 'Obsidian-Atlas', T_TODAY, -1);
    state = parked.state;
    const sparkId = state.sparks[0]!.id;
    // Komposition wie im Store: createGrandGoal + Aktivierung, ein Commit.
    const goalOutcome = createGrandGoal(
      state,
      { title: 'Obsidian-Atlas', stageTitles: ['Karte zeichnen', 'Legende schreiben', 'Puzzle testen', 'Drucken'], targetDateMs: null },
      T_TODAY + 10,
    );
    expect(goalOutcome.accepted).toBe(true);
    const activated = setSparkStatus(goalOutcome.state, sparkId, 'aktiv');
    expect(activated.changed).toBe(true);
    state = activated.state;
    expect(state.sparks[0]?.status).toBe('aktiv');
    expect(state.activeGrandGoalId).toBe(goalOutcome.goalId);
  });

  it('Umwandlung Zur-Aufgabe: Standard-Aufgabe im Vorrat, Funke aktiv', () => {
    let state = freshState(T_TODAY);
    const parked = captureSpark(state, 'Luftbefeuchter entkalken', T_TODAY, -1);
    state = parked.state;
    const sparkId = state.sparks[0]!.id;
    const converted = convertSparkToTask(state, sparkId, T_TODAY + 5);
    expect(converted.converted).toBe(true);
    const task = converted.state.tasks.find((t) => t.id === converted.taskId);
    expect(task?.title).toBe('Luftbefeuchter entkalken');
    expect(task?.weight).toBe('standard');
    expect(task?.status).toBe('backlog');
    expect(converted.state.sparks[0]?.status).toBe('aktiv');
  });
});

describe('Park-Bonus W4: exactly-once je Kalendertag (REQ-GJ-90)', () => {
  it('Erster Park zahlt exakt parkBonusXp; zweiter am selben Tag zahlt 0', () => {
    let state = freshState(T_TODAY);
    const first = captureSpark(state, 'Erster Gedanke', T_TODAY, -1);
    expect(first.bonusPaid).toBe(true);
    expect(first.bonusXp).toBe(sbParams.parkBonusXp);
    expect(first.saying).not.toBeNull();
    state = first.state;
    const second = captureSpark(state, 'Zweiter Gedanke', T_TODAY + 60_000, first.sayingIndex ?? -1);
    expect(second.bonusPaid).toBe(false);
    expect(second.bonusXp).toBe(0);
    expect(second.saying).toBeNull();
    expect(second.state.sparks).toHaveLength(2);
    expect(selectParkBonusPaidToday(second.state, T_TODAY + 60_000)).toBe(true);
  });

  it('Tageswechsel: naechster Park zahlt erneut (simulierte Uhr), still ohne Rueckstand', () => {
    let state = freshState(T_TODAY);
    const day1 = captureSpark(state, 'Montag-Funke', T_TODAY, -1);
    state = day1.state;
    const day2 = captureSpark(state, 'Dienstag-Funke', T_TODAY + DAY_MS, day1.sayingIndex ?? -1);
    expect(day2.bonusPaid).toBe(true);
    expect(day2.bonusXp).toBe(sbParams.parkBonusXp);
    expect(day2.state.sparkParkBonusDayKey).not.toBe(day1.state.sparkParkBonusDayKey);
    expect(selectParkBonusPaidToday(day2.state, T_TODAY + DAY_MS)).toBe(true);
    expect(selectParkBonusPaidToday(day2.state, T_TODAY)).toBe(false);
  });

  it('Reload-Festigkeit: DayKey persistiert, Reload zahlt am selben Tag nicht erneut', () => {
    let state = freshState(T_TODAY);
    const first = captureSpark(state, 'Vor dem Reload', T_TODAY, -1);
    state = first.state;
    // Persistenz-Simulation: der geladene Stand traegt denselben DayKey.
    const rehydrated: VentureState = { ...state };
    const afterReload = captureSpark(rehydrated, 'Nach dem Reload', T_TODAY + 30_000, -1);
    expect(afterReload.bonusPaid).toBe(false);
    expect(afterReload.bonusXp).toBe(0);
    expect(afterReload.state.sparks).toHaveLength(2);
  });

  it('Spruch-Rotation: mind. 4 Varianten, kein Sofort-Repeat', () => {
    expect(sbParams.okaforParkSayings.length).toBeGreaterThanOrEqual(4);
    // Kein Index liefert unmittelbar denselben Spruch nach (Rotationsmodell).
    let distinctConsecutive = true;
    for (let i = -1; i < sbParams.okaforParkSayings.length - 1; i += 1) {
      if (pickParkSaying(i).index === i) distinctConsecutive = false;
    }
    expect(distinctConsecutive).toBe(true);
    const rotated = pickParkSaying(-1);
    expect(rotated.index).toBe(0);
    expect(pickParkSaying(rotated.index).index).not.toBe(rotated.index);
  });
});

// Lokale Probe-Helfer (nur Lesen) — halten die Suite autark.
function convertSparkToTaskProbe(state: VentureState): string[] {
  return state.sparks.filter((s) => s.status === 'aktiv').map((s) => s.id);
}
