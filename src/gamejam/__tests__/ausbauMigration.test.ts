// Suite Iteration 6 — Migration (REQ-GJ-47..54): Alt-Save Iteration 5 (v2)
// lädt UNVERÄNDERT inkl. erhaltenem Durchbruchszähler; fehlende Ausbau-Felder
// erhalten Werksdefaults; der Writer zählt auf v3; Roundtrips bleiben
// byte-stabil; frisches Save und Normalisierung stimmen exakt überein.

import { describe, expect, it } from 'vitest';
import { SAVE_VERSION_ITER6 } from '../config/jamParameters.ts';
import { loadSave, saveSave } from '../persistence/saveAdapter.ts';
import { createFreshSaveV2 } from '../engine/simTypes.ts';
import { normalizeAusbauSection } from '../engine/systems/upgrades.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import { selectWerkstatt } from '../state/useJamSnapshot.ts';
import { loadInto, makeV2Save, MemStorage, T0 } from './fixtures.ts';

function makeEngine(memory: MemStorage): JamEngine {
  return new JamEngine({ storage: memory, now: () => T0 });
}

describe('ausbau — Migration v2 → v3 (REQ-GJ-47..54)', () => {
  it('Alt-Save Iter 5: Durchbruchszähler erhalten, Ausbau startet werksneu', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.werkstatt = {
        activeTaskId: null,
        tasksCompletedSinceBaseline: 7,
        breakthroughAchieved: true,
        easyDay: null,
      };
      s.parts = 41;
      s.ausbau = undefined; // authentischer Alt-Stand: Sektion existiert noch nicht
    }));
    const eng = makeEngine(memory);
    const ws = selectWerkstatt(eng.getSnapshot());
    expect(ws.breakthroughAchieved).toBe(true); // NICHTS verworfen
    expect(ws.tasksCompletedSinceBaseline).toBe(7);
    expect(ws.phase).toBe('warmHome');
    expect(eng.getSnapshot().parts).toBe(41);

    const ausbau = eng.getSnapshot().ausbau;
    expect(ausbau.projects.every((p) => p.placed === 0 && !p.fertig)).toBe(true);
    expect(ausbau.activeProject).toBeNull();
    expect(ausbau.cargoCharges).toBe(0);
    expect(ausbau.expedition.status).toBe('idle');
    expect(ausbau.cratePending).toBe(false);
    expect(ausbau.relics).toEqual([]);
    expect(ausbau.loosePiecePresent).toBe(false);
    expect(ausbau.audioMuted).toBe(false); // audioDefaults.muted — Ton AN
    eng.destroy();
  });

  it('alter settings.muted-Schalter wandert ehrenvoll in die neue Sektion', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.settings = { muted: true };
      s.ausbau = undefined; // erst die Erbschaftsprobe macht den Fallback sichtbar
    }));
    const eng = makeEngine(memory);
    expect(eng.getSnapshot().ausbau.audioMuted).toBe(true);
    expect(eng.getSnapshot().muted).toBe(true); // Spiegel bleibt kohärent
    eng.destroy();
  });

  it('Writer zählt auf v3; Reload liest v3 verlustfrei; Mute überlebt', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save()); // ALT: v2 ohne ausbau-Sektion
    const eng = makeEngine(memory);
    eng.setAudioMuted(true);
    eng.setAusbauActiveProject('starProjector');
    eng.flushSave();
    eng.destroy();
    expect(JSON.parse(memory.dump()).v).toBe(SAVE_VERSION_ITER6);

    const eng2 = makeEngine(memory);
    expect(eng2.getSnapshot().ausbau.audioMuted).toBe(true);
    expect(eng2.getSnapshot().ausbau.activeProject).toBe('starProjector');
    eng2.destroy();
  });

  it('Roundtrip ist byte-stabil (doppel-Flush identisch, Idempotenz)', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save());
    const eng = makeEngine(memory);
    eng.drainEvents();
    eng.flushSave();
    eng.destroy();
    const dumpOnce = memory.dump();

    const eng3 = makeEngine(memory);
    eng3.flushSave();
    eng3.destroy();
    expect(memory.dump()).toBe(dumpOnce);
  });

  it('frisches Save und Normalisierung sind drifterfrei gleich (Kohärenzpinning)', () => {
    expect(createFreshSaveV2(T0).ausbau).toEqual(normalizeAusbauSection(undefined));
  });

  it('ältester Pfad (v1) landet ebenfalls im v3-Layout mit Defaults', () => {
    const memory = new MemStorage();
    memory.load(JSON.stringify({
      v: 1,
      createdAt: T0,
      lastSeenAt: T0,
      photons: 10,
      sparks: 5,
      lifetimePhotons: 10,
      tasksDoneCount: 1,
      tasks: [],
      stars: [],
      upgrades: { eggs: 0, tether: 0, mirror: 0 },
      ignitionStage: 0,
      focus: null,
      onboardingBeat: 1,
      settings: {},
      reserved: { otherGuardiansOnline: 0 },
    }));
    const save = loadSave(memory, { now: T0 });
    expect(save?.v).toBe(SAVE_VERSION_ITER6);
    expect(save?.ausbau).toEqual(normalizeAusbauSection(undefined));
    saveSave(memory, save as NonNullable<typeof save>);
    expect(JSON.parse(memory.dump()).ausbau).toBeDefined();
  });
});
