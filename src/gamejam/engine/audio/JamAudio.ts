// Rein synthetisches Web-Audio (keine Assets), kopfstuetzsicher und mit hartem
// Reiz-Gate: `calm` ist strukturimmanent stumm (Gain 0), balanced -6 dB.

type CueName =
  | 'tap.thud'
  | 'depot.plop'
  | 'purchase.unfold'
  | 'beam.swoosh'
  | 'star.pop'
  | 'spark.chime'
  | 'ignition.bloom'
  | 'meditate.in'
  | 'meditate.out';

// C-Dur-Pentatonik (Halbtonschritte relativ c4), Komboleiter steigt darin.
const PENTA_SEMITONES = [0, 2, 4, 7, 9];

export class JamAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private gain = 0;
  private muted = false;

  /** Profil-Gain (0/0.5/1) und persistenter Mute zusammenschalten. */
  configure(profileGain: number, muted: boolean): void {
    this.gain = profileGain;
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.effective(), this.ctx.currentTime, 0.05);
    }
  }

  private effective(): number {
    return this.muted ? 0 : this.gain;
  }

  private ready(): boolean {
    return this.ctx !== null && this.master !== null && this.effective() > 0;
  }

  /**
   * Erzeugt/reaktiviert den Kontext ERST nach echter Nutzer-Geste
   * (Autoplay-Policies). Kopflos (SSR/Test) absolut harmlos.
   */
  unlock(): void {
    if (this.ctx) {
      try {
        void this.ctx.resume();
      } catch {
        /* egal */
      }
      return;
    }
    try {
      const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
      const AC = w.AudioContext ?? w.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const master = ctx.createGain();
      master.gain.value = this.effective();
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
      const len = Math.floor(ctx.sampleRate * 0.5);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.ctx = ctx;
      this.master = master;
      this.noise = buf;
    } catch {
      this.ctx = null;
      this.master = null;
    }
  }

  cue(name: CueName, arg = 0): void {
    if (!this.ready() || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    try {
      switch (name) {
        case 'tap.thud': {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(90, t0);
          osc.frequency.exponentialRampToValueAtTime(58, t0 + 0.09);
          g.gain.setValueAtTime(0.5, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
          osc.connect(g).connect(this.master);
          osc.start(t0);
          osc.stop(t0 + 0.14);
          break;
        }
        case 'depot.plop': {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          const semi = PENTA_SEMITONES[arg % PENTA_SEMITONES.length] + 12 * Math.floor(arg / PENTA_SEMITONES.length);
          osc.frequency.value = 261.63 * Math.pow(2, semi / 12);
          g.gain.setValueAtTime(0.16, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
          osc.connect(g).connect(this.master);
          osc.start(t0);
          osc.stop(t0 + 0.2);
          break;
        }
        case 'purchase.unfold': {
          const osc = ctx.createOscillator();
          const filt = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(180, t0);
          osc.frequency.linearRampToValueAtTime(320, t0 + 0.22);
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime(600, t0);
          filt.frequency.linearRampToValueAtTime(2400, t0 + 0.22);
          g.gain.setValueAtTime(0.14, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
          osc.connect(filt).connect(g).connect(this.master);
          osc.start(t0);
          osc.stop(t0 + 0.32);
          break;
        }
        case 'beam.swoosh': {
          if (!this.noise) break;
          const src = ctx.createBufferSource();
          src.buffer = this.noise;
          const filt = ctx.createBiquadFilter();
          filt.type = 'bandpass';
          filt.Q.value = 1.2;
          filt.frequency.setValueAtTime(500, t0);
          filt.frequency.exponentialRampToValueAtTime(2600, t0 + 0.2);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.12, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
          src.connect(filt).connect(g).connect(this.master);
          src.start(t0);
          src.stop(t0 + 0.26);
          break;
        }
        case 'star.pop': {
          const carrier = ctx.createOscillator();
          const mod = ctx.createOscillator();
          const modGain = ctx.createGain();
          const g = ctx.createGain();
          const step = Math.min(PENTA_SEMITONES.length * 2 - 1, Math.max(0, arg));
          const octave = Math.floor(step / PENTA_SEMITONES.length);
          const semi = PENTA_SEMITONES[step % PENTA_SEMITONES.length] + 12 * (1 + octave);
          const freq = 261.63 * Math.pow(2, semi / 12);
          carrier.type = 'sine';
          carrier.frequency.value = freq;
          mod.type = 'sine';
          mod.frequency.value = freq * 2.01;
          modGain.gain.setValueAtTime(freq * 0.6, t0);
          modGain.gain.exponentialRampToValueAtTime(1, t0 + 0.25);
          mod.connect(modGain).connect(carrier.frequency);
          g.gain.setValueAtTime(0.22, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.4);
          carrier.connect(g).connect(this.master);
          carrier.start(t0);
          mod.start(t0);
          carrier.stop(t0 + 0.42);
          mod.stop(t0 + 0.42);
          break;
        }
        case 'spark.chime': {
          for (const [i, f] of [1318, 1975].entries()) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0.001, t0 + i * 0.04);
            g.gain.exponentialRampToValueAtTime(0.1, t0 + i * 0.04 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.5);
            osc.connect(g).connect(this.master);
            osc.start(t0 + i * 0.04);
            osc.stop(t0 + 0.55);
          }
          break;
        }
        case 'ignition.bloom': {
          if (!this.noise) break;
          const src = ctx.createBufferSource();
          src.buffer = this.noise;
          src.loop = true;
          const filt = ctx.createBiquadFilter();
          filt.type = 'lowpass';
          filt.frequency.setValueAtTime(120, t0);
          filt.frequency.exponentialRampToValueAtTime(900, t0 + 0.5);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, t0);
          g.gain.exponentialRampToValueAtTime(0.28, t0 + 0.18);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.85);
          src.connect(filt).connect(g).connect(this.master);
          const sub = ctx.createOscillator();
          const sg = ctx.createGain();
          sub.type = 'sine';
          sub.frequency.setValueAtTime(48, t0);
          sub.frequency.linearRampToValueAtTime(36, t0 + 0.6);
          sg.gain.setValueAtTime(0.3, t0);
          sg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.7);
          sub.connect(sg).connect(this.master);
          src.start(t0);
          src.stop(t0 + 0.9);
          sub.start(t0);
          sub.stop(t0 + 0.75);
          break;
        }
        case 'meditate.in':
        case 'meditate.out': {
          const up = name === 'meditate.out';
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(up ? 220 : 330, t0);
          osc.frequency.linearRampToValueAtTime(up ? 330 : 220, t0 + 0.5);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.exponentialRampToValueAtTime(0.08, t0 + 0.15);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.6);
          osc.connect(g).connect(this.master);
          osc.start(t0);
          osc.stop(t0 + 0.65);
          break;
        }
      }
    } catch {
      /* Klang ist Kosmetik — niemals kritisch */
    }
  }

  dispose(): void {
    try {
      void this.ctx?.close();
    } catch {
      /* egal */
    }
    this.ctx = null;
    this.master = null;
    this.noise = null;
  }
}
