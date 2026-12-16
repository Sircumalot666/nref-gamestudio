import { describe, expect, it } from 'vitest';
import { buildIgnitionCeremony, buildTaskCeremony, buildTeacherCeremony } from '../engine/ceremony.ts';

describe('ceremony — Sub-Sekunden-Choreographie', () => {
  it('Aufgaben-Zeremonie bleibt unter 1 s und sortiert', () => {
    const built = buildTaskCeremony({
      startMs: 0,
      sense: 'vivid',
      starX: 100,
      starY: 100,
      starIndex: 0,
      comboStep: 3,
      totalEarned: 1,
      milestoneBonus: 0,
      starLabel: 'Probe',
    });
    expect(built.totalMs).toBeLessThan(1000);
    let last = -1;
    for (const ev of built.events) {
      expect(ev.atMs).toBeGreaterThanOrEqual(last);
      expect(ev.atMs).toBeLessThan(1000);
      last = ev.atMs;
    }
  });

  it('calm enthaelt keine Audio-Events (strukturelle Stille)', () => {
    const built = buildTaskCeremony({
      startMs: 0,
      sense: 'calm',
      starX: 0,
      starY: 0,
      starIndex: 0,
      comboStep: 0,
      totalEarned: 1,
      milestoneBonus: 0,
      starLabel: 'Ruhe',
    });
    expect(built.events.some((e) => e.kind === 'audio')).toBe(false);
    expect(built.totalMs).toBeLessThan(1000);
  });

  it('Float zeigt den GESAMT-Lohn samt Meilenstein-Nachsatz (REQ-GJ-30)', () => {
    const rewarded = buildTaskCeremony({
      startMs: 0,
      sense: 'balanced',
      starX: 0,
      starY: 0,
      starIndex: 0,
      comboStep: 0,
      totalEarned: 3,
      milestoneBonus: 2,
      starLabel: 'Meile',
    });
    const floats = rewarded.events.filter((e) => e.kind === 'float');
    expect(floats[0]?.text).toBe('+3 Bauteile · Meilenstein +2');

    const plain = buildTaskCeremony({
      startMs: 0,
      sense: 'balanced',
      starX: 0,
      starY: 0,
      starIndex: 0,
      comboStep: 0,
      totalEarned: 1,
      milestoneBonus: 0,
      starLabel: 'Solo',
    });
    const plainFloats = plain.events.filter((e) => e.kind === 'float');
    expect(plainFloats[0]?.text).toBe('+1 Bauteile');
  });

  it('Ignitions- und Lehr-Zeremonien sind wohlgeformt', () => {
    const ig = buildIgnitionCeremony({ startMs: 5, sense: 'balanced', newStage: 1, stageName: 'Flackern' });
    expect(ig.events.length).toBeGreaterThan(2);
    const teach = buildTeacherCeremony({ startMs: 0, sense: 'vivid' });
    expect(teach.events.some((e) => e.kind === 'pop')).toBe(true);
  });
});
