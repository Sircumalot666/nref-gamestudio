// Weltgedächtnis-Suiten (Iteration 4, K1): Patina nur Zuwachs, Wear nie
// fallend, Gratis-Funds nur aus echtem Schlendern, Licht als reine Ableitung,
// weiche Sättigung, EINE Voll-Choreo je Kalendertag, Himmel ohne FOMO.
// // @req REQ-GJ-34..40

import { describe, expect, it } from 'vitest';
import { SAVE_VERSION_ITER6, world } from '../config/jamParameters.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import {
  accumulateWander,
  addAmbientWeight,
  addPatina,
  chainArmedAt,
  createWorldMemory,
  dateKeyOf,
  dayStartMs,
  deriveLightStage,
  effectiveLightStage,
  homecomingImminent,
  meteorEveningDue,
  noteModuleTicks,
  patinaLevelFor,
  pickGroundFind,
  relaxSaturation,
  skyPhase,
  spawnUniformFor,
  wearLevelFor,
  wearLevelOf,
} from '../engine/systems/worldMemory.ts';
import { loadSave, saveSave } from '../persistence/saveAdapter.ts';
import type { JamSaveV2 } from '../engine/simTypes.ts';
import { MemStorage, T0, loadInto, makeV2Save } from './fixtures.ts';

const DAY = 86_400_000;
const DUSK_OFFSET_MS = world.chain.duskOffsetMin * 60_000;

/** Abendmoment: eine Minute NACH der Scharfstellung (innerhalb der Dämmerung). */
function eveningNow(base: number): number {
  return dayStartMs(base) + DUSK_OFFSET_MS + 60_000;
}

/** Vorbereich: eine Minute VOR der Scharfstellung. */
function preDuskNow(base: number): number {
  return dayStartMs(base) + DUSK_OFFSET_MS - 60_000;
}

/** Save-Bauer: Bauteile, fester Same, offene Denkzettel, optionaler Eingriff. */
function saveWithTasks(taskCount: number, mutate?: (s: JamSaveV2) => void): JamSaveV2 {
  return makeV2Save((s) => {
    s.parts = 500;
    s.iter2.rng.seed = 20261216;
    for (let i = 0; i < taskCount; i++) {
      s.tasks.push({ id: `tk${i}`, label: `Denkzettel ${i}`, createdAt: T0 });
    }
    if (mutate) mutate(s);
  });
}

/** Sperrt zwei Mitglieder in EINER Phase (Ruhe oder Dauer-Schlendern). */
function lockCrew(phase: 'linger' | 'outbound'): (s: JamSaveV2) => void {
  return (s) => {
    s.iter2.crew = {
      seq: 2,
      members: [1, 2].map((id) => ({
        id,
        name: `Waechter${id}`,
        phase,
        phaseSince: T0,
        phaseUntil: T0 + 3_600_000,
        lastWanderAtMs: T0,
        workAnchorId: 'core',
      })),
    };
  };
}

describe('worldMemory · Patina (REQ-GJ-34)', () => {
  it('patina only grows', () => {
    const wm = createWorldMemory();
    expect(addPatina(wm, 1)?.total).toBe(1);
    expect(addPatina(wm, 4)?.total).toBe(5);
    expect(addPatina(wm, 0)).toBeNull();
    expect(addPatina(wm, -2)).toBeNull();
    expect(addPatina(wm, 1.5)).toBeNull();
    expect(wm.patina).toBe(5); // unzulässige Mengen hinterlassen keine Spur
  });

  it('levels via thresholds', () => {
    const thresholds = world.patina.thresholds;
    expect(patinaLevelFor(0)).toBe(0);
    thresholds.forEach((threshold, i) => {
      expect(patinaLevelFor(threshold - 1)).toBe(i); // knapp darunter: Stufe i
      expect(patinaLevelFor(threshold)).toBe(i + 1); // Schwelle: Stufe i+1
    });
    expect(patinaLevelFor(Number.MAX_SAFE_INTEGER)).toBe(thresholds.length);
  });
});

describe('worldMemory · Wear (REQ-GJ-35)', () => {
  it('wear rises with usage', () => {
    const wm = createWorldMemory();
    expect(wearLevelOf(wm, 'werkstatt')).toBe(0);
    const [bound0, bound1] = world.wear.levelBounds;
    noteModuleTicks(wm, 'werkstatt', bound0);
    expect(wearLevelOf(wm, 'werkstatt')).toBe(1);
    noteModuleTicks(wm, 'werkstatt', bound1 - bound0); // kumuliert exakt weiter
    expect(wearLevelOf(wm, 'werkstatt')).toBe(2);
    expect(noteModuleTicks(wm, 'antenna', 1)).toBe(0); // fremdes Modul unabhängig
    // Engine-Naht: 3600 Ticks = 180000 ms in 50-ms-Schritten → Stufe 1.
    const memory = new MemStorage();
    loadInto(memory, saveWithTasks(0, (s) => {
      s.iter2.stations = {
        seq: 1,
        installed: [{
          id: 'module-1',
          moduleId: 'antenna',
          state: 'docked',
          buildRemainingTicks: 0,
          purchasedAtMs: T0,
        }],
        dockedCounts: [['antenna', 1]],
      };
    }));
    const eng = new JamEngine({ storage: memory, now: () => T0 });
    expect(eng.getSnapshot().world.wearLevels.antenna).toBe(0);
    eng.advance(180_000);
    expect(eng.getSnapshot().world.wearLevels.antenna).toBe(1);
    eng.destroy();
  });

  it('wear never decreases', () => {
    const wm = createWorldMemory();
    const [, , bound2] = world.wear.levelBounds;
    noteModuleTicks(wm, 'labor', bound2 + 5000);
    const high = wearLevelOf(wm, 'labor');
    expect(high).toBe(3);
    for (let i = 0; i < 50; i++) {
      noteModuleTicks(wm, 'labor', 0);
      expect(wearLevelOf(wm, 'labor')).toBe(high);
    }
    expect(wearLevelFor(-1)).toBe(0);
    // Session-Grenze: Wear überlebt Neustart unvermindert.
    const memory = new MemStorage();
    loadInto(memory, saveWithTasks(0, (s) => {
      s.iter2.stations = {
        seq: 1,
        installed: [{
          id: 'module-1',
          moduleId: 'labor',
          state: 'docked',
          buildRemainingTicks: 0,
          purchasedAtMs: T0,
        }],
        dockedCounts: [['labor', 1]],
      };
    }));
    const first = new JamEngine({ storage: memory, now: () => T0 });
    first.advance(180_000);
    const before = first.getSnapshot().world.wearLevels.labor;
    expect(before).toBe(1);
    first.destroy();
    const second = new JamEngine({ storage: memory, now: () => T0 });
    expect(second.getSnapshot().world.wearLevels.labor).toBe(before);
    second.destroy();
  });
});

describe('worldMemory · Fund-Pickups (REQ-GJ-36)', () => {
  it('wandering may spawn find', () => {
    // Same suchen, dessen erste Slots mindestens einen Fund liefern (deterministisch).
    const chance = world.groundFind.chancePerWanderMinute;
    let seed = 1;
    let expectedSlots: number[] = [];
    for (; seed < 400; seed++) {
      expectedSlots = [0, 1, 2].filter((k) => spawnUniformFor(k, seed) < chance);
      if (expectedSlots.length > 0) break;
    }
    expect(expectedSlots.length).toBeGreaterThan(0);

    const wm = createWorldMemory();
    const finds = [
      ...accumulateWander(wm, { walkerIds: [7], dtMs: 60_000, seed, nowMs: T0 }),
      ...accumulateWander(wm, { walkerIds: [7], dtMs: 120_000, seed, nowMs: T0 + 60_000 }),
    ]; // drei volle Schlenderminen insgesamt
    expect(wm.findSeq).toBe(3); // Slots werden unabhängig vom Ergebnis verzehrt
    expect(finds.map((f) => f.id)).toEqual(expectedSlots.map((k) => `gf-${k}`));
    for (const find of finds) {
      expect(find.foundById).toBe(7);
      expect(find.createdAt).toBeGreaterThanOrEqual(T0);
    }
  });

  it('pickup removes find', () => {
    const wm = createWorldMemory();
    wm.groundFinds.push({ id: 'gf-9', foundById: 3, createdAt: T0 });
    expect(pickGroundFind(wm, 'gf-nope')).toBeNull();
    const taken = pickGroundFind(wm, 'gf-9');
    expect(taken?.id).toBe('gf-9');
    expect(wm.groundFinds).toHaveLength(0);
    expect(pickGroundFind(wm, 'gf-9')).toBeNull(); // nicht doppelt
    // Engine-Naht: unbekannter Fund bleibt folgenlos.
    const memory = new MemStorage();
    loadInto(memory, saveWithTasks(0, lockCrew('linger')));
    const eng = new JamEngine({ storage: memory, now: () => T0 });
    expect(eng.pickGroundFindById('gf-x').ok).toBe(false);
    eng.destroy();
  });

  it('no find without wandering', () => {
    // Pur: ohne Schlender wird weder akkumuliert noch ein Slot verzehrt.
    const wm = createWorldMemory();
    expect(accumulateWander(wm, { walkerIds: [], dtMs: 60_000, seed: 1, nowMs: T0 })).toEqual([]);
    expect(wm.wanderAccMs).toBe(0);
    expect(wm.findSeq).toBe(0);
    // Engine: verharrende Crew, zwei Sim-Minuten — kein einziger Fund.
    const memory = new MemStorage();
    loadInto(memory, saveWithTasks(0, lockCrew('linger')));
    const eng = new JamEngine({ storage: memory, now: () => T0 });
    eng.advance(120_000);
    expect(eng.getSnapshot().world.groundFinds).toEqual([]);
    eng.destroy();
  });
});

describe('worldMemory · Licht-Stufen (REQ-GJ-37)', () => {
  it('stage derives from existing state', () => {
    expect(
      deriveLightStage({ couponForgeable: false, blitzOpen: false, homecomingImminent: false }),
    ).toBe('grund');
    expect(
      deriveLightStage({ couponForgeable: true, blitzOpen: false, homecomingImminent: false }),
    ).toBe('zeremonie');
    expect(
      deriveLightStage({ couponForgeable: false, blitzOpen: true, homecomingImminent: true }),
    ).toBe('zeremonie'); // Priorität: Zeremonie gewinnt
    expect(
      deriveLightStage({ couponForgeable: false, blitzOpen: false, homecomingImminent: true }),
    ).toBe('heimkehr');
  });

  it('homecoming window only near return', () => {
    const windowMs = world.light.homecomingWindowMin * 60_000;
    expect(homecomingImminent(null, T0)).toBe(false);
    expect(homecomingImminent(T0 + windowMs + 1, T0)).toBe(false);
    expect(homecomingImminent(T0 + windowMs, T0)).toBe(true);
    expect(homecomingImminent(T0, T0)).toBe(true);
  });
});

describe('worldMemory · Sättigung (REQ-GJ-38)', () => {
  it('saturation rises with events', () => {
    const wm = createWorldMemory();
    for (let i = 0; i < 10; i++) addAmbientWeight(wm);
    expect(wm.saturation).toBe(world.saturation.cap); // geklemmt, nie darüber
  });

  it('decays in rest', () => {
    const wm = createWorldMemory();
    addAmbientWeight(wm);
    const before = wm.saturation;
    relaxSaturation(wm, 3_600_000);
    expect(before - wm.saturation).toBeCloseTo(world.saturation.decayPerHour, 10);
    relaxSaturation(wm, 7 * 24 * 3_600_000);
    expect(wm.saturation).toBe(0); // Boden 0, nie negativ
  });

  it('caps ambient staging at threshold', () => {
    const wm = createWorldMemory();
    for (let i = 0; i < 6; i++) addAmbientWeight(wm);
    expect(wm.saturation).toBe(world.saturation.cap);
    expect(effectiveLightStage('zeremonie', wm.saturation)).toBe('grund'); // weicher Selbst-Stopp
    expect(effectiveLightStage('heimkehr', wm.saturation)).toBe('heimkehr'); // Info bleibt lesbar
    expect(effectiveLightStage('zeremonie', world.saturation.cap - 0.01)).toBe('zeremonie');
  });
});

describe('worldMemory · Erst-Zündung (REQ-GJ-39)', () => {
  it('one full choreo per calendar day', () => {
    const memory = new MemStorage();
    loadInto(memory, saveWithTasks(3));
    const now = eveningNow(T0);
    expect(chainArmedAt(now)).toBe(true);
    const eng = new JamEngine({ storage: memory, now: () => now });
    const r1 = eng.completeTask('tk0');
    const r2 = eng.completeTask('tk1');
    const chains = eng.drainEvents().filter((e) => e.kind === 'chainIgnited');
    expect(chains).toHaveLength(1);
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(eng.getSnapshot().world.saturation).toBeGreaterThan(0); // Zündung nährt Sättigung
    eng.destroy();
  });

  it('night work pays full wage without second chain', () => {
    const memory = new MemStorage();
    loadInto(memory, saveWithTasks(3));
    const eng = new JamEngine({ storage: memory, now: () => eveningNow(T0) });
    const r1 = eng.completeTask('tk0');
    const r2 = eng.completeTask('tk1');
    const r3 = eng.completeTask('tk2'); // Nachtarbeit desselben Kalendertags
    const chains = eng.drainEvents().filter((e) => e.kind === 'chainIgnited');
    expect(chains).toHaveLength(1); // keine zweite Kette
    expect(r1).toStrictEqual(r2); // byte-identische Receipts — voller Lohn überall
    expect(r2).toStrictEqual(r3);
    expect(r3.totalEarned).toBeGreaterThan(0);
    eng.destroy();
  });

  it('reset at day change', () => {
    const memory = new MemStorage();
    loadInto(memory, saveWithTasks(2));
    const first = new JamEngine({ storage: memory, now: () => eveningNow(T0) });
    expect(first.completeTask('tk0').ok).toBe(true);
    expect(first.drainEvents().filter((e) => e.kind === 'chainIgnited')).toHaveLength(1);
    first.destroy(); // Platte hält chainFiredDateKey des alten Tags

    const nextDay = eveningNow(T0) + DAY;
    const second = new JamEngine({ storage: memory, now: () => nextDay });
    expect(second.completeTask('tk1').ok).toBe(true);
    expect(second.drainEvents().filter((e) => e.kind === 'chainIgnited')).toHaveLength(1);
    second.destroy();

    // Negativprobe: neuer Tag, aber VOR Dämmerung — scharf ist erst später.
    const preDuskMemory = new MemStorage();
    loadInto(preDuskMemory, saveWithTasks(1));
    const warm = new JamEngine({ storage: preDuskMemory, now: () => preDuskNow(T0) });
    expect(warm.completeTask('tk0').ok).toBe(true);
    expect(warm.drainEvents().filter((e) => e.kind === 'chainIgnited')).toHaveLength(0);
    warm.destroy();
  });
});

describe('worldMemory · Himmelstempo (REQ-GJ-40)', () => {
  it('phases derive from clock', () => {
    const offsets = world.sky.phaseOffsets;
    const dayStart = dayStartMs(T0);
    expect(skyPhase(dayStart)).toBe('morgen');
    expect(skyPhase(dayStart + Math.floor(offsets.morgenEnd * DAY))).toBe('tag');
    expect(skyPhase(dayStart + Math.floor(offsets.tagEnd * DAY))).toBe('daemmerung');
    expect(skyPhase(dayStart + Math.floor(offsets.daemmerungEnd * DAY))).toBe('nacht');
    expect(skyPhase(dayStart + DAY - 1)).toBe('nacht');
  });

  it('meteor evening deterministic and loss-free', () => {
    const key = dateKeyOf(T0);
    expect(meteorEveningDue(key)).toBe(meteorEveningDue(key)); // rein funktional, nie konsumierbar
    let hits = 0;
    const scanned = 200;
    for (let d = 0; d < scanned; d++) {
      if (meteorEveningDue(dateKeyOf(dayStartMs(T0) + d * DAY))) hits++;
    }
    const expected = scanned / world.sky.meteorCycleDays; // ~1 je 3–5 Tage
    expect(hits).toBeGreaterThan(expected - 30);
    expect(hits).toBeLessThan(expected + 30);
    // Engine-Naht: Dämmerung eines Due-Tags sagt GENAU EINMAL an.
    let dueDusk = -1;
    for (let d = 0; d < 40 && dueDusk < 0; d++) {
      const candidate = dayStartMs(T0) + d * DAY + Math.floor(world.sky.phaseOffsets.tagEnd * DAY);
      if (meteorEveningDue(dateKeyOf(candidate))) dueDusk = candidate;
    }
    expect(dueDusk).toBeGreaterThan(0);
    const memory = new MemStorage();
    loadInto(memory, saveWithTasks(0, lockCrew('linger')));
    const eng = new JamEngine({ storage: memory, now: () => dueDusk });
    eng.advance(100);
    expect(eng.drainEvents().filter((e) => e.kind === 'meteorEveningBegan')).toHaveLength(1);
    eng.advance(100);
    expect(eng.drainEvents().filter((e) => e.kind === 'meteorEveningBegan')).toHaveLength(0);
    eng.destroy();
  });
});

describe('worldMemory · Persistenz-Naht (REQ-GJ-34..40)', () => {
  it('world persists additively; legacy loads with defaults, no version bump', () => {
    const memory = new MemStorage();
    loadInto(memory, saveWithTasks(1));
    const eng = new JamEngine({ storage: memory, now: () => eveningNow(T0) });
    expect(eng.completeTask('tk0').ok).toBe(true);
    eng.destroy();
    const reloaded = loadSave(memory, { now: T0 });
    expect(reloaded?.world?.patina).toBe(1);

    // Legacy v1: lädt weiter, Welt beginnt still auf Null, Writer bleibt v2.
    const legacy = new MemStorage();
    legacy.load(
      JSON.stringify({
        v: 1,
        createdAt: T0,
        lastSeenAt: T0,
        photons: 5,
        sparks: 0,
        lifetimePhotons: 5,
        tasksDoneCount: 0,
        tasks: [],
        stars: [],
        upgrades: { eggs: 0, tether: 0, mirror: 0 },
        ignitionStage: 0,
        focus: null,
        onboardingBeat: 1,
        settings: {},
      }),
    );
    const migrated = loadSave(legacy, { now: T0 });
    expect(migrated?.v).toBe(SAVE_VERSION_ITER6);
    expect(migrated?.world?.patina).toBe(0);
    expect(Array.isArray(migrated?.world?.groundFinds)).toBe(true);

    // Byte-stabiler Roundtrip inklusive des neuen Felds.
    saveSave(legacy, migrated as NonNullable<typeof migrated>);
    const dump1 = legacy.dump();
    const second = new MemStorage();
    second.load(dump1);
    const reparsed = loadSave(second, { now: T0 });
    saveSave(second, reparsed as NonNullable<typeof reparsed>);
    expect(second.dump()).toBe(dump1);
  });
});
