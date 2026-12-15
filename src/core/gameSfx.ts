// @req REQ-REI-02
//
// Web-Audio-SFX fuer den full-Modus (Sprint 8, specs/sprint-8-game-reboot-core.md).
// Rein Web Audio API: jeder Sound wird zur Laufzeit synthetisiert — KEINE externen
// Dateien, KEINE Netzwerk-Requests. Headless-sicher: ohne AudioContext (Node-Tests,
// alte Umgebungen) sind alle Cues harmlose No-Ops; gameSfx wirft niemals.
//
// Schutzregeln (NREF-bindend):
//  - Standard: AUS — Audio ist per HUD-Toggle aktivierbar und persistiert lokal.
//  - Im `calm`-Modus ist Audio STRUKTURELL stumm (playSfx kehrt sofort zurueck).
//  - Keine cue-Soundkoppelung an Fristen, Strafen oder Verfall (existiert nicht).

export type SfxCue = 'click' | 'step' | 'upgrade' | 'collect' | 'salvage';

const AUDIO_KEY = 'nref.game-audio.v1';

// ---------------------------------------------------------------------------
// Storage-Abstraktion (robust fuer Node-Tests und Browser, wie taskEngine)
// ---------------------------------------------------------------------------

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(): StorageLike {
  const g = globalThis as unknown as { localStorage?: StorageLike };
  if (g.localStorage) {
    return g.localStorage;
  }
  const memory = new Map<string, string>();
  return {
    getItem: (key) => (memory.has(key) ? (memory.get(key) as string) : null),
    setItem: (key, value) => {
      memory.set(key, value);
    },
    removeItem: (key) => {
      memory.delete(key);
    },
  };
}

/** @req REQ-REI-02 — Audio ist Standard AUS; erst Aktivierung schaltet Sounds frei. */
export function isAudioEnabled(): boolean {
  try {
    return resolveStorage().getItem(AUDIO_KEY) === 'true';
  } catch {
    return false;
  }
}

/** @req REQ-REI-02 — Toggle-Zustand lokal persistieren (headless: stiller No-Op). */
export function setAudioEnabled(enabled: boolean): void {
  try {
    resolveStorage().setItem(AUDIO_KEY, enabled ? 'true' : 'false');
  } catch {
    /* Persistenz ist nicht kritisch; schweigen bei Fehler. */
  }
}

// ---------------------------------------------------------------------------
// AudioContext (lazy, gecached, headless-sicher)
// ---------------------------------------------------------------------------

interface OscillatorLike {
  type: string;
  frequency: {
    setValueAtTime(value: number, at: number): void;
    exponentialRampToValueAtTime(value: number, at: number): void;
  };
  connect(node: unknown): void;
  start(at: number): void;
  stop(at: number): void;
}

interface GainLike {
  gain: {
    setValueAtTime(value: number, at: number): void;
    linearRampToValueAtTime(value: number, at: number): void;
    exponentialRampToValueAtTime(value: number, at: number): void;
  };
  connect(node: unknown): void;
}

interface AudioContextLike {
  currentTime: number;
  state: string;
  resume(): Promise<void>;
  createOscillator(): OscillatorLike;
  createGain(): GainLike;
  destination: unknown;
}

let cachedCtx: AudioContextLike | null | undefined;

function getCtx(): AudioContextLike | null {
  if (cachedCtx !== undefined) return cachedCtx;
  const g = globalThis as unknown as {
    AudioContext?: new () => AudioContextLike;
    webkitAudioContext?: new () => AudioContextLike;
  };
  const Ctor = g.AudioContext ?? g.webkitAudioContext;
  if (!Ctor) {
    cachedCtx = null;
    return null;
  }
  try {
    cachedCtx = new Ctor();
  } catch {
    cachedCtx = null;
  }
  return cachedCtx;
}

/** Test-Hook: verwirft den gecachten Context (produktiv unbenutzt). */
export function resetSfxContextCacheForTests(): void {
  cachedCtx = undefined;
}

// ---------------------------------------------------------------------------
// Synthese (Oszillator + Huellkurve, inspiriert vom archivierten adhdSfx)
// ---------------------------------------------------------------------------

interface ToneOpts {
  freq: number;
  freqEnd?: number;
  duration: number;
  type?: string;
  volume?: number;
  delay?: number;
}

function tone(ctx: AudioContextLike, opts: ToneOpts): void {
  const start = () => {
    const now = ctx.currentTime + (opts.delay ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, now);
    if (opts.freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.freqEnd), now + opts.duration);
    }
    const vol = opts.volume ?? 0.1;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + opts.duration + 0.02);
  };
  if (ctx.state === 'suspended') {
    void ctx.resume().then(start).catch(() => undefined);
  } else {
    start();
  }
}

const CUES: Record<SfxCue, (ctx: AudioContextLike) => void> = {
  /** Sanfter UI-Klick (Deck-Wechsel, Buttons). */
  click: (ctx) => tone(ctx, { freq: 420, freqEnd: 300, duration: 0.06, type: 'triangle', volume: 0.06 }),
  /** Schritt-Abschluss: kurzes aufsteigendes Funkeln. */
  step: (ctx) => {
    tone(ctx, { freq: 880, freqEnd: 1320, duration: 0.09, type: 'square', volume: 0.07 });
    tone(ctx, { freq: 1320, duration: 0.12, type: 'sine', volume: 0.08, delay: 0.05 });
  },
  /** Modul-Upgrade: aufsteigende, ruhig-triumphale Triade. */
  upgrade: (ctx) => {
    tone(ctx, { freq: 523, duration: 0.14, type: 'triangle', volume: 0.09 });
    tone(ctx, { freq: 659, duration: 0.14, type: 'triangle', volume: 0.09, delay: 0.09 });
    tone(ctx, { freq: 784, duration: 0.24, type: 'triangle', volume: 0.1, delay: 0.18 });
  },
  /** Ertrags-Sammlung: warmer Energie-Zap. */
  collect: (ctx) => {
    tone(ctx, { freq: 660, freqEnd: 990, duration: 0.16, type: 'sine', volume: 0.1 });
    tone(ctx, { freq: 1188, duration: 0.14, type: 'sine', volume: 0.06, delay: 0.1 });
  },
  /** Debris-Verwertung: kurzer Recycler-Zisch (abfallende Saegezahn-Fahne). */
  salvage: (ctx) => tone(ctx, { freq: 520, freqEnd: 180, duration: 0.18, type: 'sawtooth', volume: 0.05 }),
};

/**
 * @req REQ-REI-02 — Spielt einen Cue, STRIKT nach Reiz- und Toggle-Regel:
 * `calm` oder Toggle AUS oder headless (kein AudioContext) => stiller No-Op.
 */
export function playSfx(cue: SfxCue, sensoryMode: string): void {
  if (sensoryMode === 'calm') return;
  if (!isAudioEnabled()) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    CUES[cue](ctx);
  } catch {
    /* Audio darf niemals den Spielfluss stoeren. */
  }
}
