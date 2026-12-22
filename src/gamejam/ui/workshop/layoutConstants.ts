// Normalisierte Buehnen-Geometrie fuers 1-Raum-Vertikalschnitt-Diorama.
// Alle Angaben sind Bruchteile der Raumtafelkante (2720x1530) und dienen als
// dokumentierte Tuning-Konstanten — keine Magie in den Komponenten.
// // @req REQ-GJ-42..46

/** Seitenverhaeltnis der Raumtafeln (Breite / Hoehe). */
export const PLATE_RATIO = 2720 / 1530;

/** Absolute Tafelmasse in Quellpixeln (fuer die Cover-Herleitung). */
export const PLATE_SIZE = { w: 2720, h: 1530 } as const;

/** Asset-Pfade exakt wie freigegeben (7 PNGs, sonst nichts). */
export const WORKSHOP_ASSETS = {
  emergencyPlate: '/gamejam/assets/rooms/workshop-cutaway-emergency.png',
  warmPlate: '/gamejam/assets/rooms/workshop-cutaway-warm.png',
  okaforWorking: '/gamejam/assets/characters/okafor-at-bench-working.png',
  okaforStrolling: '/gamejam/assets/characters/okafor-strolling-profile.png',
  drone: '/gamejam/assets/props/drone-collector-hover.png',
  starfield: '/gamejam/assets/environment/starfield-deep-space.png',
} as const;

/**
 * ============================================================================
 * DACHFENSTER-GEOMETRIE (REQ-GJ-52) — Herleitung statt Behauptung
 * ============================================================================
 *
 * Das Dachoberlicht ist KEIN einzelnes achsenparalleles Rechteck, sondern
 * eine TREPPUNG von vier geneigten Glasscheiben, die der Dachneigung folgend
 * nach oben rechts steigen. Das fruehere WINDOW_OPENING
 * {x:0.447, y:0.243, w:0.128, h:0.062} spannte eine grosse Box UEBER das
 * gesamte Ensemble; die dunklen Dachziegel-Zwickel ZWISCHEN den Scheiben
 * fielen mit in den Clip — das war der "schwarze Balken".
 *
 * Die vier Panes wurden am 2026-12-16 vermessen: Differenzbild
 * (warm vs. emergency) ortet beleuchtetes Glas eindeutig, orthogonale
 * Transekte (dx/dy-Abtastung, 2-4px Raster) pinnen jede Kante auf das
 * letzte Sample mit Delta >= 40 vor einem stabilen Nulllauf (>= 3 Samples).
 * Ergebnisse in Quellpixeln der 2720x1530-Tafel:
 *
 *   Pane alpha (Entluftungsschiene):  x 1380..1424, y 309..323
 *   Pane delta (mittlere Scheibe):    x 1412..1524, y 346..360
 *   Pane beta  (Hauptglas, Sprossen): x 1358..1473, y 379..429
 *   Pane gamma (untere linke):        x 1156..1273, y 438..464
 *
 * Normalisierung: Bruchteile der Tafelkante, konservativ 4px Innenrand
 * je Kante (niemals Uebergriff auf Rahmenholz — der Fehlermodus des alten
 * Constants war Ueberdeckung, nicht Unterdeckung).
 */
export const SKYLIGHT_PANES = [
  { id: 'alpha', x: 1380 / 2720, y: 309 / 1530, w: 44 / 2720, h: 14 / 1530 },
  { id: 'delta', x: 1412 / 2720, y: 346 / 1530, w: 112 / 2720, h: 14 / 1530 },
  { id: 'beta', x: 1358 / 2720, y: 379 / 1530, w: 115 / 2720, h: 50 / 1530 },
  { id: 'gamma', x: 1156 / 2720, y: 438 / 1530, w: 117 / 2720, h: 26 / 1530 },
] as const;

export type SkylightPane = (typeof SKYLIGHT_PANES)[number];

/**
 * Klassische Cover-Fit-Herleitung (gleiches Mathe wie CSS object-cover):
 * scale = max(vw/pw, vh/ph); Offsets zentrieren den Ueberhang symmetrisch.
 * Rueckgabe erlaubt, beliebige Tafel-Anteile exakt auf Screenpixel zu mappen.
 */
export interface CoverLayout {
  scale: number;
  drawW: number;
  drawH: number;
  offX: number;
  offY: number;
}

export function coverLayout(viewW: number, viewH: number): CoverLayout {
  const scale = Math.max(viewW / PLATE_SIZE.w, viewH / PLATE_SIZE.h);
  const drawW = PLATE_SIZE.w * scale;
  const drawH = PLATE_SIZE.h * scale;
  return { scale, drawW, drawH, offX: (viewW - drawW) / 2, offY: (viewH - drawH) / 2 };
}

/** Tafel-lokales Rechteck (Anteile) -> Screenpixel-Rechteck. */
export function plateRectToScreen(
  lay: CoverLayout,
  rect: { x: number; y: number; w: number; h: number },
): { x: number; y: number; w: number; h: number } {
  return {
    x: lay.offX + rect.x * lay.drawW,
    y: lay.offY + rect.y * lay.drawH,
    w: rect.w * lay.drawW,
    h: rect.h * lay.drawH,
  };
}

/** Tafel-lokaler Punkt (Anteile) -> Screenpixel-Punkt. */
export function platePointToScreen(lay: CoverLayout, nx: number, ny: number): { x: number; y: number } {
  return { x: lay.offX + nx * lay.drawW, y: lay.offY + ny * lay.drawH };
}

// ---------------------------------------------------------------------------
// SZENEN-ANKER — Buehnenpunkte fuer Bloecke, Partikel-Bursts und Drohne.
// Jeweils (cx, cy, r) bzw. (cx, cy) in Tafel-Anteilen. Die alten Hotspot-
// Aktivzonen sind mit der Iter-5/6-Interaktion entfallen.
// ---------------------------------------------------------------------------

/** Pendelleuchte ueber der Werkbank — Erwachens-Kern (Zeremonie). */
export const BENCH_LAMP = { cx: 0.315, cy: 0.3, r: 0.075 } as const;

/** Generatorkessel — Durchbruchs-Impulszentrum (vivid). */
export const GENERATOR_CORE = { cx: 0.575, cy: 0.5, r: 0.09 } as const;

/**
 * Okafor-Anker: Fuszpunkt auf der Diele links der Bank, Blickrichtung rechts
 * zur Werkflaeche. Hoehe relativ zur Buehnenhoehe (quadratische Source 2048^2).
 * W4-REMAPPUNG (REQ-GJ-114): workCx zeigt jetzt in den FREIEN Bodenkorrider
 * (siehe OKAFOR_FLOOR_CORRIDOR) — Stand VOR der Bank, nie auf ihrem Amboss.
 */
export const OKAFOR = {
  workCx: 0.42, // Bank-Lock innerhalb des Boden-Korridors // @req REQ-GJ-114
  /** Mitte des Schlender-Korridors (pendelt ± Korridorhälfte darum). */
  strollMidCx: 0.44,
  footY: 0.795,
  heightFrac: 0.35,
} as const;

/** Andockplatz auf der Rampe unten rechts + Anflugbahn der Sammeldrohne. */
export const DOCK = {
  padCx: 0.8,
  padCy: 0.735,
  hoverCy: 0.655,
  entryCx: 1.08,
  entryCy: 0.42,
  sizeFrac: 0.115,
} as const;

/**
 * PHASE 2 W4 (REQ-GJ-66) — FUNDKISTEN-ANKER: Die wartende Kiste sitzt auf der
 * Landeplattform, sichtbar LINKS der geparkten Drohne. Anteile der Tafel-
 * kanten; additiv — die Pane-/Cover-Mathe oben bleibt unberuehrt.
 */
export const CRATE = {
  cx: 0.665, // Tafelbreite, Mitte des Kistenmotivs // @req REQ-GJ-66
  bottomY: 0.752, // Unterkante auf der Plattform-Marke // @req REQ-GJ-66
  w: 0.056, // Breitenanteil der Kisten-Box // @req REQ-GJ-66
  h: 0.062, // Hoehenanteil der Kisten-Box // @req REQ-GJ-66
} as const;

/**
 * REPARIER-REGEL (Nutzerbug „Kiste liess sich nicht oeffnen“): Bei schmalen
 * Viewports liegt die Cover-Tafel breiter als die Buehne (negatives offX) —
 * der Kisten-Anker wanderte samt Klickzone aus dem Viewport. Diese reine
 * Funktion klemmt die Kisten-BOX horizontal in Tafel-Anteilen so, dass ihre
 * Screenlage links UND rechts jeweils mind. `marginPx` vom Buehnenrand
 * entfernt bleibt; Vertikalachse und Motivgroesse bleiben unberuehrt (die
 * Kiste klebt weiter an der Plattform-Marke). Bei grossen Viewports ergibt
 * sich exakt die unbehandelte Grundlage. // @req REQ-GJ-66
 */
export interface CrateBoxFractions {
  left: number; // Tafel-Anteil der linken Kante // @req REQ-GJ-66
  top: number; // Tafel-Anteil der oberen Kante // @req REQ-GJ-66
  width: number; // Tafel-Anteil der Breite // @req REQ-GJ-66
  height: number; // Tafel-Anteil der Hoehe // @req REQ-GJ-66
}

export function clampedCrateBox(params: {
  offX: number; // Cover-Offset X der Tafel auf der Buehne (px) // @req REQ-GJ-66
  drawW: number; // gezeichnete Tafelbreite (px) // @req REQ-GJ-66
  viewW: number; // sichtbare Buehnenbreite (px) // @req REQ-GJ-66
  marginPx: number; // geforderter Mindestseitenabstand (px) // @req REQ-GJ-66
}): CrateBoxFractions {
  const baseLeft = CRATE.cx - CRATE.w / 2;
  const lower = (params.marginPx - params.offX) / params.drawW;
  const upper = (params.viewW - params.marginPx - params.offX) / params.drawW - CRATE.w;
  const left = Math.min(Math.max(baseLeft, lower), Math.max(lower, upper));
  return { left, top: CRATE.bottomY - CRATE.h, width: CRATE.w, height: CRATE.h };
}

// ---------------------------------------------------------------------------
// PHASE 2 W1 — DIEGETISCHE HOTSPOTS (REQ-GJ-63). Vier unsichtbare Klick-
// Zonen als normierte Tafelkoordinaten (Anteile der 2720x1530-Tafel),
// platziert ueber dieselbe Buehnen-Geometrie wie die Ebenen darunter.
// Additiv: Die Pane-/Cover-Mathe oben bleibt unberuehrt.
// ---------------------------------------------------------------------------

/** Okafor-Gangkorridor: Anteil der Tafelbreite des Schlender-Wegs von der
 *  Werkbank Richtung Raummitte (hinaus und zurueck, ease-in-out). // @req REQ-GJ-63
 *  W4-REMAPPUNG (REQ-GJ-114): Spannweite gemessen ab NEUEM workCx bis zum
 *  fernen Korridorrand — Ziel bleibt identisch: das andere Ende des Gehwegs. */
export const OKAFOR_WALK = {
  spanCx: 0.04, // workCx 0.42 -> Gang-Ende 0.46 = cxMax // @req REQ-GJ-114
} as const;

/** Diegetische Hotspot-Rechtecke in Tafelkoordinaten. // @req REQ-GJ-63 */
export const DIEGETIC_HOTSPOTS = {
  /** Werkbank links-mitte (Bankfront + Pendelleuchte). // @req REQ-GJ-63 */
  werkbank: { x: 0.03, y: 0.22, w: 0.19, h: 0.64 },
  /** Generatorkessel Raummitte-rechts am Motiv. // @req REQ-GJ-63 */
  generator: { x: 0.5, y: 0.34, w: 0.19, h: 0.46 },
  /** Okafor: sein Animationsbereich um Werkbank und Gang. // @req REQ-GJ-63 */
  // Phase 6 UI-1: an den freien Bodenkorridor (0.41..0.46) angeglichen —
  // schlanker Klickstreifen um cx 0.435 statt flacher Werkbank-Deckfläche.
  // // @req REQ-GJ-114
  okafor: { x: 0.405, y: 0.44, w: 0.06, h: 0.42 },
  /** Landeplattform mit Rampe rechts. // @req REQ-GJ-63 */
  landeplattform: { x: 0.68, y: 0.52, w: 0.24, h: 0.4 },
} as const;

// ---------------------------------------------------------------------------
// PHASE 6 W4 — OKAFOR-BODEN-KORRIDOR (REQ-GJ-114). Okafor steht/laeuft
// ausschliesslich auf FREIEM Werkstattboden: nie auf der Werkbank-(Amboss-)/
// Generatorsokkel-Grafik. Die Motive sind ins Tafel-PNG eingebrannt; die
// einzigen messbaren Proxy-Rechtecke stammen aus den Hotspot-Vermessungen
// plus den Anker-Kreisradien. Herleitung in genau zwei Schritten:
//   1) BENCH_GFX_RECT = werkbank-Hotspot (x 0.03..0.22) vereinigt mit der
//      Pendelleuchten-Schwinge BENCH_LAMP.cx +/- r (0.240..0.390) — die Lampe
//      haengt mittig VOR der Bankfront, die Platte reicht also mindestens
//      bis unter die Leuchtenachse; konservativ + 0.02 Freistellung ->
//      linker Korridorrand 0.41.
//   2) GENERATOR_PEDESTAL_RECT = generator-Hotspot (x 0.50..0.69) vereinigt
//      mit GENERATOR_CORE-Reichweite cx-r (0.485..0.665); Sockelfusz liegt
//      in dieser Achse, konservativ - 0.02 Freistellung -> rechter Rand 0.46.
// ---------------------------------------------------------------------------

/** Verbotene Grafik-Rechtecke (Tafel-Anteile) — einzige Wahrheitsquelle. // @req REQ-GJ-114 */
export const OKAFOR_FORBIDDEN_RECTS = {
  bench: { x: 0.03, y: 0.22, w: 0.36, h: 0.64 }, // 0.03..0.39 inkl. Lampenschwinge
  generatorPedestal: { x: 0.485, y: 0.34, w: 0.205, h: 0.46 }, // 0.485..0.69
} as const;

/** Frei normierte Bodenzone (Tafel-Anteile) zwischen beiden Verbotsrects. // @req REQ-GJ-114 */
export const OKAFOR_FLOOR_CORRIDOR = {
  cxMin: 0.41,
  cxMax: 0.46,
  cyFoot: 0.795, // bisherige Fusshoehe — gleiche Bodentiefe, nur freies Fleckchen
} as const;

/**
 * Reiner Clamps: haelt einen Buehnenpunkt strikt im freien Boden-Korridor.
 * cx wird auf [cxMin, cxMax] geklemmt, cy exakt auf die Korridor-Bodentiefe
 * gesetzt (ein Stockwerk, keine vertikalen Exkursionen). // @req REQ-GJ-114
 */
export function clampToCorridor(cx: number, _cy: number = OKAFOR_FLOOR_CORRIDOR.cyFoot): {
  cx: number;
  cy: number;
} {
  const clampedCx = Math.min(
    OKAFOR_FLOOR_CORRIDOR.cxMax,
    Math.max(OKAFOR_FLOOR_CORRIDOR.cxMin, cx),
  );
  return { cx: clampedCx, cy: OKAFOR_FLOOR_CORRIDOR.cyFoot };
}

// ---------------------------------------------------------------------------
// PHASE 7 W6 — STATIONS-ANKER-CHIPS (REQ-GJ-120). Duemme Rand-Chips ueber
// den Buehnen-Motiven; Zentren als Anteile der Buehnen-Box (links/top),
// bewusst RANDNAH und abseits der Diegetic-Hotspot-Zonen (Werkbank-Chip
// ueber der Lampe, Generator-Chip ueber dem Sockel, Rampe rechts oberhalb
// der Plattform, Projektor frei oben rechts). Dokumentierte Tuning-Kon-
// stanten wie oben — keine Magie in der Komponente.
// ---------------------------------------------------------------------------

export type WorkshopAnchorId = 'generator' | 'workbench' | 'ramp' | 'projector';

/** Chip-Zentren (Anteile der Buehnen-Box) je Anker. // @req REQ-GJ-120 */
export const ANCHOR_POSITIONS: Readonly<Record<WorkshopAnchorId, { left: number; top: number }>> = {
  generator: { left: 0.5, top: 0.24 }, // ueber dem Generatorsokkel // @req REQ-GJ-120
  workbench: { left: 0.12, top: 0.2 }, // neben der Pendelleuchte // @req REQ-GJ-120
  ramp: { left: 0.86, top: 0.46 }, // rechts oberhalb der Landeplattform // @req REQ-GJ-120
  projector: { left: 0.93, top: 0.2 }, // freie Wand oben rechts // @req REQ-GJ-120
};
