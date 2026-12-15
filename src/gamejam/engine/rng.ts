// Seedbarer, deterministischer Zufall (mulberry32) fuer platzierte Sterne
// und harmlose kosmetische Variation. Keine Loot-Mechanik (Charta).

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stabile String-Hash-Basis (fnv1a-artig) fuer index-abhaengige Slot-Jitter. */
export function hashInt(value: number, salt = 0): number {
  let h = 0x811c9dc5 ^ salt;
  let x = value | 0;
  for (let i = 0; i < 4; i++) {
    h ^= x & 0xff;
    h = Math.imul(h, 0x01000193);
    x >>>= 8;
  }
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export function hashString(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
