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
 */
export const OKAFOR = {
  workCx: 0.205,
  /** Mitte des Schlender-Korridors (pendelt ± Korridorhälfte darum). */
  strollMidCx: 0.33,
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
