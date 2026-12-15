import { describe, expect, it } from 'vitest';
import {
  collectChunk,
  createDebrisField,
  forgetGlowHeat,
  refreshChunkAges,
  spawnChunkFromTask,
} from '../engine/systems/debrisField.ts';

describe('debrisField (REQ-GJ-20)', () => {
  it('spawnt Orbitbroeken ausschliesslich aus echten Tasks', () => {
    const field = createDebrisField();
    const r = spawnChunkFromTask(field, 'task-1', 1000);
    expect(r.accepted).toBe(true);
    expect(r.zone).toBe('visible');
    expect(r.chunk?.taskId).toBe('task-1');
    expect(r.chunk?.pos.radius01).toBeGreaterThanOrEqual(0.5);
    expect(r.chunk?.pos.radius01).toBeLessThanOrEqual(1);
    expect(field.stats.totalSpawned).toBe(1);

    const r2 = spawnChunkFromTask(field, 'task-2', 2000);
    expect(r2.chunk?.id).not.toBe(r.chunk?.id); // eindeutige Ids
    expect(r2.chunk?.pos.spinDir).not.toBe(r.chunk?.pos.spinDir); // alternierende Drift
  });

  it('Ueberlauf bleibt still, wird aber weitergezaehlt (Auflage 5)', () => {
    const field = createDebrisField();
    for (let i = 0; i < 3; i++) {
      const r = spawnChunkFromTask(field, `t${i}`, i * 100, { maxVisibleChunks: 3 });
      expect(r.accepted).toBe(true);
    }
    for (let i = 0; i < 250; i++) {
      const r = spawnChunkFromTask(field, `x${i}`, 10000 + i, { maxVisibleChunks: 3 });
      expect(r.accepted).toBe(false);
      expect(r.zone).toBe('silent');
      expect(r.chunk).toBeNull(); // unsichtbar: gar kein Objektmaterial
    }
    expect(field.chunks).toHaveLength(3); // Deckel haelt
    expect(field.stats.silentSurplus).toBe(250); // dennoch voll gezaehlt
    expect(field.stats.totalSpawned).toBe(253);

    // Freigeplassener Orbit nimmt naechsten Gedanken wieder sichtbar auf.
    const freed = collectChunk(field, field.chunks[0]?.id ?? '', 20000);
    expect(freed?.taskId).toBe('t0');
    const refill = spawnChunkFromTask(field, 'nachruecker', 21000, { maxVisibleChunks: 3 });
    expect(refill.accepted).toBe(true);
    expect(field.chunks).toHaveLength(3);
  });

  it('Gluehen richtet sich allein nach der Altersschwelle, nie nach der Haufengroesse', () => {
    const field = createDebrisField();
    const THR = 10; // Minuten — Test-Override der Produktkonstante
    const MIN = 60000;
    spawnChunkFromTask(field, 'alt', 0, { maxVisibleChunks: 500 });
    for (let i = 1; i < 40; i++) {
      spawnChunkFromTask(field, `haufen-${i}`, 0, { maxVisibleChunks: 500 }); // grosser Haufen
    }
    const late = spawnChunkFromTask(field, 'spaetling', THR * MIN, { maxVisibleChunks: 500 });
    expect(late.accepted).toBe(true);

    const oldChunk = field.chunks.find((c) => c.taskId === 'alt');
    const lateChunk = field.chunks.find((c) => c.taskId === 'spaetling');
    expect(oldChunk).toBeDefined();
    expect(lateChunk).toBeDefined();

    expect(forgetGlowHeat(oldChunk!, 5 * MIN, THR)).toBe(0); // frisch: kalt
    expect(forgetGlowHeat(oldChunk!, THR * MIN, THR)).toBe(0); // exakt an der Schwelle: noch kalt
    expect(forgetGlowHeat(oldChunk!, THR * MIN + 1, THR)).toBeGreaterThan(0); // danach: einladen
    expect(forgetGlowHeat(oldChunk!, 2 * THR * MIN, THR)).toBe(1); // gesaettigt

    // Gegenprobe trotz 41-Brocken-Haufens: der junge Spaetling bleibt kalt.
    expect(forgetGlowHeat(lateChunk!, 2 * THR * MIN, THR)).toBe(0);
  });

  it('Alter wird per Tick aufgefrischt (Lazy-Refresh-Kontrakt)', () => {
    const field = createDebrisField();
    spawnChunkFromTask(field, 'task-a', 0);
    const chunk = field.chunks[0];
    expect(chunk?.ageMinutes).toBe(0);
    refreshChunkAges(field, 45000);
    expect(chunk?.ageMinutes).toBeCloseTo(0.75, 10);
    refreshChunkAges(field, 30000); // rueckdatierte Uhrzeit -> schlicht juengeres Alter
    expect(chunk?.ageMinutes).toBe(0.5);
    refreshChunkAges(field, -1000); // Uhren-Schiefheit/Zukunft wird auf 0 geklemmt
    expect(chunk?.ageMinutes).toBe(0);
  });
});
