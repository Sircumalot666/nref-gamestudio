// bannerQueue — reine Verschiebe-Diskiplin der Kapitel-/Rang-Banner-Queue
// (Rescue-Pass, REQ-GJ-77): nimmt STRENG FIFO den ersten SCHTBAREN Kopf
// aus der Warteschlange — unresolvierbare Keys (z. B. unbekannte Kapitel-
// Ids) werden dabei still verzehrt, Blockieren der Nachfolger ist damit
// unmoeglich (Head-of-Line-Blocking behoben: schnell aufeinanderfolgende
// Enqueues springen keinen sichtbaren Key ueber). Die Anzeige selbst
// bleibt seriell: EIN Key gleichzeitig, Nachruecken erst nach Dismiss.
// // @req REQ-GJ-77

/** Resultat eines Verschiebe-Schritts. // @req REQ-GJ-77 */
export interface BannerShiftResult {
  /** Erster anzeigbarer Key oder null, wenn nichts Sichtbares wartet. */ // @req REQ-GJ-77
  key: string | null; // @req REQ-GJ-77
  /** Anzahl insgesamt veraucherter Kopfknoten (inkl. des Treffers). */ // @req REQ-GJ-77
  consumed: number; // @req REQ-GJ-77
}

/**
 * Verschiebt vom Kopf der Queue bis zum ersten Key, dessen Aufloesung
 * NICHT null ergibt; unresolvierte Koepfe zaehlen als verzehrt. Rein
 * funktional bezueglich `resolve` (keine Nebenwirkungen erwartet),
 * deterministisch, referenzunabhaengig. // @req REQ-GJ-77
 */
export function shiftNextDisplayable(
  queue: readonly string[],
  resolve: (key: string) => unknown,
): BannerShiftResult { // @req REQ-GJ-77
  let consumed = 0; // @req REQ-GJ-77
  while (consumed < queue.length) { // @req REQ-GJ-77
    const candidate = queue[consumed]; // @req REQ-GJ-77
    if (resolve(candidate) !== null) { // @req REQ-GJ-77
      return { key: candidate, consumed: consumed + 1 }; // @req REQ-GJ-77
    }
    consumed += 1; // @req REQ-GJ-77
  }
  return { key: null, consumed }; // @req REQ-GJ-77
}
