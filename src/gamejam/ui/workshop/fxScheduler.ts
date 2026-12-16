// @req REQ-GJ-53 — Wake-Entscheidung fuer die FX-Zeichenschleife (Repair R2/V-2).
//
// Die Schleife terminiert sich selbst, sobald der ParticlePool leergezeichnet
// ist (Performance-Gesetz). Spaeter ausgeloeste Bursts muessen sie deshalb
// gezielt reanimieren — aber NUR dann, wenn tatsaechlich kein Frame haengt.

/**
 * Soll eine frische Enqueue-Kante den Ruhezustand der FX-Schleife beenden?
 *
 * Vertrag:
 * - Laufender Loop: bleibt voellig unberuehrt (immer false) — ein zweiter
 *   RAF-Wurf waere ein Doppelloop und liefe doppelt so schnell.
 * - Stillstand + Enqueue (queued > 0): genau EIN Wake pro Kante.
 * - Stillstand ohne Enqueue (queued <= 0): weiter schlafen.
 *
 * Guard-Token-Muster: Das Token ist der RAF-Handle der Szene (0 = frei,
 * != 0 = belegt). Entscheiden und Belegen erfolgen SYNCHRON hintereinander
 * im selben Hauptthread-Tick (Beratung -> sofortiger requestAnimationFrame),
 * sodass zwischen zwei Enqueue-Kanten kein Interleave ein Zweit-Wake
 * erzeugen kann: Die naechste Kante sieht das belegte Token und verzichtet.
 *
 * "calm konsumiert nie": Beratungsstellen liegen ausschliesslich hinter dem
 * Sensory-Gate (gate.particles >= 2); im calm-Modus wird nie beraten.
 */
export function shouldWake(running: boolean, queued: number): boolean {
  return !running && queued > 0;
}
