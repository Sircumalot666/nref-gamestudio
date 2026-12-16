// Suite A10 (REQ-GJ-29): Migration ohne Datenverlust — Funken+Photonen 1:1
// ins Bauteile-Konto, Sterne als Gruendungs-Plakette, Legacy-Roundtrip
// byte-stabil, unbekannte Felder werden still ignoriert.

import { describe, expect, it } from 'vitest';
import { SAVE_VERSION_ITER6 } from '../config/jamParameters.ts';
import { loadSave, saveSave } from '../persistence/saveAdapter.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import { loadInto, makeV2Save, MemStorage, T0 } from './fixtures.ts';

function legacyRaw(extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    v: 1,
    createdAt: T0,
    lastSeenAt: T0,
    photons: 340.25,
    sparks: 120,
    lifetimePhotons: 1500,
    tasksDoneCount: 7,
    tasks: [
      { id: 't1', label: 'Alter Zettel', createdAt: T0 - 1000 },
      { id: 't2', label: 'Erledigt damals', createdAt: T0 - 900, doneAt: T0 - 800 },
    ],
    stars: [
      { id: 's1', taskId: 't2', label: 'Erste Wache', azDeg: 10, alt01: 0.4, litAt: T0 - 800, hueShift: 3 },
      { id: 's2', taskId: '', label: 'Lehrstern', azDeg: 50, alt01: 0.6, litAt: T0 - 700, hueShift: 0 },
      { id: 's3', taskId: '', label: 'Nachtwache', azDeg: 90, alt01: 0.5, litAt: T0 - 600, hueShift: 1 },
    ],
    upgrades: { eggs: 2, tether: 1, mirror: 0 },
    ignitionStage: 2,
    focus: null,
    onboardingBeat: 6,
    settings: { sense: 'calm', muted: true },
    reserved: { otherGuardiansOnline: 0 },
    zzFutureField: { hack: true },
    ...extra,
  });
}

describe('saveMigration (REQ-GJ-29)', () => {
  it('Funken + Photonen mergen verlustfrei 1:1 zu Bauteilen', () => {
    const memory = new MemStorage();
    memory.load(legacyRaw());
    const save = loadSave(memory, { now: T0 });
    expect(save?.v).toBe(SAVE_VERSION_ITER6); // Writer schreibt ab Iteration 6 v3
    expect(save?.parts).toBe(120 + 340.25); // exakt, keine Rundungsverluste
    expect(save?.lifetimeParts).toBe(1500 + 120);
    expect(save?.photons).toBe(340.25); // alte Konten bleiben lesbar
    expect(save?.sparks).toBe(120);
    expect(save?.tasks).toHaveLength(2);
    expect(save?.upgrades.eggs).toBe(2);
    expect(save?.iter2.lightDay.active).toBe(false); // Flag stilvoll ergaenzt
    expect(JSON.parse(memory.dump())).toMatchObject({ zzFutureField: { hack: true } });
  });

  it('gezündete Sterne werden zur Gründungs-Plakette — nichts verworfen', () => {
    const memory = new MemStorage();
    memory.load(legacyRaw());
    const save = loadSave(memory, { now: T0 });
    const plaques = save?.founding.plaques ?? [];
    expect(plaques).toHaveLength(1);
    expect(plaques[0]?.stars).toBe(3);
    expect(plaques[0]?.labels).toEqual(['Erste Wache', 'Lehrstern', 'Nachtwache']);
    expect(plaques[0]?.createdAtMs).toBe(T0);
    expect(save?.stars).toHaveLength(3); // auch die Sterne selbst bleiben erhalten

    const eng = new JamEngine({ storage: memory, now: () => T0 });
    const snap = eng.getSnapshot();
    expect(snap.parts).toBe(120 + 340.25);
    expect(snap.crew.length).toBeGreaterThan(0); // Besatz kommt still an
    eng.destroy();
  });

  it('Legacy-Roundtrip ist byte-stabil (Idempotenz)', () => {
    const a = new MemStorage();
    a.load(legacyRaw());
    const first = loadSave(a, { now: T0 });
    expect(first).not.toBeNull();
    saveSave(a, first as NonNullable<typeof first>);
    const dump1 = a.dump();

    const b = new MemStorage();
    b.load(dump1);
    const second = loadSave(b, { now: T0 });
    saveSave(b, second as NonNullable<typeof second>);
    const dump2 = b.dump();

    expect(dump2).toBe(dump1); // byte-identisch — Migration idempotent
    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });

  it('v2-Saves laden verlustfrei zurueck (Regressionsschutz)', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.parts = 77;
      s.iter2.rng.seed = 4242;
      s.iter2.rng.draws = 3;
    }));
    const eng = new JamEngine({ storage: memory, now: () => T0 });
    eng.flushSave();
    eng.destroy();
    const eng2 = new JamEngine({ storage: memory, now: () => T0 });
    expect(eng2.getSnapshot().parts).toBe(77);
    eng2.destroy();
    const reloaded = loadSave(memory, { now: T0 });
    expect(reloaded?.iter2.rng.seed).toBe(4242);
    expect((reloaded?.iter2.rng.draws ?? 0) >= 3).toBe(true);
  });
});
