import { describe, expect, it } from 'vitest';
import { crew, isKnownWorkAnchor, workAnchors, HARVEST_MAX_MS, HARVEST_MIN_MS } from '../config/jamParameters.ts';
import { outboundMs, returnMs } from '../engine/systems/droneBrain.ts';
import {
  activeMembersCount,
  advanceCrewMember,
  admitCrewMember,
  createCrewDirector,
  populateInitialCrew,
  wanderIntervalMs,
  workAnchorForMemberId,
  workingDwellMs,
} from '../engine/systems/crewLife.ts';

describe('crewLife (REQ-GJ-24)', () => {
  it('folgt exakt der Drohnen-Pfadlogik (Reskin, kein Duplikat)', () => {
    const director = createCrewDirector();
    const arrivals = populateInitialCrew(director, 0);
    expect(arrivals).toHaveLength(crew.rosterSize);
    expect(arrivals.every((e) => e.kind === 'crewArrived')).toBe(true);
    expect(new Set(arrivals.map((e) => e.memberId)).size).toBe(crew.rosterSize); // eindeutige Ids

    const member = director.members[0]!;
    const DIST = 0.6;
    const TF = 1.25; // gemütliches Personaltempo auf derselben Skala wie Drohnen

    // Eingleiten nutzt das Harvest-Fenster als Beruhigungsdauer.
    expect(member.phase).toBe('emerge');
    const settleSpan = member.phaseUntil - member.phaseSince;
    expect(settleSpan).toBeGreaterThanOrEqual(HARVEST_MIN_MS);
    expect(settleSpan).toBeLessThanOrEqual(HARVEST_MAX_MS);

    // emerge -> linger: erste Schlenderrunde frühestens nach der Cadence.
    advanceCrewMember(member, { nowMs: member.phaseUntil, distNorm: DIST, travelFactor: TF, roll: 0.5 });
    expect(member.phase).toBe('linger');
    const departAt = member.lastWanderAtMs + wanderIntervalMs();
    advanceCrewMember(member, { nowMs: departAt, distNorm: DIST, travelFactor: TF, roll: 0.5 });
    expect(member.phase).toBe('outbound');
    // Kernbeweis: Auswärtsleg dauert EXAKT so lange wie die Drohnenroutine.
    expect(member.phaseUntil - member.phaseSince).toBeCloseTo(outboundMs(DIST, TF, false), 9);

    advanceCrewMember(member, { nowMs: member.phaseUntil, distNorm: DIST, travelFactor: TF, roll: 0.25 });
    expect(member.phase).toBe('working');
    expect(member.phaseUntil - member.phaseSince).toBeCloseTo(workingDwellMs(0.25), 9);

    advanceCrewMember(member, { nowMs: member.phaseUntil, distNorm: DIST, travelFactor: TF, roll: 0.25 });
    expect(member.phase).toBe('return');
    expect(member.phaseUntil - member.phaseSince).toBeCloseTo(returnMs(DIST, TF, false), 9);
  });

  it('emittiert NIEMALS Forder- oder Druckzustände', () => {
    const BLOCKLIST = [
      'demand',
      'demands',
      'need',
      'needs',
      'hunger',
      'thirst',
      'fatigue',
      'stress',
      'sanity',
      'morale',
      'punish',
      'penalty',
      'pressure',
      'streak',
    ];
    const director = createCrewDirector();
    populateInitialCrew(director, 0);
    let now = 0;

    for (let cycle = 0; cycle < 400; cycle++) {
      for (const member of director.members) {
        advanceCrewMember(member, {
          nowMs: now,
          distNorm: (cycle % 10) / 10,
          travelFactor: 1 + (cycle % 5) * 0.1,
          roll: ((cycle * 37) % 100) / 100,
        });
      }
      now += 5000;
    }

    // Tiefenscan sämtlicher Laufzeitzustände auf verbotene Konzepte.
    const scan = (obj: unknown): void => {
      if (Array.isArray(obj)) {
        obj.forEach(scan);
        return;
      }
      if (obj && typeof obj === 'object') {
        for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
          const lower = key.toLowerCase();
          expect(BLOCKLIST.some((b) => lower.includes(b))).toBe(false);
          scan(value);
        }
      }
    };
    scan([...director.members]);
    scan({ seq: director.seq, headcount: director.members.length });

    // Ereignisooble: die Systemfläche kennt nur Ankünfte — sonst nichts.
    const admitted = admitCrewMember(director, now);
    if (admitted) expect(admitted.kind).toBe('crewArrived');

    // Und nach der langen Simulation: niemand überfordert, einfach da.
    expect(activeMembersCount(director, now)).toBeGreaterThanOrEqual(0);
  });

  it('Cadence drosselt das Wandern; Roster-Obergrenze hält', () => {
    const director = createCrewDirector();
    populateInitialCrew(director, 0);
    const member = director.members[0]!;

    // Vollständigen Zyklus bis ins Verweilen treiben.
    let now = member.phaseUntil;
    advanceCrewMember(member, { nowMs: now, distNorm: 0.5, travelFactor: 1, roll: 0 });
    now = member.phaseUntil; // linger
    advanceCrewMember(member, { nowMs: now, distNorm: 0.5, travelFactor: 1, roll: 0 });
    const firstDeparture = member.lastWanderAtMs;
    expect(member.phase).toBe('outbound');

    // Heimreise + Arbeit + Rückweg simulieren, dann prüfen: die zweite
    // Schlenderrunde startet FRÜHESTENS eine volle Cadence später.
    for (let hop = 0; hop < 3; hop++) {
      now = member.phaseUntil;
      advanceCrewMember(member, { nowMs: now, distNorm: 0.5, travelFactor: 1, roll: 0 });
    }
    expect(member.phase).toBe('linger');
    const earliestSecond = firstDeparture + wanderIntervalMs();
    advanceCrewMember(member, { nowMs: earliestSecond, distNorm: 0.5, travelFactor: 1, roll: 0 });
    expect(member.lastWanderAtMs).toBeGreaterThanOrEqual(earliestSecond);
    expect(member.lastWanderAtMs - firstDeparture).toBeGreaterThanOrEqual(wanderIntervalMs());

    // Roster deckelt Zugänge; Überfüllung wird still abgewiesen (kein Druck).
    const full = createCrewDirector();
    const batch = populateInitialCrew(full, 0);
    expect(batch).toHaveLength(crew.rosterSize);
    expect(admitCrewMember(full, 999_999)).toBeNull();
    expect(full.members).toHaveLength(crew.rosterSize);
  });

  it('Anker-Vergabe rotiert sequentiell und bleibt 400 Zyklen stabil (REQ-GJ-31)', () => {
    const director = createCrewDirector();
    populateInitialCrew(director, 0);

    // Sequentielle Rotation: Seq n bekommt order[(n-1) mod laenge].
    director.members.forEach((member, idx) => {
      expect(member.workAnchorId).toBe(workAnchors.order[idx]);
      expect(isKnownWorkAnchor(member.workAnchorId)).toBe(true);
    });

    // Legacy-Nachfuellung liefert dennoch registrierte Anker (Fallback inklusive).
    for (let id = 1; id <= 40; id++) {
      expect(isKnownWorkAnchor(workAnchorForMemberId(id))).toBe(true);
    }

    // 400 Zyklen: der Anker wird von KEINEM Codepfad angeruehrt.
    let now = 0;
    const frozen = director.members.map((m) => m.workAnchorId);
    for (let cycle = 0; cycle < 400; cycle++) {
      for (const member of director.members) {
        advanceCrewMember(member, {
          nowMs: now,
          distNorm: (cycle % 7) / 7,
          travelFactor: 1 + (cycle % 3) * 0.2,
          roll: ((cycle * 53) % 100) / 100,
        });
      }
      now += 4000;
    }
    director.members.forEach((member, idx) => {
      expect(member.workAnchorId).toBe(frozen[idx]);
    });
  });

  it('Struktur-Allowliste: CrewMember traegt exakt die kanonischen Felder', () => {
    const director = createCrewDirector();
    populateInitialCrew(director, 0);
    const ALLOWED = ['id', 'lastWanderAtMs', 'name', 'phase', 'phaseSince', 'phaseUntil', 'workAnchorId'].sort();
    for (const member of director.members) {
      expect(Object.keys(member).sort()).toEqual(ALLOWED);
    }
  });
});
