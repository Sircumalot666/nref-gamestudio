// JamEngine — Besitzer des rAF-Loops, der Oekonomie und der Aufgaben-Kopplung.
// Dual-Layer-Prinzip: mutabler Simulationskern ausserhalb React (ITERATIONS.md §3.1).
// @req NJ-ISOLATION — Blattmodul, kein Env-Zugriff, kein App-Import.

import {
  ANCHOR_CORE,
  ANCHOR_HATCH,
  ANCHOR_LANTERN,
  ANCHOR_MIRROR,
  AUTOSAVE_DEBOUNCE_MS,
  COMBO_MAX_STEP,
  COMBO_WINDOW_MS,
  DAMPER_REPEAT_LIMIT,
  FOCUS_RESTORE_CAP_MS,
  HARVEST_MAX_MS,
  HARVEST_MIN_MS,
  MEDITATION_AFTER_MS,
  MOTH_SHARE,
  NOTICE_TTL_MS,
  OFFLINE_CAP_MS,
  OFFLINE_EFFICIENCY,
  OFFLINE_MIN_GAP_MS,
  OVERDRIVE_CAP_MULT,
  OVERDRIVE_MS,
  RECENT_DONE_TTL_MS,
  SENSE_PROFILES,
  SPARK_MILESTONE_BONUS,
  SPARK_MILESTONE_EVERY,
  SPARKS_PER_TASK,
  STAR_RATE,
  STAGE_RATE_BONUS,
  TAP_BASE,
  TAP_DECAY,
  TAP_FLOOR,
  TAP_WINDOW_MS,
  VIEW_H,
  VIEW_W,
  BEAT_ADVANCE_DELAY_MS,
} from '../config/jamParameters.ts';
import { JamAudio } from './audio/JamAudio.ts';
import {
  buildIgnitionCeremony,
  buildTaskCeremony,
  buildTeacherCeremony,
} from './ceremony.ts';
import {
  allocProduction,
  drainFractions,
  largestQueueIndex,
  offlineGrant,
  takeFromQueue,
  totalQueued,
  type StarQueues,
} from './systems/econLedger.ts';
import { cargoValue, outboundMs, pickTargetIndex, returnMs } from './systems/droneBrain.ts';
import { isMeditating, moodTier } from './systems/coreMood.ts';
import {
  chargeCapacity,
  ignitionCost,
  mirrorMultiplier,
  travelTimeFactor,
  upgradeQuote,
} from './systems/pricing.ts';
import { hueShiftFor, pointForSlot, slotForIndex } from './systems/starPlacement.ts';
import { tapGain } from './systems/tapCurve.ts';
import { ParticlePool } from './render/layers/ParticlePool.ts';
import { SceneRenderer } from './render/SceneRenderer.ts';
import { loadSave, probeStorage, saveSave, type StorageLike } from '../persistence/saveAdapter.ts';
import type {
  BeamRT,
  CeremonyEvent,
  CeremonyRT,
  DroneRT,
  JamSave,
  JamSnapshot,
  JamStar,
  JamTask,
  MoteRT,
  MoodTier,
  Sense,
  ShockwaveRT,
  SimView,
  UpgradeKind,
  UpgradeView,
} from './simTypes.ts';
import { STAGE_NAMES } from './simTypes.ts';

export interface JamEngineOptions {
  storage?: StorageLike | null;
  now?: () => number;
}

export interface BuyReceipt {
  ok: boolean;
  cost?: number;
  reason?: string;
}

export interface CompleteReceipt {
  ok: boolean;
  sparksEarned?: number;
  reason?: string;
}

interface SimState {
  nowMs: number;
  photons: number;
  sparks: number;
  lifetimePhotons: number;
  tasksDoneCount: number;
  tasks: JamTask[];
  stars: JamStar[];
  upgrades: { eggs: number; tether: number; mirror: number };
  ignitionStage: number;
  focus: { taskId: string; startedAtEpoch: number } | null;
  focusElapsedMs: number;
  onboardingBeat: number;
  beatChangedAt: number;
  pendingBeatSix: boolean;
  queues: StarQueues;
  drones: DroneRT[];
  motes: MoteRT[];
  beams: BeamRT[];
  shocks: ShockwaveRT[];
  ceremonies: CeremonyRT[];
  pool: ParticlePool;
  tapTimestamps: number[];
  overdriveUntilMs: number;
  comboStep: number;
  lastCompletionMs: number;
  lastEchoMs: number;
  damperConsec: number;
  rotDeg: number;
  squashT: number;
  shakeMag: number;
  meditating: boolean;
  welcome: { amount: number; gapMin: number } | null;
  muted: boolean;
  sense: Sense;
  storageOk: boolean;
  notice: string | null;
  noticeBorn: number;
  fps: number;
  droneSeq: number;
  taskSeq: number;
  starSeq: number;
  teacherGranted: boolean;
  hidden: boolean;
  hiddenAtMs: number;
  moteEmitterCarry: number;
  odEmberCarry: number;
  view: SimView;
  hover: UpgradeKind | null;
  debugVisible: boolean;
}

export class JamEngine {
  private st!: SimState;
  private readonly nowFn: () => number;
  private readonly storage: StorageLike | null;
  private readonly audio = new JamAudio();
  private renderer: SceneRenderer | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private rafId = 0;
  private lastTs = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  private subs = new Set<(s: JamSnapshot) => void>();
  private lastNotifyAt = 0;
  private frames = 0;
  private fpsWindowStart = 0;
  private lastDpr = 1;

  constructor(opts: JamEngineOptions = {}) {
    this.nowFn = opts.now ?? (() => Date.now());
    this.storage = opts.storage !== undefined ? opts.storage : probeStorage();
    this.boot();
  }

  // ------------------------------------------------------------ Boot ---------

  private boot(): void {
    const now = this.nowFn();
    const loaded = loadSave(this.storage);
    const save: JamSave = loaded ?? this.freshSave(now);
    const stage = Math.max(0, Math.min(STAGE_NAMES.length - 1, save.ignitionStage));
    const sense: Sense = save.settings?.sense ?? 'balanced';

    this.st = {
      nowMs: now,
      photons: Math.max(0, save.photons),
      sparks: Math.max(0, save.sparks),
      lifetimePhotons: Math.max(0, save.lifetimePhotons),
      tasksDoneCount: Math.max(0, save.tasksDoneCount),
      tasks: save.tasks.slice(),
      stars: [],
      upgrades: {
        eggs: Math.max(0, save.upgrades.eggs),
        tether: Math.max(0, save.upgrades.tether),
        mirror: Math.max(0, save.upgrades.mirror),
      },
      ignitionStage: stage,
      focus: save.focus,
      focusElapsedMs: 0,
      onboardingBeat: Math.max(1, Math.min(6, save.onboardingBeat)),
      beatChangedAt: now,
      pendingBeatSix: false,
      queues: { q: [] },
      drones: [],
      motes: [],
      beams: [],
      shocks: [],
      ceremonies: [],
      pool: new ParticlePool(SENSE_PROFILES[sense].particleCap),
      tapTimestamps: [],
      overdriveUntilMs: 0,
      comboStep: 0,
      lastCompletionMs: 0,
      lastEchoMs: now,
      damperConsec: 0,
      rotDeg: 0,
      squashT: 0,
      shakeMag: 0,
      meditating: false,
      welcome: null,
      muted: save.settings?.muted === true,
      sense,
      storageOk: this.storage !== null,
      notice: null,
      noticeBorn: 0,
      fps: 0,
      droneSeq: 0,
      taskSeq: 0,
      starSeq: 0,
      teacherGranted: false,
      hidden: false,
      hiddenAtMs: now,
      moteEmitterCarry: 0,
      odEmberCarry: 0,
      view: { scale: 1, ox: 0, oy: 0, w: VIEW_W, h: VIEW_H },
      hover: null,
      debugVisible: false,
    };

    // Sterne rekonstruieren (Laufzeitcaches leer).
    for (const s of save.stars) {
      const star: JamStar = { ...s, rx: 0, ry: 0 };
      this.st.stars.push(star);
      this.st.queues.q.push(0);
    }
    if (this.st.stars.some((s) => s.taskId === '')) this.st.teacherGranted = true;

    // Fokus ueber Reload restaurieren (AC-Q5).
    if (this.st.focus) {
      this.st.focusElapsedMs = Math.min(
        FOCUS_RESTORE_CAP_MS,
        Math.max(0, this.st.nowMs - this.st.focus.startedAtEpoch),
      );
    }

    // Offline-Zahlung: linear, ohne Scham. // @req NJ-NODEGRA
    const gap = this.st.nowMs - save.lastSeenAt;
    if (this.st.stars.length > 0) {
      const res = offlineGrant(this.starRateSum(), gap, {
        minGapMs: OFFLINE_MIN_GAP_MS,
        efficiency: OFFLINE_EFFICIENCY,
        capMs: OFFLINE_CAP_MS,
      });
      if (res.amount > 0) {
        this.st.photons += res.amount;
        this.st.lifetimePhotons += res.amount;
        this.st.welcome = { amount: res.amount, gapMin: Math.round(res.appliedGapMs / 60000) };
      }
    }

    // Drohnenbestand rekonstruieren.
    for (let i = 0; i < this.st.upgrades.eggs; i++) this.spawnDrone(false);

    this.applyAudioConfig();
    this.refreshStarGeometry();
    this.markDirty();
  }

  private freshSave(now: number): JamSave {
    return {
      v: 1,
      createdAt: now,
      lastSeenAt: now,
      photons: 0,
      sparks: 0,
      lifetimePhotons: 0,
      tasksDoneCount: 0,
      tasks: [],
      stars: [],
      upgrades: { eggs: 0, tether: 0, mirror: 0 },
      ignitionStage: 0,
      focus: null,
      onboardingBeat: 1,
      settings: {},
      reserved: { otherGuardiansOnline: 0 },
    };
  }

  // ------------------------------------------------------- Lifecycle ---------

  attach(canvas: HTMLCanvasElement): void {
    this.canvasEl = canvas;
    this.renderer = new SceneRenderer();
    this.setSize(this.st.view.w, this.st.view.h, this.lastDpr);
  }

  detach(): void {
    this.canvasEl = null;
    this.ctx2d = null;
    this.renderer = null;
  }

  start(): void {
    if (this.rafId !== 0) return;
    const loop = (ts: number) => {
      const dt = this.lastTs === 0 ? 16.7 : ts - this.lastTs;
      this.lastTs = ts;
      this.tick(dt);
      this.draw();
      this.frames++;
      if (ts - this.fpsWindowStart >= 1000) {
        this.st.fps = Math.round((this.frames * 1000) / Math.max(1, ts - this.fpsWindowStart));
        this.frames = 0;
        this.fpsWindowStart = ts;
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.fpsWindowStart = performance.now();
    this.rafId = requestAnimationFrame(loop);
  }

  stop(): void {
    if (this.rafId !== 0) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    this.lastTs = 0;
  }

  destroy(): void {
    this.stop();
    this.flushSave();
    if (this.saveTimer !== null) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.subs.clear();
    this.audio.dispose();
    this.detach();
  }

  /** Sichtbarkeits-Bridge vom Host (Tab-Throttling-Schutz). */
  setHidden(hidden: boolean): void {
    const st = this.st;
    if (hidden === st.hidden) return;
    st.hidden = hidden;
    if (hidden) {
      st.hiddenAtMs = st.nowMs;
    } else {
      const gap = st.nowMs - st.hiddenAtMs;
      if (gap > 60000 && st.stars.length > 0) {
        const res = offlineGrant(this.starRateSum(), gap, {
          minGapMs: 60000,
          efficiency: OFFLINE_EFFICIENCY,
          capMs: OFFLINE_CAP_MS,
        });
        if (res.amount > 0) {
          st.photons += res.amount;
          st.lifetimePhotons += res.amount;
        }
      }
      this.lastTs = 0;
      this.notify(true);
    }
  }

  // -------------------------------------------------------- Transformation --

  setSize(cssW: number, cssH: number, dpr: number): void {
    const st = this.st;
    this.lastDpr = dpr;
    const scale = Math.min(cssW / VIEW_W, cssH / VIEW_H);
    st.view = {
      scale,
      ox: (cssW - VIEW_W * scale) / 2,
      oy: (cssH - VIEW_H * scale) / 2,
      w: cssW,
      h: cssH,
    };
    if (this.canvasEl) {
      const eff = Math.min(dpr, 2);
      this.canvasEl.width = Math.max(1, Math.round(cssW * eff));
      this.canvasEl.height = Math.max(1, Math.round(cssH * eff));
      this.ctx2d = this.canvasEl.getContext('2d', { alpha: false });
    }
    this.renderer?.layout(st.view, Math.min(dpr, 2));
    this.notify(true);
  }

  screenToWorld(
    clientX: number,
    clientY: number,
    rect: { left: number; top: number },
  ): { x: number; y: number } {
    const v = this.st.view;
    return {
      x: (clientX - rect.left - v.ox) / v.scale,
      y: (clientY - rect.top - v.oy) / v.scale,
    };
  }

  // ------------------------------------------------------------ Oekonomie ----

  private starRateSum(): number {
    return this.st.stars.length * STAR_RATE * (1 + STAGE_RATE_BONUS * this.st.ignitionStage);
  }

  private mirrorMult(): number {
    return mirrorMultiplier(this.st.upgrades.mirror);
  }

  private capacity(): number {
    return chargeCapacity(this.st.upgrades.tether);
  }

  private travelFactor(): number {
    return travelTimeFactor(this.st.upgrades.tether);
  }

  private overdriveActive(): boolean {
    return this.st.nowMs < this.st.overdriveUntilMs;
  }

  private spread(): number {
    return Math.min(1, Math.max(0, (this.st.stars.length - 1) / 40));
  }

  private refreshStarGeometry(): void {
    const st = this.st;
    for (const star of st.stars) {
      const pt = pointForSlot(star, st.rotDeg, this.spread());
      star.rx = pt.x;
      star.ry = pt.y;
    }
  }

  // -------------------------------------------------------------- Tick -------

  tick(rawDtMs: number): void {
    const st = this.st;
    const dt = Math.min(100, Math.max(0, rawDtMs));
    const ds = dt / 1000;
    st.nowMs += dt;

    // 1) Produktion in Stern-Warteschlangen (kausale Lesbarkeit).
    const rateSum = this.starRateSum();
    allocProduction(st.queues, rateSum * ds);

    // 2) Mottenregen: tragender Abfluss vor der ersten Drohne (0.5x). // @req NJ-MOTE
    if (st.drones.length === 0 && st.stars.length > 0) {
      const want = Math.min(totalQueued(st.queues), rateSum * MOTH_SHARE * ds);
      const took = drainFractions(st.queues, want);
      if (took > 0) {
        st.photons += took;
        st.lifetimePhotons += took;
        this.emitMotes(took);
      }
    }

    // 3) Drohnen-Logistik.
    this.updateDrones();

    // 4) Fokus-Ring nur waehrend echter Bearbeitung.
    if (st.focus && !st.hidden) {
      st.focusElapsedMs = Math.min(FOCUS_RESTORE_CAP_MS, st.focusElapsedMs + dt);
    }

    // 5) Overdrive-Ablauf.
    if (st.overdriveUntilMs !== 0 && st.nowMs >= st.overdriveUntilMs) {
      st.overdriveUntilMs = 0;
      this.notify(true);
    } else if (st.overdriveUntilMs !== 0 && st.sense !== 'calm') {
      // Glut-Strom aus dem Kern — Overdrive bleibt auch ohne Drohnen koerperlich.
      st.odEmberCarry += ds * 9;
      while (st.odEmberCarry >= 1) {
        st.odEmberCarry -= 1;
        this.st.pool.spawn('ember', ANCHOR_CORE.x + (Math.random() * 30 - 15), ANCHOR_CORE.y - ANCHOR_CORE.r, st.nowMs, {
          speed: 120,
          size: 2.6,
          ttl: 640,
          dirDeg: -90,
          spreadDeg: 22,
        });
      }
    }

    // 6) Zeremonien abarbeiten.
    this.runCeremonies();

    // 7) Beat-Automatik (Onboarding-Drehbuch).
    if (st.onboardingBeat === 2 && st.nowMs - st.beatChangedAt >= BEAT_ADVANCE_DELAY_MS) {
      st.onboardingBeat = 3;
      st.beatChangedAt = st.nowMs;
      this.notify(true);
    }
    if (st.pendingBeatSix && st.nowMs - st.beatChangedAt >= BEAT_ADVANCE_DELAY_MS) {
      st.pendingBeatSix = false;
      st.onboardingBeat = 6;
      st.beatChangedAt = st.nowMs;
      this.notify(true);
    }

    // 8) FX altern, Welt rotieren, Squash/Shake entspannen.
    this.ageFx(ds);
    st.rotDeg = (st.rotDeg + dt * (360 / (8 * 60 * 1000)) * SENSE_PROFILES[st.sense].bgSpeed) % 360;
    this.refreshStarGeometry();
    st.squashT = Math.max(0, st.squashT - dt / 260);
    st.shakeMag = Math.max(0, st.shakeMag - dt * 0.012);

    // 9) Meditationszustand (rein praesentativ). // @req NJ-MEDITATE
    const med = isMeditating(st.nowMs, st.lastEchoMs, MEDITATION_AFTER_MS);
    if (med !== st.meditating) {
      st.meditating = med;
      this.audio.cue(med ? 'meditate.in' : 'meditate.out');
      this.notify(true);
    }

    // 10) Notice veralten lassen.
    if (st.notice !== null && st.nowMs - st.noticeBorn > NOTICE_TTL_MS) {
      st.notice = null;
      this.notify(true);
    }

    // 11) Autosave (debounced).
    if (this.dirty && this.saveTimer === null) {
      this.saveTimer = setTimeout(() => {
        this.saveTimer = null;
        if (this.dirty) {
          this.dirty = false;
          this.flushSave();
        }
      }, AUTOSAVE_DEBOUNCE_MS);
    }

    // 12) Cold-Path-Benachrichtigung (<= 4 Hz).
    this.notifyMaybe();
  }

  /** Test-/Toolschritt: mehrere Ticks komprimiert ausfuehren. */
  advance(ms: number): void {
    let rem = Math.max(0, ms);
    while (rem > 0) {
      const step = Math.min(rem, 50);
      this.tick(step);
      rem -= step;
    }
  }

  // --------------------------------------------------------- Drohnen ---------

  private spawnDrone(emerge: boolean): void {
    const st = this.st;
    st.droneSeq++;
    const jit = Math.abs(Math.sin(st.droneSeq * 12.9898)) % 1;
    const drone: DroneRT = {
      id: st.droneSeq,
      phase: emerge ? 'emerge' : 'linger',
      phaseUntil: st.nowMs + (emerge ? 700 : 200 + jit * 500),
      x: ANCHOR_HATCH.x,
      y: ANCHOR_HATCH.y,
      sx: ANCHOR_HATCH.x,
      sy: ANCHOR_HATCH.y,
      tx: ANCHOR_HATCH.x,
      ty: ANCHOR_HATCH.y,
      targetStar: -1,
      cargo: 0,
      cargoValue: 0,
      boostedDeparture: false,
      trail: [],
      jitter: jit,
      spawnAt: st.nowMs,
      legDur: 1,
    };
    st.drones.push(drone);
  }

  private updateDrones(): void {
    const st = this.st;
    const prof = SENSE_PROFILES[st.sense];
    const capEff = this.capacity() * (this.overdriveActive() ? OVERDRIVE_CAP_MULT : 1);
    for (const d of st.drones) {
      switch (d.phase) {
        case 'emerge': {
          if (st.nowMs >= d.phaseUntil) {
            d.phase = 'linger';
            d.phaseUntil = st.nowMs + 200;
          }
          break;
        }
        case 'linger': {
          if (st.nowMs < d.phaseUntil) break;
          const target = pickTargetIndex(st.queues);
          if (target < 0) {
            d.phaseUntil = st.nowMs + 350;
            break;
          }
          const star = st.stars[target];
          if (!star) {
            d.phaseUntil = st.nowMs + 250;
            break;
          }
          const avail = takeFromQueue(st.queues, target, capEff);
          if (avail <= 0) {
            d.phaseUntil = st.nowMs + 250;
            break;
          }
          const boosted = this.overdriveActive();
          const distNorm =
            Math.hypot(star.rx - ANCHOR_HATCH.x, star.ry - ANCHOR_HATCH.y) / Math.hypot(VIEW_W, VIEW_H);
          const dur = outboundMs(distNorm, this.travelFactor(), boosted);
          d.targetStar = target;
          d.cargo = avail;
          d.cargoValue = cargoValue(avail, this.mirrorMult(), boosted);
          d.boostedDeparture = boosted;
          d.sx = ANCHOR_HATCH.x;
          d.sy = ANCHOR_HATCH.y;
          d.tx = star.rx;
          d.ty = star.ry;
          d.legDur = dur;
          this.curveLeg(d, distNorm);
          d.phase = 'outbound';
          d.phaseUntil = st.nowMs + dur;
          d.trail.length = 0;
          break;
        }
        case 'outbound': {
          this.moveAlong(d);
          if (st.nowMs >= d.phaseUntil) {
            d.phase = 'harvest';
            d.phaseUntil = st.nowMs + HARVEST_MIN_MS + d.jitter * (HARVEST_MAX_MS - HARVEST_MIN_MS);
          }
          break;
        }
        case 'harvest': {
          if (st.nowMs >= d.phaseUntil) {
            d.sx = d.tx;
            d.sy = d.ty;
            d.tx = ANCHOR_HATCH.x;
            d.ty = ANCHOR_HATCH.y;
            const distNorm = Math.hypot(d.tx - d.sx, d.ty - d.sy) / Math.hypot(VIEW_W, VIEW_H);
            const dur = returnMs(distNorm, this.travelFactor(), this.overdriveActive());
            d.legDur = dur;
            this.curveLeg(d, distNorm);
            d.phase = 'return';
            d.phaseUntil = st.nowMs + dur;
          }
          break;
        }
        case 'return': {
          this.moveAlong(d);
          if (st.nowMs >= d.phaseUntil) {
            st.photons += d.cargoValue;
            st.lifetimePhotons += d.cargoValue;
            st.damperConsec++;
            const scale = Math.max(0.35, 1 - Math.max(0, st.damperConsec - DAMPER_REPEAT_LIMIT) * 0.15);
            this.st.pool.spawn('spark', ANCHOR_CORE.x, ANCHOR_CORE.y - ANCHOR_CORE.r, st.nowMs, {
              speed: 70 * scale,
              size: 2.4 * scale + Math.min(2, d.cargo * 0.15),
              ttl: 520,
            });
            if (st.damperConsec <= DAMPER_REPEAT_LIMIT + 6) {
              // Tonhoehe folgt der Ladung — kausal lesbar, nicht dekorativ.
              this.audio.cue('depot.plop', Math.min(4, Math.floor(d.cargo / 2)));
            }
            d.cargo = 0;
            d.cargoValue = 0;
            d.phase = 'linger';
            d.phaseUntil = st.nowMs + 260 + d.jitter * 420;
          }
          break;
        }
      }
      if (prof.trailLen > 0 && (d.phase === 'outbound' || d.phase === 'return')) {
        d.trail.push(d.x, d.y);
        const maxPairs = prof.trailLen;
        if (d.trail.length > maxPairs * 2) d.trail.splice(0, d.trail.length - maxPairs * 2);
      }
    }
  }

  /** Setzt den Bezier-Kontrollpunkt fuer eine bogige Flugbahn (alternierend). */
  private curveLeg(d: DroneRT, distNorm: number): void {
    const mx = (d.sx + d.tx) / 2;
    const my = (d.sy + d.ty) / 2;
    const nx = -(d.ty - d.sy);
    const ny = d.tx - d.sx;
    const nl = Math.hypot(nx, ny) || 1;
    const bow = (36 + distNorm * 240) * (d.id % 2 === 0 ? 1 : -1);
    d.ctrlX = mx + (nx / nl) * bow;
    d.ctrlY = my + (ny / nl) * bow;
    d.weavePhase = d.jitter * Math.PI * 2;
  }

  private moveAlong(d: DroneRT): void {
    const st = this.st;
    const remain = Math.max(0, d.phaseUntil - st.nowMs);
    const t = d.legDur > 0 ? Math.min(1, Math.max(0, 1 - remain / d.legDur)) : 1;
    const e = t * t * (3 - 2 * t);
    if (d.ctrlX !== undefined && d.ctrlY !== undefined) {
      const inv = 1 - e;
      d.x = inv * inv * d.sx + 2 * inv * e * d.ctrlX + e * e * d.tx;
      d.y = inv * inv * d.sy + 2 * inv * e * d.ctrlY + e * e * d.ty;
    } else {
      d.x = d.sx + (d.tx - d.sx) * e;
      d.y = d.sy + (d.ty - d.sy) * e;
    }
    // Sanftes Schlingern (nur Show, blendet an den Leg-Enden aus).
    const amp = st.sense === 'vivid' ? 5 : st.sense === 'balanced' ? 3 : 0;
    if (amp > 0 && (d.phase === 'outbound' || d.phase === 'return')) {
      d.y += Math.sin(t * Math.PI * 2 + (d.weavePhase ?? 0)) * amp * Math.sin(t * Math.PI);
    }
  }

  // ------------------------------------------------------------- Motten ------

  private emitMotes(took: number): void {
    const st = this.st;
    const prof = SENSE_PROFILES[st.sense];
    st.moteEmitterCarry += took * prof.moteVisRate * 2;
    while (st.moteEmitterCarry >= 1) {
      st.moteEmitterCarry -= 1;
      const idx = Math.floor(Math.random() * st.stars.length);
      const star = st.stars[idx];
      if (!star) break;
      st.motes.push({
        x: star.rx + (Math.random() * 30 - 15),
        y: star.ry + (Math.random() * 16 - 8),
        vy: 26 + Math.random() * 26,
        drift: Math.random() * Math.PI * 2,
        born: st.nowMs,
        ttl: 2600 + Math.random() * 1800,
        size: 1.2 + Math.random() * 1.4,
      });
    }
  }

  // ---------------------------------------------------------- Interaktion ----

  /** Kern-Tap: degressiver Ertrag mit Boden, Squash, Thud. // @req NJ-DEGRESS */
  tapAt(vx: number, vy: number): boolean {
    const st = this.st;
    const dist = Math.hypot(vx - ANCHOR_CORE.x, vy - ANCHOR_CORE.y);
    if (dist > ANCHOR_CORE.r * 2.6) return false;
    st.tapTimestamps = st.tapTimestamps.filter((ts) => st.nowMs - ts < TAP_WINDOW_MS);
    const gain = tapGain(st.tapTimestamps.length, { base: TAP_BASE, decay: TAP_DECAY, floor: TAP_FLOOR });
    st.tapTimestamps.push(st.nowMs);
    st.photons += gain;
    st.lifetimePhotons += gain;
    st.squashT = 1;
    this.audio.cue('tap.thud');
    this.st.shocks.push({ x: ANCHOR_CORE.x, y: ANCHOR_CORE.y, born: st.nowMs, ttl: 380, r0: 6, r1: 34 });
    this.st.pool.spawn('dust', ANCHOR_CORE.x, ANCHOR_CORE.y - ANCHOR_CORE.r, st.nowMs, {
      speed: 46,
      size: 2,
      ttl: 620,
    });
    this.st.pool.spawn('dust', ANCHOR_CORE.x, ANCHOR_CORE.y - ANCHOR_CORE.r, st.nowMs, {
      speed: 62,
      size: 2.4,
      ttl: 540,
      dirDeg: -55,
      spreadDeg: 70,
    });
    this.markEcho();
    if (st.onboardingBeat === 1 && !st.teacherGranted && st.stars.length === 0) {
      this.grantTeacherStar();
    }
    this.notify(true);
    return true;
  }

  private grantTeacherStar(): void {
    const st = this.st;
    st.teacherGranted = true;
    const slot = slotForIndex(st.stars.length);
    const pt = pointForSlot(slot, st.rotDeg, this.spread());
    const star: JamStar = {
      id: `s${++st.starSeq}`,
      taskId: '',
      label: 'Erste Wache',
      azDeg: slot.azDeg,
      alt01: slot.alt01,
      litAt: st.nowMs,
      hueShift: 0,
      rx: pt.x,
      ry: pt.y,
    };
    st.stars.push(star);
    st.queues.q.push(0);
    st.ceremonies.push(toCeremony(buildTeacherCeremony({ startMs: st.nowMs, sense: st.sense }), st.nowMs));
    st.onboardingBeat = 2;
    st.beatChangedAt = st.nowMs;
    this.setNotice('Der Kern antwortet.');
    this.markEcho();
    this.flushSave();
  }

  // ------------------------------------------------------ Aufgaben-Port ------

  addTask(label: string): string | null {
    const st = this.st;
    const clean = label.trim().slice(0, 120);
    if (clean.length === 0) return null;
    st.taskSeq++;
    const task: JamTask = {
      id: `t${st.taskSeq}_${Math.floor(Math.random() * 1e8).toString(36)}`,
      label: clean,
      createdAt: st.nowMs,
    };
    st.tasks.unshift(task);
    // Robuste Promotion: Menschen dürfen handeln, bevor ein Beat "fertig" ist.
    if (st.onboardingBeat >= 2 && st.onboardingBeat <= 3) {
      st.onboardingBeat = 4;
      st.beatChangedAt = st.nowMs;
    }
    this.markEcho();
    this.markDirty();
    this.notify(true);
    return task.id;
  }

  deleteTask(id: string): void {
    const st = this.st;
    const idx = st.tasks.findIndex((t) => t.id === id);
    if (idx < 0) return;
    const victim = st.tasks[idx];
    if (!victim || victim.doneAt !== undefined) return; // @req NJ-NODEGRA
    st.tasks.splice(idx, 1);
    if (st.focus?.taskId === id) st.focus = null;
    this.markDirty();
    this.notify(true);
  }

  startFocus(id: string): void {
    const st = this.st;
    const task = st.tasks.find((t) => t.id === id && t.doneAt === undefined);
    if (!task) return;
    st.focus = { taskId: id, startedAtEpoch: st.nowMs };
    st.focusElapsedMs = 0;
    this.markEcho();
    this.notify(true);
  }

  stopFocus(): void {
    if (!this.st.focus) return;
    this.st.focus = null;
    this.notify(true);
  }

  /** Echter Abschluss: Stern + Funken + Overdrive + Zeremonie < 1 s. */ // @req NJ-SPARK
  completeTask(id: string): CompleteReceipt {
    const st = this.st;
    const task = st.tasks.find((t) => t.id === id);
    if (!task || task.doneAt !== undefined) return { ok: false, reason: 'unbekannt oder bereits abgeschlossen' };
    task.doneAt = st.nowMs;
    st.tasksDoneCount++;

    st.comboStep =
      st.lastCompletionMs !== 0 && st.nowMs - st.lastCompletionMs <= COMBO_WINDOW_MS
        ? Math.min(COMBO_MAX_STEP, st.comboStep + 1)
        : 0;
    st.lastCompletionMs = st.nowMs;

    const earned =
      SPARKS_PER_TASK + (st.tasksDoneCount % SPARK_MILESTONE_EVERY === 0 ? SPARK_MILESTONE_BONUS : 0);
    st.sparks += earned;

    const slot = slotForIndex(st.stars.length);
    const pt = pointForSlot(slot, st.rotDeg, this.spread());
    const star: JamStar = {
      id: `s${++st.starSeq}`,
      taskId: task.id,
      label: task.label,
      azDeg: slot.azDeg,
      alt01: slot.alt01,
      litAt: st.nowMs,
      hueShift: hueShiftFor(task.groupId, st.stars.length),
      rx: pt.x,
      ry: pt.y,
    };
    st.stars.push(star);
    st.queues.q.push(0);

    st.ceremonies.push(
      toCeremony(
        buildTaskCeremony({
          startMs: st.nowMs,
          sense: st.sense,
          starX: pt.x,
          starY: pt.y,
          starIndex: st.stars.length - 1,
          comboStep: st.comboStep,
          sparksEarned: earned,
          starLabel: task.label,
        }),
        st.nowMs,
      ),
    );

    // Overdrive: Refresh aufs Fenster (max 20 s ab jetzt). // @req NJ-OVERDRIVE
    st.overdriveUntilMs = Math.max(st.overdriveUntilMs, st.nowMs) + OVERDRIVE_MS;
    st.damperConsec = 0;

    this.setNotice(
      `Stern gezuendet: ${task.label}${earned > 0 ? ` · +${earned} ${earned === 1 ? 'Funke' : 'Funken'}` : ''}`,
    );

    if (st.onboardingBeat >= 2 && st.onboardingBeat <= 4) {
      st.onboardingBeat = 5;
      st.beatChangedAt = st.nowMs;
      st.pendingBeatSix = true;
    }

    this.markEcho();
    this.flushSave();
    this.notify(true);
    return { ok: true, sparksEarned: earned };
  }

  // ----------------------------------------------------------- Upgrades ------

  buy(kind: UpgradeKind): BuyReceipt {
    const st = this.st;
    const quote = upgradeQuote(kind, st.upgrades[kind]);
    if (quote.exhausted) return { ok: false, reason: quote.reason ?? 'erschoepft' };
    if (st.photons < quote.cost) {
      return { ok: false, reason: `Es fehlen ${Math.ceil(quote.cost - st.photons)} Photonen.` };
    }
    st.photons -= quote.cost;
    st.upgrades[kind]++;
    if (kind === 'eggs') this.spawnDrone(true);
    this.worldUnfoldFx(kind);
    this.audio.cue('purchase.unfold');
    this.setNotice(
      kind === 'eggs'
        ? 'Eine Drohne schluepft.'
        : kind === 'tether'
          ? 'Das Leitseil spannt sich.'
          : 'Der Resonanzspiegel richtet sich aus.',
    );
    this.markEcho();
    this.flushSave();
    this.notify(true);
    return { ok: true, cost: quote.cost };
  }

  private worldUnfoldFx(kind: UpgradeKind): void {
    const st = this.st;
    const anchor =
      kind === 'eggs' ? ANCHOR_HATCH : kind === 'tether' ? ANCHOR_LANTERN : ANCHOR_MIRROR;
    st.shocks.push({ x: anchor.x, y: anchor.y, born: st.nowMs, ttl: 520, r0: 8, r1: 52 });
    for (let i = 0; i < 6; i++) {
      this.st.pool.spawn('spark', anchor.x, anchor.y, st.nowMs, { speed: 60, size: 2, ttl: 480 });
    }
  }

  // ----------------------------------------------------------- Evolution -----

  ignite(): BuyReceipt {
    const st = this.st;
    const cost = ignitionCost(st.ignitionStage);
    if (cost === null) return { ok: false, reason: 'Das Fundament endet hier — die Hoehe wartet.' };
    if (st.sparks < cost) return { ok: false, reason: `Noch ${cost - st.sparks} Funken bis zur naechsten Stufe.` };
    st.sparks -= cost;
    st.ignitionStage++;
    const name = STAGE_NAMES[st.ignitionStage] ?? 'Fernecho';
    st.ceremonies.push(
      toCeremony(
        buildIgnitionCeremony({
          startMs: st.nowMs,
          sense: st.sense,
          newStage: st.ignitionStage,
          stageName: name,
        }),
        st.nowMs,
      ),
    );
    st.shocks.push({ x: ANCHOR_CORE.x, y: ANCHOR_CORE.y, born: st.nowMs, ttl: 900, r0: 20, r1: 240 });
    st.shakeMag = Math.max(st.shakeMag, SENSE_PROFILES[st.sense].shakePx);
    this.setNotice(`Ignitionsstufe ${st.ignitionStage}: ${name}`);
    this.markEcho();
    this.flushSave();
    this.notify(true);
    return { ok: true, cost };
  }

  // -------------------------------------------------------------- Veils ------

  dismissWelcome(): void {
    if (!this.st.welcome) return;
    this.st.welcome = null;
    this.notify(true);
  }

  wake(): void {
    if (!this.st.meditating) return;
    this.st.meditating = false;
    this.st.lastEchoMs = this.st.nowMs;
    this.audio.cue('meditate.out');
    this.notify(true);
  }

  markEcho(): void {
    this.st.lastEchoMs = this.st.nowMs;
    if (this.st.meditating) {
      this.st.meditating = false;
      this.audio.cue('meditate.out');
    }
  }

  setHover(kind: UpgradeKind | null): void {
    this.st.hover = kind;
  }

  /** AudioContext erst nach echter Nutzer-Geste freischalten (Autoplay-Policy). */
  unlockAudio(): void {
    this.audio.unlock();
  }

  toggleDebug(): void {
    this.st.debugVisible = !this.st.debugVisible;
    this.notify(true);
  }

  setMuted(muted: boolean): void {
    this.st.muted = muted;
    this.applyAudioConfig();
    this.markDirty();
    this.notify(true);
  }

  setSenseExternal(sense: Sense): void {
    if (this.st.sense === sense) return;
    this.st.sense = sense;
    this.st.pool.setCap(SENSE_PROFILES[sense].particleCap);
    this.applyAudioConfig();
    this.markDirty();
    this.notify(true);
  }

  private applyAudioConfig(): void {
    this.audio.configure(SENSE_PROFILES[this.st.sense].audioGain, this.st.muted);
  }

  // ---------------------------------------------------------- Zeremonien -----

  private runCeremonies(): void {
    const st = this.st;
    for (const cer of st.ceremonies) {
      const elapsed = st.nowMs - cer.startMs;
      while (cer.cursor < cer.events.length) {
        const ev = cer.events[cer.cursor];
        if (!ev || ev.atMs > elapsed) break;
        cer.cursor++;
        this.fireCeremonyEvent(ev);
      }
    }
    st.ceremonies = st.ceremonies.filter((c) => st.nowMs - c.startMs < 1400);
  }

  private fireCeremonyEvent(ev: CeremonyEvent): void {
    const st = this.st;
    switch (ev.kind) {
      case 'audio':
        if (typeof ev.cue === 'string') {
          this.audio.cue(ev.cue as Parameters<JamAudio['cue']>[0], ev.note ?? 0);
        }
        break;
      case 'squash': {
        st.squashT = 1;
        st.shakeMag = Math.max(st.shakeMag, SENSE_PROFILES[st.sense].shakePx);
        const cap = SENSE_PROFILES[st.sense].particleCap;
        for (let i = 0; i < (cap > 0 ? 8 : 0); i++) {
          this.st.pool.spawn('ember', ANCHOR_CORE.x, ANCHOR_CORE.y + ANCHOR_CORE.r * 0.6, st.nowMs, {
            speed: 90,
            size: 2.2,
            ttl: 560,
            dirDeg: -90,
            spreadDeg: 70,
          });
        }
        break;
      }
      case 'beam': {
        const star =
          ev.starIndex !== undefined && ev.starIndex >= 0
            ? st.stars[ev.starIndex]
            : st.stars[st.stars.length - 1];
        if (!star) break;
        st.beams.push({
          sx: ANCHOR_CORE.x,
          sy: ANCHOR_CORE.y - ANCHOR_CORE.r * 0.4,
          tx: star.rx,
          ty: star.ry,
          born: st.nowMs,
          ttl: 380,
          width: 3.2,
          tone: 'ceremony',
        });
        break;
      }
      case 'pop': {
        const star =
          ev.starIndex !== undefined && ev.starIndex >= 0
            ? st.stars[ev.starIndex]
            : st.stars[st.stars.length - 1];
        if (!star) break;
        star.flareUntil = st.nowMs + 700;
        st.shocks.push({ x: star.rx, y: star.ry, born: st.nowMs, ttl: 460, r0: 6, r1: 44 });
        break;
      }
      case 'kick':
        st.shakeMag = Math.max(st.shakeMag, SENSE_PROFILES[st.sense].shakePx);
        for (const d of st.drones) d.scatterAt = st.nowMs;
        break;
      case 'float':
        if (typeof ev.text === 'string') {
          this.st.pool.spawnFloat(
            ev.text,
            ANCHOR_CORE.x,
            ANCHOR_CORE.y - 78,
            st.nowMs,
            ev.tone ?? 'reward',
            SENSE_PROFILES[st.sense].floatStyle,
          );
        }
        break;
      case 'flag':
      case 'beatAdvance':
        break;
    }
  }

  private ageFx(ds: number): void {
    const st = this.st;
    st.motes = st.motes.filter((m) => st.nowMs - m.born < m.ttl);
    for (const m of st.motes) {
      m.y += m.vy * ds;
      m.x += Math.sin((st.nowMs + m.drift * 1000) / 700) * 12 * ds;
    }
    st.beams = st.beams.filter((b) => st.nowMs - b.born < b.ttl);
    st.shocks = st.shocks.filter((s) => st.nowMs - s.born < s.ttl);
    const prof = SENSE_PROFILES[st.sense];
    this.st.pool.update(st.nowMs, ds, prof.floatStyle !== 'static' || prof.particleCap > 0);
  }

  // ------------------------------------------------------------ Persistenz ---

  private buildSave(): JamSave {
    const st = this.st;
    return {
      v: 1,
      createdAt: st.nowMs,
      lastSeenAt: st.nowMs,
      photons: st.photons,
      sparks: st.sparks,
      lifetimePhotons: st.lifetimePhotons,
      tasksDoneCount: st.tasksDoneCount,
      tasks: st.tasks.map((t) => ({ ...t })),
      stars: st.stars.map((s) => ({
        id: s.id,
        taskId: s.taskId,
        label: s.label,
        azDeg: s.azDeg,
        alt01: s.alt01,
        litAt: s.litAt,
        hueShift: s.hueShift,
      })),
      upgrades: { ...st.upgrades },
      ignitionStage: st.ignitionStage,
      focus: st.focus ? { taskId: st.focus.taskId, startedAtEpoch: st.focus.startedAtEpoch } : null,
      onboardingBeat: st.onboardingBeat,
      settings: { sense: st.sense, muted: st.muted },
      reserved: { otherGuardiansOnline: 0 },
    };
  }

  private markDirty(): void {
    this.dirty = true;
  }

  flushSave(): void {
    const save = this.buildSave();
    const ok = saveSave(this.storage, save);
    this.st.storageOk = ok || this.storage !== null;
    this.dirty = false;
  }

  // -------------------------------------------------------------- Snapshot ---

  getSnapshot(): JamSnapshot {
    const st = this.st;
    const open = st.tasks.filter((t) => t.doneAt === undefined);
    const recent = st.tasks
      .filter((t) => t.doneAt !== undefined && st.nowMs - t.doneAt < RECENT_DONE_TTL_MS)
      .sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
      .slice(0, 3);
    const upgrades: UpgradeView[] = (['eggs', 'tether', 'mirror'] as UpgradeKind[]).map((kind) => {
      const quote = upgradeQuote(kind, st.upgrades[kind]);
      return {
        kind,
        level: quote.level,
        cost: quote.cost,
        exhausted: quote.exhausted,
        reason: quote.reason,
        affordable: !quote.exhausted && st.photons >= quote.cost,
      };
    });
    const igCost = ignitionCost(st.ignitionStage);
    const focusTask = st.focus ? st.tasks.find((t) => t.id === st.focus?.taskId) : undefined;
    const rateSum = this.starRateSum();
    return {
      photons: st.photons,
      photonRatePerMin: rateSum * 60 * (st.drones.length > 0 ? 1 : MOTH_SHARE),
      sparks: st.sparks,
      stage: st.ignitionStage,
      stageName: STAGE_NAMES[st.ignitionStage] ?? 'Glimmen',
      starsLit: st.stars.length,
      drones: st.drones.length,
      tasksDoneCount: st.tasksDoneCount,
      capacityNext: this.capacity(),
      speedFactor: this.travelFactor(),
      mirrorMult: this.mirrorMult(),
      tasksOpen: open,
      tasksRecentlyDone: recent,
      focus:
        st.focus && focusTask
          ? { taskId: st.focus.taskId, label: focusTask.label, fill01: (st.focusElapsedMs / 600000) % 1 }
          : null,
      comboStep: st.comboStep,
      overdriveActive: this.overdriveActive(),
      meditating: st.meditating,
      beat: st.onboardingBeat,
      upgrades,
      ignition: { cost: igCost, affordable: igCost !== null && st.sparks >= igCost, have: st.sparks },
      welcome: st.welcome,
      muted: st.muted,
      storageOk: st.storageOk,
      fps: st.fps,
      view: { ...st.view },
      notice: st.notice,
    };
  }

  subscribe(cb: (s: JamSnapshot) => void): () => void {
    this.subs.add(cb);
    return () => {
      this.subs.delete(cb);
    };
  }

  private notifyMaybe(): void {
    const now = performance.now();
    if (now - this.lastNotifyAt >= 250) this.notify(false);
  }

  private notify(force: boolean): void {
    if (!force && performance.now() - this.lastNotifyAt < 250) return;
    this.lastNotifyAt = performance.now();
    const snap = this.getSnapshot();
    for (const cb of this.subs) cb(snap);
  }

  private setNotice(text: string): void {
    this.st.notice = text;
    this.st.noticeBorn = this.st.nowMs;
  }

  // -------------------------------------------------------------- Render -----

  private draw(): void {
    if (!this.ctx2d || !this.renderer) return;
    this.renderer.render(this.ctx2d, this.st);
  }

  get mood(): MoodTier {
    return moodTier(
      this.st.lastCompletionMs === 0 ? 1e12 : this.st.nowMs - this.st.lastCompletionMs,
      this.st.ignitionStage,
    );
  }

  get largestQueuePreview(): number {
    const idx = largestQueueIndex(this.st.queues);
    return idx >= 0 ? (this.st.queues.q[idx] ?? 0) : 0;
  }

  /** Pruef-Zugang: Summe der ungebuchten Stern-Warteschlangen (Tests/QA). */
  get queueTotal(): number {
    return totalQueued(this.st.queues);
  }
}

/** BuiltCeremony in eine Runtime-Zeremonie mit Startzeit giessen. */
function toCeremony(built: { events: CeremonyEvent[]; totalMs: number }, startMs: number): CeremonyRT {
  void built.totalMs;
  return { events: built.events, cursor: 0, startMs };
}
