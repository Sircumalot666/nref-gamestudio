// hash — minimale deterministische Hash-Utility (Phase 2, W3/W5): FNV-1a
// 32 bit mit festem Offset-Basis-Wert. Kein Zufall, keine Abhaengigkeit:
// gleiches Input => gleiches vorzeichenfreies 32-Bit-Integer, stabil ueber
// Sessions und Plattformen (IEEE-754- und Math.imul-Determinismus).
// Nutzung: Loot-Journal-Seed (Save-Seed + journalisierte Ziehungs-Nummer,
// REQ-GJ-65) und Signal-Bauteil-Ziehung (hashInt(nextSignalAtMs), REQ-GJ-67).
// // @req REQ-GJ-65, REQ-GJ-67

/** FNV-1a 32-Bit-Offset-Basis (fester Startwert — kein Zufall). */
const FNV_OFFSET_32 = 0x811c9dc5; // @req REQ-GJ-65
/** FNV-1a 32-Bit-Primzahl (fester Multiplikator). */
const FNV_PRIME_32 = 0x01000193; // @req REQ-GJ-65

/**
 * Deterministischer FNV-1a-32-Hash eines Strings: vorzeichenfreies
 * 32-Bit-Integer (0 bis 2^32 - 1), kein Zufallsanteil.
 * // @req REQ-GJ-65
 */
export function hashString(input: string): number {
  let h = FNV_OFFSET_32;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, FNV_PRIME_32);
  }
  return h >>> 0; // @req REQ-GJ-65
}

/**
 * Wie hashString, akzeptiert Zahlen ueber ihre kanonische Dezimal-
 * Darstellung — hashInt(273600) === hashString('273600').
 * // @req REQ-GJ-67
 */
export function hashInt(input: number | string): number {
  return hashString(String(input)); // @req REQ-GJ-67
}
