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
  SAVE_VERSION_ITER6,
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
  expedition,
  isKnownWorkAnchor,
  lightDay,
  MODULE_ID_ORDER,
  modules,
  orbit,
  yieldHierarchy,
  groundFindVisual,
  groundFindSpot,
  legacyStation,
  werkstatt,
  upgrades as upgradeParams,
  crates as crateParams,
  droneOps,
  loosePiece as loosePieceParams,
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
  modulePrice,
  travelTimeFactor,
  upgradeQuote,
} from './systems/pricing.ts';
import { hashInt, mulberry32, type Rng } from './rng.ts';
import {
  collectChunk,
  createDebrisField,
  refreshChunkAges,
  spawnChunkFromTask,
  type DebrisFieldState,
} from './systems/debrisField.ts';
import {
  completeBlitzOrder,
  createSharedManualBucket,
  isBlitzOrderOpen,
  makeBlitzOrder,
} from './systems/blitzOrders.ts';
import { registerManualCompletion, type ManualCompletionBucket } from './systems/yieldShared.ts';
import {
  createMainQuest,
  defineMainGoal,
  dropQuestStep,
  nameQuestStep,
  recordQuestContribution,
  remapQuestStep,
  type MainQuestState,
} from './systems/mainQuest.ts';
import {
  advanceConstruction,
  createStationModules,
  isKnownModuleId,
  startModulePurchase,
  type StationModulesState,
} from './systems/stationModules.ts';
import {
  admitCrewMember,
  advanceCrewMember,
  createCrewDirector,
  populateInitialCrew,
  type CrewDirector,
} from './systems/crewLife.ts';
import {
  beginExpedition,
  claimReward,
  createExpeditionState,
  finishDueFlight,
  type ExpeditionState,
} from './systems/expedition.ts';
import {
  createCouponForge,
  forgeCoupon,
  redeemCoupon,
  tierCost,
  type CouponForgeState,
} from './systems/forgeCoupons.ts';
import {
  captureAdjustment,
  createLightDayState,
  dropAdjustment,
  factorFor,
  scaledCost,
  scaledDurationMs,
  scaledTicks,
  takeAdjustmentsForRestore,
  type LightDayState,
} from './systems/lightDay.ts';
import {
  createSessionGuard,
  passiveDampFactor,
  registerInteraction,
  sessionIntensityLevel,
  updateSessionGuard,
  type SessionGuardState,
} from './systems/sessionGuard.ts';
import {
  accumulateWander,
  addAmbientWeight,
  addPatina,
  chainPendingToday,
  createWorldMemory,
  dateKeyOf,
  deriveLightStage,
  effectiveLightStage,
  homecomingImminent,
  meteorEveningDue,
  noteModuleTicks,
  patinaLevelFor,
  pickGroundFind,
  relaxSaturation,
  resetChainForNewDay,
  skyPhase,
  tryIgniteChain,
  wearLevelOf,
} from './systems/worldMemory.ts';
import { hueShiftFor, pointForSlot, slotForIndex } from './systems/starPlacement.ts';
import { tapGain } from './systems/tapCurve.ts';
import {
  chooseActiveTask,
  clearActiveTask,
  easyDayEffective,
  effectiveHurdleMs,
  isoDayOf,
  normalizeWerkstattSection,
  phaseOf,
  registerWerkstattCompletion,
  type WerkstattState,
} from './systems/werkstatt.ts';
import {
  applyPart,
  clampCargo,
  crateSeedBase,
  isPlatformUnlocked,
  isRadioBenchDone,
  isValidProject,
  normalizeAusbauSection,
  relicRestPool,
  setActiveProject,
} from './systems/upgrades.ts';
import {
  concludeCrateDelivery,
  droneTargetsView,
  launchBlockReason,
  remainingFlightMs,
  resolveDroneArrival,
  startDroneRun,
} from './systems/expeditions.ts';
import {
  deliverBonusParts,
  loosePieceOverdue,
  rollCrate,
  spawnLoosePiece,
  takeLoosePiece,
} from './systems/crates.ts';
import { ParticlePool } from './render/layers/ParticlePool.ts';
import { SceneRenderer } from './render/SceneRenderer.ts';
import { effectiveChunkAngle, projectChunk } from './render/orbitProjector.ts';
import { loadSave, probeStorage, saveSave, type StorageLike } from '../persistence/saveAdapter.ts';
import type {
  ArrivalView,
  BeamRT,
  BlitzOrder,
  CeremonyEvent,
  CeremonyRT,
  CollectFxSignal,
  CompleteReceipt,
  CouponTier,
  DroneRT,
  FoundingPlaque,
  JamSaveV2,
  JamSimEvent,
  JamSnapshot,
  JamStar,
  JamTask,
  LightDayScope,
  ModuleId,
  MoteRT,
  MoodTier,
  RenderState,
  Sense,
  ShockwaveRT,
  SimView,
  UpgradeKind,
  UpgradeView,
  WorkAnchorId,
  WerkstattView,
  WorldMemoryState,
  AusbauProjectId,
  AusbauSave,
  AusbauView,
  CrateResult,
  TaskWeight,
} from './simTypes.ts';
import { createFreshSaveV2, STAGE_NAMES } from './simTypes.ts';

export interface JamEngineOptions {
  storage?: StorageLike | null;
  now?: () => number;
  /**
   * @req REQ-GJ-44 — injizierbarer Datum-Provider (ISO-Kalendertag, lokal):
   * Tests simulieren Tageswechseln ohne echte Uhr; Default liest die lokale
   * Systemzeit. Bewusst STRINGS-basiert (kein Date-Objekt im Zustand).
   */
  todayIso?: () => string;
}

export interface BuyReceipt {
  ok: boolean;
  cost?: number;
  reason?: string;
}

/**
 * Empfangsbestätigung eines echten Abschlusses (REQ-GJ-30): SSOT ist
 * `simTypes.ts`; hier nur Weiterexport für bestehende Importpfade. Der
 * Blitz-Pfad (completeCurrentBlitz) emittiert dieselbe FORM — dort ist
 * baseEarned der Degressions-Ertrag und der Bonus strukturbedingt 0, sodass
 * echte Arbeit und Blitz optisch auf Augenhoehe abrechnen, ohne eine einzige
 * Wirtschaftszahl anzutasten.
 */
export type { CompleteReceipt };

/** Generische Empfangsbestätigung der Iter-2-Aktionen (rein semantisch). */
export interface ActionReceipt {
  ok: boolean;
  amount?: number;
  cost?: number;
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
  // --- Iteration 2: Meta-Loops (Bauteile-Konto + Subsysteme) ---
  parts: number;
  lifetimeParts: number;
  foundingPlaques: FoundingPlaque[];
  debris: DebrisFieldState;
  bucket: ManualCompletionBucket;
  currentOrder: BlitzOrder | null;
  offerSeq: number;
  quest: MainQuestState;
  stations: StationModulesState;
  crew: CrewDirector;
  expeditions: ExpeditionState;
  forgeBook: CouponForgeState;
  lightDay: LightDayState;
  guard: SessionGuardState;
  world: WorldMemoryState;
  // --- Iteration 5: DIE WERKSTATT (1-Raum-Vertikalschnitt) ---
  wk: WerkstattState;
  // --- Iteration 6: AUSBAU, DROHNE, KISTEN (lebendige Werkstatt) ---
  ausbau: AusbauSave;
  rngSeed: number;
  rngDraws: number;
  rngGen: Rng;
  rngRecent: number[];
  eventLog: JamSimEvent[];
  crewRollSeq: number;
  teacherGranted: boolean;
  hidden: boolean;
  hiddenAtMs: number;
  moteEmitterCarry: number;
  odEmberCarry: number;
  /**
   * Repair R1/P3 — Tragguthaben der Gutschrifts-Settlement: fraktionale
   * Ertragsanteile ackern HIER, nie im Konto (GANZZAHL-VERTRAG). Sitzungs-
   * voltaer, bewusst NICHT persistiert.
   */
  partsCarry: number;
  /**
   * Repair R1/V-1 — Sitzungssignal fuer die Szene: monotoner Zaehler je
   * erfolgreichem Kisten-Oeffnen (Zaehler-im-Snapshot-Bruecke, nicht
   * persistiert; Konsum NUR bei vivid — Schnittstellenvertrag siehe
   * selectCrate/WorkshopScene).
   */
  crateFxSeq: number;
  view: SimView;
  hover: UpgradeKind | null;
  debugVisible: boolean;
  // --- Iteration 2: Render-Nebenrechnung (keine Economie-Bedeutung) ---
  selectedChunkId: string | null;
  collectSig: CollectFxSignal | null;
  collectSeq: number;
  redrawLatch: boolean;
}

export class JamEngine {
  private st!: SimState;
  private readonly nowFn: () => number;
  private readonly todayIsoFn: () => string;
  private readonly storage: StorageLike | null;
  /** @req REQ-GJ-41 — Legacy-Gate zum Boot-Zeitpunkt (Parameter, nicht Laufzeit). */
  private readonly legacyOn: boolean = legacyStation.enabled;
  private readonly audio = new JamAudio();
  private renderer: SceneRenderer | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private rafId = 0;
  private lastTs = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private dirty = false;
  private subs = new Set<(s: JamSnapshot) => void>();
  /**
   * @req REQ-GJ-45 — synchrone Completion-Zuhörer: FEUERN im selben Aufruf-
   * stack wie completeActiveTask (kein Debounce, kein Async-Gate, kein Tick-
   * Vorbehalt) — die UI kann garantiert < warmFeedback.maxMs reagieren.
   */
  private readonly wkSubs = new Set<(pay: { taskId: string; ordinal: number; breakthrough: boolean; atMs: number }) => void>();
  private lastNotifyAt = 0;
  private frames = 0;
  private fpsWindowStart = 0;
  private lastDpr = 1;
  /** Wiederverwendeter Render-Sicht-Container (Null-Allokation je Frame). */
  private rs!: RenderState;
  /**
   * @req REQ-GJ-33 — W3-Zustellnaht (reine Passage, null Simulation-Logik):
   * die UI-Schicht legt hier fertige Ankunfts-Sichten ab; syncRs spiegelt sie
   * unverändert auf rs.arrival. Inhalt und Lebensdauer verantwortet allein
   * der zustellende Hook (useArrivalWire).
   */
  private postedArrival: ArrivalView | null = null;
  /** Allokationsarmer Scratch für den Wear-Tick (je Tick geleert). @req REQ-GJ-35 */
  private readonly wearScratch = new Map<ModuleId, number>();

  constructor(opts: JamEngineOptions = {}) {
    this.nowFn = opts.now ?? (() => Date.now());
    this.todayIsoFn = opts.todayIso ?? (() => isoDayOf(Date.now()));
    this.storage = opts.storage !== undefined ? opts.storage : probeStorage();
    this.boot();
  }

  // ------------------------------------------------------------ Boot ---------

  private boot(): void {
    const now = this.nowFn();
    const loaded = loadSave(this.storage, { now });
    const save: JamSaveV2 = loaded ?? this.freshSave(now);
    const stage = Math.max(0, Math.min(STAGE_NAMES.length - 1, save.ignitionStage));
    const sense: Sense = save.settings?.sense ?? 'balanced';
    // Journalisierter Zufall: Same + Zugzahl aus dem Save, Generator wird
    // reproduzierbar bis zur gespeicherten Zugmarke vorgespult (Determinismus).
    const iter2 = save.iter2;
    const rngSeed = (iter2.rng.seed >>> 0) || 1;
    const rngGen = mulberry32(rngSeed);
    for (let i = 0; i < iter2.rng.draws; i++) rngGen();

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
      // @req REQ-GJ-53 — EIN zentrales Audio-Gate: kanonisch ist ausbau.audioMuted
      // (Normalisierung erbt settings.muted bei Alt-Saves); st.muted spiegelt es.
      muted: false, // wird unmittelbar unten aus der Ausbau-Sektion gestellt
      sense,
      storageOk: this.storage !== null,
      notice: null,
      noticeBorn: 0,
      fps: 0,
      droneSeq: 0,
      taskSeq: 0,
      starSeq: 0,
      parts: 0,
      lifetimeParts: 0,
      foundingPlaques: [],
      debris: createDebrisField(),
      bucket: createSharedManualBucket(),
      currentOrder: null,
      offerSeq: 0,
      quest: createMainQuest(),
      stations: createStationModules(),
      crew: createCrewDirector(),
      expeditions: createExpeditionState(),
      forgeBook: createCouponForge(),
      lightDay: createLightDayState(),
      guard: createSessionGuard(),
      world: createWorldMemory(),
      // Iteration 5: Werkstatt additiv — fehlende Sektion = Baselinestart 0,
      // historische Abschlüsse aus Alt-Saves zählen absichtlich NICHT. // @req REQ-GJ-46
      wk: {
        ...normalizeWerkstattSection(save.werkstatt),
        ceremonyUntilMs: 0,
        yieldCarry: { parts: 0, charges: 0 }, // transient (REQ-GJ-47)
      },
      // Iteration 6: Ausbau-Sektion additiv — fehlende Felder = Werksdefaults;
      // der alte settings.muted-Schalter wird ehrenvoll übernommen. // @req REQ-GJ-47..54
      ausbau: normalizeAusbauSection(save.ausbau, save.settings?.muted === true),
      rngSeed,
      rngDraws: iter2.rng.draws,
      rngGen,
      rngRecent: [],
      eventLog: [],
      crewRollSeq: 0,
      teacherGranted: false,
      hidden: false,
      hiddenAtMs: now,
      moteEmitterCarry: 0,
      odEmberCarry: 0,
      partsCarry: 0,
      crateFxSeq: 0,
      view: { scale: 1, ox: 0, oy: 0, w: VIEW_W, h: VIEW_H },
      hover: null,
      debugVisible: false,
      selectedChunkId: null,
      collectSig: null,
      collectSeq: 0,
      redrawLatch: true,
    };

    // @req REQ-GJ-53 — Mute-Einheit: der Ausbau-Schalter ist die EINE Quelle;
    // st.mutable-Spiegel dient den bestehenden Verbrauchern unverändert weiter.
    this.st.muted = this.st.ausbau.audioMuted;

    // Repair R1/P2 — Boot-Mutationsjournier: nur echte Aenderungen (Offline-
    // Zahlung, Erstbesatz) machen die Sitzung schreibwuirdig.
    let bootMutated = false;

    // Sterne rekonstruieren (Laufzeitcaches leer).
    for (const s of save.stars) {
      const star: JamStar = { ...s, rx: 0, ry: 0 };
      this.st.stars.push(star);
      this.st.queues.q.push(0);
    }
    if (this.st.stars.some((s) => s.taskId === '')) this.st.teacherGranted = true;

    // Iteration 2: Meta-Loop-Zustaende uebernehmen (migrierter oder frischer Save).
    const crewSeeded = this.hydrateIter2(save);
    if (crewSeeded) bootMutated = true;
    // Iteration 4: Weltgedächtnis übernehmen (fehlende Felder = Werksdefaults).
    this.hydrateWorld(save);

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
        this.earnPassiveParts(res.amount); // Repair R1/P3 — Settlement statt Raw-Kredit
        this.st.welcome = { amount: res.amount, gapMin: Math.round(res.appliedGapMs / 60000) };
        bootMutated = true;
      }
    }

    // Drohnenbestand rekonstruieren.
    for (let i = 0; i < this.st.upgrades.eggs; i++) this.spawnDrone(false);

    this.applyAudioConfig();
    this.refreshStarGeometry();
    this.initRenderState();
    // Repair R1/P2 — kein Blanket-Dirty beim Boot: eine inhaltlich unveraenderte
    // Sitzung soll beim Exit NICHTS zurueckschreiben (Lost-Update-Schutz).
    // Nur echte Boot-Mutationen (Offline-Zahlung, Erstbesatz) sind schreibwuerdig.
    if (bootMutated) {
      this.markDirty();
    }
  }

  private freshSave(now: number): JamSaveV2 {
    return createFreshSaveV2(now);
  }

  /**
   * Iter-2-Zustaende aus dem (ggf. migrierten) Save uebernehmen. Alles ist
   * JSON-nativ — Tiefe Kopie haelt Snapshot/Save von Laufzeitreferenzen frei.
   * Rueckgabe: true, wenn der Erstbesatz frisch bevolkert wurde (echte
   * Boot-Mutation => schreibwuirdig). // Repair R1/P2
   */
  private hydrateIter2(save: JamSaveV2): boolean {
    const st = this.st;
    const it = save.iter2;
    st.parts = Math.max(0, save.parts);
    st.lifetimeParts = Math.max(0, save.lifetimeParts);
    st.foundingPlaques = save.founding.plaques.map((p) => ({ ...p, labels: [...p.labels] }));
    st.debris = {
      seq: it.debris.seq,
      chunks: deepJson(it.debris.chunks),
      stats: { ...it.debris.stats },
    };
    st.quest = deepJson(it.quest);
    st.stations = {
      seq: it.stations.seq,
      installed: deepJson(it.stations.installed),
      dockedCounts: new Map(it.stations.dockedCounts),
    };
    st.crew = { seq: it.crew.seq, members: deepJson(it.crew.members) };
    st.expeditions = {
      seq: it.expeditions.seq,
      active: it.expeditions.active ? deepJson(it.expeditions.active) : null,
      gallery: deepJson(it.expeditions.gallery),
    };
    st.forgeBook = { seq: it.forge.seq, coupons: deepJson(it.forge.coupons) };
    st.lightDay = { active: it.lightDay.active, ledger: deepJson(it.lightDay.ledger) };
    st.guard = createSessionGuard(); // sitzungsvolatile Groessen — nie persistiert
    st.eventLog = [];
    st.rngRecent = [];
    st.crewRollSeq = 0;
    st.offerSeq = 0;
    this.rotateBlitzOffer();
    if (st.crew.members.length === 0) {
      for (const ev of populateInitialCrew(st.crew, st.nowMs)) st.eventLog.push(ev);
      return true;
    }
    return false;
  }

  /**
   * Iter-4: Weltgedächtnis aus dem (versionsgleichen) Save übernehmen.
   * Additiv: fehlt die Sektion ganz, beginnt alles still auf Null. // @req REQ-GJ-34..40
   */
  private hydrateWorld(save: JamSaveV2): void {
    const saved = save.world;
    const base = createWorldMemory();
    if (!saved) {
      this.st.world = base;
      return;
    }
    const wear: Partial<Record<ModuleId, number>> = {};
    for (const [key, value] of saved.wear) wear[key as ModuleId] = value;
    this.st.world = {
      ...base,
      patina: Math.max(0, Math.floor(saved.patina)),
      groundFinds: saved.groundFinds.map((f) => ({ ...f })),
      wear,
      saturation: Math.min(1, Math.max(0, saved.saturation)),
      chainFiredDateKey: saved.chainFiredDateKey,
      meteorAnnouncedDateKey: saved.meteorAnnouncedDateKey,
      findSeq: Math.max(0, Math.floor(saved.findSeq)),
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
    // Repair R1/P2 — Exit-Kanal: nur inhaltlich Veraendertes zurückschreiben,
    // damit veraltete Zweit-Sitzungen die Platte nicht mit ihrem Klon tilgen.
    this.flushSaveIfDirty();
    if (this.saveTimer !== null) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.subs.clear();
    this.wkSubs.clear();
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
          this.earnPassiveParts(res.amount); // Repair R1/P3 — Settlement statt Raw-Kredit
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
        this.earnPassiveParts(took); // Repair R1/P3 — Mottentropf settlet ganzzahlig
        this.emitMotes(took);
      }
    }

    // 3) Drohnen-Logistik.
    this.updateDrones();

    // 3b) Iter-2-Metacluster — FESTE, deterministische Reihenfolge:
    //     Daempfer → Schrottalterung → Bauphasen → Expeditionsrueckkehr → Crew.
    const wave = updateSessionGuard(st.guard, { nowMs: st.nowMs, dtMs: dt, hidden: st.hidden });
    if (wave) {
      st.eventLog.push(wave);
      this.notify(true);
    }
    // 3c) Weltgedächtnis (Iteration 4) — NACH dem Session-Wächter. // @req REQ-GJ-34..40
    this.updateWorldMemory(dt);
    refreshChunkAges(st.debris, st.nowMs);
    for (const dockEvt of advanceConstruction(st.stations, st.nowMs)) {
      dropAdjustment(st.lightDay, 'moduleTicks', dockEvt.recordId);
      st.eventLog.push(dockEvt);
      this.notify(true);
    }
    const landed = finishDueFlight(st.expeditions, st.nowMs);
    if (landed) {
      dropAdjustment(st.lightDay, 'flightReturn', landed.flightId);
      st.eventLog.push({
        kind: 'expeditionReturned',
        galleryId: landed.id,
        flightId: landed.flightId,
        outcome: landed.outcome,
        chanceAtLaunch: landed.chanceAtLaunch,
        atMs: landed.returnedAtMs,
      });
    }

    // 3d) Iteration 6 — Drohnen-Ankunft und Werkstück-Autoeinsammeln: rein per
    // Zeitvergleich im Tick-Pfad, NULL setTimeout im Store. // @req REQ-GJ-49/51
    if (resolveDroneArrival(st.ausbau, st.nowMs)) {
      st.eventLog.push({
        kind: 'droneRunArrived',
        targetId: st.ausbau.expedition.targetId ?? '',
        atMs: st.nowMs,
      });
      this.notify(true);
    }
    if (
      loosePieceOverdue(st.ausbau.loosePiece, st.nowMs, loosePieceParams.autoCollectMs) &&
      takeLoosePiece(st.ausbau)
    ) {
      st.eventLog.push({ kind: 'loosePieceTaken', auto: true, atMs: st.nowMs });
      this.notify(true);
    }

    for (const member of st.crew.members) {
      st.crewRollSeq++;
      advanceCrewMember(member, {
        nowMs: st.nowMs,
        distNorm: 0.2 + 0.6 * hashInt(member.id, 313),
        travelFactor: this.travelFactor(),
        roll: hashInt(st.crewRollSeq, 911),
      });
    }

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
            this.earnPassiveParts(d.cargoValue); // Repair R1/P3 — Spiegel-Quoten settlen ganzzahlig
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
    if (st.sense === 'calm') return; // B8: calm bleibt bildstill — Okonomie unberuehrt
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
    this.earnParts(gain); // Repair R1/P3 — Tippkurve settlet ganzzahlig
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

  /**
   * Canvas-Tap-Aufloesung (Paket-B-Interaktion): Treffer im Schrottorbit
   * selektiert HOCHLIGHTEND denselben Gedanken — bewusst OHNE Direktertrag
   * (Advocate-Auflage 1: Ertrag nur ueber echte Aufgaben/Blitz-Pfaden).
   * Grosse Hitbox: mind. 44 CSS-Pixel wirksam. // @req REQ-GJ-20
   *
   * K3: Bodenfinde haben Vorrang (kleinste Gabe, groesste Naehe) — reine
   * Geometrie plus DIE bestehende Action pickGroundFindById; keinerlei neue
   * Mechanik. // @req REQ-GJ-36
   */
  resolveCanvasTap(vx: number, vy: number): 'chunk' | 'find' | 'idle' {
    const st = this.st;
    const findPad = Math.max(
      groundFindVisual.hitRadiusPx / Math.max(0.2, st.view.scale),
      groundFindVisual.stoneRx,
    );
    const finds = st.world.groundFinds;
    for (let i = finds.length - 1; i >= 0; i--) {
      const f = finds[i];
      if (!f) continue;
      const spot = groundFindSpot(f.id);
      if (Math.hypot(spot.x - vx, spot.y - vy) <= findPad) {
        this.pickGroundFindById(f.id);
        return 'find';
      }
    }
    const pad = Math.max(orbit.hitPaddingPx / Math.max(0.2, st.view.scale), orbit.hitCoreRadius);
    const chunks = st.debris.chunks;
    for (let i = chunks.length - 1; i >= 0; i--) {
      const c = chunks[i];
      if (!c || c.zone === 'silent') continue;
      const ang = effectiveChunkAngle(c.pos.angleDeg, c.pos.spinDir, st.rotDeg);
      const pt = projectChunk(ang, c.pos.radius01);
      if (Math.hypot(pt.x - vx, pt.y - vy) <= orbit.chunkR * pt.depth + pad) {
        st.selectedChunkId = st.selectedChunkId === c.id ? null : c.id;
        st.redrawLatch = true;
        this.notify(true);
        return 'chunk';
      }
    }
    return 'idle';
  }

  /**
   * K3: Zeiger-Sonde in Virtualkoordinaten fuer Hover-Ringe (Bodenfinde).
   * Reine Sicht-Injektion, inplace geschrieben — kein Zustand, kein Save,
   * kein Ereignis. null = Zeiger verlassen die Buehne. // @req REQ-GJ-36
   */
  setPointerProbe(vx: number | null, vy: number = 0): void {
    if (vx === null) {
      this.rs.pointerV = null;
      return;
    }
    const p = this.rs.pointerV ?? (this.rs.pointerV = { x: 0, y: 0 });
    p.x = vx;
    p.y = vy;
  }

  /** Nahtstelle fuer Paket C: zur Auswahl gehoerige echte Aufgabe (oder null). */
  get selectedChunkTaskId(): string | null {
    const st = this.st;
    if (!st.selectedChunkId) return null;
    const c = st.debris.chunks.find((cc) => cc.id === st.selectedChunkId);
    return c ? c.taskId : null;
  }

  /**
   * Gegenrichtung desselben Signals (Paket C): Panel-Hover beleuchtet das
   * Orbitalstueck eines Gedankens — exakt derselbe Zustandskanal wie beim
   * Canvas-Tap (selectedChunkId), kein zweiter Malpfad. // @req REQ-GJ-20
   */
  highlightChunkForTask(taskId: string | null): void {
    const st = this.st;
    const next =
      taskId === null
        ? null
        : ([...st.debris.chunks].reverse().find((c) => c.taskId === taskId && c.zone !== 'silent')?.id ?? null);
    if (next === st.selectedChunkId) return;
    st.selectedChunkId = next;
    st.redrawLatch = true;
    this.notify(true);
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

  addTask(label: string, weight?: TaskWeight): string | null {
    const st = this.st;
    const clean = label.trim().slice(0, 120);
    if (clean.length === 0) return null;
    st.taskSeq++;
    const task: JamTask = {
      id: `t${st.taskSeq}_${Math.floor(Math.random() * 1e8).toString(36)}`,
      label: clean,
      createdAt: st.nowMs,
    };
    // @req REQ-GJ-47 — Gewicht beim Anlegen gewählt (persistiert am Task).
    if (weight === 'big' || weight === 'small') task.weight = weight;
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
    // @req REQ-GJ-43 — Ghost-Schutz: aktive Werkstatt-Aufgabe nie auf Toten zeigen lassen.
    if (st.wk.activeTaskId === id) clearActiveTask(st.wk);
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
    if (!task || task.doneAt !== undefined) {
      return { ok: false, baseEarned: 0, milestoneBonus: 0, totalEarned: 0, reason: 'unbekannt oder bereits abgeschlossen' };
    }
    task.doneAt = st.nowMs;
    st.tasksDoneCount++;
    // @req REQ-GJ-43 — Ghost-Schutz bei Legacy-Abschluss derselben Aufgabe.
    if (st.wk.activeTaskId === id) clearActiveTask(st.wk);

    st.comboStep =
      st.lastCompletionMs !== 0 && st.nowMs - st.lastCompletionMs <= COMBO_WINDOW_MS
        ? Math.min(COMBO_MAX_STEP, st.comboStep + 1)
        : 0;
    st.lastCompletionMs = st.nowMs;

    // @req REQ-GJ-30 — Berechnung UNVERÄNDERT: Basis + Bonus am 5er-Rhythmus;
    // der Receipt trennt beide Anteile, gebucht wird der Gesamtbetrag.
    const baseEarned = SPARKS_PER_TASK;
    const milestoneBonus =
      st.tasksDoneCount % SPARK_MILESTONE_EVERY === 0 ? SPARK_MILESTONE_BONUS : 0;
    const earned = baseEarned + milestoneBonus;
    st.sparks += earned;
    this.earnParts(earned); // Repair R1/P3 — Abschluss-Ertrag settlet ganzzahlig
    // Auflage 1: echte Abschluesse teilen DIE eine Degressionsquelle mit den
    // Blitz-Auftraegen — ohne eigenen Ertragstopf, nur Kurvenposition.
    registerManualCompletion(st.bucket, st.nowMs, yieldHierarchy.windowMs);
    spawnChunkFromTask(st.debris, task.id, st.nowMs); // Gedankenborn, still gedeckelt
    this.rotateBlitzOffer();
    this.recordRealCompletionPatina(); // @req REQ-GJ-34 — echter Abschluss schreibt Patina
    this.igniteEveningChain(); // @req REQ-GJ-39 — Erst-Zündung gehört EINEM echten Abschluss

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
          totalEarned: earned,
          milestoneBonus,
          starLabel: task.label,
        }),
        st.nowMs,
      ),
    );

    // Overdrive: Refresh aufs Fenster (max 20 s ab jetzt). // @req NJ-OVERDRIVE
    st.overdriveUntilMs = Math.max(st.overdriveUntilMs, st.nowMs) + OVERDRIVE_MS;
    st.damperConsec = 0;

    this.setNotice(
      `Eingesammelt: ${task.label}${earned > 0 ? ` · +${earned} Bauteile` : ''}`,
    );

    if (st.onboardingBeat >= 2 && st.onboardingBeat <= 4) {
      st.onboardingBeat = 5;
      st.beatChangedAt = st.nowMs;
      st.pendingBeatSix = true;
    }

    this.markEcho();
    this.flushSave();
    this.notify(true);
    return { ok: true, totalEarned: earned, baseEarned, milestoneBonus }; // @req REQ-GJ-30
  }

  // ---------------------------------------------------- Iteration 5: Werkstatt -

  /** @req REQ-GJ-41 — Prüfbarer Gate-Zustand (Composition entscheidet darüber). */
  isLegacyStationEnabled(): boolean {
    return this.legacyOn;
  }

  /**
   * MANUELLE Wahl der EINEN aktiven Aufgabe (REQ-GJ-43): kein Auto-Nachschub,
   * keine Warteschlange — nur offene Aufgaben, valide Id, sonst still nein.
   * Optionales Gewicht (W1) prägt den Task; ohne Angabe bleibt ein vorhandenes
   * Gewicht bestehen. // @req REQ-GJ-43, REQ-GJ-47
   */
  setActiveTask(taskId: string, weight?: TaskWeight): boolean {
    const ok = chooseActiveTask(this.st.wk, taskId, this.st.tasks, weight);
    if (ok) {
      this.markDirty();
      this.notify(true);
    }
    return ok;
  }

  /** Fokus freigeben — reine Geste, null Folgekosten. @req REQ-GJ-43 */
  releaseActiveTask(): void {
    if (this.st.wk.activeTaskId === null) return;
    clearActiveTask(this.st.wk);
    this.markDirty();
    this.notify(true);
  }

  // -------------------------------- Iteration 6: Ausbau / Drohne / Kiste ------

  /** Aktives Ausbauprojekt an der Werkbank frei umwählen. @req REQ-GJ-48 */
  setAusbauActiveProject(projectId: string): boolean {
    const ok = setActiveProject(this.st.ausbau, projectId);
    if (ok) {
      this.markDirty();
      this.notify(true);
    }
    return ok;
  }

  /**
   * EIN Bauteil ins aktive Projekt setzen: Wallet-Prüfung hier, Struktur-
   * verbuchung im System; bei Total wird `fertig` gelatcht (Raumobjekt wechselt
   * seitenständig). // @req REQ-GJ-48
   */
  placeUpgradePart(projectId: string): BuyReceipt {
    const st = this.st;
    if (!isValidProject(projectId)) return { ok: false, reason: 'unbekanntes Projekt' };
    if (st.parts < 1) return { ok: false, reason: 'zu wenig Bauteile' };
    const res = applyPart(st.ausbau, projectId);
    if (!res.ok) return { ok: false, reason: res.reason };
    st.parts -= 1;
    this.markDirty();
    this.flushSave();
    this.notify(true);
    return { ok: true, cost: 1 };
  }

  /**
   * Drohnenstart (W3): Guard-Kette als typisierte Ablehnung, Erfolg zieht
   * EXAKT 1 Ladung und setzt away(Start, ETA, Ziel). // @req REQ-GJ-49
   */
  launchDroneRun(targetId: string): ActionReceipt {
    const st = this.st;
    const res = startDroneRun(st.ausbau, targetId, st.nowMs);
    if (!res.ok) return { ok: false, reason: res.reason };
    this.pushEvent({
      kind: 'droneRunLaunched',
      targetId,
      launchedAtMs: st.nowMs,
      etaMs: res.etaMs,
      atMs: st.nowMs,
    });
    this.markDirty();
    this.flushSave();
    this.notify(true);
    return { ok: true };
  }

  /**
   * Fundkiste öffnen (W4): deterministischer Wurf aus Save-Seed + Ziehungs-
   * Journal; Relikt NUR aus dem Restpool, Bonusteile direkt ins aktive
   * Projekt (Überhang gutschriftet das Konto — nichts verfällt). // @req REQ-GJ-50
   */
  openLandedCrate(): ActionReceipt & { result?: CrateResult } {
    const st = this.st;
    if (!st.ausbau.cratePending) return { ok: false, reason: 'keine Kiste auf der Plattform' };
    const result = rollCrate({
      seedBase: crateSeedBase(st.rngSeed),
      nonce: st.ausbau.crateSeq++,
      relicPool: relicRestPool(st.ausbau.relics),
    });
    if (result.kind === 'relic') {
      if (!st.ausbau.relics.includes(result.relicId)) st.ausbau.relics.push(result.relicId);
    } else {
      const del = deliverBonusParts(st.ausbau, result.amount);
      if (del.overflow > 0) {
        this.earnParts(del.overflow); // Repair R1/P3 — Kisten-Ueberschuss settlet ganzzahlig
      }
    }
    st.ausbau.cratePending = false;
    concludeCrateDelivery(st.ausbau);
    st.crateFxSeq++; // Repair R1/V-1 — Szene-Signal (Zaehler-im-Snapshot)
    this.pushEvent({ kind: 'crateOpened', result, atMs: st.nowMs });
    this.markDirty();
    this.flushSave();
    this.notify(true);
    return { ok: true, result };
  }

  /**
   * Autoritative Plattform-Entscheidung (Repair R1/P4): Verbuchung + Pending-
   * Clear + Routing in EINEM Commit — die UI zweigt nie mehr anhand eines
   * moeglicherweise veralteten Snapshot-Flags. Kiste da => oeffnen; sonst =>
   * gefahrlose Weiterleitung zum Chooser (keine Nebenwirkung). // @req REQ-GJ-50
   */
  openPlatformInteraction():
    | { kind: 'crate'; result: CrateResult }
    | { kind: 'chooser'; reason: string | null } {
    const receipt = this.openLandedCrate();
    if (receipt.ok && receipt.result) return { kind: 'crate', result: receipt.result };
    return { kind: 'chooser', reason: receipt.reason ?? null };
  }

  /** Werkstück von Hand einsammeln — nie blockierend, reine Geste. @req REQ-GJ-51 */
  takeLoosePieceManually(): boolean {
    const st = this.st;
    if (!takeLoosePiece(st.ausbau)) return false;
    this.pushEvent({ kind: 'loosePieceTaken', auto: false, atMs: st.nowMs });
    this.markDirty();
    this.notify(true);
    return true;
  }

  /**
   * ZENTRALES Audio-Gate (W7): der EINE speicherbare Mute-Schalter —
   * Persistenz in ausbau.audioMuted, Spiegel in settings.muted (Compat). // @req REQ-GJ-53
   */
  setAudioMuted(muted: boolean): void {
    const st = this.st;
    if (st.muted === muted && st.ausbau.audioMuted === muted) return;
    st.muted = muted;
    st.ausbau.audioMuted = muted;
    this.applyAudioConfig();
    this.markDirty();
    this.notify(true);
  }

  /**
   * Werkstatt-Klangfacade (UI-T2): die VIER neuen Cues laufen ueber DEN EINEN
   * zentralen Gain-Knoten (Import-Audit: null zweite Audiobeschaffung) und
   * erben Mute- und Sense-Profil zentral. Context-Unlock hier, da jeder
   * Aufrufer ohnehin in einer echten Nutzer-Geste steht. // @req REQ-GJ-53
   */
  playWorkshopCue(cue: 'werkstueck' | 'drohnenStart' | 'kiste' | 'ausbauAbschluss'): void {
    const map = {
      werkstueck: 'werk.collect',
      drohnenStart: 'drone.lift',
      kiste: 'crate.bell',
      ausbauAbschluss: 'forge.triad',
    } as const;
    this.audio.unlock();
    this.audio.cue(map[cue]);
  }

  /** Registriert einen SYNCHRONEN Completion-Zuhörer; Rückgabe hebt ihn auf. @req REQ-GJ-45 */
  onWerkstattCompletion(
    cb: (pay: { taskId: string; ordinal: number; breakthrough: boolean; atMs: number }) => void,
  ): () => void {
    this.wkSubs.add(cb);
    return () => {
      this.wkSubs.delete(cb);
    };
  }

  /**
   * Effektive Aufgabenhürde in ms (Nominalhürde × Leichter-Tag-Faktor) — die
   * EINE Stelle, an der Schwierigkeit in die Abschlussdarstellung eingeht. // @req REQ-GJ-44
   */
  werkstattHurdleMs(): number {
    return effectiveHurdleMs(this.st.wk.easyDay, this.todayIsoFn());
  }

  /**
   * „Leichter Tag" (Werkstatt-Deutung, REQ-GJ-44): kalendertagsweite Preference
   * {enabled, isoDatum}; wirksam nur am notierten Tag; JEDERZEIT frei umlegbar,
   * ohne Reset-Meldung, ohne jegliche Berührung von Zähler oder Vermögen.
   */
  setWerkstattEasyDay(enabled: boolean): void {
    const st = this.st;
    const isoDatum = this.todayIsoFn();
    const prev = st.wk.easyDay;
    if (prev && prev.enabled === enabled && prev.isoDatum === isoDatum) return;
    st.wk.easyDay = { enabled, isoDatum };
    this.pushEvent({
      kind: 'werkstattEasyDayToggled',
      enabled,
      effectiveToday: enabled,
      isoDatum,
      atMs: st.nowMs,
    }); // keine setNotice — still, null Reset-Meldung
    this.markDirty();
    this.notify(true);
  }

  /**
   * WERKSTATT-ABSCHLUSS (W3/W5/W6): verbucht die aktive Aufgabe, erhöht den
   * Baselines-Zähler, feuert den Durchbruch GENAU EINMAL und stellt das warme
   * Feedback SYNCHRON bereit — Ereignis + Callback entstehen im SELBEN
   * Aufrufstack (kein Debounce, kein async gate), womit die UI ihr Feedback
   * sicher unter warmFeedback.maxMs anzeigen kann. Danach bleibt der Fokus
   * LEER: die nächste Aufgabe kommt ausschließlich durch manuelle Wahl.
   * Alt-Kopplungen (Schrottborn, Blitz-Rotation, Patina, Erst-Zündung) laufen
   * nur bei offenem Legacy-Gate — ausgeschaltet heißt: null Alt-Nebenwirkung. // @req REQ-GJ-41..46
   */
  completeActiveTask(): CompleteReceipt {
    const st = this.st;
    const id = st.wk.activeTaskId;
    if (id === null) {
      return { ok: false, baseEarned: 0, milestoneBonus: 0, totalEarned: 0, reason: 'keine aktive Aufgabe' };
    }
    const task = st.tasks.find((t) => t.id === id);
    if (!task || task.doneAt !== undefined) {
      clearActiveTask(st.wk); // tote Refernz still abbauen, kein Vorwurf
      return { ok: false, baseEarned: 0, milestoneBonus: 0, totalEarned: 0, reason: 'aktive Aufgabe unauffindbar' };
    }
    task.doneAt = st.nowMs;
    st.tasksDoneCount++; // globaler Wahrheitszaehler bleibt unberuehrt korrekt

    const baseEarned = SPARKS_PER_TASK;
    const milestoneBonus =
      st.tasksDoneCount % SPARK_MILESTONE_EVERY === 0 ? SPARK_MILESTONE_BONUS : 0;
    const earned = baseEarned + milestoneBonus;
    st.sparks += earned; // Funken-Konto bleibt unberuehrt era-stabil

    // @req REQ-GJ-47 — Gewicht kommt vom Task (W1, beim Anlegen gewählt);
    // der Leichte-Tag-Faktor wirkt flächendeckend auf den Tagesertrag.
    const weight: TaskWeight = task.weight === 'big' ? 'big' : 'small';
    const dayFactor = easyDayEffective(st.wk.easyDay, this.todayIsoFn())
      ? lightDay.hurdleFactor
      : 1;
    const res = registerWerkstattCompletion(st.wk, id, st.nowMs, { weight, dayFactor }); // @req REQ-GJ-46/47
    // Yield ERSETZT im Werkstattpfad die alte 1:1-Bauteile-Spiegelung: klein
    // netto 1, gross netto 2, Leichttag faktorbeaufschlagt mit Mindest-1.
    this.earnParts(res.yield.parts); // Repair R1/P3 — Werkstatt-Yield settlet ganzzahlig (Mind. 1 bleibt)
    st.ausbau.droneCargoCharges = clampCargo(st.ausbau.droneCargoCharges + res.yield.charges);
    // @req REQ-GJ-51 — Werkstück liegt NACH jedem echten Abschluss synchron da.
    spawnLoosePiece(st.ausbau, st.nowMs);

    // Bestehendes Task-Modell weiternutzen: Stern + Zeremonie < 1 s (warmes
    // Licht-Ereignis; calm bleibt darin statisch und still). // @req REQ-GJ-45
    const slot = slotForIndex(st.stars.length);
    const pt = pointForSlot(slot, st.rotDeg, this.spread());
    st.stars.push({
      id: `s${++st.starSeq}`,
      taskId: task.id,
      label: task.label,
      azDeg: slot.azDeg,
      alt01: slot.alt01,
      litAt: st.nowMs,
      hueShift: hueShiftFor(task.groupId, st.stars.length),
      rx: pt.x,
      ry: pt.y,
    });
    st.queues.q.push(0);
    st.ceremonies.push(
      toCeremony(
        buildTaskCeremony({
          startMs: st.nowMs,
          sense: st.sense,
          starX: pt.x,
          starY: pt.y,
          starIndex: st.stars.length - 1,
          comboStep: 0,
          totalEarned: earned,
          milestoneBonus,
          starLabel: task.label,
        }),
        st.nowMs,
      ),
    );

    if (this.legacyOn) {
      // @req REQ-GJ-41 — geparkte Alt-Kopplungen nur bei offenem Gate.
      registerManualCompletion(st.bucket, st.nowMs, yieldHierarchy.windowMs);
      spawnChunkFromTask(st.debris, task.id, st.nowMs);
      this.rotateBlitzOffer();
      this.recordRealCompletionPatina();
      this.igniteEveningChain();
    }

    clearActiveTask(st.wk); // KEIN Auto-Nachschub — naechste Aufgabe nur manuell // @req REQ-GJ-43

    this.pushEvent({ kind: 'werkstattTaskCompleted', taskId: id, ordinal: res.ordinal, atMs: st.nowMs });
    if (res.breakthrough) {
      this.pushEvent({ kind: 'werkstattBreakthrough', ordinal: res.ordinal, atMs: st.nowMs });
    }

    // SYNCHRONE Zustellung IM SELBEN TICK — vor der Rueckgabe, ohne Timer. // @req REQ-GJ-45
    for (const cb of this.wkSubs) {
      cb({ taskId: id, ordinal: res.ordinal, breakthrough: res.breakthrough, atMs: st.nowMs });
    }

    this.markEcho();
    this.markDirty();
    this.flushSave();
    this.notify(true);
    return { ok: true, totalEarned: earned, baseEarned, milestoneBonus };
  }

  // ----------------------------------------------------------- Upgrades ------

  buy(kind: UpgradeKind): BuyReceipt {
    const st = this.st;
    const quote = upgradeQuote(kind, st.upgrades[kind]);
    if (quote.exhausted) return { ok: false, reason: quote.reason ?? 'erschoepft' };
    if (st.photons < quote.cost) {
      return { ok: false, reason: 'Dafür reicht der Vorrat noch nicht.' };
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
    if (st.sparks < cost) return { ok: false, reason: 'Dafür reicht der Vorrat noch nicht.' };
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
    this.setNotice(`Stufe ${st.ignitionStage}: ${name}`);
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
    registerInteraction(this.st.guard, this.st.nowMs); // Episode endet, Waechter ruht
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

  /**
   * Legacy-Eingangsadapter (Repair R1/P1): routet auf DAS EINE zentrale
   * Audio-Gate, damit Spiegel (st.muted) und kanonische Sektion
   * (ausbau.audioMuted) nie auseinanderlaufen — zuvor verlor der Reload die
   * Einstellung, weil nur der Spiegel gesetzt wurde. // @req REQ-GJ-53
   */
  setMuted(muted: boolean): void {
    this.setAudioMuted(muted);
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

  // ------------------------------------------------ Iteration 2: Meta-Loops --

  private pushEvent(ev: JamSimEvent): void {
    this.st.eventLog.push(ev);
    if (this.st.eventLog.length > 256) this.st.eventLog.shift();
  }

  /** Ereignis-Journal abholen (rein semantisch; danach leer). */
  drainEvents(): JamSimEvent[] {
    const out = this.st.eventLog.slice();
    this.st.eventLog.length = 0;
    return out;
  }

  /** Journalisierte Ziehung: Wert + Zaehler + PruFRING fuer Tests. */
  private nextSeeded(): number {
    const st = this.st;
    const v = st.rngGen();
    st.rngDraws++;
    st.rngRecent.push(v);
    if (st.rngRecent.length > 64) st.rngRecent.shift();
    return v;
  }

  get rngRecentDraws(): number[] {
    return this.st.rngRecent.slice();
  }

  // --------------------------------------- Iteration 4: Weltgedächtnis -------

  /**
   * Ein Weltgedächtnis-Tick: Wear-Zuwachs gedockter Module, Bodenfinde-Wurf
   * während echten Schlenderns, Sättigungsverhallen, Tagesrolle des Zünd-
   * fensters, Meteoransage und die LICHT-STUFE als reine Ableitung (kein
   * eigener Takt, kein Puls, keine Dauerbewegung). // @req REQ-GJ-34..40
   */
  private updateWorldMemory(dtMs: number): void {
    const st = this.st;
    const wm = st.world;

    // Wear: Tick-Zähler je gedocktem Modul (Typ-Aggregat). // @req REQ-GJ-35
    for (const rec of st.stations.installed) {
      if (rec.state !== 'docked') continue;
      this.wearScratch.set(rec.moduleId, (this.wearScratch.get(rec.moduleId) ?? 0) + 1);
    }
    for (const [moduleId, add] of this.wearScratch) {
      const prev = wearLevelOf(wm, moduleId);
      noteModuleTicks(wm, moduleId, add);
      const next = wearLevelOf(wm, moduleId);
      if (next > prev) {
        this.pushEvent({ kind: 'wearLevelUp', moduleId, level: next, atMs: st.nowMs });
      }
    }
    this.wearScratch.clear();

    // Bodenfinde: nur während echter Schlenderphasen. // @req REQ-GJ-36
    const walkers = st.crew.members.filter((m) => m.phase === 'outbound');
    if (walkers.length > 0) {
      const finds = accumulateWander(wm, {
        walkerIds: walkers.map((m) => m.id),
        dtMs,
        seed: st.rngSeed,
        nowMs: st.nowMs,
      });
      for (const find of finds) {
        wm.groundFinds.push(find);
        this.pushEvent({
          kind: 'groundFindSpawned',
          findId: find.id,
          foundById: find.foundById,
          atMs: st.nowMs,
        });
      }
    }

    // Sättigung verhallt langsam in Grundruhe. // @req REQ-GJ-38
    relaxSaturation(wm, dtMs);

    // Tagesrolle: Zündfenster still zurücksetzen. // @req REQ-GJ-39
    resetChainForNewDay(wm, st.nowMs);

    // Meteorabend: Gabe-Ansage GENAU EINMAL je Tag-Dämmerung. // @req REQ-GJ-40
    if (skyPhase(st.nowMs) === 'daemmerung') {
      const key = dateKeyOf(st.nowMs);
      if (meteorEveningDue(key) && wm.meteorAnnouncedDateKey !== key) {
        wm.meteorAnnouncedDateKey = key;
        this.pushEvent({ kind: 'meteorEveningBegan', dateKey: key, atMs: st.nowMs });
      }
    }

    // Licht-Stufe: Ableitung aus bestehenden Zuständen. // @req REQ-GJ-37
    const base = deriveLightStage({
      couponForgeable: st.parts >= tierCost('schlicht'),
      blitzOpen: st.currentOrder !== null && isBlitzOrderOpen(st.currentOrder, st.nowMs),
      homecomingImminent: homecomingImminent(
        st.expeditions.active?.plannedReturnMs ?? null,
        st.nowMs,
      ),
    });
    const stage = effectiveLightStage(base, wm.saturation);
    if (stage !== wm.lightStageCache) {
      const prior = wm.lightStageCache;
      wm.lightStageCache = stage;
      this.pushEvent({ kind: 'lightStageChanged', stage, prior, atMs: st.nowMs });
    }
  }

  /**
   * Erst-Zündung (REQ-GJ-39): höchstens EINE Voll-Choreo je Kalendertag,
   * scharf erst ab Dämmerung; der Tageswechsel resettet still. Jede weitere
   * Arbeit zahlt unverändert vollen Lohn — ohne zweite Kette, ohne Makel.
   */
  igniteEveningChain(nowMs: number = this.st.nowMs): boolean {
    const key = tryIgniteChain(this.st.world, nowMs);
    if (key === null) return false;
    this.pushEvent({ kind: 'chainIgnited', dateKey: key, atMs: this.st.nowMs });
    addAmbientWeight(this.st.world); // Erst-Zündung nährt die Sättigung
    return true;
  }

  /** Patina-Zuwachs aus einem echten Abschluss (nur Zuwachs). // @req REQ-GJ-34 */
  private recordRealCompletionPatina(): void {
    const grown = addPatina(this.st.world, 1);
    if (grown) {
      this.pushEvent({
        kind: 'patinaRose',
        amount: 1,
        total: grown.total,
        level: grown.level,
        atMs: this.st.nowMs,
      });
    }
  }

  /** Bodenfund aufheben (UI-Geste): gratis, kein Anspruch, kein Bedarf. // @req REQ-GJ-36 */
  pickGroundFindById(findId: string): ActionReceipt {
    const picked = pickGroundFind(this.st.world, findId);
    if (!picked) return { ok: false, reason: 'unbekannter Fund' };
    this.pushEvent({ kind: 'groundFindPicked', findId: picked.id, atMs: this.st.nowMs });
    addAmbientWeight(this.st.world); // Pickup = Inszenierungs-Nutzung
    this.markEcho();
    this.markDirty();
    this.notify(true);
    return { ok: true };
  }

  /** Dreht das Blitz-Angebot weiter (deterministische Folge, still gedeckelt). */
  private rotateBlitzOffer(): void {
    const st = this.st;
    if (st.currentOrder) dropAdjustment(st.lightDay, 'blitzWindow', st.currentOrder.id);
    st.offerSeq++;
    const windowSec = 45 + ((st.offerSeq * 17) % 76);
    const label = BLITZ_IDEAS[(st.offerSeq - 1) % BLITZ_IDEAS.length] ?? 'Kurz dingfest machen';
    st.currentOrder = makeBlitzOrder({
      id: `bo-${st.offerSeq}`,
      label,
      nowMs: st.nowMs,
      windowSec,
    });
  }

  completeCurrentBlitz(): CompleteReceipt {
    const st = this.st;
    const order = st.currentOrder;
    if (!order) {
      return { ok: false, baseEarned: 0, milestoneBonus: 0, totalEarned: 0, reason: 'kein Angebot' };
    }
    const ev = completeBlitzOrder({
      order,
      bucket: st.bucket,
      nowMs: st.nowMs,
      decayWindowMs: yieldHierarchy.windowMs,
    });
    if (!ev) {
      this.rotateBlitzOffer(); // Verstreichen bleibt folgenlos (NREF) — nur frisches Angebot
      return { ok: false, baseEarned: 0, milestoneBonus: 0, totalEarned: 0, reason: 'Fenster verstrichen — ohne Makel' };
    }
    this.earnParts(ev.amount); // Repair R1/P3 — Blitz-Ertrag settlet ganzzahlig
    this.pushEvent(ev);
    this.rotateBlitzOffer();
    this.recordRealCompletionPatina(); // @req REQ-GJ-34 — echter Abschluss schreibt Patina
    this.igniteEveningChain(); // @req REQ-GJ-39 — Erst-Zündung gehört EINEM echten Abschluss
    this.markEcho();
    this.markDirty();
    this.notify(true);
    // @req REQ-GJ-30 — Blitz rechnet in derselben FORM ab: Bonus strukturbedingt 0.
    return { ok: true, baseEarned: ev.amount, milestoneBonus: 0, totalEarned: ev.amount };
  }

  collectDebrisChunk(chunkId: string): ActionReceipt {
    const st = this.st;
    const held = st.debris.chunks.find((c) => c.id === chunkId);
    if (!held) return { ok: false, reason: 'unbekannter Brocken' };
    // Orbitgeometrie VORM Entfernen einfrieren (Traegersequenz-Anker).
    const angleFrozen = effectiveChunkAngle(held.pos.angleDeg, held.pos.spinDir, st.rotDeg);
    const radiusFrozen = held.pos.radius01;
    const ev = collectChunk(st.debris, chunkId, st.nowMs);
    if (!ev) return { ok: false, reason: 'unbekannter Brocken' };
    this.earnParts(ev.amount); // Repair R1/P3 — Brockenausbeute settlet ganzzahlig
    st.collectSeq++;
    st.collectSig = {
      seq: st.collectSeq,
      atMs: st.nowMs,
      chunkId: ev.chunkId,
      taskId: ev.taskId,
      amount: ev.amount,
      angleDeg: angleFrozen,
      radius01: radiusFrozen,
    };
    st.redrawLatch = true;
    this.audio.cue('beam.swoosh');
    this.audio.cue('depot.plop', Math.min(4, ev.amount));
    this.pushEvent(ev);
    this.recordRealCompletionPatina(); // @req REQ-GJ-34 — echte Einsammlung schreibt Patina
    this.igniteEveningChain(); // @req REQ-GJ-39 — Erst-Zündung gehört EINEM echten Abschluss
    this.markEcho();
    this.markDirty();
    this.notify(true);
    return { ok: true, amount: ev.amount };
  }

  defineGoal(title: string, totalParts: number): boolean {
    const ok = defineMainGoal(this.st.quest, title, totalParts, this.st.nowMs);
    if (ok) {
      this.markEcho();
      this.markDirty();
      this.notify(true);
    }
    return ok;
  }

  nameStep(title: string, targetParts: number): boolean {
    const ev = nameQuestStep(this.st.quest, title, targetParts, this.st.nowMs);
    if (!ev) return false;
    this.pushEvent(ev);
    this.markEcho();
    this.markDirty();
    this.notify(true);
    return true;
  }

  remapStep(stepId: string, title: string, targetParts: number): boolean {
    const ev = remapQuestStep(this.st.quest, stepId, title, targetParts, this.st.nowMs);
    if (!ev) return false;
    this.pushEvent(ev);
    this.markEcho();
    this.markDirty();
    this.notify(true);
    return true;
  }

  dropStep(stepId: string): boolean {
    const ok = dropQuestStep(this.st.quest, stepId);
    if (ok) {
      this.markDirty();
      this.notify(true);
    }
    return ok;
  }

  contributeToStep(stepId: string, amount: number): ActionReceipt {
    const st = this.st;
    const parts = Math.floor(amount);
    if (!(parts >= 1)) return { ok: false, reason: 'Betrag unter dem Minimum' };
    if (st.quest.completedAtMs !== null || st.quest.goalTitle === null) {
      return { ok: false, reason: 'keine offene Baustelle' };
    }
    const step = st.quest.steps.find((s) => s.id === stepId);
    if (!step) return { ok: false, reason: 'unbekannter Schritt' };
    if (st.parts < parts) {
      return { ok: false, reason: `Es fehlen ${Math.ceil(parts - st.parts)} Bauteile.` };
    }
    st.parts -= parts;
    const outcome = recordQuestContribution(st.quest, stepId, parts, st.nowMs);
    if (outcome.stepDone) this.pushEvent(outcome.stepDone);
    if (outcome.completed) {
      this.pushEvent(outcome.completed);
      const gift = forgeCoupon(st.forgeBook, { tier: 'golden', nowMs: st.nowMs, grantedFree: true });
      this.pushEvent({
        kind: 'couponForged',
        couponId: gift.id,
        tier: gift.tier,
        title: gift.title,
        costPaid: 0,
        grantedFree: true,
        atMs: st.nowMs,
      });
      const arrival = admitCrewMember(st.crew, st.nowMs, { exceedRosterCap: true });
      if (arrival) this.pushEvent(arrival);
    }
    this.markEcho();
    this.markDirty();
    this.notify(true);
    return { ok: true, amount: parts };
  }

  purchaseModule(moduleId: ModuleId): ActionReceipt {
    const st = this.st;
    if (!isKnownModuleId(moduleId)) return { ok: false, reason: 'unbekanntes Modul' };
    const base = modulePrice(moduleId, st.stations.dockedCounts.get(moduleId) ?? 0);
    const cost = scaledCost(st.lightDay, 'moduleBuild', base);
    if (st.parts < cost) {
      return { ok: false, reason: `Es fehlen ${Math.ceil(cost - st.parts)} Bauteile.` };
    }
    st.parts -= cost;
    const ev = startModulePurchase(st.stations, moduleId, st.nowMs);
    if (!ev) {
      st.parts += cost;
      return { ok: false, reason: 'Kauf abgewiesen' };
    }
    const record = st.stations.installed.find((m) => m.id === ev.recordId);
    if (record) {
      const scaled = scaledTicks(st.lightDay, 'moduleBuild', ev.buildPhaseTicks);
      if (scaled !== ev.buildPhaseTicks) {
        captureAdjustment(st.lightDay, {
          kind: 'moduleTicks',
          refId: record.id,
          originalValue: ev.buildPhaseTicks,
        });
        record.buildRemainingTicks = scaled;
      }
    }
    this.pushEvent({ ...ev, paidPrice: cost });
    this.audio.cue('purchase.unfold');
    this.markEcho();
    this.markDirty();
    this.notify(true);
    return { ok: true, cost };
  }

  launchExpedition(): ActionReceipt {
    const st = this.st;
    if (st.expeditions.active) return { ok: false, reason: 'bereits unterwegs' };
    const cost = scaledCost(st.lightDay, 'expeditionLaunch', expedition.launchCostParts);
    if (st.parts < cost) {
      return { ok: false, reason: `Es fehlen ${Math.ceil(cost - st.parts)} Bauteile.` };
    }
    st.parts -= cost;
    const flight = beginExpedition(st.expeditions, {
      nowMs: st.nowMs,
      rng: () => this.nextSeeded(),
      durationScale: factorFor(st.lightDay, 'expeditionLaunch'),
      launchCostPaid: cost,
    });
    if (!flight) {
      st.parts += cost;
      return { ok: false, reason: 'Start abgewiesen' };
    }
    this.pushEvent({
      kind: 'expeditionLaunched',
      flightId: flight.id,
      baseDurationMs: flight.baseDurationMs,
      plannedReturnMs: flight.plannedReturnMs,
      chanceAtLaunch: flight.chanceAtLaunch,
      outcomeLocked: flight.outcome,
      launchCostPaid: cost,
      atMs: st.nowMs,
    });
    this.markEcho();
    this.markDirty();
    this.notify(true);
    // Kritischer Augenblick: der Start ist sofort auf Platte, bevor irgendein
    // spaeterer Leser (Autosave-Fenster, QA-Ernte, Tab-Verlust) einen Vor-
    // Start-Stand sehen kann. // @req REQ-GJ-25
    this.flushSave();
    return { ok: true, cost };
  }

  claimExpeditionReward(galleryId: string): ActionReceipt {
    const st = this.st;
    const res = claimReward(st.expeditions, galleryId, st.nowMs);
    if (!res) return { ok: false, reason: 'unbekannt oder bereits abgeholt' };
    this.earnParts(res.rewardParts); // Repair R1/P3 — Galerie-Gutschreibung settlet ganzzahlig
    this.pushEvent({
      kind: 'expeditionRewardClaimed',
      galleryId: res.galleryId,
      rewardParts: res.rewardParts,
      waitedMs: res.waitedMs,
      atMs: st.nowMs,
    });
    this.markEcho();
    this.markDirty();
    this.notify(true);
    return { ok: true, amount: res.rewardParts };
  }

  forgeNewCoupon(tier: CouponTier, title?: string): ActionReceipt {
    const st = this.st;
    const cost = tierCost(tier);
    if (st.parts < cost) {
      return { ok: false, reason: `Es fehlen ${Math.ceil(cost - st.parts)} Bauteile.` };
    }
    st.parts -= cost;
    const coupon = forgeCoupon(st.forgeBook, { tier, title, nowMs: st.nowMs, grantedFree: false });
    this.pushEvent({
      kind: 'couponForged',
      couponId: coupon.id,
      tier: coupon.tier,
      title: coupon.title,
      costPaid: cost,
      grantedFree: false,
      atMs: st.nowMs,
    });
    this.markEcho();
    this.markDirty();
    this.notify(true);
    return { ok: true, cost };
  }

  redeemCouponById(couponId: string): ActionReceipt {
    const st = this.st;
    const coupon = redeemCoupon(st.forgeBook, couponId, st.nowMs);
    if (!coupon) return { ok: false, reason: 'unbekannt oder bereits eingelöst' };
    this.pushEvent({
      kind: 'couponRedeemed',
      couponId: coupon.id,
      tier: coupon.tier,
      heldMs: Math.max(0, st.nowMs - coupon.forgedAtMs),
      atMs: st.nowMs,
    });
    this.markEcho();
    this.markDirty();
    this.notify(true);
    return { ok: true };
  }

  /**
   * Leichter Tag: Aktivierung halbiert SOFORT nur Whitelist-Posten (und erfasst
   * ihre Originale), Deaktivierung schreibt still exakt zurueck. Verdientes
   * beruehrt der Pfad nirgendwo.
   */
  setLightDay(active: boolean): void {
    const st = this.st;
    if (st.lightDay.active === active) return;
    const scopes = new Set<LightDayScope>();
    if (active) {
      st.lightDay.active = true;
      for (const rec of st.stations.installed) {
        if (rec.state !== 'building') continue;
        const orig = rec.buildRemainingTicks;
        const next = scaledTicks(st.lightDay, 'moduleBuild', orig);
        if (next !== orig) {
          captureAdjustment(st.lightDay, {
            kind: 'moduleTicks',
            refId: rec.id,
            originalValue: orig,
          });
          rec.buildRemainingTicks = next;
          scopes.add('moduleBuild');
        }
      }
      const flight = st.expeditions.active;
      if (flight) {
        const orig = Math.max(1, flight.plannedReturnMs - st.nowMs);
        const next = scaledDurationMs(st.lightDay, 'expeditionLaunch', orig);
        if (next !== orig) {
          captureAdjustment(st.lightDay, {
            kind: 'flightReturn',
            refId: flight.id,
            originalValue: orig,
          });
          flight.plannedReturnMs = st.nowMs + next;
          scopes.add('expeditionLaunch');
        }
      }
      const order = st.currentOrder;
      if (order && isBlitzOrderOpen(order, st.nowMs)) {
        const origSec = Math.max(1, Math.ceil((order.expiresAtMs - st.nowMs) / 1000));
        const nextSec = Math.max(1, Math.round(origSec * lightDay.halfFactor));
        if (nextSec !== origSec) {
          captureAdjustment(st.lightDay, {
            kind: 'blitzWindow',
            refId: order.id,
            originalValue: origSec,
          });
          order.expiresAtMs = st.nowMs + nextSec * 1000;
          scopes.add('blitzCommit');
        }
      }
    } else {
      st.lightDay.active = false;
      for (const adj of takeAdjustmentsForRestore(st.lightDay)) {
        if (adj.kind === 'moduleTicks') {
          const rec = st.stations.installed.find(
            (m) => m.id === adj.refId && m.state === 'building',
          );
          if (rec) {
            rec.buildRemainingTicks = adj.originalValue;
            scopes.add('moduleBuild');
          }
        } else if (adj.kind === 'flightReturn') {
          if (st.expeditions.active?.id === adj.refId) {
            st.expeditions.active.plannedReturnMs = st.nowMs + adj.originalValue;
            scopes.add('expeditionLaunch');
          }
        } else if (st.currentOrder?.id === adj.refId && isBlitzOrderOpen(st.currentOrder, st.nowMs)) {
          st.currentOrder.expiresAtMs = st.nowMs + adj.originalValue * 1000;
          scopes.add('blitzCommit');
        }
      }
    }
    this.pushEvent({ kind: 'lightDayToggled', active, adjustedScopes: [...scopes], atMs: st.nowMs });
    this.markDirty();
    this.notify(true);
  }

  /**
   * Weist einem Crew-Mitglied seinen Arbeitsplatz-Anker zu (REQ-GJ-31):
   * Registry-validiert, mitgliedgebunden, IDEMPOTENT — erneutes Setzen desselben
   * Ankers ist ein stiller Erfolg ohne Seiteneffekt. Kein Sanktionspfad.
   */
  assignWorkAnchor(memberId: number, anchorId: WorkAnchorId): boolean {
    const st = this.st;
    if (!isKnownWorkAnchor(anchorId)) return false;
    const member = st.crew.members.find((m) => m.id === memberId);
    if (!member) return false;
    if (member.workAnchorId === anchorId) return true;
    member.workAnchorId = anchorId;
    this.markDirty();
    this.notify(true);
    return true;
  }

  // ------------------------------------------------------------ Persistenz ---

  private buildSave(): JamSaveV2 {
    const st = this.st;
    return {
      v: SAVE_VERSION_ITER6,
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
      parts: st.parts,
      lifetimeParts: st.lifetimeParts,
      founding: {
        plaques: st.foundingPlaques.map((p) => ({ ...p, labels: [...p.labels] })),
      },
      iter2: {
        debris: {
          seq: st.debris.seq,
          chunks: st.debris.chunks.map((c) => ({ ...c, pos: { ...c.pos } })),
          stats: { ...st.debris.stats },
        },
        quest: {
          goalTitle: st.quest.goalTitle,
          totalParts: st.quest.totalParts,
          steps: st.quest.steps.map((s) => ({ ...s })),
          contributedTotal: st.quest.contributedTotal,
          completedAtMs: st.quest.completedAtMs,
          seq: st.quest.seq,
        },
        stations: {
          seq: st.stations.seq,
          installed: st.stations.installed.map((m) => ({ ...m })),
          dockedCounts: Array.from(st.stations.dockedCounts.entries()),
        },
        crew: { seq: st.crew.seq, members: st.crew.members.map((m) => ({ ...m })) },
        expeditions: {
          seq: st.expeditions.seq,
          active: st.expeditions.active ? { ...st.expeditions.active } : null,
          gallery: st.expeditions.gallery.map((e) => ({ ...e })),
        },
        forge: { seq: st.forgeBook.seq, coupons: st.forgeBook.coupons.map((c) => ({ ...c })) },
        lightDay: {
          active: st.lightDay.active,
          ledger: st.lightDay.ledger.map((a) => ({ ...a })),
        },
        rng: { seed: st.rngSeed, draws: st.rngDraws },
      },
      world: {
        patina: st.world.patina,
        groundFinds: st.world.groundFinds.map((f) => ({ ...f })),
        wear: this.serializeWear(),
        saturation: st.world.saturation,
        chainFiredDateKey: st.world.chainFiredDateKey,
        meteorAnnouncedDateKey: st.world.meteorAnnouncedDateKey,
        findSeq: st.world.findSeq,
      },
      // @req REQ-GJ-41..46 — additive Werkstatt-Sektion (seit Iteration 5).
      werkstatt: {
        activeTaskId: st.wk.activeTaskId,
        tasksCompletedSinceBaseline: st.wk.tasksCompletedSinceBaseline,
        breakthroughAchieved: st.wk.breakthroughAchieved,
        easyDay: st.wk.easyDay ? { ...st.wk.easyDay } : null,
      },
      // @req REQ-GJ-47..54 — Ausbau-Sektion (deterministische Feldreihenfolge,
      // byte-stabiler Roundtrip; Laufzeitreste wie yieldCarry bleiben draussen).
      ausbau: {
        upgrades: {
          generator: { ...st.ausbau.upgrades.generator },
          cozyCorner: { ...st.ausbau.upgrades.cozyCorner },
          radioBench: { ...st.ausbau.upgrades.radioBench },
          starProjector: { ...st.ausbau.upgrades.starProjector },
        },
        activeUpgradeProject: st.ausbau.activeUpgradeProject,
        droneCargoCharges: st.ausbau.droneCargoCharges,
        expedition: { ...st.ausbau.expedition },
        cratePending: st.ausbau.cratePending,
        relics: [...st.ausbau.relics],
        loosePiece: st.ausbau.loosePiece ? { ...st.ausbau.loosePiece } : null,
        audioMuted: st.ausbau.audioMuted,
        crateSeq: st.ausbau.crateSeq,
      },
    };
  }

  /** Autonome Alt-Zufluesse (Offline/Motte/Drohne) zahlen nur bei offenem Gate —
   *  Fortschritt ohne echte Aufgaben stillgelegt. // @req REQ-GJ-54 · VISION §6 */
  private earnPassiveParts(n: number): void { if (this.legacyOn) this.earnParts(n); }

  /**
   * GANZZAHL-VERTRAG des Bauteile-Kontos (Repair R1/P3): Gutschriften laufen
   * ausschliesslich durch DIESE EINE Rundungsstelle — Floor-Integration mit
   * Tragguthaben (st.partsCarry): fraktionale Ertraege (Offline-Effizienz,
   * Mottentropf, Spiegel-Ladungswert, Tippkurve) ackern hier und erreichen das
   * Konto NUR als ganze Bauteile; das Archiv (lifetimeParts) spiegelt exakt
   * dieselben gebuchten Ganzzahlen. Abbuchungen sind an ihren Quellen bereits
   * ganzzahlig (scaledCost ceil, pauschale Posten). Die Mindestauszahlung 1
   * des Leichten Tags bleibt unangetastet in computeCompletionYield.
   * // @req REQ-GJ-29, REQ-GJ-47
   */
  private earnParts(rawIncrement: number): void {
    if (!(rawIncrement > 0)) return;
    const acc = this.st.partsCarry + rawIncrement;
    const whole = Math.floor(acc);
    this.st.partsCarry = acc - whole;
    if (whole <= 0) return;
    this.st.parts += whole;
    this.st.lifetimeParts += whole;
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

  /**
   * Exit-Kanal (Repair R1/P2): schreibt NUR, wenn diese Sitzung inhaltlich
   * etwas veraendert hat (dirty). Eine unveraenderte Zweit-Sitzung hinterlaesst
   * die Platte unberuehrt — der klassische Lost-Update-Tombstone stirbt.
   * Explizite Aktions-Flushes (flushSave) bleiben autoritativ. // @req REQ-GJ-49
   */
  flushSaveIfDirty(): void {
    if (!this.dirty) return;
    this.flushSave();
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
      // Echte Koordinaten (Azimut/Hoehe) fuer die Dachfenster-Projektion. @req REQ-GJ-48
      skyStars: st.stars.map((s) => ({ azDeg: s.azDeg, alt01: s.alt01 })),
      drones: st.drones.length,
      tasksDoneCount: st.tasksDoneCount,
      capacityNext: this.capacity(),
      speedFactor: this.travelFactor(),
      mirrorMult: this.mirrorMult(),
      tasksOpen: open,
      tasksRecentlyDone: recent,
      focus:
        st.focus && focusTask
          ? {
              taskId: st.focus.taskId,
              label: focusTask.label,
              // @req REQ-GJ-44 — Hürde läuft durch den Leichter-Tag-Faktor.
              fill01: (st.focusElapsedMs / this.werkstattHurdleMs()) % 1,
            }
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
      // --- Iteration 2: semantische Sichten (keine Darstellungsinfos) ---
      parts: st.parts,
      chunks: st.debris.chunks.map((c) => ({ ...c, pos: { ...c.pos } })),
      debrisStats: { ...st.debris.stats },
      currentOrder: st.currentOrder
        ? { ...st.currentOrder, yields: [...st.currentOrder.yields] }
        : null,
      quest: {
        goalTitle: st.quest.goalTitle,
        totalParts: st.quest.totalParts,
        contributedTotal: st.quest.contributedTotal,
        completedAtMs: st.quest.completedAtMs,
        steps: st.quest.steps.map((s) => ({ ...s })),
      },
      modulesInstalled: st.stations.installed.map((m) => ({ ...m })),
      modulePrices: this.modulePriceViews(),
      crew: st.crew.members.map((m) => ({ ...m })),
      expedition: {
        active: st.expeditions.active ? { ...st.expeditions.active } : null,
        gallery: st.expeditions.gallery.map((e) => ({ ...e })),
        canLaunch:
          st.expeditions.active === null &&
          st.parts >= scaledCost(st.lightDay, 'expeditionLaunch', expedition.launchCostParts),
        effectiveLaunchCost: scaledCost(st.lightDay, 'expeditionLaunch', expedition.launchCostParts),
      },
      coupons: st.forgeBook.coupons.map((c) => ({ ...c })),
      lightDayActive: st.lightDay.active,
      session: {
        watchMs: st.guard.watchMs,
        dampFactor: passiveDampFactor(st.guard),
        intensityLevel: sessionIntensityLevel(st.guard),
      },
      world: {
        patina: st.world.patina,
        patinaLevel: patinaLevelFor(st.world.patina),
        wearLevels: this.wearLevelViews(),
        groundFinds: st.world.groundFinds.map((f) => ({ ...f })),
        saturation: st.world.saturation,
        lightStage: st.world.lightStageCache,
        chainPendingToday: chainPendingToday(st.world, st.nowMs),
        skyPhase: skyPhase(st.nowMs),
        meteorEveningDue: meteorEveningDue(dateKeyOf(st.nowMs)),
      },
      // --- Iteration 5: Werkstatt-Sicht (W2) — rein fachlich. // @req REQ-GJ-42..46
      werkstatt: this.werkstattView(),
      // --- Iteration 6: Ausbau-/Drohnen-/Kisten-Sicht — rein fachlich. // @req REQ-GJ-47..54
      ausbau: this.ausbauView(),
    };
  }

  /** Werkstatt-Sicht zusammenstellen (allokiert bewusst je Snapshot). @req REQ-GJ-42 */
  private werkstattView(): WerkstattView {
    const st = this.st;
    const effective = easyDayEffective(st.wk.easyDay, this.todayIsoFn());
    const active = st.wk.activeTaskId
      ? (st.tasks.find((t) => t.id === st.wk.activeTaskId && t.doneAt === undefined) ?? null)
      : null;
    return {
      phase: phaseOf(st.wk, st.nowMs),
      activeTask: active ? { id: active.id, label: active.label } : null,
      tasksCompletedSinceBaseline: st.wk.tasksCompletedSinceBaseline,
      tasksToBreakthrough: werkstatt.tasksToBreakthrough,
      breakthroughAchieved: st.wk.breakthroughAchieved,
      easyDayPreferred: st.wk.easyDay?.enabled === true,
      easyDayEffective: effective,
      hurdleFactorEffective: effective ? lightDay.hurdleFactor : 1,
    };
  }

  /**
   * Ausbau-Sicht zusammenstellen (allokiert bewusst je Snapshot): Projekte in
   * fester Reihenfolge, Drohnenfenster mit Restlaufzeit, Klartext-Quote der
   * Kisten, Restpool-Grösse — null Darstellungsinfo. // @req REQ-GJ-47..54
   */
  private ausbauView(): AusbauView {
    const st = this.st;
    const radioBenchDone = isRadioBenchDone(st.ausbau);
    const blocked = launchBlockReason(st.ausbau, st.ausbau.expedition.targetId ?? droneOps.targets[0].id);
    return {
      projects: (
        [
          'generator',
          'cozyCorner',
          'radioBench',
          'starProjector',
        ] as AusbauProjectId[]
      ).map((id) => {
        const prog = st.ausbau.upgrades[id];
        return {
          id,
          placed: prog.placed,
          total: prog.total,
          fertig: prog.fertig,
          active: st.ausbau.activeUpgradeProject === id,
        };
      }),
      activeProject: st.ausbau.activeUpgradeProject,
      partsPerProject: upgradeParams.partsPerProject,
      platformUnlocked: isPlatformUnlocked(st.ausbau),
      cargoCharges: st.ausbau.droneCargoCharges,
      cargoCapacity: droneOps.cargoCapacityCharges,
      expedition: {
        status: st.ausbau.expedition.status,
        targetId: st.ausbau.expedition.targetId,
        remainingMs: remainingFlightMs(st.ausbau.expedition, st.nowMs),
        targets: droneTargetsView(radioBenchDone),
        canLaunch: blocked === null,
        blockedReason: blocked,
      },
      cratePending: st.ausbau.cratePending,
      crateQuotaPercent: crateParams.partsChancePercent,
      crateBonusSpan: [crateParams.partBonusMin, crateParams.partBonusMax],
      relics: [...st.ausbau.relics],
      relicRestCount: relicRestPool(st.ausbau.relics).length,
      loosePiecePresent: st.ausbau.loosePiece?.present === true,
      audioMuted: st.ausbau.audioMuted,
      // Repair R1/V-1 — Sitzungssignal fuer den Szenen-Burst (Konsum NUR vivid).
      crateOpenedSeq: st.crateFxSeq,
    };
  }

  subscribe(cb: (s: JamSnapshot) => void): () => void {
    this.subs.add(cb);
    return () => {
      this.subs.delete(cb);
    };
  }

  /**
   * @req REQ-GJ-33 — Zustellkanal der Ankunfts-Feier (W3): Nimmt die fertige
   * Sicht entgegen und latched genau einen Repaint (damit auch `calm` den
   * statischen Rahmen sieht). `null` raeumt auf und gibt den Repaint ebenso
   * frei. Keine Bewertung, kein Timing, kein Zustandsautomat — Passage.
   */
  postArrival(view: ArrivalView | null): void {
    this.postedArrival = view;
    this.markDirty();
  }

  private notifyMaybe(): void {
    const now = performance.now();
    if (now - this.lastNotifyAt >= 250) this.notify(false);
  }

  private notify(force: boolean): void {
    if (force) this.st.redrawLatch = true; // Kalibrier-Moment fuer calm-Repaint
    if (!force && performance.now() - this.lastNotifyAt < 250) return;
    this.lastNotifyAt = performance.now();
    const snap = this.getSnapshot();
    for (const cb of this.subs) cb(snap);
  }

  private setNotice(text: string): void {
    this.st.notice = text;
    this.st.noticeBorn = this.st.nowMs;
  }

  /** Wear-Sicht über den Modulkatalog (fehlende Zähler = Stufe 0). @req REQ-GJ-35 */
  private wearLevelViews(): Record<ModuleId, number> {
    const out = {} as Record<ModuleId, number>;
    for (const id of Object.keys(modules.catalog) as ModuleId[]) {
      out[id] = wearLevelOf(this.st.world, id);
    }
    return out;
  }

  /** Persistente Wear-Paarliste (deterministische Reihenfolge). @req REQ-GJ-35 */
  private serializeWear(): Array<[string, number]> {
    const out: Array<[string, number]> = [];
    for (const [key, value] of Object.entries(this.st.world.wear)) {
      if (typeof value === 'number') out.push([key, value]);
    }
    return out;
  }

  private modulePriceViews(): Record<ModuleId, number> {
    const st = this.st;
    const out = {} as Record<ModuleId, number>;
    for (const id of Object.keys(modules.catalog) as ModuleId[]) {
      out[id] = scaledCost(st.lightDay, 'moduleBuild', modulePrice(id, st.stations.dockedCounts.get(id) ?? 0));
    }
    return out;
  }

  // -------------------------------------------------------------- Render -----

  /** Einmalige Container-Erzeugung; syncRs() aktualisiert ihn allokarmerfrei. */
  private initRenderState(): void {
    const st = this.st;
    this.rs = {
      nowMs: st.nowMs,
      stars: st.stars,
      drones: st.drones,
      motes: st.motes,
      beams: st.beams,
      shocks: st.shocks,
      pool: st.pool,
      rotDeg: st.rotDeg,
      squashT: st.squashT,
      shakeMag: st.shakeMag,
      ignitionStage: st.ignitionStage,
      upgrades: st.upgrades,
      focus: st.focus,
      focusElapsedMs: st.focusElapsedMs,
      hover: st.hover,
      meditating: st.meditating,
      sense: st.sense,
      onboardingBeat: st.onboardingBeat,
      overdriveUntilMs: st.overdriveUntilMs,
      comboStep: st.comboStep,
      lastCompletionMs: st.lastCompletionMs,
      debugVisible: st.debugVisible,
      fps: st.fps,
      view: st.view,
      chunks: st.debris.chunks,
      debrisStats: st.debris.stats,
      modulesInstalled: st.stations.installed,
      quest: st.quest,
      expedition: st.expeditions,
      coupons: st.forgeBook.coupons,
      plaques: st.foundingPlaques,
      lightDayActive: st.lightDay.active,
      sessionLevel: 0,
      tasksDoneCount: st.tasksDoneCount,
      selectedChunkId: st.selectedChunkId,
      collectFx: st.collectSig,
      crew: st.crew.members, // @req REQ-GJ-31 — lebende Referenz, Layer lesen nur
      arrival: this.postedArrival, // @req REQ-GJ-33 — W3-Naht (syncRs richtet sogleich)
      // Weltgedaechtnis-Sicht (K2): EIN Objekt, syncRs schreibt nur Properties. @req REQ-GJ-34..40
      worldView: {
        patinaLevel: 0,
        wearLevels: {},
        lightStage: 'grund',
        skyPhase: 'nacht',
        meteorEveningDue: false,
        saturation: 0,
      },
      // K3: Bodenfinde-Sicht + Zeigerspinne (lebende Referenzen / Inplace). @req REQ-GJ-36
      groundFinds: st.world.groundFinds,
      pointerV: null,
    };
    this.syncRs();
  }

  /** Property-Schreibungen only — kein Objekt/Array wird je neu angelegt. */
  private syncRs(): void {
    const st = this.st;
    const rs = this.rs;
    rs.nowMs = st.nowMs;
    rs.stars = st.stars;
    rs.drones = st.drones;
    rs.motes = st.motes;
    rs.beams = st.beams;
    rs.shocks = st.shocks;
    rs.pool = st.pool;
    rs.rotDeg = st.rotDeg;
    rs.squashT = st.squashT;
    rs.shakeMag = st.shakeMag;
    rs.ignitionStage = st.ignitionStage;
    rs.upgrades = st.upgrades;
    rs.focus = st.focus;
    rs.focusElapsedMs = st.focusElapsedMs;
    rs.hover = st.hover;
    rs.meditating = st.meditating;
    rs.sense = st.sense;
    rs.onboardingBeat = st.onboardingBeat;
    rs.overdriveUntilMs = st.overdriveUntilMs;
    rs.comboStep = st.comboStep;
    rs.lastCompletionMs = st.lastCompletionMs;
    rs.debugVisible = st.debugVisible;
    rs.fps = st.fps;
    rs.view = st.view;
    rs.chunks = st.debris.chunks;
    rs.debrisStats = st.debris.stats;
    rs.modulesInstalled = st.stations.installed;
    rs.quest = st.quest;
    rs.expedition = st.expeditions;
    rs.coupons = st.forgeBook.coupons;
    rs.plaques = st.foundingPlaques;
    rs.lightDayActive = st.lightDay.active;
    rs.sessionLevel = sessionIntensityLevel(st.guard);
    rs.tasksDoneCount = st.tasksDoneCount;
    rs.selectedChunkId = st.selectedChunkId;
    rs.collectFx = st.collectSig;
    rs.crew = st.crew.members; // @req REQ-GJ-31
    rs.arrival = this.postedArrival; // @req REQ-GJ-33 — W3-Naht: UI-zugestellte Sicht, Engine bleibt passiv
    rs.groundFinds = st.world.groundFinds; // @req REQ-GJ-36 — K3: lebende Referenz, Layer lesen nur
    // Weltgedaechtnis-Sicht allokationsarm auffrischen (Property-Schreibungen). @req REQ-GJ-34..40
    const wv = rs.worldView;
    if (wv) {
      wv.patinaLevel = patinaLevelFor(st.world.patina);
      wv.lightStage = st.world.lightStageCache;
      wv.skyPhase = skyPhase(st.nowMs);
      wv.meteorEveningDue = meteorEveningDue(dateKeyOf(st.nowMs));
      wv.saturation = st.world.saturation;
      for (const id of MODULE_ID_ORDER) {
        wv.wearLevels[id] = wearLevelOf(st.world, id);
      }
    }
  }

  /**
   * Dirty-Flag-Zeichnung: in `calm` wird das Canvas NUR neu gezeichnet, wenn
   * etwas Sachliches geschah (Latch) oder transiente FX sichtbar sind —
   * reine Idle-Frames bleiben eingespart (Akku-Budget).
   */
  private shouldPaint(): boolean {
    const st = this.st;
    if (st.sense !== 'calm') return true;
    if (st.redrawLatch) return true;
    if (st.motes.length !== 0 || st.beams.length !== 0 || st.shocks.length !== 0 || st.ceremonies.length !== 0) return true;
    // Flugzeuge in Bewegung muessen weiterspringen (sonst eingefrorene Sprites).
    const dr = st.drones;
    for (let i = 0; i < dr.length; i++) {
      const dp = dr[i]?.phase;
      if (dp === 'outbound' || dp === 'return' || dp === 'emerge') return true;
    }
    const ps = st.pool.particles;
    for (let i = 0; i < ps.length; i++) if (ps[i].alive) return true;
    const fl = st.pool.floats;
    for (let i = 0; i < fl.length; i++) if (fl[i].alive) return true;
    return false;
  }

  private draw(): void {
    if (!this.ctx2d || !this.renderer) return;
    this.syncRs();
    if (!this.shouldPaint()) return;
    this.renderer.render(this.ctx2d, this.rs);
    this.st.redrawLatch = false;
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

/** Rotierende, sachliche Mikro-Tat-Angebote (deterministische Folge). */
const BLITZ_IDEAS: readonly string[] = [
  'Fünf Sätze schreiben',
  'Einen Anruf terminieren',
  'Ordner ablegen',
  'Zettel einscannen',
  'Rückruf notieren',
  'Fläche frei räumen',
];

/** JSON-naive Tiefe Kopie (Alle Iter-2-Zustaende sind JSON-nativ). */
function deepJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** BuiltCeremony in eine Runtime-Zeremonie mit Startzeit giessen. */
function toCeremony(built: { events: CeremonyEvent[]; totalMs: number }, startMs: number): CeremonyRT {
  void built.totalMs;
  return { events: built.events, cursor: 0, startMs };
}
