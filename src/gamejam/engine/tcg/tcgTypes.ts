// tcgTypes — Typen der Aether-Chronik (Stufe 1): reine Domänen-Definitionen
// ohne Logik. Die Konfigurationswerte leben ausschliesslich in
// `config/jamParameters.ts` (Block `tcg`); dieses Modul liefert nur die
// Typ- und Union-Vokabeln, die sowohl die Konfiguration als auch die
// Engine-Module gemeinsam sprechen. Kein Import-Zirkel: jamParameters
// importiert DIESES Modul, die Engine liest jamParameters.
// // @req REQ-TCG-02, REQ-TCG-04

/** Seltenheit einer Sammelkarte. // @req REQ-TCG-02 */
export type TcgRarity = 'common' | 'rare' | 'epic' | 'legendary'; // @req REQ-TCG-02

/** Fraktion einer Karte (3 Fraktionen + Neutral). // @req REQ-TCG-02 */
export type TcgFaction = 'bastion' | 'kaskade' | 'schwarm' | 'neutral'; // @req REQ-TCG-02

/** Die fuenf Schluesselwoerter der Kampf-Engine (Stufe 2). // @req REQ-TCG-02 */
export type TcgKeyword = 'waechter' | 'durchschlag' | 'kaskade' | 'aura' | 'echo'; // @req REQ-TCG-02

/** Kartenart: Wesen (ATK/HP) oder Zauber (numerischer Effekt). // @req REQ-TCG-02 */
export type TcgCardKind = 'creature' | 'spell'; // @req REQ-TCG-02

/** Eine Karte des 60er-Kernsets (Datensatz, keine Logik). // @req REQ-TCG-02 */
export interface TcgCardConfig {
  id: string; // stabile Slug-Id // @req REQ-TCG-02
  name: string; // Anzeigename // @req REQ-TCG-02
  faction: TcgFaction; // @req REQ-TCG-02
  rarity: TcgRarity; // @req REQ-TCG-02
  kind: TcgCardKind; // @req REQ-TCG-02
  cost: number; // Energie-Kosten 1..7 // @req REQ-TCG-02
  attack: number; // ATK (Wesen) bzw. 0 (Zauber) // @req REQ-TCG-02
  health: number; // HP (Wesen) bzw. 0 (Zauber) // @req REQ-TCG-02
  keywords: readonly TcgKeyword[]; // @req REQ-TCG-02
  text: string; // Klartext-Effekt (NWO-Textlimit) // @req REQ-TCG-02
  /** Welle der Karte (1 = Kernset, 2 = Welle II nach Boss 5). // @req REQ-TCG-18 */
  wave?: 1 | 2; // @req REQ-TCG-18
}

/** Pack-Stufe des Boosters. // @req REQ-TCG-03 */
export type TcgPackKind = 'standard' | 'fraction' | 'prismatic'; // @req REQ-TCG-03

/** Seltenheits-Anker einer garantierten Ziehungsposition. // @req REQ-TCG-03 */
export type TcgPullFloor = 'any' | 'rarePlus' | 'epicPlus' | 'legendary'; // @req REQ-TCG-03

/** Eine gezogene Karte im Ritual-Ergebnis (mit Foil-Flag). // @req REQ-TCG-03 */
export interface TcgPull {
  cardId: string; // @req REQ-TCG-03
  foil: boolean; // @req REQ-TCG-03
  melted: boolean; // true = Ueberkopie, sofort zu Staub geschmolzen // @req REQ-TCG-03
  dustGained: number; // Schmelz-Ertrag dieser Kopie (0 bei normaler Aufnahme) // @req REQ-TCG-03
}

/** Ergebnis einer Pack-Oeffnung: Zuege + Pity/Wildcard-Nebenwirkungen. // @req REQ-TCG-03 */
export interface TcgPackOpening {
  pulls: readonly TcgPull[]; // @req REQ-TCG-03
  dustGained: number; // Summe der Schmelz-Ertraege // @req REQ-TCG-03
  wildcardWon: TcgRarity | null; // Siegelring-Wildcard dieses Packs (oder null) // @req REQ-TCG-03
}

/** Tages-Haendler-Angebot: eine Karte, ein Preis, einmal kaufbar. // @req REQ-TCG-05 */
export interface TcgMerchantOffer {
  cardId: string; // @req REQ-TCG-05
  price: number; // Marken-Preis // @req REQ-TCG-05
  sold: boolean; // heute bereits gekauft? // @req REQ-TCG-05
}

/**
 * Sammlungs-Zweig des v4-Saves (ADDITIVER `tcg`-Ast): Waehrungen, Sammlung,
 * Foil-Zaehler, Pack-Journal (Seed+Seq), Pity-Zaehler, Wildcard-Stock und
 * die Idempotenz-Ledger der Oekonomie-Bruecke. Defaults gelten identisch
 * in ventureSave (Normalize aelterer v4-Staende).
 * // @req REQ-TCG-04
 */
export interface TcgState {
  marks: number; // Marken // @req REQ-TCG-04
  dust: number; // Staub // @req REQ-TCG-04
  /** Besitz je Karten-Id (Playset-Counts). // @req REQ-TCG-04 */
  owned: Record<string, number>; // @req REQ-TCG-04
  /** Foil-Besitz je Karten-Id (kosmetisch, separat gezaehlt). // @req REQ-TCG-04 */
  foiled: Record<string, number>; // @req REQ-TCG-04
  packsOpened: number; // Gesamtjournal der geoeffneten Packs // @req REQ-TCG-04
  packsSinceEpic: number; // harter Pity Epic // @req REQ-TCG-04
  packsSinceLegendary: number; // harter Pity Legendary // @req REQ-TCG-04
  packsIntoWildCycle: number; // 0..everyNPacks-1 Richtung naechster Wildcard // @req REQ-TCG-04
  wildcards: { epic: number; legendary: number }; // eingelöster Wunsch-Wildcards // @req REQ-TCG-04
  prismaticTokens: number; // geschenkte Prismatic-Booster (Leitstern-Etappen) // @req REQ-TCG-04
  packSeed: number; // deterministischer RNG-Saatbeginn // @req REQ-TCG-04
  packSeq: number; // Ziehungsposition im Stream (Journal-Idiom) // @req REQ-TCG-04
  /** Bezahlte Viertelstunden-Einheiten je dayKey (Marks-Ledger). // @req REQ-TCG-04 */
  quarterUnitsPaidByDay: Record<string, number>; // @req REQ-TCG-04
  /** Bezahlte Ueberlauf-Staub-Einheiten je dayKey. // @req REQ-TCG-04 */
  overflowDustUnitsByDay: Record<string, number>; // @req REQ-TCG-04
  kickoffDays: string[]; // dayKeys mit bezahltem Auftakt // @req REQ-TCG-04
  pulseDays: string[]; // dayKeys mit bezahltem Takt-Bonus // @req REQ-TCG-04
  splitDays: string[]; // Ledger-Keys `split:<gid>` mit bezahltem Split-Abschluss // @req REQ-TCG-04
  introPackDays: string[]; // dayKeys mit gekauftem 55-M-Einstiegs-Pack // @req REQ-TCG-04
  merchantSoldKeys: string[]; // Ledger-Keys `<dayKey>:<cardId>` verkaufter Angebote // @req REQ-TCG-04
  /** Stufe 2: gespeicherte Decks (max. 3, exakt 15 Karten). // @req REQ-TCG-09, REQ-TCG-16 */
  savedDecks: readonly TcgSavedDeck[]; // @req REQ-TCG-16
  activeDeckId: string | null; // null = Starter-Deck aktiv // @req REQ-TCG-16
  bossVictories: string[]; // Ledger-Keys `boss:<id>` der Erst-Siege // @req REQ-TCG-16
  giftPacks: { standard: number; fraction: number; prismatic: number }; // Gratis-Pack-Token // @req REQ-TCG-16
  cardBacks: string[]; // kosmetische Kartenruecken (Ids) // @req REQ-TCG-16
  battleSeed: number; // Kampf-RNG-Saat // @req REQ-TCG-16
  battleSeq: number; // Kampf-Nonce (Journal-Idiom) // @req REQ-TCG-16
  /** Stufe 3: Endspiel-Domäne. // @req REQ-TCG-23 */
  sealsWon: string[]; // Ledger-Keys `seal:<id>` der Siegel-Siege // @req REQ-TCG-23
  prismFrames: string[]; // Karten-Ids mit Prismatik-Rahmen (kosmetisch) // @req REQ-TCG-23
  milestoneLedger: string[]; // beanspruchte Meilenstein-Keys // @req REQ-TCG-23
  bountyDays: string[]; // dayKeys mit bezahltem Boss-Kopfgeld // @req REQ-TCG-23
  activeCardBack: string | null; // gewählter Kartenrücken // @req REQ-TCG-23
  activeBoardStyle: string | null; // gewählter Brett-Stil // @req REQ-TCG-23
}

/** Ein gespeichertes Deck (15 Karten-Ids mit Wiederholungen). // @req REQ-TCG-09 */
export interface TcgSavedDeck {
  id: string; // stabile Id // @req REQ-TCG-09
  name: string; // Klartext-Name // @req REQ-TCG-09
  cards: readonly string[]; // exakt 15 // @req REQ-TCG-09
}

/** Frischer TCG-Zweig: Starter-Deck initialisiert, alle Zaehler 0. // @req REQ-TCG-04 */
export function createFreshTcgState(seed: number, starterCardIds: readonly string[]): TcgState {
  const owned: Record<string, number> = {}; // @req REQ-TCG-04
  for (const id of starterCardIds) {
    owned[id] = (owned[id] ?? 0) + 1; // @req REQ-TCG-04
  }
  return {
    marks: 0, // @req REQ-TCG-04
    dust: 0, // @req REQ-TCG-04
    owned, // @req REQ-TCG-04
    foiled: {}, // @req REQ-TCG-04
    packsOpened: 0, // @req REQ-TCG-04
    packsSinceEpic: 0, // @req REQ-TCG-04
    packsSinceLegendary: 0, // @req REQ-TCG-04
    packsIntoWildCycle: 0, // @req REQ-TCG-04
    wildcards: { epic: 0, legendary: 0 }, // @req REQ-TCG-04
    prismaticTokens: 0, // @req REQ-TCG-04
    packSeed: seed >>> 0, // @req REQ-TCG-04
    packSeq: 0, // @req REQ-TCG-04
    quarterUnitsPaidByDay: {}, // @req REQ-TCG-04
    overflowDustUnitsByDay: {}, // @req REQ-TCG-04
    kickoffDays: [], // @req REQ-TCG-04
    pulseDays: [], // @req REQ-TCG-04
    splitDays: [], // @req REQ-TCG-04
    introPackDays: [], // @req REQ-TCG-04
    merchantSoldKeys: [], // @req REQ-TCG-04
    savedDecks: [], // @req REQ-TCG-16
    activeDeckId: null, // @req REQ-TCG-16
    bossVictories: [], // @req REQ-TCG-16
    giftPacks: { standard: 0, fraction: 0, prismatic: 0 }, // @req REQ-TCG-16
    cardBacks: [], // @req REQ-TCG-16
    battleSeed: seed >>> 0, // @req REQ-TCG-16
    battleSeq: 0, // req REQ-TCG-16
    sealsWon: [], // @req REQ-TCG-23
    prismFrames: [], // @req REQ-TCG-23
    milestoneLedger: [], // @req REQ-TCG-23
    bountyDays: [], // @req REQ-TCG-23
    activeCardBack: null, // @req REQ-TCG-23
    activeBoardStyle: null, // @req REQ-TCG-23
  };
}
