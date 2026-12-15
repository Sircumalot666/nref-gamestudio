// Suite A9 (REQ-GJ-28): Lang reines Zuschauen daempft den Welttempel sanft
// und winkt GENAU EINMAL je Episode still zurueck; der gedämpfte Trickle
// respektiert die Ertragshierarchie; Zuschauen erzeugt NIEMALS Ertrag.

import { describe, expect, it } from 'vitest';
import { ANCHOR_CORE, session } from '../config/jamParameters.ts';
import { clampPassiveFlow } from '../engine/systems/sessionGuard.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import { loadInto, makeV2Save, MemStorage, T0 } from './fixtures.ts';

function makeEngine(memory: MemStorage): JamEngine {
  return new JamEngine({ storage: memory, now: () => T0 });
}

const HOUR_WATCH_TICKS = 14; // 14 min Blick in 60-s-Schritten

describe('sessionGuard (REQ-GJ-28)', () => {
  it('langes Zuschauen beruhigt die Welt und winkt genau EINMAL', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save());
    const eng = makeEngine(memory);
    eng.drainEvents();

    let waves = 0;
    let lastDamp = 1;
    let sawQuietBand = false;
    for (let i = 0; i < HOUR_WATCH_TICKS; i++) {
      eng.advance(60000);
      const ses = eng.getSnapshot().session;
      expect(ses.dampFactor).toBeLessThanOrEqual(lastDamp); // monotone Beruhigung
      lastDamp = ses.dampFactor;
      if (ses.dampFactor <= 0.5) sawQuietBand = true;
    }
    waves = eng.drainEvents().filter((e) => e.kind === 'sessionReturnWave').length;
    expect(waves).toBe(1); // EIN stiller Wink, auch nach weiterem Zuschauen
    expect(sawQuietBand).toBe(true);
    expect(eng.getSnapshot().session.intensityLevel).toBe(3);

    // Verdeckter Tab gilt als abwesend: Akku steht still.
    const watchBefore = eng.getSnapshot().session.watchMs;
    eng.setHidden(true);
    eng.advance(60000);
    eng.setHidden(false);
    expect(eng.getSnapshot().session.watchMs).toBe(watchBefore);

    // Echte Interaktion eroeffnet eine NEUE Episode — der zweite Wink ist
    // ein eigenes Ereignis, kein Doppelwink der alten.
    eng.drainEvents();
    expect(eng.tapAt(ANCHOR_CORE.x, ANCHOR_CORE.y)).toBe(true);
    for (let i = 0; i < HOUR_WATCH_TICKS; i++) eng.advance(60000);
    const second = eng.drainEvents().filter((e) => e.kind === 'sessionReturnWave').length;
    expect(second).toBe(1);
    eng.destroy();
  });

  it('gedaempfter Trickle respektiert die Hierarchie; Zuschauen zahlt nichts', () => {
    // Klemme: Wunschstrom bekommt nur den freien Rest des 25%-Deckels.
    expect(clampPassiveFlow(999, 100, 0)).toBeLessThanOrEqual(25);
    expect(clampPassiveFlow(30, 100, 20)).toBe(5); // Kappe 25, bereits 20 passiv → Rest 5
    expect(clampPassiveFlow(-5, 100, 0)).toBe(0);
    expect(clampPassiveFlow(10, 0, 0)).toBe(0);

    const memory = new MemStorage();
    loadInto(memory, makeV2Save());
    const eng = makeEngine(memory);
    eng.drainEvents();
    const parts0 = eng.getSnapshot().parts;
    for (let i = 0; i < HOUR_WATCH_TICKS; i++) eng.advance(60000);
    expect(eng.getSnapshot().parts).toBe(parts0); // reines Zuschauen: NULL Ertrag
    expect(eng.getSnapshot().session.watchMs).toBeGreaterThanOrEqual(
      session.watchThresholdMin * 60000,
    );
    eng.destroy();
  });
});
