// @req REQ-REI-02
//
// Vitest-Unit-Tests fuer die Web-Audio-SFX (Sprint 8). Headless-first:
//  - ohne AudioContext sind alle Cues No-Ops (kein Wurf)
//  - calm ist strukturell stumm, Toggle-AUS ist stumm
//  - mit injiziertem Fake-Context werden Tatsaechlich Oscillatoren geplant

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  playSfx,
  isAudioEnabled,
  setAudioEnabled,
  resetSfxContextCacheForTests,
  type SfxCue,
} from './gameSfx';

// ---------------------------------------------------------------------------
// Fake-Storage + Fake-AudioContext (minimale Oberflaeche, die gameSfx nutzt)
// ---------------------------------------------------------------------------

class FakeStorage {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

function fakeParam() {
  return {
    setValueAtTime: () => undefined,
    linearRampToValueAtTime: () => undefined,
    exponentialRampToValueAtTime: () => undefined,
  };
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  currentTime = 0;
  state = 'running';
  oscillatorStarts = 0;
  readonly destination = { kind: 'fake-destination' };

  constructor() {
    FakeAudioContext.instances.push(this);
  }

  resume(): Promise<void> {
    return Promise.resolve();
  }

  createOscillator() {
    const ctx = this;
    return {
      type: 'sine',
      frequency: fakeParam(),
      connect: () => undefined,
      start: () => {
        ctx.oscillatorStarts += 1;
      },
      stop: () => undefined,
    };
  }

  createGain() {
    return { gain: fakeParam(), connect: () => undefined };
  }
}

const ALL_CUES: SfxCue[] = ['click', 'step', 'upgrade', 'collect', 'salvage'];

let storage: FakeStorage;
let globalWithExtras: { localStorage?: unknown; AudioContext?: unknown };

beforeEach(() => {
  storage = new FakeStorage();
  globalWithExtras = globalThis as { localStorage?: unknown; AudioContext?: unknown };
  globalWithExtras.localStorage = storage;
  delete globalWithExtras.AudioContext;
  FakeAudioContext.instances = [];
  resetSfxContextCacheForTests();
});

afterEach(() => {
  delete globalWithExtras.localStorage;
  delete globalWithExtras.AudioContext;
  resetSfxContextCacheForTests();
});

// ---------------------------------------------------------------------------
// Toggle-Persistenz (Standard AUS)
// ---------------------------------------------------------------------------
describe('REQ-REI-02 audio toggle', () => {
  it('ist Standardmaessig AUS', () => {
    expect(isAudioEnabled()).toBe(false);
  });

  it('persistiert Aktivierung und Deaktivierung', () => {
    setAudioEnabled(true);
    expect(isAudioEnabled()).toBe(true);
    setAudioEnabled(false);
    expect(isAudioEnabled()).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Headless-Sicherheit: ohne AudioContext niemals ein Wurf
// ---------------------------------------------------------------------------
describe('REQ-REI-02 headless safety', () => {
  it('wirft ohne AudioContext fuer jeden Cue nicht (Toggle egal)', () => {
    setAudioEnabled(false);
    for (const cue of ALL_CUES) {
      expect(() => playSfx(cue, 'balanced')).not.toThrow();
    }
    setAudioEnabled(true);
    for (const cue of ALL_CUES) {
      expect(() => playSfx(cue, 'vivid')).not.toThrow();
    }
  });

  it('ist im calm-Modus strukturell stumm — auch mit aktivem Context', () => {
    globalWithExtras.AudioContext = FakeAudioContext;
    setAudioEnabled(true);
    playSfx('upgrade', 'calm');
    expect(FakeAudioContext.instances).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Wirkpfad: aktiviert + balanced/vivid => Oscillatoren werden geplant
// ---------------------------------------------------------------------------
describe('REQ-REI-02 playback', () => {
  it('spielt bei aktiviertem Toggle in balanced/vivid', () => {
    globalWithExtras.AudioContext = FakeAudioContext;
    setAudioEnabled(true);

    playSfx('click', 'balanced');
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(FakeAudioContext.instances[0].oscillatorStarts).toBe(1);

    playSfx('step', 'vivid');
    playSfx('upgrade', 'vivid');
    playSfx('collect', 'balanced');
    playSfx('salvage', 'balanced');
    // step=2, upgrade=3, collect=2, salvage=1 zusaetzlich zum click=1.
    expect(FakeAudioContext.instances[0].oscillatorStarts).toBe(9);
  });

  it('bleibt bei Toggle AUS komplett stumm', () => {
    globalWithExtras.AudioContext = FakeAudioContext;
    setAudioEnabled(false);
    for (const cue of ALL_CUES) {
      playSfx(cue, 'vivid');
    }
    expect(FakeAudioContext.instances).toHaveLength(0);
  });
});
