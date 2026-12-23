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
  | 'meditate.out'
  // Werkstatt-Familie (UI-T2): ueber DEMSELBEN zentralen Gain-Knoten geroutet
  // wie alle Cues — null zweite Audiobeschaffung. // @req REQ-GJ-53
  | 'werk.collect'
  | 'drone.lift'
  | 'crate.bell'
  | 'forge.triad'
  // Forschungs-Familie (Phase 3, W4): additiv im Registry-Union, derselbe
  // zentrale Gain-Knoten, Mute-Gate und calm-Stille gelten unverändert.
  // // @req REQ-GJ-74
  | 'research.glimmer'
  // Aether-Chronik (Stufe 1): Ritual- und Handelsfamilie, derselbe zentrale
  // Gain-Knoten, Mute-Gate und calm-Stille gelten unveraendert.
  // // @req REQ-TCG-07
  | 'tcg.tear'
  | 'tcg.flip'
  | 'tcg.shine'
  | 'tcg.wild'
  | 'tcg.coin'
  | 'tcg.hit'
  | 'tcg.win'
  | 'tcg.loss';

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
        // --- Werkstatt-Familie: weiche Attacks, exponentielle Releases, kein
        // Knacken (jede Huelle beginnt bei ~0 und klingt aus). @req REQ-GJ-53
        case 'werk.collect': {
          // Warmer Doppelklick: zwei kurz versetzte, tief gemaessnete Taps.
          for (const [i, f] of [196, 262].entries()) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const at = t0 + i * 0.07;
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, at);
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(i === 0 ? 0.15 : 0.11, at + 0.014);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.1);
            osc.connect(g).connect(this.master);
            osc.start(at);
            osc.stop(at + 0.12);
          }
          break;
        }
        case 'drone.lift': {
          // Sanftes Aufsteigen: Tieftoen gleitet hoeher, Nebel rauscht leise.
          const rise = ctx.createOscillator();
          const rg = ctx.createGain();
          rise.type = 'sine';
          rise.frequency.setValueAtTime(294, t0);
          rise.frequency.linearRampToValueAtTime(494, t0 + 0.55);
          rg.gain.setValueAtTime(0.0001, t0);
          rg.gain.exponentialRampToValueAtTime(0.06, t0 + 0.12);
          rg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.6);
          rise.connect(rg).connect(this.master);
          rise.start(t0);
          rise.stop(t0 + 0.65);
          if (this.noise) {
            const air = ctx.createBufferSource();
            air.buffer = this.noise;
            const filt = ctx.createBiquadFilter();
            filt.type = 'bandpass';
            filt.Q.value = 0.8;
            filt.frequency.setValueAtTime(400, t0);
            filt.frequency.exponentialRampToValueAtTime(1200, t0 + 0.5);
            const ag = ctx.createGain();
            ag.gain.setValueAtTime(0.0001, t0);
            ag.gain.exponentialRampToValueAtTime(0.05, t0 + 0.15);
            ag.gain.exponentialRampToValueAtTime(0.001, t0 + 0.55);
            air.connect(filt).connect(ag).connect(this.master);
            air.start(t0);
            air.stop(t0 + 0.6);
          }
          break;
        }
        case 'crate.bell': {
          // Hell-mellow Glockenschlag: Grundton + Quinte, lange weiche Loesung.
          for (const [i, [f, vol]] of ([[523.25, 0.12], [784, 0.05]] as Array<[number, number]>).entries()) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = i === 0 ? 'triangle' : 'sine';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.9);
            osc.connect(g).connect(this.master);
            osc.start(t0);
            osc.stop(t0 + 0.95);
          }
          break;
        }
        case 'forge.triad': {
          // 3-Ton-Akkord warm: Dur-Dreiklang arppeggio-weich gestaffelt.
          for (const [i, f] of [261.63, 329.63, 392].entries()) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const at = t0 + i * 0.11;
            osc.type = 'sine';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.09, at + 0.03);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.75);
            osc.connect(g).connect(this.master);
            osc.start(at);
            osc.stop(at + 0.8);
          }
          break;
        }
        case 'research.glimmer': {
          // Warmer Zweiklang aufsteigend (Quinte): weicher Attack, langes
          // Ausschwingen — Erkennen ohne Alarm, calm bleibt stumm. // @req REQ-GJ-74
          for (const [i, f] of [392, 587.33].entries()) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const at = t0 + i * 0.09;
            osc.type = 'sine';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(i === 0 ? 0.1 : 0.07, at + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.6);
            osc.connect(g).connect(this.master);
            osc.start(at);
            osc.stop(at + 0.65);
          }
          break;
        }
        // --- Aether-Chronik Familie: Papier, Flip, Glanz, Wildcard, Muenze.
        // Weiche Huellen, kein Knacken; calm bleibt ueber Gain 0 stumm.
        // // @req REQ-TCG-07
        case 'tcg.tear': {
          if (!this.noise) break;
          const src = ctx.createBufferSource();
          src.buffer = this.noise;
          const filt = ctx.createBiquadFilter();
          filt.type = 'highpass';
          filt.frequency.setValueAtTime(900, t0);
          filt.frequency.exponentialRampToValueAtTime(3200, t0 + 0.28);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.05);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
          src.connect(filt).connect(g).connect(this.master);
          src.start(t0);
          src.stop(t0 + 0.36);
          break;
        }
        case 'tcg.flip': {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          const semi = PENTA_SEMITONES[arg % PENTA_SEMITONES.length];
          osc.frequency.setValueAtTime(392 * Math.pow(2, semi / 12), t0);
          osc.frequency.exponentialRampToValueAtTime(392 * Math.pow(2, (semi + 4) / 12), t0 + 0.08);
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.12, t0 + 0.012);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
          osc.connect(g).connect(this.master);
          osc.start(t0);
          osc.stop(t0 + 0.18);
          break;
        }
        case 'tcg.shine': {
          for (const [i, f] of [1046.5, 1568, 2093].entries()) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const at = t0 + i * 0.06;
            osc.type = 'sine';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.08, at + 0.015);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
            osc.connect(g).connect(this.master);
            osc.start(at);
            osc.stop(at + 0.55);
          }
          break;
        }
        case 'tcg.wild': {
          for (const [i, [f, vol]] of ([[196, 0.14], [293.66, 0.08], [392, 0.05]] as Array<[number, number]>).entries()) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const at = t0 + i * 0.12;
            osc.type = 'sine';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(vol, at + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.9);
            osc.connect(g).connect(this.master);
            osc.start(at);
            osc.stop(at + 0.95);
          }
          break;
        }
        case 'tcg.coin': {
          for (const [i, f] of [880, 1174.66].entries()) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const at = t0 + i * 0.05;
            osc.type = 'square';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.05, at + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.12);
            osc.connect(g).connect(this.master);
            osc.start(at);
            osc.stop(at + 0.14);
          }
          break;
        }
        case 'tcg.hit': {
          // Kurzer Schlag: tiefes Thud mit schnellem Decay. // @req REQ-TCG-14
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(140, t0);
          osc.frequency.exponentialRampToValueAtTime(70, t0 + 0.09);
          g.gain.setValueAtTime(0.2, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
          osc.connect(g).connect(this.master);
          osc.start(t0);
          osc.stop(t0 + 0.16);
          break;
        }
        case 'tcg.win': {
          // Aufsteigender Dreiklang: klarer Sieg ohne Fanfaren-Pomp. // @req REQ-TCG-14
          for (const [i, f] of [523.25, 659.26, 783.99].entries()) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const at = t0 + i * 0.1;
            osc.type = 'triangle';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.1, at + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.55);
            osc.connect(g).connect(this.master);
            osc.start(at);
            osc.stop(at + 0.6);
          }
          break;
        }
        case 'tcg.loss': {
          // Sanfter Abwaarts-Duoklang: ehrlich, ohne Alarm. // @req REQ-TCG-14
          for (const [i, f] of [330, 262].entries()) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            const at = t0 + i * 0.14;
            osc.type = 'sine';
            osc.frequency.value = f;
            g.gain.setValueAtTime(0.0001, at);
            g.gain.exponentialRampToValueAtTime(0.08, at + 0.02);
            g.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
            osc.connect(g).connect(this.master);
            osc.start(at);
            osc.stop(at + 0.55);
          }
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
