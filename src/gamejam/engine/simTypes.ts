// Single Source of Truth aller Spieltypen von NACHTWACHE α (Studio-Iteration 1).
// @req NJ-ISOLATION — Blattmodul: keine Imports aus bestehenden App-Modulen.

export type Sense = 'calm' | 'balanced' | 'vivid';
export type UpgradeKind = 'eggs' | 'tether' | 'mirror';
export type MoodTier = 'quiet' | 'attentive' | 'glowing';

export interface JamTask {
  id: string;
  label: string;
  createdAt: number;
  // @req NJ-NODEGRA — abgeschlossene Records frieren ein (doneAt gesetzt = immutabel).
  doneAt?: number;
  // @req NJ-NOSANCTION — Frist rein informativ (violett), nie sanktioniert.
  dueTs?: number;
  groupId?: string;
  /**
   * @req REQ-GJ-47 — Aufgabengewicht (klein = 1/1, gross = 2/2 an Bauteilen
   * und Drohnen-Ladungen). Persistiert am Task; fehlendes Feld liest als
   * 'small' (Alt-Saves bleiben bedeutungsgleich).
   */
  weight?: TaskWeight;
}

export interface JamStar {
  id: string;
  taskId: string;
  label: string;
  azDeg: number;
  alt01: number;
  litAt: number;
  hueShift: number;
  /** Laufzeitcache: projizierte Virtuell-Koordinate (je Tick neu rotiert). */
  rx: number;
  ry: number;
  /** Laufzeit-Flare nach Zeremonie-Pop (nicht serialisiert). */
  flareUntil?: number;
}

export type SavedStar = Omit<JamStar, 'rx' | 'ry' | 'flareUntil'>;

export interface JamSave {
  v: 1;
  createdAt: number;
  lastSeenAt: number;
  photons: number;
  sparks: number;
  lifetimePhotons: number;
  tasksDoneCount: number;
  tasks: JamTask[];
  stars: SavedStar[];
  upgrades: { eggs: number; tether: number; mirror: number };
  ignitionStage: number;
  focus: { taskId: string; startedAtEpoch: number } | null;
  onboardingBeat: number;
  settings: { sense?: Sense; muted?: boolean };
  // @req NJ-COPRES — Ko-Präsenz-Haken: bleibt 0, wird nie gerendert.
  reserved: { otherGuardiansOnline: number };
}

export function createFreshSave(now: number): JamSave {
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

// --- Laufzeit-Objekte (nicht serialisiert) -------------------------------

export interface DroneRT {
  id: number;
  phase: 'emerge' | 'outbound' | 'harvest' | 'return' | 'linger';
  phaseUntil: number;
  x: number;
  y: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  targetStar: number;
  cargo: number;
  cargoValue: number;
  boostedDeparture: boolean;
  trail: number[];
  jitter: number;
  spawnAt: number;
  /** Dauer der aktiven Flugleg (fuer stabiles Lerping). */
  legDur: number;
  /** Quadratischer Bezier-Kontrollpunkt der aktiven Leg (gebogene Bahnen). */
  ctrlX?: number;
  ctrlY?: number;
  /** Phase fuer sanftes Schlingern entlang der Bahn (nur Show). */
  weavePhase?: number;
  /** Overdrive-Kick-Zeitstempel fuer seitlichen Impuls (nur Show). */
  scatterAt?: number;
}

export interface MoteRT {
  x: number;
  y: number;
  vy: number;
  drift: number;
  born: number;
  ttl: number;
  size: number;
}

export interface BeamRT {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  born: number;
  ttl: number;
  width: number;
  tone: 'ceremony' | 'ambient';
}

export interface FloatRT {
  text: string;
  x: number;
  y: number;
  born: number;
  ttl: number;
  tone: 'reward' | 'info';
}

export interface ShockwaveRT {
  x: number;
  y: number;
  born: number;
  ttl: number;
  r0: number;
  r1: number;
}

export interface CeremonyEvent {
  atMs: number;
  kind: 'audio' | 'squash' | 'beam' | 'pop' | 'kick' | 'float' | 'flag' | 'beatAdvance';
  cue?: string;
  note?: number;
  starIndex?: number;
  text?: string;
  tone?: 'reward' | 'info';
  flag?: 'overdrive';
  nextBeat?: number;
}

export interface CeremonyRT {
  events: CeremonyEvent[];
  cursor: number;
  startMs: number;
}

/**
 * Flatten-Signal einer echten Einsammlung (chunkCollected) fuer den Renderer:
 * Orbitgeometrie wird IM MOMENT DES ENTFERNS eingefroren, damit die Zerlege-
 * Sequenz vom richtigen Punkt ausgeht. `seq` monotone Folgenummer.
 */
export interface CollectFxSignal {
  seq: number;
  atMs: number;
  chunkId: string;
  taskId: string;
  amount: number;
  angleDeg: number; // EFFEKTVINKEL (inkl. Drift) beim Zeitpunkt des Entfernens
  radius01: number;
}

export interface SimView {
  scale: number;
  ox: number;
  oy: number;
  w: number;
  h: number;
}

export interface UpgradeView {
  kind: UpgradeKind;
  level: number;
  cost: number;
  exhausted: boolean;
  reason: string | null;
  affordable: boolean;
}

export interface JamSnapshot {
  photons: number;
  photonRatePerMin: number;
  sparks: number;
  stage: number;
  stageName: string;
  starsLit: number;
  /** Echte Sternenkoordinaten (Azimut°, Höhe 0..1) — Dachfenster-Projektion. @req REQ-GJ-48 */
  skyStars: ReadonlyArray<{ azDeg: number; alt01: number }>;
  drones: number;
  tasksDoneCount: number;
  capacityNext: number;
  speedFactor: number;
  mirrorMult: number;
  tasksOpen: JamTask[];
  tasksRecentlyDone: JamTask[];
  focus: null | { taskId: string; label: string; fill01: number };
  comboStep: number;
  overdriveActive: boolean;
  meditating: boolean;
  beat: number;
  upgrades: UpgradeView[];
  ignition: { cost: number | null; affordable: boolean; have: number };
  welcome: { amount: number; gapMin: number } | null;
  muted: boolean;
  storageOk: boolean;
  fps: number;
  view: SimView;
  notice: string | null;
  // --- Iteration 2, Teil 3/3 (semantisch, ohne Darstellungsinfos) ---
  parts: number;
  chunks: OrbitChunk[];
  debrisStats: DebrisFieldStats;
  currentOrder: BlitzOrder | null;
  quest: {
    goalTitle: string | null;
    totalParts: number;
    contributedTotal: number;
    completedAtMs: number | null;
    steps: QuestStep[];
  };
  modulesInstalled: StationModule[];
  modulePrices: Record<ModuleId, number>;
  crew: CrewMember[];
  expedition: {
    active: ExpeditionFlight | null;
    gallery: GalleryEntry[];
    canLaunch: boolean;
    effectiveLaunchCost: number;
  };
  coupons: Coupon[];
  lightDayActive: boolean;
  session: {
    watchMs: number;
    dampFactor: number;
    intensityLevel: number;
  };
  /** Weltgedächtnis-Sicht (Iteration 4, K1) — rein fachlich. @req REQ-GJ-34..40 */
  world: {
    patina: number;
    patinaLevel: number;
    wearLevels: Record<ModuleId, number>;
    groundFinds: GroundFind[];
    saturation: number;
    lightStage: LightStage;
    chainPendingToday: boolean;
    skyPhase: SkyPhase;
    meteorEveningDue: boolean;
  };
  /** Werkstatt-Sicht (Iteration 5, W2) — rein fachlich. @req REQ-GJ-42..46 */
  werkstatt: WerkstattView;
  /** Ausbau-/Drohnen-/Kisten-Sicht (Iteration 6) — rein fachlich. @req REQ-GJ-47..54 */
  ausbau: AusbauView;
}

export const STAGE_NAMES = ['Glimmen', 'Flackern', 'Flamme', 'Fernecho'] as const;

/**
 * Empfangsbestätigung eines echten Abschlusses (REQ-GJ-30): Basis und
 * Meilenstein-Bonus getrennt ausgewiesen, `totalEarned` = gebuchter
 * Gesamtbetrag. Misserfolg bucht nullen und begründet ohne Vorwurf.
 */
export interface CompleteReceipt {
  ok: boolean;
  baseEarned: number;
  milestoneBonus: number;
  totalEarned: number;
  reason?: string;
}

// --- Render-Vertrag (strukturelle Sicht auf den Simulationszustand) --------

import type { ParticlePool } from './render/layers/ParticlePool.ts';

export interface RenderState {
  nowMs: number;
  stars: JamStar[];
  drones: DroneRT[];
  motes: MoteRT[];
  beams: BeamRT[];
  shocks: ShockwaveRT[];
  pool: ParticlePool;
  rotDeg: number;
  squashT: number;
  shakeMag: number;
  ignitionStage: number;
  upgrades: { eggs: number; tether: number; mirror: number };
  focus: { taskId: string; startedAtEpoch: number } | null;
  focusElapsedMs: number;
  hover: UpgradeKind | null;
  meditating: boolean;
  sense: Sense;
  onboardingBeat: number;
  overdriveUntilMs: number;
  comboStep: number;
  lastCompletionMs: number;
  debugVisible: boolean;
  fps: number;
  view: SimView;
  // --- Iteration 2 „AUSSENPOSTEN“: semantische Render-Sicht (Paket B) ---------
  // Lebende Referenzen (keine Frames-Kopien): Layer lesen nur.
  chunks: OrbitChunk[];
  debrisStats: DebrisFieldStats;
  modulesInstalled: StationModule[];
  quest: Pick<
    MainQuestState,
    'goalTitle' | 'totalParts' | 'contributedTotal' | 'completedAtMs' | 'steps'
  >;
  expedition: { active: ExpeditionFlight | null; gallery: GalleryEntry[] };
  coupons: Coupon[];
  plaques: FoundingPlaque[];
  lightDayActive: boolean;
  sessionLevel: number;
  tasksDoneCount: number;
  selectedChunkId: string | null;
  collectFx: CollectFxSignal | null;
  // --- Iteration 3 „SEELE AN BOORD“ — semantische Ergaenzungen (Konsumseite) ---
  /** Crew mit Name/Phase/stabilem Arbeitsplatz-Anker (Quelle: crewLife). @req REQ-GJ-31 */
  crew: CrewMember[];
  /** Weltgedächtnis-Sicht (Iteration 4, K2) — rein fachlich, optional. @req REQ-GJ-34..40 */
  worldView?: WorldMemView;
  /** Bodenfinde-Sicht (K3): lebende Referenz, Layer zeichnen/hitten selbst. @req REQ-GJ-36 */
  groundFinds: GroundFind[];
  /** Zeiger-Sonde in Virtualkoordinaten (null = ausserhalb) — Quelle der Hover-Ringe. */
  pointerV: { x: number; y: number } | null;
  /**
   * @req REQ-GJ-33 — Andock-Zeremonie-Sicht. OPTIONALE Konsumschnitte: Die
   * Engine fuellt dies ab W1d (arrivalNotices-Kit); bis dahin bleibt das Feld
   * ungesetzt und die Feier-Schicht kostet null. Rein beschreibend.
   */
  arrival?: ArrivalView | null;
}

/**
 * Weltgedächtnis-Sicht für die Darstellung (Iteration 4, K2): rein fachliche
 * Ableitungen, die die Canvas-Schichten konsumieren — null Renderinfos.
 * Von der Engine allokationsarm gepflegt (ein Objekt, Property-Schreibungen).
 * @req REQ-GJ-34..40
 */
export interface WorldMemView {
  patinaLevel: number; // 0..5, monotone Überschichten-Stufe
  wearLevels: Partial<Record<ModuleId, number>>; // 0..3 je Modultyp
  lightStage: LightStage; // grund | zeremonie | heimkehr (statische Stufe)
  skyPhase: SkyPhase; // morgen | tag | daemmerung | nacht
  meteorEveningDue: boolean; // Meteorabend-Gabe heute (kein Countdown)
  saturation: number; // 0..cap — Inszenierungsruhe (informative Größe)
}

/** Ankunfts-Sicht (REQ-GJ-33): Datensatz + fertiger Satz, null Darstellung. */
export interface ArrivalView {
  recordId: string;
  moduleId: string;
  greeting: string;
  atMs: number;
}

// --- Iteration 2 „AUSSENPOSTEN“ — semantische Grundobjekte (Paket A, Teil 1/3) -
// Streng datengetrieben: KEINE Renderinformationen (Farben, Pixel, Effektflags).
// Das Rendering (Paket B) interpretiert diese Objekte eigenstaendig.

/** Zone im Schrottorbit: sichtbar oder stille Silhouetten-Reserve (Auflage 5). */
export type DebrisZone = 'visible' | 'silent';

/** Orbitalposition polar gehalten — Rotation/Projektion entscheidet allein die Szene. */
export interface OrbitalPos {
  angleDeg: number;
  radius01: number; // 0 = Stationszentrum, 1 = Orbitrand
  spinDir: 1 | -1;
}

/**
 * Ein Schrottbrocken, geboren aus einem ECHTEN Task (Composer-Gedanke).
 * `ageMinutes` pflegt der Feld-Tick (Lazy-Refresh vor dem Lesen).
 */
export interface OrbitChunk {
  id: string;
  taskId: string; // Rueckbezug zur urspruenglichen echten Aufgabe
  pos: OrbitalPos;
  spawnedAtMs: number;
  ageMinutes: number;
  zone: DebrisZone;
}

/** Mikro-Tat mit kurzem Aktionsfenster (<= 2 min) und angezeigter Ertragskurve. */
export interface BlitzOrder {
  id: string;
  label: string;
  windowSec: number; // bereits geklemmt auf blitz.windowSecMax
  opensAtMs: number;
  expiresAtMs: number;
  yields: number[]; // Vorschau-Kurve inkl. Boden (UI zeigt „5 -> 3 -> 1 -> bleibt 1“)
}

// --- Ereignis-Unions (rein semantisch: Betraege + Ursprung, null Darstellung) --

export interface ChunkCollectedEvent {
  kind: 'chunkCollected';
  chunkId: string;
  taskId: string; // welche echte Aufgabe steckt dahinter
  amount: number; // Bauteile
  origin: 'orbitDebris';
  atMs: number;
}

export interface BlitzCompletedEvent {
  kind: 'blitzCompleted';
  orderId: string;
  label: string;
  amount: number;
  origin: 'microCommitment';
  stepIndex: number; // Position in der gemeinsamen Degressionsfolge (Auflage 1)
  atMs: number;
}

// --- Iteration 2 „AUSSENPOSTEN“ — Paket A, Teil 2/3 (Progression) -------------

/** Feste Modulkennungen des Katalogs (Details/Tuning: jamParameters.modules). */
export type ModuleId = 'werkstatt' | 'greenhouse' | 'antenna' | 'habitat' | 'labor';

/**
 * Selbst benannter Zwischenschritt der Hauptziel-Baustelle (REQ-GJ-22).
 * Titel UND Umfang bestimmt die Person selbst — die Engine misst nur.
 */
export interface QuestStep {
  id: string;
  title: string;
  targetParts: number; // selbstgesetzter Umfang in Bauteilen (> 0)
  investedParts: number; // bereits investierte Bauteile dieses Schritts
  namedAtMs: number;
  done: boolean;
  doneAtMs: number | null;
}

/** EIN großes, selbst gewähltes Ziel als Baustelle (nie mehrere gleichzeitig). */
export interface MainQuestState {
  goalTitle: string | null; // null = noch nichts benannt
  totalParts: number; // selbstgesetzter Gesamtumfang in Bauteilen
  steps: QuestStep[];
  contributedTotal: number; // globale Investitionsbilanz — überlebt JEDES Umbenennen
  completedAtMs: number | null; // gesetzt genau einmal (Dock-Zeremonie-Schwelle)
  seq: number;
}

/** Lebenszyklus eines Stationsmoduls: Kauf → Bauphase → Andockhandshake → fest. */
export type StationModuleStatus = 'docking' | 'building' | 'docked';

/** Gedocktes Modul ist PERMANENT — es existiert bewusst kein Abbau/Abriss-API. */
export interface StationModule {
  id: string;
  moduleId: ModuleId;
  state: StationModuleStatus;
  buildRemainingTicks: number;
  purchasedAtMs: number;
}

/**
 * Crew-Mitglied folgt derselben Phasenmaschine wie Drohnen (Reskin, kein
 * Duplikat). Rein atmosphaerisch: Es existiert strukturell KEIN Feld fuer
 * Beduerfnisse/Forderzustand — nur Terminisierung.
 */
export type CrewPhase = 'emerge' | 'outbound' | 'working' | 'return' | 'linger';

/**
 * Arbeitsplatz-Anker (REQ-GJ-31): stabile Kennung aus der Registry
 * `workAnchors` (jamParameters) oder 'core'. Rein atmosphaerisch — die Engine
 * kennt nur die Id, Positionen leitet die Darstellungsschicht selbst ab.
 */
export type WorkAnchorId = string;

export interface CrewMember {
  id: number;
  name: string;
  phase: CrewPhase;
  phaseSince: number;
  phaseUntil: number;
  lastWanderAtMs: number; // Anker der Wander-Cadence
  // @req REQ-GJ-31 — einmal zugewiesen, fuer immer stabil; kein Beduerfnisfeld.
  workAnchorId: WorkAnchorId;
}

export interface QuestStepNamedEvent {
  kind: 'questStepNamed';
  stepId: string;
  title: string;
  slotIndex: number; // 0-basierter Slot unter mainQuest.stepSlotsMax
  isRemap: boolean; //true = Umbenennung/Umoardnung mit erhaltener Investition
  atMs: number;
}

export interface QuestStepDoneEvent {
  kind: 'questStepDone';
  stepId: string;
  title: string;
  investedParts: number;
  targetParts: number;
  atMs: number;
}

/** Dock-Zeremonie-Signal — rein semantisch, Darstellung rendert es (Paket B). */
export interface QuestCompletedEvent {
  kind: 'questCompleted';
  goalTitle: string;
  contributedTotal: number;
  atMs: number;
}

export interface ModulePurchaseStartedEvent {
  kind: 'modulePurchaseStarted';
  moduleId: ModuleId;
  recordId: string;
  buildPhaseTicks: number;
  paidPrice: number;
  atMs: number;
}

export interface ModuleDockedEvent {
  kind: 'moduleDocked';
  moduleId: ModuleId;
  recordId: string;
  atMs: number;
}

export interface CrewArrivedEvent {
  kind: 'crewArrived';
  memberId: number;
  name: string;
  atMs: number;
}

export type JamSimEvent =
  | ChunkCollectedEvent
  | BlitzCompletedEvent
  | QuestStepNamedEvent
  | QuestStepDoneEvent
  | QuestCompletedEvent
  | ModulePurchaseStartedEvent
  | ModuleDockedEvent
  | CrewArrivedEvent
  | ExpeditionLaunchedEvent
  | ExpeditionReturnedEvent
  | ExpeditionRewardClaimedEvent
  | CouponForgedEvent
  | CouponRedeemedEvent
  | LightDayToggledEvent
  | SessionReturnWaveEvent
  | PatinaRoseEvent
  | WearLevelUpEvent
  | GroundFindSpawnedEvent
  | GroundFindPickedEvent
  | LightStageChangedEvent
  | ChainIgnitedEvent
  | MeteorEveningBeganEvent
  | WerkstattTaskCompletedEvent
  | WerkstattBreakthroughEvent
  | WerkstattEasyDayToggledEvent
  | DroneRunLaunchedEvent
  | DroneRunArrivedEvent
  | CrateOpenedEvent
  | LoosePieceTakenEvent;

// --- Iteration 2 „AUSSENPOSTEN“ — Paket A, Teil 3/3 (Meta-Loops) ----------------
// Streng datengetrieben: KEINE Renderinformationen. Ereignisse rein semantisch.

/** Ergebnis eines Drohnenflugs — einmal gewürfelt, danach unveränderlich. */
export type ExpeditionOutcome = 'find' | 'empty';

/** Relikt-Rang fuer die Galerie-Glimmstufen (Darstellung entscheidet Paket B). */
export type RelicRank = 1 | 2 | 3;

/** Laufender Flug. `chanceAtLaunch`/`outcome` werden nach dem Start NIE geschrieben. */
export interface ExpeditionFlight {
  id: string;
  launchedAtMs: number;
  baseDurationMs: number; // ungekürzter Sollwert aus dem Würfelbereich
  plannedReturnMs: number; // kann via Leichtetag verkürzt worden sein
  launchCostPaid: number;
  chanceAtLaunch: number; // UNVERÄNDERLICH bis Rückkehr (Auflage 8)
  outcome: ExpeditionOutcome; // einmal gewürfelt, nie neu gewürfelt
  relicRank: RelicRank | null; // nur bei 'find' belegt
  // @req REQ-GJ-32 — Identität GENAU EINMAL bei Fangzeit gemünzt, dann eingefroren.
  // Optional: Legacy-Flüge ohne Feld werden beim Laden deterministisch nachgefüllt.
  relic?: RelicIdentity | null; // null bei Leerlauf
}

/**
 * Benannte Relikt-Identität (REQ-GJ-32): Name + Herkunftszeile aus kuratierten
 * Pools, Glüh-Wesen 1–3 rein kosmetisch. Kein Wert, kein Rangvergleich, keine
 * Sammelliste — Neugier ohne Sammelzwang (Auflage 4).
 */
export interface RelicIdentity {
  id: string;
  name: string;
  originLine: string;
  glowTier: 1 | 2 | 3;
}

/** Dauerhafter Galerie-Eintrag — Fund UND Leerlauf gleichrangig sichtbar. */
export interface GalleryEntry {
  id: string;
  flightId: string;
  launchedAtMs: number;
  returnedAtMs: number;
  outcome: ExpeditionOutcome;
  chanceAtLaunch: number; // dauerhaft eingeblendete Chance JEDES Eintrags
  relicRank: RelicRank | null;
  rewardParts: number; // 0 bei Leerlauf
  claimed: boolean;
  claimedAtMs: number | null;
  // @req REQ-GJ-32 — beim Freeze unveränderlich; Legacy-Einträge werden
  // deterministisch (hash-basiert, kein Reroll) nachgefüllt.
  relic?: RelicIdentity | null;
}

export interface ExpeditionState {
  seq: number;
  active: ExpeditionFlight | null;
  gallery: GalleryEntry[]; // chronologisch, nie gefiltert nach Outcome
}

/** Drei Gutschein-Größen: schlicht / glänzend / golden. */
export type CouponTier = 'schlicht' | 'glaenzend' | 'golden';

/**
 * Gutschein ohne JEGLICHE Verfallsdimension — es existiert kein Ablauffeld.
 * Einlösung setzt lediglich redeemedAtMs; der Historieneintrag bleibt bestehen.
 */
export interface Coupon {
  id: string;
  tier: CouponTier;
  title: string;
  forgedAtMs: number;
  grantedFree: boolean; // z. B. Gratis-Gutschein der Dock-Zeremonie
  redeemedAtMs: number | null;
}

export interface CouponForgeState {
  seq: number;
  coupons: Coupon[];
}

/** Scopes, die der Leichte Tag halbieren DARF (alles andere bleibt unberührt). */
export type LightDayScope = 'moduleBuild' | 'expeditionLaunch' | 'blitzCommit';

/**
 * Einzelführung der Wiederherstellung: Originalwert eines offenen Postens,
 * erfasst im Moment der Aktivierung. Deaktivierung schreibt exakt zurück.
 */
export interface LightDayAdjustment {
  kind: 'moduleTicks' | 'flightReturn' | 'blitzWindow';
  refId: string;
  originalValue: number;
}

export interface LightDayState {
  active: boolean;
  ledger: LightDayAdjustment[];
}

/** Stiller Rückkehr-Wink: genau EIN Wink je Zuschauer-Episode. */
export interface SessionGuardState {
  watchMs: number; // akkumulierte reine Zuschauerzeit (Interaktion nullt)
  waveArmed: boolean;
  waveFireAtMs: number | null;
  waveFiredInEpisode: boolean;
  episodes: number;
  lastWaveAtMs: number | null;
}

export interface ExpeditionLaunchedEvent {
  kind: 'expeditionLaunched';
  flightId: string;
  baseDurationMs: number;
  plannedReturnMs: number;
  chanceAtLaunch: number;
  outcomeLocked: ExpeditionOutcome;
  launchCostPaid: number;
  atMs: number;
}

export interface ExpeditionReturnedEvent {
  kind: 'expeditionReturned';
  galleryId: string;
  flightId: string;
  outcome: ExpeditionOutcome;
  chanceAtLaunch: number;
  atMs: number;
}

export interface ExpeditionRewardClaimedEvent {
  kind: 'expeditionRewardClaimed';
  galleryId: string;
  rewardParts: number;
  waitedMs: number;
  atMs: number;
}

export interface CouponForgedEvent {
  kind: 'couponForged';
  couponId: string;
  tier: CouponTier;
  title: string;
  costPaid: number;
  grantedFree: boolean;
  atMs: number;
}

export interface CouponRedeemedEvent {
  kind: 'couponRedeemed';
  couponId: string;
  tier: CouponTier;
  heldMs: number;
  atMs: number;
}

export interface LightDayToggledEvent {
  kind: 'lightDayToggled';
  active: boolean;
  adjustedScopes: LightDayScope[];
  atMs: number;
}

export interface SessionReturnWaveEvent {
  kind: 'sessionReturnWave';
  watchMs: number;
  atMs: number;
}

// --- Iteration 4 „DIE WELT ERZAEHLT“ — K1 Weltgedächtnis (Req-Band 34–40) -------
// Rein fachliche Datensätze: Zahlen, Kennungen, Zustände — null Darstellung.

/** Drei statische Licht-Stufen (kein Puls, keine Dauerbewegung). @req REQ-GJ-37 */
export type LightStage = 'grund' | 'zeremonie' | 'heimkehr';

/** Vier Tagesphasen des Himmelstempos (Stimmungs-Anker, kein Urteil). @req REQ-GJ-40 */
export type SkyPhase = 'morgen' | 'tag' | 'daemmerung' | 'nacht';

/**
 * Bodenfund (REQ-GJ-36): gratis gefunden, verfällt NIE, kein Anspruch und
 * kein Bedarf — das Aufheben ist eine reine Geste ohne jeden Wirtschaftswert.
 * `x` bleibt bewusst optional: Positionen entscheidet allein die Szene.
 */
export interface GroundFind {
  id: string;
  x?: number;
  foundById: number; // Crew-Mitglied, das den Fund erspäht hat
  createdAt: number;
}

/** Laufzeitzustand des Weltgedächtnisses (Append-only-Anteile persistiert). */
export interface WorldMemoryState {
  patina: number; // nur ZUWACHS via echte Abschlüsse // @req REQ-GJ-34
  groundFinds: GroundFind[]; // verweilen, bis sie aufgehoben werden
  wear: Partial<Record<ModuleId, number>>; // moduleId -> ticksUsed, nie weniger
  saturation: number; // 0..cap — Inszenierungsmüdigkeit // @req REQ-GJ-38
  chainFiredDateKey: string | null; // Kalendertag der letzten Voll-Choreo
  meteorAnnouncedDateKey: string | null; // Ansage-Buchhalte (Gabe bleibt)
  findSeq: number; // deterministische Fund-Slot-Nummer (seedjournaled)
  wanderAccMs: number; // Schlenderminuten-Akkumulator (Laufzeit)
  lightStageCache: LightStage; // zuletzt abgeleitete Stufe (Laufzeit)
}

/** Persistenter Schnitt des Weltgedächtnisses (additive Save-Erweiterung). */
export interface WorldMemorySave {
  patina: number;
  groundFinds: GroundFind[];
  wear: Array<[string, number]>;
  saturation: number;
  chainFiredDateKey: string | null;
  meteorAnnouncedDateKey: string | null;
  findSeq: number;
}

/** Patina ist gestiegen (ausschließlich aus echtem Abschluss). @req REQ-GJ-34 */
export interface PatinaRoseEvent {
  kind: 'patinaRose';
  amount: number;
  total: number;
  level: number;
  atMs: number;
}

/** Ein Modul hat eine Wear-Stufe erreicht (kosmetisch, sperrt nie). @req REQ-GJ-35 */
export interface WearLevelUpEvent {
  kind: 'wearLevelUp';
  moduleId: ModuleId;
  level: number;
  atMs: number;
}

/** Ein Bodenfund lag da (Gratis-Gabe, null Wirtschaft). @req REQ-GJ-36 */
export interface GroundFindSpawnedEvent {
  kind: 'groundFindSpawned';
  findId: string;
  foundById: number;
  atMs: number;
}

/** Ein Bodenfund wurde aufgehoben (reine Geste). @req REQ-GJ-36 */
export interface GroundFindPickedEvent {
  kind: 'groundFindPicked';
  findId: string;
  atMs: number;
}

/** Licht-Stufe gewechselt (statistisch, EIN Übergang). @req REQ-GJ-37 */
export interface LightStageChangedEvent {
  kind: 'lightStageChanged';
  stage: LightStage;
  prior: LightStage;
  atMs: number;
}

/** Die EINE Voll-Choreo des Kalendertags ist gezündet. @req REQ-GJ-39 */
export interface ChainIgnitedEvent {
  kind: 'chainIgnited';
  dateKey: string;
  atMs: number;
}

/** Meteorabend angesagt — Gabe ohne Countdown, ohne Verlustfenster. @req REQ-GJ-40 */
export interface MeteorEveningBeganEvent {
  kind: 'meteorEveningBegan';
  dateKey: string;
  atMs: number;
}

// --- Iteration 5 „DIE WERKSTATT“ — W2/W3/W4/W6 (Req-Band 41–46) ---------------
// Rein fachliche Datensätze: Phasen, Kennungen, Zähler — null Darstellung.

/** Drei Raum-Phasen: Notstrom → (EINMALIG) Zeremonie → dauerhaft warm. @req REQ-GJ-42 */
export type WerkstattPhase = 'coldEmergency' | 'ceremony' | 'warmHome';

/**
 * Kalendertags-Preference des „Leichten Tags“ (REQ-GJ-44): persistiert mit dem
 * ISO-Datum, an dem sie gesetzt wurde; WIRKSAM nur, wenn dieses Datum dem
 * aktuellen Kalendertag entspricht. Freies Umschalten, keine Reset-Meldung.
 */
export interface WerkstattEasyDayPref {
  enabled: boolean;
  isoDatum: string; // YYYY-MM-DD, Lokalzeit
}

/**
 * Persistenter Werkstatt-Schnitt (ADDITIV, kein Versionsbump): fehlt die
 * Sektion im Save, beginnt der Zähler STILL bei 0 — historische Abschlüsse
 * aus Alt-Saves zählen absichtlich NICHT (jeder erlebt die einmalige
 * Inszenierung). // @req REQ-GJ-43..46
 */
export interface WerkstattSave {
  activeTaskId: string | null; // GENAU 1 aktive Aufgabe, nur manuell gewählt
  tasksCompletedSinceBaseline: number;
  breakthroughAchieved: boolean; // feuert GENAU EINMAL, persistiert
  easyDay: WerkstattEasyDayPref | null;
}

/** Laufzeitzustand: persistenter Schnitt + nicht persistierter Rest. */
export interface WerkstattState extends WerkstattSave {
  ceremonyUntilMs: number; // transient — nach Reload direkt warmHome
  /**
   * @req REQ-GJ-47 — Bruchreste des Tagesertrags (Leichter Tag × 0,5) wandern
   * als Teilbestand weiter; TRANSIENT (Reload startet die Anwärtermenge still
   * neu, niemand verliert je Ganzheiten).
   */
  yieldCarry: { parts: number; charges: number };
}

/** Werkstatt-Sicht für Selektoren — rein datenorientiert, styling-frei. */
export interface WerkstattView {
  phase: WerkstattPhase;
  activeTask: { id: string; label: string } | null;
  tasksCompletedSinceBaseline: number;
  tasksToBreakthrough: number;
  breakthroughAchieved: boolean;
  easyDayPreferred: boolean;
  easyDayEffective: boolean;
  hurdleFactorEffective: number;
}

/** Ein Werkstatt-Abschluss ist verbucht (synchrone Zustellung im selben Tick). @req REQ-GJ-45 */
export interface WerkstattTaskCompletedEvent {
  kind: 'werkstattTaskCompleted';
  taskId: string;
  ordinal: number; // Zählerstand NACH diesem Abschluss (Baselinestart 0)
  atMs: number;
}

/** Der EINE große Durchbruch ist gezündet — nie wieder im Vertikalschnitt. @req REQ-GJ-46 */
export interface WerkstattBreakthroughEvent {
  kind: 'werkstattBreakthrough';
  ordinal: number;
  atMs: number;
}

/** Preference still umgelegt — null Reset-Meldung, null Zählerberührung. @req REQ-GJ-44 */
export interface WerkstattEasyDayToggledEvent {
  kind: 'werkstattEasyDayToggled';
  enabled: boolean;
  effectiveToday: boolean;
  isoDatum: string;
  atMs: number;
}

// --- Iteration 6 „DIE LEBENDIGE WERKSTATT" — W1..W8 (Req-Band 47–54) ---------
// Rein fachliche Datensaetze: Ledger, Flüge, Kisten, Relikte — null Darstellung.

/** Aufgabengewicht beim Anlegen gewählt (Ertrag 1/1 bzw. 2/2). @req REQ-GJ-47 */
export type TaskWeight = 'small' | 'big';

/** Vier Ausbauprojekte an der Werkbank. @req REQ-GJ-48 */
export type AusbauProjectId = 'generator' | 'cozyCorner' | 'radioBench' | 'starProjector';

/** Sechs dauerhafte Relikte der Fundkisten (Restpool-Ziehung, keine Duplikate). @req REQ-GJ-50 */
export type ReliktId = 'kompass' | 'prisma' | 'terrarium' | 'sternkarte' | 'uhrwerk' | 'plaid';

/** Bauzustand eines Ausbauprojekts: Teilschritte sichtbar, fertig gelatcht. @req REQ-GJ-48 */
export interface AusbauProjectProgress {
  placed: number;
  total: number;
  fertig: boolean;
}

/** Status der EINEN Sammeldrohne: idle → away → crateReady → (Öffnen) → idle. @req REQ-GJ-49 */
export type DroneRunStatus = 'idle' | 'away' | 'crateReady';

/**
 * Geschwistersektion zu `werkstatt` im Jam-Save (Datenmodell-Skizze Iter 6):
 * Ausbau-Ledger, Ladungskonto, Drohnenflug, Kiste, Relikte, Werkstück, Audio.
 * Zusätzlich `crateSeq` als eigener Ziehungs-Journal der Kisten (deterministisch
 * über Reloads — bewusst additiv gegenüber der Skizze, damit Loot ohne Reroll
 * reproduzierbar bleibt). // @req REQ-GJ-47..54
 */
export interface AusbauSave {
  upgrades: Record<AusbauProjectId, AusbauProjectProgress>; // @req REQ-GJ-48
  activeUpgradeProject: AusbauProjectId | null; // @req REQ-GJ-48
  droneCargoCharges: number; // @req REQ-GJ-47
  expedition: {
    // @req REQ-GJ-49
    status: DroneRunStatus;
    targetId: string | null;
    launchedAtMs: number | null;
    etaMs: number | null;
  };
  cratePending: boolean; // @req REQ-GJ-50
  relics: ReliktId[]; // max 6 · @req REQ-GJ-50
  loosePiece: { present: boolean; spawnedAtMs: number } | null; // @req REQ-GJ-51
  audioMuted: boolean; // @req REQ-GJ-53
  crateSeq: number; // Ziehungs-Journal (deterministisches Loot) · @req REQ-GJ-50
}

/** Ergebnis einer Kistenöffnung — entweder Bonusteile oder EIN Relikt. @req REQ-GJ-50 */
export type CrateResult =
  | { kind: 'parts'; amount: number }
  | { kind: 'relic'; relicId: ReliktId };

/**
 * Ausbau-Sicht für Selektoren — vollständig datenorientiert, styling-frei.
 * `remainingMs` ist die zum Snapshotzeitpunk restliche Flugzeit (away) bzw.
 * null. `blockedReason` nennt die MASCHINABLE Start-Ablehnung (null = frei).
 * @req REQ-GJ-47..54
 */
export interface AusbauView {
  projects: Array<{
    id: AusbauProjectId;
    placed: number;
    total: number;
    fertig: boolean;
    active: boolean;
  }>;
  activeProject: AusbauProjectId | null;
  partsPerProject: number;
  platformUnlocked: boolean;
  cargoCharges: number;
  cargoCapacity: number;
  expedition: {
    status: DroneRunStatus;
    targetId: string | null;
    remainingMs: number | null;
    targets: Array<{ id: string; label: string; flightTimeMs: number; unlocked: boolean }>;
    canLaunch: boolean;
    blockedReason: string | null;
  };
  cratePending: boolean;
  crateQuotaPercent: number;
  crateBonusSpan: readonly [number, number];
  relics: ReliktId[];
  relicRestCount: number;
  loosePiecePresent: boolean;
  audioMuted: boolean;
  /**
   * Repair R1/V-1 — monotoner Sitzungs-Zaehler je erfolgreichem Kisten-Oeffnen
   * (Zaehler-im-Snapshot-Bruecke zur Szene). SCHNITTSTELLENVERTRAG: Konsum
   * NUR bei vivid (gate.particles >= 2); calm bleibt bildstill und still.
   * Nicht persistiert — reinpraesentative Puls-Naht. // @req REQ-GJ-50
   */
  crateOpenedSeq: number;
}

/** Drohnenstart ist gegangen (exakt 1 Ladung, EIN Ziel). @req REQ-GJ-49 */
export interface DroneRunLaunchedEvent {
  kind: 'droneRunLaunched';
  targetId: string;
  launchedAtMs: number;
  etaMs: number;
  atMs: number;
}

/** ETA abgelaufen (Zeitvergleich) — die Fundkiste liegt auf der Plattform. @req REQ-GJ-49 */
export interface DroneRunArrivedEvent {
  kind: 'droneRunArrived';
  targetId: string;
  atMs: number;
}

/** Kisteninhalt enthüllt (deterministischer Wurf, Restpool-Disziplin). @req REQ-GJ-50 */
export interface CrateOpenedEvent {
  kind: 'crateOpened';
  result: CrateResult;
  atMs: number;
}

/** Werkstück eingesammelt (Hand oder Szene nach Ablauf). @req REQ-GJ-51 */
export interface LoosePieceTakenEvent {
  kind: 'loosePieceTaken';
  auto: boolean;
  atMs: number;
}

/** Gründungs-Plakette: migrierte gezündete Sterne, nichts verworfen. */
export interface FoundingPlaque {
  stars: number;
  labels: string[];
  createdAtMs: number;
}

/** Bilanz des Schrottfelds (SSOT hier, debrisField re-exportiert). */
export interface DebrisFieldStats {
  totalSpawned: number;
  visibleCount: number;
  silentSurplus: number;
  collectedCount: number;
}

/** Serialisierbare Iter-2-Container (Maps sind als Paarlisten abgelegt). */
export interface JamSaveIter2 {
  debris: { seq: number; chunks: OrbitChunk[]; stats: DebrisFieldStats };
  quest: MainQuestState;
  stations: { seq: number; installed: StationModule[]; dockedCounts: Array<[ModuleId, number]> };
  crew: { seq: number; members: CrewMember[] };
  expeditions: { seq: number; active: ExpeditionFlight | null; gallery: GalleryEntry[] };
  forge: { seq: number; coupons: Coupon[] };
  lightDay: { active: boolean; ledger: LightDayAdjustment[] };
  rng: { seed: number; draws: number };
}

/**
 * Savegame-Layout ab Iteration 2 (SAVE_VERSION_ITER2): die v1-Identikaet bleibt
 * vollstaendig erhalten (aelteste Pfade laden weiter), dazu das konsolidierte
 * Bauteile-Konto, die Gruendungs-Plakette und alle Meta-Loop-Zustaende.
 * Unbekannte Felder werden beim Laden bewusst ignoriert (Vorwaertskompatibel).
 */
export interface JamSaveV2 {
  /** 2 = Iteration-5-Stand (wird weiter gelesen), 3 = aktueller Writer. @req REQ-GJ-47..54 */
  v: 2 | 3;
  createdAt: number;
  lastSeenAt: number;
  photons: number;
  sparks: number;
  lifetimePhotons: number;
  tasksDoneCount: number;
  tasks: JamTask[];
  stars: SavedStar[];
  upgrades: { eggs: number; tether: number; mirror: number };
  ignitionStage: number;
  focus: { taskId: string; startedAtEpoch: number } | null;
  onboardingBeat: number;
  settings: { sense?: Sense; muted?: boolean };
  reserved: { otherGuardiansOnline: number };
  parts: number;
  lifetimeParts: number;
  founding: { plaques: FoundingPlaque[] };
  iter2: JamSaveIter2;
  /**
   * @req REQ-GJ-34..40 — Weltgedächtnis ADDITIV ab Iteration 4: fehlende
   * Werte erhalten Werksdefaults, KEIN Versionsbump, Roundtrip byte-stabil.
   */
  world?: WorldMemorySave;
  /**
   * @req REQ-GJ-41..46 — Werkstatt ADDITIV ab Iteration 5: fehlende Sektion
   * bedeutet Baselinestart 0 (historische Abschlüsse zählen nicht), kein
   * Durchbruch, keine Preference. KEIN Versionsbump, Roundtrip byte-stabil.
   */
  werkstatt?: WerkstattSave;
  /**
   * @req REQ-GJ-47..54 — Ausbau-/Drohnen-/Kisten-Sektion ADDITIV ab
   * Iteration 6: fehlende Felder erhalten Werksdefaults (Ledger leer,
   * Ladungen 0, keine Relikte, Expedition idle, Ton AN). Reader akzeptieren
   * v2 WEITERHIN (Alt-Save Iter 5 lädt unverändert inkl. Durchbruchszähler).
   */
  ausbau?: AusbauSave;
}

/**
 * Frisches Save im AKTUELLEN Layout (v3). Der historische Funktionsname bleibt
 * aus Stabilitatsgruenden bestehen; die Ausbau-Sektion startet leer und kalt,
 * Ton an. Kohrenz zur Normalisierung wird per Unit-Test gepinnt. // @req REQ-GJ-47..54
 */
export function createFreshSaveV2(now: number): JamSaveV2 {
  return {
    v: 3,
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
    parts: 0,
    lifetimeParts: 0,
    founding: { plaques: [] },
    iter2: {
      debris: { seq: 0, chunks: [], stats: { totalSpawned: 0, visibleCount: 0, silentSurplus: 0, collectedCount: 0 } },
      quest: {
        goalTitle: null,
        totalParts: 0,
        steps: [],
        contributedTotal: 0,
        completedAtMs: null,
        seq: 0,
      },
      stations: { seq: 0, installed: [], dockedCounts: [] },
      crew: { seq: 0, members: [] },
      expeditions: { seq: 0, active: null, gallery: [] },
      forge: { seq: 0, coupons: [] },
      lightDay: { active: false, ledger: [] },
      rng: { seed: 1, draws: 0 },
    },
    ausbau: {
      upgrades: {
        generator: { placed: 0, total: 3, fertig: false },
        cozyCorner: { placed: 0, total: 3, fertig: false },
        radioBench: { placed: 0, total: 3, fertig: false },
        starProjector: { placed: 0, total: 3, fertig: false },
      },
      activeUpgradeProject: null,
      droneCargoCharges: 0,
      expedition: { status: 'idle', targetId: null, launchedAtMs: null, etaMs: null },
      cratePending: false,
      relics: [],
      loosePiece: null,
      audioMuted: false,
      crateSeq: 0,
    },
  };
}

