// Zentrale Tuning-Konstanten der Studio-Iteration 1 („NACHTWACHE α · Fundament").
// Bewusste, protokollierte Ausnahme von der Zentralregel (studio/ITERATIONS.md §3.4):
// Isolation schlaegt Zentralitaet — der thesis-Build bleibt byteidentisch unberuehrt.
// Jede Konstante traegt ihre Bezugs-ID.

import type { Sense, ModuleId } from '../engine/simTypes.ts';
import { hashInt, hashString } from '../engine/rng.ts';

// --- Buehne -----------------------------------------------------------------
export const VIEW_W = 1600;
export const VIEW_H = 900;
export const DPR_MAX = 2;

// --- Weltanker (virtuelle Koordinaten, ITERATIONS.md §6.3) --------------------
export const ANCHOR_CORE = { x: 800, y: 560, r: 46 } as const;
export const ANCHOR_HATCH = { x: 868, y: 520 } as const;
export const ANCHOR_LANTERN = { x: 1395, y: 380 } as const;
export const ANCHOR_MIRROR = { x: 655, y: 610 } as const;
export const ANCHOR_TOWER = { x: 190, y: 330 } as const;
export const ANCHOR_TELESCOPE = { x: 1245, y: 300 } as const;

export const DOME = { cx: 800, cy: 210, rx: 720, ry: 260 } as const;
export const ROT_PERIOD_MS = 8 * 60 * 1000; // Kuppelrotation ~8 min

// --- Oekonomie ----------------------------------------------------------------
export const STAR_RATE = 1.0; // Photonen/s je gezuentdetem Stern // @req NJ-STARRATE
export const STAGE_RATE_BONUS = 0.5; // +50 % je Ignitionsstufe // @req NJ-STAGEBONUS
export const MOTH_SHARE = 0.5; // effektiver Abfluss ohne Drohnen // @req NJ-MOTE
export const CHARGE_BASE_VALUE = 1; // Photonen je Ladung

export const DRONE_TRIP_MS = 6000; // Basis-Rundflug // @req NJ-TRIP
export const DRONE_JITTER = 0.1;
export const TRIP_OUT_SHARE = 0.42;
export const TRIP_RETURN_SHARE = 0.38;
export const HARVEST_MIN_MS = 1000;
export const HARVEST_MAX_MS = 3000;
export const TETHER_SPEED_FACTOR = 0.85; // Reisezeit pro Stufe // @req NJ-TETHER
export const TETHER_SPEED_FLOOR = 0.35;
export const CAPACITY_BASE = 5;
export const CAPACITY_STEP = 2;
export const MAX_DRONES = 6; // ehrliches Alpha-Limit // @req NJ-EGGSCAP
export const MIRROR_VALUE_STEP = 0.25; // Ladungswert +25 % je Stufe // @req NJ-MIRROR

export const TAP_WINDOW_MS = 12000; // gleitendes Fenster // @req NJ-DEGRESS
export const TAP_BASE = 3;
export const TAP_DECAY = 0.85;
export const TAP_FLOOR = 0.5; // Boden > 0 — nie Nullstellung

export const OVERDRIVE_MS = 20000; // @req NJ-OVERDRIVE
export const OVERDRIVE_SPEED_DIVISOR = 3;
export const OVERDRIVE_CAP_MULT = 2;
export const OVERDRIVE_CAPTURE = 1.5; // Ladungswert-Bonus bei Abflug im Fenster

export const COMBO_WINDOW_MS = 90000;
export const COMBO_MAX_STEP = 8;

export const SPARKS_PER_TASK = 1; // @req NJ-SPARK
export const SPARK_MILESTONE_EVERY = 5;
export const SPARK_MILESTONE_BONUS = 2;

export const PRICE_EGGS_BASE = 25;
export const PRICE_EGGS_RATIO = 1.6;
export const PRICE_TETHER_BASE = 40;
export const PRICE_TETHER_RATIO = 1.8;
export const PRICE_MIRROR_BASE = 60;
export const PRICE_MIRROR_RATIO = 1.9;

export const IGNITION_COSTS = [5, 15, 40] as const; // Funken je Stufe // @req NJ-IGNITE

export const OFFLINE_MIN_GAP_MS = 10 * 60 * 1000; // AC-U4
export const OFFLINE_EFFICIENCY = 0.6;
export const OFFLINE_CAP_MS = 8 * 60 * 60 * 1000;

// --- Rituale & Dramaturgie -----------------------------------------------------
export const MEDITATION_AFTER_MS = 300000; // 5 min ohne Echo // @req NJ-MEDITATE
export const DAMPER_REPEAT_LIMIT = 6; // Session-Daempfer: nur Show // @req NJ-DEGRESS
export const FOCUS_RESTORE_CAP_MS = 4 * 60 * 60 * 1000;
export const BEAT_ADVANCE_DELAY_MS = 700;
export const NOTICE_TTL_MS = 6000;
export const RECENT_DONE_TTL_MS = 5000;

// --- Persistenz ------------------------------------------------------------------
export const SAVE_KEY = 'gamejam.nachtwache.v1';
export const SAVE_BACKUP_KEY = 'gamejam.nachtwache.v1.bak';
export const AUTOSAVE_DEBOUNCE_MS = 2000;

// --- Reiz-Matrix (ITERATIONS.md §8) -----------------------------------------------
export interface SenseProfile {
  readonly bgSpeed: number; // 0 = eingefroren
  readonly breatheDepth: number; // relativer Radius-Ausschlag
  readonly breathePeriodMs: number;
  readonly trailLen: number;
  readonly particleCap: number;
  readonly shakePx: number;
  readonly audioGain: number; // 0 = voellige Stille // @req NJ-SENSEGATE
  readonly floatStyle: 'static' | 'rise' | 'bounce';
  readonly twinkleShare: number;
  readonly moteVisRate: number;
}

export const SENSE_PROFILES: Record<Sense, SenseProfile> = {
  calm: {
    bgSpeed: 0,
    breatheDepth: 0.01,
    breathePeriodMs: 9000,
    trailLen: 0,
    particleCap: 0,
    shakePx: 0,
    audioGain: 0,
    floatStyle: 'static',
    twinkleShare: 0,
    moteVisRate: 0.15,
  },
  balanced: {
    bgSpeed: 0.25,
    breatheDepth: 0.02,
    breathePeriodMs: 4000,
    trailLen: 14,
    particleCap: 16,
    shakePx: 2,
    audioGain: 0.5,
    floatStyle: 'rise',
    twinkleShare: 0.35,
    moteVisRate: 0.6,
  },
  vivid: {
    bgSpeed: 1,
    breatheDepth: 0.03,
    breathePeriodMs: 4000,
    trailLen: 26,
    particleCap: 48,
    shakePx: 4,
    audioGain: 1,
    floatStyle: 'bounce',
    twinkleShare: 1,
    moteVisRate: 1,
  },
};

// Farben aus DESIGN_SYSTEM.md (lokale Duplikate — Isolation schlaegt DRY).
export const GW_COLORS = {
  bgDeep: '#0B0F17',
  bgVoid: '#070A10',
  card: '#121826',
  elevated: '#1A2234',
  textPrimary: '#F1F5F9',
  textSecondary: '#94A3B8',
  accent: '#38BDF8',
  reward: '#F59E0B',
  softHint: '#A78BFA',
  hairline: 'rgba(148, 163, 184, 0.12)',
} as const;

// --- Iteration 2 „AUSSENPOSTEN“ — Paket-A-Fundamente (Teil 1/3) ---------------
// Neue Req-Bande 20–29 (studio/ITERATIONS.md §3). Nur Schwellenwerte, keine Logik.

// @req REQ-GJ-20 — Schrottfeld: Sichtbarkeits-Deckel, Forget-Glow, stille Zone.
export const debris = {
  maxVisibleChunks: 24, // harte Obergrenze gleichzeitig sichtbarer Orbitbrocken (Auflage 5)
  nearGlowAfterMin: 45, // Nah-Gluehen beginnt ERST nach dieser Stille (einladen, nie vorwerfen)
  silentZoneShare: 0.35, // Anteil der Orbitbahn, der als stille Silhouetten-Zone reserviert bleibt
} as const;

// @req REQ-GJ-21 — Blitz-Auftraege: Mikro-Tat, degressiv, positiver Boden.
export const blitz = {
  windowSecMax: 120, // hartes Fenster-Maximum (<= 2 min) — Groessereres wird geklemmt
  yieldCurve: [5, 3, 1] as const, // Ertrag je Wiederholung: 5 -> 3 -> 1 -> bleibt 1
  floorYield: 1, // Garantie-Boden — niemals Nullstellung (NREF-Konstitution)
} as const;

// Auflage 3 — passive Quellen spiegeln einen Fokus-Abschluss hoechstens rudimentaer.
// @req REQ-GJ-28 (Session-Daempfer nutzt denselben Hierarchie-Anker)
export const yieldHierarchy = {
  idlePlusExpeditionMaxOfFocus: 0.25, // (Idle-Tropfeln + Expeditions-Ausbeute) <= 25 % eines Fokus-Abschlusses pro Stunde
  windowMs: 90000, // gleitendes Fenster der GETEILTEN Degressionsquelle (Auflage 1: Blitz + Direktabschluesse)
} as const;

// --- Iteration 2 „AUSSENPOSTEN“ — Paket-A-Fundamente (Teil 2/3: Progression) ----

// @req REQ-GJ-22 — Hauptziel-Baustelle: selbst benannte Schritte, begrenzte Slots.
export const mainQuest = {
  stepSlotsMax: 5, // maximale Zahl gleichzeitig benannter Zwischenschritte
  preserveInvestedOnRemap: true, // Umbenennen/Umoerdnen erhaelt investierte Bauteile
} as const;

export interface ModuleCatalogEntry {
  readonly label: string;
  readonly basePrice: number; // Preis der ERSTEN Kopie
  readonly degressionFactor: number; // 0<f<=1: jede weitere Kopie kontinuierlich guenstiger (keine Rabatt-Cliffs)
  readonly floorPrice: number; // absoluter Preis-Boden, immer >= 1 (nie Nullpreis)
}

// @req REQ-GJ-23 — Stationsmodule: Kauf → sichtbare Bauphase → permanentes Andocken.
export const modules = {
  buildPhaseTicks: 3, // sichtbare Bauphasen zwischen Kauf und Andockhandshake (>= 1)
  catalog: {
    werkstatt: { label: 'Werkstatt', basePrice: 80, degressionFactor: 0.9, floorPrice: 20 },
    greenhouse: { label: 'Gewächshaus-Kuppel', basePrice: 65, degressionFactor: 0.88, floorPrice: 16 },
    antenna: { label: 'Empfangsantenne', basePrice: 50, degressionFactor: 0.9, floorPrice: 12 },
    habitat: { label: 'Wohnmodul', basePrice: 95, degressionFactor: 0.92, floorPrice: 24 },
    labor: { label: 'Labor', basePrice: 120, degressionFactor: 0.93, floorPrice: 30 },
  } as const satisfies Record<ModuleId, ModuleCatalogEntry>,
} as const;

// @req REQ-GJ-24 — Crew: reine Atmosphaere ohne jeden Beduerfnisdruck.
export const crew = {
  rosterSize: 3, // Anfangsbesatz; Erweiterung (z. B. nach Dock-Zeremonie) via admitCrewMember
  wanderCadenceSec: 45, // Mindestabstand zwischen zwei Schlenderrunden je Mitglied
} as const;

// --- Iteration 2 „AUSSENPOSTEN“ — Paket-A-Fundamente (Teil 3/3: Meta-Loops) -------

/** Savegame-Version ab Iteration 2 (Bauteile-Konto, Plakette, Meta-Loops). */
export const SAVE_VERSION_ITER2 = 2 as const;

/**
 * Savegame-Version ab Iteration 6 (lebendige Werkstatt: Ausbau-Ledger,
 * Drohnen-Ladungskonto, Fundkisten, Relikte, Werkstück, Audio-Gate). Leser
 * akzeptieren weiterhin v2 (Iteration-5-Alt-Saves laden unverändert inkl.
 * erhaltenem Durchbruchszähler); der Writer schreibt ab jetzt v3.
 * @req REQ-GJ-47..54
 */
export const SAVE_VERSION_ITER6 = 3 as const;

// @req REQ-GJ-25 — Expedition: Chance VOR Start fix gewürfelt, ruht flug- und
// galerie-lang; Fund wartet unbegrenzt; KEIN Popup/Push im gesamten Pfad.
export const expedition = {
  durationRangeMin: [20, 45] as const, // gewürfelter Dauerbereich in GANZEN Minuten [min, max]
  relicChanceBase: 0.35, // Fundchance — einmal gewürfelt, danach unveränderlich
  rewardHoldForever: true, // Fund wartet ewig (strukturell: keine Verfallsroutine)
  launchCostParts: 6, // Einsatzkosten je Start (Leichter-Tag-fähig: Scope 'expeditionLaunch')
  relicValues: [8, 20, 60] as const, // Bauteile-Wert je Relikt-Rang (Schlicht/Schimmer/Gold)
} as const;

// @req REQ-GJ-26 — Coupon-Schmiede: Kostenanker an ECHTE Aufwandsgrößen gekoppelt
// (Auflage 7): schlicht ≈ zwei Blitz-Fenster, glänzend ≈ ein Fokus-Abschluss,
// golden ≈ ein ganzer Hauptziel-Schritt. Gutscheine tragen strukturbedingt
// KEIN Ablaufdatum.
export const forge = {
  tierCostAnchors: { schlicht: 4, glaenzend: 12, golden: 40 } as const,
  standardTemplates: 3, // Anzahl mitgelieferter Standardtextvorschläge
} as const;

// @req REQ-GJ-27 — Leichter Tag: halbiert SOFORT nur offene Kosten/Dauern der
// Whitelist; Verdientes (Bauteile, gedockte Module, Relikte, Gutscheine) bleibt
// unberührt; Abschaltung stellt die erfassten Originale still wieder her.
export const lightDay = {
  halfFactor: 0.5,
  scopeWhitelist: ['moduleBuild', 'expeditionLaunch', 'blitzCommit'] as const,
  /**
   * @req REQ-GJ-44 — Hürden-Faktor des Werkstatt-„Leichten Tags“: multipliziert
   * die nominale Aufgabenhürde (werkstatt.nominalTaskHurdleMs), sobald der
   * Kalendertag-Preference aktiv und heute gültig ist. Bewusst SEPARAT von
   * halfFactor gehalten, damit die beiden Tuningfragen unabhängig bleiben.
   */
  hurdleFactor: 0.5,
} as const;

// @req REQ-GJ-28 — Session-Dämpfer: lange reine Zuschaucherzeit senkt den
// Welttempel sanft (Halbwertszeit) und winkt EINMAL still zurück.
export const session = {
  passiveDampingHalfLifeMin: 4, // Halbwertszeit des Tempels beim reinen Zuschauen
  watchThresholdMin: 12, // ab dieser reinen Zuschauerzeit wird der Wink scharfgestellt
  returnWaveDelaySec: 20, // sanfte Verzögerung zwischen Schwelle und Wink
} as const;

// --- Iteration 2 „AUSSENPOSTEN“ — Paket B: Buehnen-Geometrie & Juice ----------
// Alle Darstellungs-Schwellenwerte des Dioramas leben HIER (Hartregel: keine
// Magic Numbers in Layern). Farben ausschliesslich via GW_COLORS-Tokenfamilie.

/** @req REQ-GJ-23 — Stationskorpus, Fenster, Antenne, Positionslichter, Dockpads. */
export const station = {
  cx: 800,
  cy: 556,
  hullRx: 252, // Halbbreite des Rumpfes
  hullTopY: 470,
  hullBottomY: 642,
  windowCols: 7,
  windowRows: 2,
  windowGapX: 56,
  windowYOff: [-38, 26] as const, // relativ zu cy
  windowR: 7,
  antennaTipDX: -168, // relativ zu cx/cy
  antennaTipDY: -196,
  beaconPeriodMs: 2600,
  beaconR: 4,
  posLightCount: 3,
  posLightPeriodMs: 14000,
  maxDrawableModules: 8,
  padAnglesDeg: [-152, -28, 152, 28] as const, // Dockpads um den Korpus
  padDist: 318,
  padRingRX: 34,
  padRingRY: 13,
  depotMouth: { x: 800, y: 676 } as const, // Laderaum-Muendung (Traktorziel)
} as const;

/** @req REQ-GJ-20 — Orbitbahn, Drift, Hitbox-Polster, Silhouetten-Zone. */
export const orbit = {
  cx: 800,
  cy: 520,
  rx: 660,
  ry: 236,
  driftPerRotDeg: 1.35, // effektiver Winkel += spinDir * rotDeg * Faktor
  chunkR: 5.2,
  depthNear: 1.18,
  depthFar: 0.78,
  hitPaddingPx: 44, // effektive Mindest-Hitbox in CSS-Pixeln (Auflage Interaktion)
  hitCoreRadius: 11,
  silentAlpha: 0.16,
  glowMaxAlpha: 0.85,
  glowRadiusMul: 4.6,
} as const;

/**
 * @req REQ-GJ-20/@req REQ-GJ-21 — Traktor-Zerlege-Choreographie.
 * vivid/balanced: Strahl → Splitter → Flug zum Lager → Puls, GesAMT < 1 s.
 * calm: nur Linienwechsel + statischer Wertmarker (keine Partikel).
 */
export const tractor = {
  beamMs: 200,
  splitMs: 160,
  flightMs: 420,
  settleMs: 180,
  shardsMin: 6,
  shardsMax: 10,
  beamWidth: 2.6,
  shardSpeed: 240,
  calmMarkerMs: 700,
} as const;
/** Summe vivid: 200+160+420+180 = 960 ms — hart unter der 1-s-Marke (Abnahme B2). */
export const TRACTOR_SEQUENCE_VIVID_MS =
  tractor.beamMs + tractor.splitMs + tractor.flightMs + tractor.settleMs;

/** @req REQ-GJ-22 — Baustellen-Anker und Wachstumsraster. */
export const growSite = {
  x: 470,
  y: 700,
  w: 240,
  h: 150,
  poleCount: 6,
  poleGapX: 34,
  craneSwingMs: 900,
  stakeAlpha: 0.35,
} as const;

/** @req REQ-GJ-25 — Expeditionsbogen: Pad, Rand-Tor, Scheitel, Taktstriche. */
export const expeditionPath = {
  padX: 812,
  padY: 452,
  gateX: 1540,
  gateY: 150,
  apexLift: 170,
  dashEveryPx: 30,
  shipR: 4.6,
  settleMs: 520,
  minuteTicksMax: 12,
} as const;

/** @req REQ-GJ-25 — Vitrine: Rahmen, Raster, Glimmstufen, Prozent-Einblendung. */
export const displayCase = {
  x: 1180,
  y: 690,
  w: 340,
  h: 168,
  cols: 4,
  rows: 2,
  plaqueCells: 2, // linke Zellen fuer Gruendungs-Plaketten (Migration A10)
  captionMaxChars: 40, // @req REQ-GJ-32 — Herkunfts-Caption, Laengenkappe
} as const;

/** @req REQ-GJ-26 — Schmiedeplatte: Glutbett, Banklampen, Amboss-Anker (Paket C). */
export const forgeSlab = {
  x: 150,
  y: 700,
  w: 250,
  h: 140,
  emberCount: 5,
  breathPeriodMs: 3600,
  sparkCarryPerSec: 2.5,
} as const;

// --- Iteration 3 „SEELE AN BOORD" — W1-Datenvertraege (Req-Band 30–33) ----------

/**
 * @req REQ-GJ-31 — Arbeitsplatz-Anker der Crew: STABILE Kennungen, einmal
 * zugewiesen, fuer immer gueltig. Die Engine kennt nur Ids und Zustaendigkeit —
 * Koordinaten/Pixel bleiben allein Sache der Darstellungsschicht (Paket W2).
 * `fallback` gilt, solange kein konkreter Platz gewaehlt wurde.
 */
export const workAnchors = {
  fallback: 'core',
  order: ['werkbank', 'greenhouse-posten', 'antenna-deck', 'labor-bank', 'habitat-lounge'] as const,
  /**
   * @req REQ-GJ-31 — Buehnenpunkte je Anker (virtuelle 1600x900). Abgeleitet
   * von bestaehigen Wahrzeichen (forgeSlab, growSite, ANCHOR_*), NICHT neu
   * erfunden; die Schilder haengen knapp daneben, nie auf dem Moebel.
   */
  stagePoints: {
    werkbank: { x: 275, y: 682 }, // ueber der Schmiedeplatte (forgeSlab-Mitte)
    'greenhouse-posten': { x: 590, y: 680 }, // oberhalb der Baustellen-Ankerzone
    'antenna-deck': { x: 596, y: 572 }, // Mastfuss neben dem Spiegelanker
    'labor-bank': { x: 978, y: 520 }, // rechtes oberes Rumpfabschnitt
    'habitat-lounge': { x: 640, y: 618 }, // linkes unteres Rumpfabschnitt
    core: { x: 742, y: 622 }, // Fallback: suedwestlich des Herzkerns
  } as const satisfies Record<string, { x: number; y: number }>,
};

/**
 * @req REQ-GJ-31 — Namensschild-Metriken. Lesbarkeit: Schrift >= 13 px in der
 * virtuellen Buehne (effektiv >= 11 px bei typischem Scale >= 0.85).
 */
export const nameplate = {
  fontPx: 13,
  padX: 8,
  padY: 4,
  height: 20,
  radius: 5,
  leaderLen: 7, // kleine Halteleine zum Ankerpunkt
  stackDy: 22, // Stapelversatz, teilt sich ein Anker
  stackMax: 3, // darueber seitlicher Versatz statt endloser Kette
  fadeInMs: 250, // balanced: EINMALiges Einblenden
  bobAmplitudePx: 2, // vivid: sanftes Bobbing, hart begrenzt
  bobPeriodMs: 3200,
  calmFillAlpha: 0.88, // calm: reduzierter Kontrast der PLATTE, Text bleibt klar
  markerDotR: 2.4, // Werkel-Marker (cyan), nur balanced/vivid
} as const;

/**
 * @req REQ-GJ-31 — Kaltstart-Beleuchtung „kuehles Atelier“. IDENTISCH in
 * allen drei Reiz-Modi (Beleuchtung != Animation); ausschliesslich Tokens
 * aus GW_COLORS (Slate-Rims, Cyan-Funktionslicht, KEIN Violett, Amber nur
 * wo bestaehige Waerme liegt). Hebt Schwarzanteil ~93 % -> <= 86 %.
 */
export const scene = {
  startLight: {
    ceilingLiftR: 620, // weicher Decken-Sweep uem Stationszentrum
    ceilingLiftAlpha: 0.2, // Slate-weiss, flach — keine Theaterbeleuchtung
    floorFallR: 420, // Falllicht um den Rumpfsockel
    floorFallAlpha: 0.13,
    hullRimInnerAlpha: 0.34, // Konturlicht an Hull-Ober-/Unterkanten
    hullRimLineWidth: 2,
    windowSheenAlpha: 0.42, // Innenfenster-Gluehen (kühl, ruhelage)
    windowSheenInset: 2.5,
    padSpotR: 74, // Bodenspot am Expeditionslandeplatz
    padSpotAlpha: 0.17,
    depotConeAlpha: 0.1, // schwacher Lichtkegel zur Laderampe
    cornerGuardAlpha: 0.5, // Ecken bleiben dunkel (Obsidian-Charakter)
  },
} as const;

/**
 * @req REQ-GJ-33 — Andock-Feier (Canvas-Seite). Timing-Hardcaps laut Konsens
 * Ziffer 5: Impuls 1 s, Banner maximal 3 s, danach still weg. Der Satz selbst
 * stammt aus dem Engine-Kit (arrivalNotices) und wird nur konsumiert.
 */
export const dockCelebration = {
  impulseMs: 1000, // Linear-Travel entlang der Hull — kein Partikelsturm
  bannerTtlMs: 3000,
  bannerMaxWidth: 520,
  bannerMaxLines: 2, // Wrap-Grenzbuffer (seltenes Event, gepuffert wiederverwendet)
  trailSamplePts: 72, // Polygonsampling der Hullkontur (einmal lazy berechnet)
  trailHeadLen: 0.16, // sichtbares Segmentfenster entlang der Kontur
} as const;

/** Wohlgeformtheitspruefung eines Ankers (Registry oben ist allein Quelle). */
export function isKnownWorkAnchor(id: string): boolean {
  return (
    id === workAnchors.fallback ||
    (workAnchors.order as readonly string[]).includes(id)
  );
}

/**
 * @req REQ-GJ-32 — Kuratierte Identitaets-Pools fuer Relikte. Alltagssprache,
 * selbsterklaerend (Auflage 5): Alltagsgegenstand + klarer Herkunftsort. Die
 * Herkunftszeilen sind fertige Phrasen — Grammatik bleibt garantiert heil.
 * Glueh-Wesen (Tier 1–3) ist rein kosmetisch und lehnt sich an den Rang an;
 * hier liegen KEINE Wirtschaftszahlen (Chancen/Werte unveraendert, Ziffer 2).
 */
// --- Iteration 4 „DIE WELT ERZAEHLT“ — K1 Weltgedaechtnis (Req-Band 34–40) -------
// Ausschliessliche Heimat ALLER Weltgedaechtnis-Schwellenwerte (Hartregel):
// Patina-Stufen, Wear-Grenzen, Fund-Chance, Heimkehr-Fenster, Saettigungs-
// kurve, Zündfenster und Himmelphasen — keine Magic Numbers in Systems/Engine.

/**
 * @req REQ-GJ-34 — Patina-Ledger: Summenschwellen der Stufen 0–5 im
 * Überschichten-Modell (nur Zuwachs aus echten Abschlüssen, nie Abnahme).
 */
export const world = {
  patina: {
    thresholds: [5, 15, 30, 50, 75] as const,
  },
  /** @req REQ-GJ-35 — Wear: Tick-Grenzen der Stufen 0–3 je gedocktem Modul. */
  wear: {
    levelBounds: [3600, 14400, 43200] as const, // ~1/4/12 Betriebsminuten @60fps
  },
  /** @req REQ-GJ-36 — Bodenfinde: seltene GRATIS-Gabe während echten Schlenderns. */
  groundFind: {
    chancePerWanderMinute: 0.3, // Wurf je voller Schlenderminute (deterministisch)
  },
  /** @req REQ-GJ-37 — Licht-Stufen: Heimkehr-Fenster vor Expeditions-Rückkehr. */
  light: {
    homecomingWindowMin: 5,
  },
  /** @req REQ-GJ-38 — Sättigung: weicher Selbst-Stopp der Inszenierung (kein Nag). */
  saturation: {
    risePerEvent: 0.18, // je Erst-Zündung / Fund-Pickup
    decayPerHour: 0.12, // Verhallen in Grundruhe
    cap: 0.9,           // ab hier dämpfen Ambient-Stufen still Richtung 'grund'
  },
  /** @req REQ-GJ-39 — Erst-Zündung: EINE Voll-Choreo je Kalendertag, scharf ab Dämmerung. */
  chain: {
    duskOffsetMin: 1020, // Minuten nach Tagesbeginn (= 17:00, im Dämmerungsband)
  },
  /** @req REQ-GJ-40 — Himmelstempo: Tagesphasen + Meteorabend-Gabe (~1 je 4 Tage). */
  sky: {
    phaseOffsets: { morgenEnd: 0.27, tagEnd: 0.66, daemmerungEnd: 0.8 },
    meteorCycleDays: 4,
  },
} as const;

/**
 * @req REQ-GJ-32 — Kuratierte Identitäts-Pools für Relikte. Alltagssprache,
 * selbsterklärend (Auflage 5): Alltagsgegenstand + klarer Herkunftsort. Die
 * Herkunftszeilen sind fertige Phrasen — Grammatik bleibt garantiert heil.
 * Glüh-Wesen (Tier 1–3) ist rein kosmetisch und lehnt sich an den Rang an;
 * hier liegen KEINE Wirtschaftszahlen (Chancen/Werte unveraendert, Ziffer 2).
 */

// --- Iteration 5 „DIE WERKSTATT“ — 1-Raum-Vertikalschnitt (Req-Band 41–46) -----
// Ausschließliche Heimat aller Werkstatt-Schwellenwerte (Hartregel: keine Magic
// Numbers in System/Engine). Parken statt Entfernen: das Gate nimmt den
// Altbestand der SICHTFLÄCHE auf; die Engine bleibt darunter regessionsfest.

/**
 * @req REQ-GJ-41 — Legacy-Gate: Default AUS parkt die Alt-Vollansicht (Panels,
 * Stations-Canvas, Weltgedächtnis-Bühne) aus der full-Modus-Komposition. Die
 * Engine toleriert ausgeschaltete Alt-Subsysteme: neue Werkstatt-Pfade führen
 * KEINE Alt-Nebenwirkungen aus, solange das Gate geschlossen ist; bestehende
 * Alt-APIs bleiben unverändert funktionsfähig (Suitenschutz).
 */
export const legacyStation = {
  enabled: false,
} as const;

/**
 * @req REQ-GJ-42..46 — Werkstatt-Kernwerte. Designentscheidungen (Startwerte
 * zum Ausprobieren, GAME_VISION §7), bewusst NUR hier änderbar.
 */
export const werkstatt = {
  /** @req REQ-GJ-46 — Durchbruch nach genau dieser Zahl echter Abschlüsse. */
  tasksToBreakthrough: 3,
  /** @req REQ-GJ-44 — Nominalhürde einer Aufgabe (Basis für die Halbierung). */
  nominalTaskHurdleMs: 600000,
  /** @req REQ-GJ-42 — Dauer der einmaligen, temporären Zeremonien-Phase. */
  ceremonyMs: 3000,
  /**
   * @req REQ-GJ-45 — Kurzes Aufblitzen JEDES regulären Abschlusses (unterhalb
   * der warmFeedback-Grenze). Der große Durchbruch behält ceremonyMs.
   */
  miniCeremonyMs: 900,
} as const;

/**
 * @req REQ-GJ-45 — Warmes Sofort-Feedback: obere Zeitgrenze (Designvertrag),
 * technisch abgesichert durch SYNCHRONE Completion-Zustellung im selben Tick.
 */
export const warmFeedback = {
  maxMs: 1000,
} as const;

// --- Iteration 6 „DIE LEBENDIGE WERKSTATT" — Ausbau, Drohne, Kisten -----------
// Ausschlieszliche Heimat aller neuen Schwellenwerte (Hartregel W8: keine Magic
// Numbers in Systems/Engine). Namen folgen dem Nutzer-Briefing; der Block der
// Drohnen-Ziele heisst bewusst `droneOps`, weil `expedition` seit Iteration 2
// belegt ist (Bauteile-Fluegte mit Galerie) und die beiden Oekonomien getrennt
// bleiben muessen.

/** @req REQ-GJ-48 — Vier Ausbauprojekte, jedes kostet genau so viele Bauteile. */
export const upgrades = {
  partsPerProject: 3,
} as const;

/**
 * @req REQ-GJ-47 — Aufgabengewichte: „Kleiner Schritt" und „Großer Brocken"
 * liefern pauschal je Währung; der Leichte-Tag-Faktor (lightDay.hurdleFactor)
 * multipliziert den Tagesertrag, mit garantierter Mindestauszahlung 1.
 */
export const weights = {
  small: { parts: 1, charges: 1 },
  big: { parts: 2, charges: 2 },
} as const;

/**
 * @req REQ-GJ-49 — Drohnen-Operationen: drei Ziele mit kurzen Echtzeit-
 * Fenstern; Ziel 1 ist immer verfügbar, die folgenden
 * `unlockedByRadioBenchCount` Ziele brauchen den fertigen Funktisch.
 * `cargoCapacityCharges` deckelt den Ladungslager (Sanfte Sättigung).
 */
export const droneOps = {
  targets: [
    { id: 'truemerfeld', label: 'Stilles Trümmerfeld', flightTimeMs: 75000 },
    { id: 'wettersatellit', label: 'Alter Wettersatellit', flightTimeMs: 110000 },
    { id: 'kometenschweif', label: 'Eis-Kometenschweif', flightTimeMs: 150000 },
  ] as const,
  unlockedByRadioBenchCount: 2,
  cargoCapacityCharges: 6,
} as const;

/**
 * @req REQ-GJ-50 — Fundkisten: transparente Klartext-Quote (Prozent Bauteile),
 * Bonus-Bauteil-Spanne für das LAUFENDE Projekt und die sechs dauerhaften
 * Relikte (Ziehung aus dem Restpool — Duplikate strukturell unmöglich).
 */
export const crates = {
  partsChancePercent: 55,
  partBonusMin: 1,
  partBonusMax: 2,
  relicIds: ['kompass', 'prisma', 'terrarium', 'sternkarte', 'uhrwerk', 'plaid'] as const,
} as const;

/** @req REQ-GJ-51 — Werkstück: die Szene sammelt nach dieser Frist selbst ein. */
export const loosePiece = {
  autoCollectMs: 8000,
} as const;

/**
 * @req REQ-GJ-53 — Audio-Grundstellung des zentralen Mute-Schalters:
 * standardmaeszig TON AN (false). EIN Gate routet jeden Cue.
 */
export const audioDefaults = {
  muted: false,
} as const;

// --- Iteration 4 „DIE WELT ERZAEHLT“ — K2 Canvas-Verkoerperung (Req-Band 34–40) --
// Ausschliessliche Heimat aller neuen Darstellungs-Schwellenwerte (Hartregel).

/** Feste Modulreihenfolge — allokationsfreie Iteration im Render-Sync. @req REQ-GJ-35 */
export const MODULE_ID_ORDER = ['werkstatt', 'greenhouse', 'antenna', 'habitat', 'labor'] as const satisfies readonly ModuleId[];

/**
 * @req REQ-GJ-35 — Crew-Koerper als Pfadfiguren: exakt zwei Posen ('werkeln'
 * gebeugt am Anker, 'schlendern' aufrecht zwischen Anker und Pausenzone).
 * Hauttoene bewusst NEUTRAL im Slate-Spektrum (keine Ethnie-Kodierung);
 * Figuren treten leicht seitversetzt neben die bestehenden Namensschilder.
 */
export const crewFigure = {
  footDropPx: 26, // Fusslinie unter dem Ankerpunkt (Platte bleibt frei)
  sideOffsetPx: 14, // Seitversatz zur Namensplatte
  fanGapPx: 13, // Staffelung mehrerer Figuren am selben Anker
  headR: 4.6,
  torsoW: 11,
  torsoH: 15,
  legLen: 9,
  leanWorkingDeg: 13, // 'werkeln': gebeugt Richtung Arbeitsflaeche
  strideTurnsMin: 1.6, // Schrittzyclen pro Weg (Klammer)
  strideTurnsMax: 3.4,
  armSwingLivePx: 4.5, // vivid: fluessiges Armpendel
  armSwingSoftPx: 1.6, // balanced: sanfter Mikro-Loop (250ms-Transitionen)
  swayPeriodMs: 3200, // vivides Gewichtsverlagern im Stand
  elbowBobPeriodMs: 2600, // werkeln: Ellbogen-Mikrohub
  curveLiftPx: 24, // Wegschloengerung Anker <-> Pausenzone
  skins: ['#cbd5e1', '#b7c3d6', '#adb9cf', '#c2ccdd', '#a3b2ca'] as const,
  suits: ['#243149', '#1f2a3d', '#2b3550'] as const,
  restSpots: [
    { x: 350, y: 612 },
    { x: 1108, y: 614 },
    { x: 516, y: 742 },
  ] as const, // Pausenzone (freie Buehnenflaechen, kein Moebelkonflikt)
} as const;

/**
 * @req REQ-GJ-35 — Bio-Architektur: Nutzbiospuren wachsen MONOTON mit der
 * Wear-Stufe (nie zurueck). Jitter deterministisch je Modul-INSTANZ; alle
 * Ornamente rein aus Pfaden, bewusst gewackelt statt 1px-Hairlines.
 */
export const bioArch = {
  jitterMaxPx: 3,
  jitterMaxRotDeg: 2.4,
  stainCount: 2,
  stainAlpha: 0.2,
  stickerAlpha: 0.5,
  antennaLen: 13,
  pipeArcR: 11,
  ventLines: 3,
  vineCoils: 2,
  wiggleBowPx: 1.6,
} as const;

/**
 * @req REQ-GJ-34 — Goldenes-Patina-Overlay: GEDAEMPFTES Bernstein (die volle
 * #F59E0B-Salienz bleibt der Belohnung reserviert — Gold-Kontrast-Reserve;
 * der Zeremonien-Peak bleibt die hellste warme Stelle der Welt).
 */
export const patinaVeil = {
  tint: '201, 148, 74', // weiches Messing-Amber, nie Signalfarbe
  edgeAlphas: [0, 0.05, 0.08, 0.11, 0.14, 0.17] as const, // Stufe 0..5
  ringAlphas: [0, 0.06, 0.1, 0.14, 0.18, 0.22] as const,
  deckAlphas: [0, 0.03, 0.05, 0.07, 0.09, 0.11] as const,
  sheenAlphaVivid: 0.05, // einziger Bewegungsanteil (vivid, sehr dezent)
  sheenPeriodMs: 6400,
} as const;

/**
 * @req REQ-GJ-37 — Chiaroscuro-Key-Licht: STATISCHE Stufen statt Pulse.
 * 'zeremonie' koppelt an die bestehende ForgeGlow-Glut (keine neue freie
 * Bernstein-Quelle), 'heimkehr' kuehlt am Landeplatz, 'grund' = Atelierruhe.
 */
export const keyLightCfg = {
  ceremonyTint: '214, 142, 64',
  ceremonyAlpha: 0.16,
  ceremonyReachPx: 360,
  ceremonyRimAlpha: 0.22,
  homecomingTint: '103, 196, 244',
  homecomingAlpha: 0.17,
  homecomingRxPx: 150,
  homecomingRyPx: 46,
} as const;

/** @req REQ-GJ-37 — Filmkorn: einmal statisch vorgerechnet, DPR-fest. */
export const filmGrain = {
  tileCssPx: 128,
  alpha: 0.045, // innerhalb der Vorgabe 0.03–0.06
} as const;

/**
 * @req REQ-GJ-40 — Himmelstheater: Milchstraszenband aus 3 geschichteten
 * Bogenschaemen (deterministische Punktwolken), Sternfunken ohne Quadrat-
 * pixel, Horizon-Airglow, Meteorabend deterministisch ueber den Abend
 * verteilt (reine Gabe — kein Countdown, kein Verlustfenster).
 */
export const skyTheatre = {
  ribbonCount: 3,
  dotCountPerRibbon: 54,
  starCount: 64,
  twinkleEveryNth: 3, // vivid-Twinkle-Subset
  bandTiltDeg: -6.5,
  ribbonGapY: 26,
  bandCenterY: { morgen: 148, tag: 196, daemmerung: 224, nacht: 246 } as const,
  bandAlpha: { morgen: 0.5, tag: 0.3, daemmerung: 0.75, nacht: 1 } as const,
  dotTints: {
    morgen: '214, 197, 255',
    tag: '226, 232, 240',
    daemmerung: '196, 181, 253',
    nacht: '241, 245, 249',
  } as const,
  backboneTints: {
    morgen: '125, 211, 252',
    tag: '148, 163, 184',
    daemmerung: '167, 139, 250',
    nacht: '148, 163, 184',
  } as const,
  airGlowY: 648,
  airGlowAlpha: { morgen: 0.05, tag: 0.03, daemmerung: 0.08, nacht: 0.06 } as const,
  meteorCount: 3,
  meteorWindows: [
    { start: 0.665, span: 0.032 },
    { start: 0.706, span: 0.03 },
    { start: 0.748, span: 0.034 },
  ] as const, // Bruchteile des Kalendertags (Daemmerung bis Abend)
  meteorLenPx: 190,
  meteorFrozenUFraction: 0.5, // calm: eingefrorene Bahnposition
} as const;

export const relicIdentity = {
  names: [
    'Verbogene Teetasse',
    'Glaskugel mit Riss',
    'Messingknopf',
    'Halbe Sternkarte',
    'Verrosteter Kompassring',
    'Knisternde Laterne',
    'Versilberte Schere',
    'Krummer Flaschenoeffner',
    'Thermosdeckel mit Kerbe',
    'Zahnrad aus Glas',
  ] as const,
  origins: [
    'aus dem Wrack der Meridian-7',
    'von der stillgelegten Bohrinsel Ost',
    'aus dem Gepaeckschacht von Schlepper 12',
    'von der Eisbucht-Boje 44',
    'aus dem Frachtraum des Lastkahns Ilse',
    'von der Wetterstation Klippe',
    'aus dem Segelfach der alten Faehre',
    'von der Signalboje Nebelhorn',
  ] as const,
} as const;

/**
 * @req REQ-GJ-36 — Bodenfinde auf der Buehne (K3): statische Stein-Markierungen
 * auf dem freien Vorboden, Hover-Ring (>= 44 CSS-Pixel wirksam) als einzige
 * Interaktions-Affordance. Ringfarben: warmer Bernsteinton nur in
 * balanced/vivid (salience), calm bekommt den neutralen Slate-Ring — statisch
 * in ALLEN Modi (kein Puls, keine Dauerbewegung).
 */
export const groundFindVisual = {
  bandX: [560, 1040] as const, // freier Vorboden zwischen Schmiede und Vitrine
  bandY: 742,
  jitterY: 10,
  stoneRx: 7,
  stoneRy: 4.6,
  hitRadiusPx: 44, // wirksame Mindest-Hitbox in CSS-Pixeln (Skala-kompensiert)
  ringWidthPx: 2,
  ringCalm: 'rgba(148, 163, 184, 0.35)',
  ringWarm: 'rgba(245, 158, 11, 0.35)',
  fill: '#1A2234',
  rim: 'rgba(148, 163, 184, 0.45)',
  fleckAlpha: 0.5,
} as const;

/**
 * Deterministische Buehnenposition eines Bodenunds (rein aus der Id — die
 * Szene entscheidet Positionen, die Engine kennt nur Ids). Zwei Hash-Anteile
 * streuen x/y innerhalb des Freibandens, sodass mehrere Funds kaum kollidieren.
 */
export function groundFindSpot(id: string): { x: number; y: number } {
  const u = hashInt(hashString(id), 91);
  const v = hashInt(hashString(id), 173);
  const [x0, x1] = groundFindVisual.bandX;
  const margin = groundFindVisual.stoneRx * 2;
  const x = x0 + margin + u * (x1 - x0 - margin * 2);
  const y = groundFindVisual.bandY + (v - 0.5) * groundFindVisual.jitterY;
  return { x, y };
}

