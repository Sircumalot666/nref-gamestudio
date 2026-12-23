// combat — reine, deterministische 3-Slot-Kampf-Engine der Aether-Chronik
// (Stufe 2). ALLE Zuege sind Pure-Funktionen ueber einen immutable
// CombatState; der EINZIGE Zufall ist das Anfangs-Mischen (Seed + Nonce,
// Journal-Idiom) — danach herrscht vollkommene Determinismus (Boss-Zuege
// laufen nach fixem Telegrafie-Zyklus). Schluesselwoerter: Waechter,
// Durchschlag, Kaskade, Aura, Echo. // @req REQ-TCG-10, REQ-TCG-11

import { tcg } from '../../config/jamParameters.ts';
import { cardById } from './collection.ts';
import { mulberry32 } from './packs.ts';

// --- Entities --------------------------------------------------------------------

/** Eine Kreatur auf dem Brett (Basiswerte + temporärer Zustand). // @req REQ-TCG-11 */
export interface BattleCreature {
  uid: number; // stabile Instanz-Id // @req REQ-TCG-11
  cardId: string; // @req REQ-TCG-11
  baseAtk: number; // @req REQ-TCG-11
  baseHp: number; // @req REQ-TCG-11
  armor: number; // persoenliche Ruestung (Aegis-Kuppel) // @req REQ-TCG-11
  attackedThisTurn: boolean; // @req REQ-TCG-10
}

/** Eine Brettseite: 3 Slots + Held. // @req REQ-TCG-11 */
export interface BattleSide {
  slots: (BattleCreature | null)[]; // @req REQ-TCG-11
  hp: number; // @req REQ-TCG-10
  armor: number; // Held-Ruestung (stapelbar) // @req REQ-TCG-10
}

/** Zielwahl eines Angriffs/Zaubers. // @req REQ-TCG-11 */
export type BattleTarget =
  | { kind: 'boss' } // @req REQ-TCG-11
  | { kind: 'minion'; uid: number } // @req REQ-TCG-11
  | { kind: 'ally'; uid: number } // @req REQ-TCG-11
  | { kind: 'allySelf' } // Held heilen // @req REQ-TCG-11
  | { kind: 'none' }; // ziellose Zauber // @req REQ-TCG-11

/** Der gesamte Kampfzustand (immutable transportiert). // @req REQ-TCG-10 */
export interface CombatState {
  turn: number; // 1-basiert // @req REQ-TCG-10
  phase: 'mulligan' | 'playing' | 'attack' | 'won' | 'lost'; // @req REQ-TCG-10
  player: BattleSide; // @req REQ-TCG-11
  enemy: BattleSide; // Boss-Minions (Drohnen etc.) // @req REQ-TCG-11
  boss: { cfgId: string; name: string; hp: number; maxHp: number; armor: number; atk: number; cycleIdx: number; phase: 'single' | 'bastion' | 'storm' }; // @req REQ-TCG-12, REQ-TCG-17
  hand: string[]; // Karten-Ids // @req REQ-TCG-10
  deck: string[]; // Ziehstapel (fertig gemischt) // @req REQ-TCG-10
  energy: number; // @req REQ-TCG-10
  reserved: number; // Reserve-Kristalle // @req REQ-TCG-10
  cardsPlayedThisTurn: number; // Kaskade-Zaehler // @req REQ-TCG-11
  mulliganUsed: boolean; // @req REQ-TCG-10
  seals: readonly string[]; // aktive Herausforderungs-Siegel // @req REQ-TCG-19
  log: readonly string[]; // Kampf-Log (Klartext) // @req REQ-TCG-14
  winner: 'player' | 'boss' | null; // @req REQ-TCG-10
  nextUid: number; // Instanz-Zaehler (persistent im State) // @req REQ-TCG-11
}

// --- Schluesselwort-Tabellen (Karten-Id -> Mechanik) -------------------------------

/** Aura-Betraege je Karte (kontinuierlich auf Nachbarn). // @req REQ-TCG-11 */
const AURA_TABLE: Readonly<Record<string, { atk?: number; hp?: number }>> = {
  'bastion-kommandantin': { atk: 1 }, // @req REQ-TCG-11
  'bastion-chronistin': { hp: 1 }, // @req REQ-TCG-11
  'bastion-sonnenthrone': { atk: 2 }, // @req REQ-TCG-11
  'kaskade-monsoonpriesterin': { atk: 1 }, // @req REQ-TCG-11
  'kaskade-aetherbrunnen': { hp: 1 }, // @req REQ-TCG-11
  'kaskade-oceanarchivarin': { atk: 1 }, // @req REQ-TCG-11
  'schwarm-nagetreiber': { atk: 1 }, // @req REQ-TCG-11
  'schwarm-herdstimme': { atk: 1 }, // @req REQ-TCG-11
  'schwarm-vegetativesnetz': { hp: 1 }, // @req REQ-TCG-11
  'neutral-teleskoptechniker': { hp: 1 }, // @req REQ-TCG-11
  'w2-bastion-kathedrale': { hp: 1 }, // @req REQ-TCG-18
  'w2-kaskade-tiefenkoenigin': { hp: 2 }, // @req REQ-TCG-18
  'w2-schwarm-ewigmutter': { atk: 1 }, // @req REQ-TCG-18
};

/** Echo-Effekte bei Zerstoerung. // @req REQ-TCG-11 */
export type EchoFn = (state: Draft, source: BattleCreature) => void;
export const ECHO_TABLE: Readonly<Record<string, EchoFn>> = {
  'bastion-feldscher': (draft) => { healHero(draft, 2); }, // @req REQ-TCG-11
  'bastion-obsidanwacht': (draft) => { damageBossRaw(draft, 4); }, // @req REQ-TCG-11
  'kaskade-nebelweber': (draft) => { healHero(draft, 2); }, // @req REQ-TCG-11
  'kaskade-tiefseekolonie': (draft) => { drawCards(draft, 2); }, // @req REQ-TCG-11
  'kaskade-urquell': (draft) => { healHero(draft, 6); }, // @req REQ-TCG-11
  'schwarm-parasier': (draft) => { damageBossRaw(draft, 1); }, // @req REQ-TCG-11
  'schwarm-koeniginwisper': (draft) => { summonToken(draft, 'Brutling', 2, 2, 1); }, // @req REQ-TCG-11
  'schwarm-mutterschwarm': (draft) => { summonToken(draft, 'Brutling', 3, 2, 1); }, // @req REQ-TCG-11
  'neutral-versorgungsdrohne': (draft) => { drawCards(draft, 1); }, // @req REQ-TCG-11
  'w2-bastion-gildenmeister': (draft) => { drawCards(draft, 2); }, // @req REQ-TCG-18
  'w2-kaskade-ewigquell': (draft) => { healHero(draft, 8); }, // @req REQ-TCG-18
  'w2-schwarm-brutkoenig': (draft) => { summonToken(draft, 'Brutling', 2, 2, 1); }, // @req REQ-TCG-18
  'w2-schwarm-ewigmutter': (draft) => { summonToken(draft, 'Brutling', 3, 2, 1); }, // @req REQ-TCG-18
};

/** Zauber-Wirkung je Karte. // @req REQ-TCG-11 */
type SpellFn = (draft: Draft, magnitude: number, target: BattleTarget) => void;
const SPELL_TABLE: Readonly<Record<string, SpellFn>> = {
  'bastion-signalhorn': (draft, mag) => { buffTeam(draft, 1, 0, mag); }, // +1 ATK alle (mag nominell) // @req REQ-TCG-11
  'bastion-reparatur': (draft, mag, target) => { healTarget(draft, mag, target); }, // @req REQ-TCG-11
  'bastion-mauerdurchbruch': (draft, mag, target) => { dealDamage(draft, mag, target, false); }, // @req REQ-TCG-11
  'bastion-aegiskuppel': (draft, mag) => { buffTeam(draft, 0, Math.round(mag / 4), 0); }, // +Ruestung alle // @req REQ-TCG-11
  'kaskade-sturzstrom': (draft, mag, target) => { dealDamage(draft, Math.max(1, mag - 3), target, false); drawCards(draft, 1); }, // mag=6: 3 Schaden + Karte // @req REQ-TCG-11
  'kaskade-heiltrank': (draft, mag, target) => { healTarget(draft, mag, target); }, // @req REQ-TCG-11
  'kaskade-gezeitenspeer': (draft, mag, target) => { dealDamage(draft, mag, target, false); }, // @req REQ-TCG-11
  'kaskade-echoschleier': (draft, mag, target) => { dealDamage(draft, mag, target, false); }, // @req REQ-TCG-11
  'kaskade-tsunaedikt': (draft, mag) => { damageAllEnemyMinions(draft, mag); }, // @req REQ-TCG-11
  'kaskade-zeitfluss': (draft, mag) => { drawCards(draft, 2); healHero(draft, Math.max(1, mag - 6)); }, // mag=10 // @req REQ-TCG-11
  'schwarm-gifthieb': (draft, mag, target) => { dealDamage(draft, mag, target, false); }, // @req REQ-TCG-11
  'schwarm-brutgrube': (draft, mag) => { summonToken(draft, 'Sporenling', 2, 1, 1); void mag; }, // @req REQ-TCG-11
  'schwarm-sauresprenge': (draft, mag, target) => { dealDamage(draft, mag, target, false); }, // @req REQ-TCG-11
  'schwarm-implosionsritus': (draft, mag, target) => { dealDamage(draft, Math.max(1, mag - 3), target, false); drawCards(draft, 1); }, // mag=13 // @req REQ-TCG-11
  'neutral-aetherlinse': (draft) => { drawCards(draft, 2); }, // @req REQ-TCG-11
  'w2-bastion-ritterrufer': (draft) => { summonToken(draft, 'Turmwache', 2, 2, 2); }, // @req REQ-TCG-18
  'w2-bastion-ramschart': (draft, mag, target) => { dealDamage(draft, mag, target, false); }, // @req REQ-TCG-18
  'w2-kaskade-nebelruf': (draft) => { drawCards(draft, 2); }, // @req REQ-TCG-18
  'w2-kaskade-maelstrom': (draft, mag) => { damageAllEnemyMinions(draft, mag); }, // @req REQ-TCG-18
  'w2-schwarm-giftwolke': (draft, mag) => { damageAllEnemyMinions(draft, mag); }, // @req REQ-TCG-18
  'w2-schwarm-saeurespucker': (draft, mag, target) => { dealDamage(draft, mag, target, false); }, // @req REQ-TCG-18
  'w2-neutral-sternkarte': (draft, mag) => { drawCards(draft, 1); healHero(draft, Math.max(1, mag - 3)); }, // mag=5 // @req REQ-TCG-18
  'w2-neutral-aetherschleier': (draft, mag) => { buffTeam(draft, 0, Math.round(mag / 3), 0); }, // +3 Ruestung alle // @req REQ-TCG-18
};

/** Ziel-Optionen eines Zaubers (UI-Fuehrung). // @req REQ-TCG-11 */
export function spellTargetOptions(cardId: string): readonly ('boss' | 'minion' | 'ally' | 'self' | 'none')[] {
  switch (cardId) { // @req REQ-TCG-11
    case 'bastion-reparatur':
    case 'kaskade-heiltrank':
      return ['ally', 'self']; // @req REQ-TCG-11
    case 'bastion-mauerdurchbruch':
    case 'kaskade-gezeitenspeer':
    case 'kaskade-echoschleier':
    case 'schwarm-gifthieb':
    case 'schwarm-sauresprenge':
      return ['boss', 'minion']; // @req REQ-TCG-11
    case 'kaskade-sturzstrom':
    case 'schwarm-implosionsritus':
      return ['boss', 'minion']; // @req REQ-TCG-11 — Schaden + Nebenwirkung automatisch
    case 'bastion-signalhorn':
    case 'bastion-aegiskuppel':
    case 'kaskade-tsunaedikt':
    case 'kaskade-zeitfluss':
    case 'schwarm-brutgrube':
    case 'neutral-aetherlinse':
    case 'w2-bastion-ritterrufer':
    case 'w2-kaskade-nebelruf':
    case 'w2-kaskade-maelstrom':
    case 'w2-schwarm-giftwolke':
    case 'w2-neutral-sternkarte':
    case 'w2-neutral-aetherschleier':
      return ['none']; // @req REQ-TCG-11, REQ-TCG-18
    case 'w2-bastion-ramschart':
    case 'w2-schwarm-saeurespucker':
      return ['boss', 'minion']; // @req REQ-TCG-18
    default:
      return ['none']; // @req REQ-TCG-11
  }
}

// --- Mutable Arbeits-Klon (intern; nach aussen immer immutable Copies) -------------

export interface Draft extends CombatState {
  log: string[]; // @req REQ-TCG-14
  player: BattleSide; // @req REQ-TCG-11
  enemy: BattleSide; // @req REQ-TCG-11
  hand: string[]; // @req REQ-TCG-10
  deck: string[]; // @req REQ-TCG-10
  boss: CombatState['boss']; // @req REQ-TCG-12
  nextUid: number; // @req REQ-TCG-11
}

function clone(state: CombatState): Draft {
  return {
    ...state, // @req REQ-TCG-10
    player: { ...state.player, slots: state.player.slots.map((c) => (c ? { ...c } : null)) }, // @req REQ-TCG-11
    enemy: { ...state.enemy, slots: state.enemy.slots.map((c) => (c ? { ...c } : null)) }, // @req REQ-TCG-11
    boss: { ...state.boss }, // @req REQ-TCG-12
    hand: [...state.hand], // @req REQ-TCG-10
    deck: [...state.deck], // @req REQ-TCG-10
    log: [...state.log], // @req REQ-TCG-14
    nextUid: state.nextUid, // @req REQ-TCG-11
  };
}

function freeze(draft: Draft): CombatState {
  return draft as CombatState; // @req REQ-TCG-10 — Draft ist strukturell ein CombatState
}

// --- Effekt-Bausteine -------------------------------------------------------------

function healHero(draft: Draft, amount: number): void {
  const cfg = tcg.combat; // @req REQ-TCG-10
  draft.player.hp = Math.min(cfg.playerHp, draft.player.hp + Math.max(0, Math.floor(amount))); // @req REQ-TCG-11
  draft.log.push(`Held heilt ${Math.floor(amount)}.`); // @req REQ-TCG-14
}

function healTarget(draft: Draft, amount: number, target: BattleTarget): void {
  if (target.kind === 'allySelf') { healHero(draft, amount); return; } // @req REQ-TCG-11
  if (target.kind !== 'ally') return; // @req REQ-TCG-11
  const creature = findAlly(draft, target.uid); // @req REQ-TCG-11
  if (creature === null) return; // @req REQ-TCG-11
  creature.baseHp += Math.max(0, Math.floor(amount)); // @req REQ-TCG-11
  draft.log.push(`${creatureName(draft, creature)} heilt ${Math.floor(amount)}.`); // @req REQ-TCG-14
}

function buffTeam(draft: Draft, atk: number, armor: number, _mag: number): void {
  for (const creature of livingAllies(draft)) {
    creature.baseAtk += atk; // @req REQ-TCG-11
    creature.armor += armor; // @req REQ-TCG-11
  }
  draft.log.push(atk > 0 ? `Deine Kreaturen erhalten +${atk} ATK.` : `Deine Kreaturen erhalten +${armor} Ruestung.`); // @req REQ-TCG-14
}

function drawCards(draft: Draft, count: number): void {
  for (let i = 0; i < count; i += 1) {
    const next = draft.deck.shift(); // @req REQ-TCG-10
    if (next === undefined) { draft.log.push('Der Stapel ist leer.'); return; } // @req REQ-TCG-10
    if (draft.hand.length >= tcg.combat.handCap) { draft.log.push('Hand voll — Karte vergeht ehrlich.'); continue; } // @req REQ-TCG-10
    draft.hand.push(next); // @req REQ-TCG-10
  }
}

function summonToken(draft: Draft, name: string, count: number, atk: number, hp: number): void {
  for (let i = 0; i < count; i += 1) {
    const slot = draft.player.slots.findIndex((c) => c === null); // @req REQ-TCG-11
    if (slot < 0) { draft.log.push('Kein freier Slot — Beschwörung verpufft.'); return; } // @req REQ-TCG-11
    draft.player.slots[slot] = { uid: draft.nextUid++, cardId: `token-${name.toLowerCase()}`, baseAtk: atk, baseHp: hp, armor: 0, attackedThisTurn: true }; // @req REQ-TCG-11
    draft.log.push(`${name} (${atk}/${hp}) erscheint.`); // @req REQ-TCG-14
  }
}

function damageAllEnemyMinions(draft: Draft, amount: number): void {
  for (const creature of livingEnemies(draft)) {
    applyDamageToCreature(draft, creature, amount, false); // @req REQ-TCG-11
  }
}

/** Schaden an Ziel (Boss oder Minion); durchschlag umgeht Ruestung+Intercept. // @req REQ-TCG-11 */
function dealDamage(draft: Draft, amount: number, target: BattleTarget, pierce: boolean): void {
  if (amount <= 0) return; // @req REQ-TCG-11
  if (target.kind === 'boss') {
    damageBossRaw(draft, amount, pierce); // @req REQ-TCG-11
    return; // @req REQ-TCG-11
  }
  if (target.kind === 'minion') {
    const creature = findEnemy(draft, target.uid); // @req REQ-TCG-11
    if (creature !== null) applyDamageToCreature(draft, creature, amount, pierce); // @req REQ-TCG-11
  }
}

function damageBossRaw(draft: Draft, amount: number, pierce = false): void {
  const dealt = pierce ? amount : Math.max(0, amount - draft.boss.armor); // @req REQ-TCG-11
  draft.boss.armor = pierce ? draft.boss.armor : Math.max(0, draft.boss.armor - amount); // @req REQ-TCG-11
  draft.boss.hp = Math.max(0, draft.boss.hp - dealt); // @req REQ-TCG-11
  draft.log.push(`Boss erleidet ${dealt} Schaden.`); // @req REQ-TCG-14
  if (draft.boss.hp <= 0) { draft.phase = 'won'; draft.winner = 'player'; draft.log.push('Sieg!'); } // @req REQ-TCG-10
}

function applyDamageToCreature(draft: Draft, creature: BattleCreature, amount: number, pierce: boolean): void {
  const effective = pierce ? amount : Math.max(0, amount - creature.armor); // @req REQ-TCG-11
  creature.armor = pierce ? creature.armor : Math.max(0, creature.armor - amount); // @req REQ-TCG-11
  creature.baseHp -= effective; // @req REQ-TCG-11
  draft.log.push(`${creatureName(draft, creature)} nimmt ${effective} Schaden.`); // @req REQ-TCG-14
  if (creature.baseHp <= 0) destroyCreature(draft, creature); // @req REQ-TCG-11
}

function destroyCreature(draft: Draft, creature: BattleCreature): void {
  const side = draft.player.slots.includes(creature) ? draft.player : draft.enemy; // @req REQ-TCG-11
  const idx = side.slots.findIndex((c) => c !== null && c.uid === creature.uid); // @req REQ-TCG-11
  if (idx >= 0) side.slots[idx] = null; // @req REQ-TCG-11
  draft.log.push(`${creatureName(draft, creature)} zerstoert.`); // @req REQ-TCG-14
  const echo = ECHO_TABLE[creature.cardId]; // @req REQ-TCG-11
  if (echo !== undefined && side === draft.player) echo(draft, creature); // @req REQ-TCG-11 — Echo der SPIELER-Kreaturen
}

export function creatureName(_draft: Draft, creature: BattleCreature): string {
  if (creature.cardId.startsWith('token-')) return 'Wesen'; // @req REQ-TCG-11
  return cardById(creature.cardId)?.name ?? 'Wesen'; // @req REQ-TCG-11
}

function livingAllies(draft: Draft): BattleCreature[] {
  return draft.player.slots.filter((c): c is BattleCreature => c !== null); // @req REQ-TCG-11
}
function livingEnemies(draft: Draft): BattleCreature[] {
  return draft.enemy.slots.filter((c): c is BattleCreature => c !== null); // @req REQ-TCG-11
}
function findAlly(draft: Draft, uid: number): BattleCreature | null {
  return draft.player.slots.find((c) => c !== null && c.uid === uid) ?? null; // @req REQ-TCG-11
}
function findEnemy(draft: Draft, uid: number): BattleCreature | null {
  return draft.enemy.slots.find((c) => c !== null && c.uid === uid) ?? null; // @req REQ-TCG-11
}

/** Effektive ATK inkl. Aura-Nachbarn. // @req REQ-TCG-11 */
export function effectiveAttack(side: BattleSide, uid: number): number {
  const idx = side.slots.findIndex((c) => c !== null && c.uid === uid); // @req REQ-TCG-11
  if (idx < 0) return 0; // @req REQ-TCG-11
  const creature = side.slots[idx] as BattleCreature; // @req REQ-TCG-11
  let atk = creature.baseAtk; // @req REQ-TCG-11
  for (const neighborIdx of [idx - 1, idx + 1]) {
    const neighbor = side.slots[neighborIdx]; // @req REQ-TCG-11
    if (neighbor === null || neighbor === undefined) continue; // @req REQ-TCG-11
    const aura = AURA_TABLE[neighbor.cardId]; // @req REQ-TCG-11
    if (aura?.atk !== undefined) atk += aura.atk; // @req REQ-TCG-11
  }
  return Math.max(0, atk); // @req REQ-TCG-11
}

/** Effektive HP inkl. HP-Auras. // @req REQ-TCG-11 */
export function effectiveHealth(side: BattleSide, uid: number): number {
  const idx = side.slots.findIndex((c) => c !== null && c.uid === uid); // @req REQ-TCG-11
  if (idx < 0) return 0; // @req REQ-TCG-11
  const creature = side.slots[idx] as BattleCreature; // @req REQ-TCG-11
  let hp = creature.baseHp; // @req REQ-TCG-11
  for (const neighborIdx of [idx - 1, idx + 1]) {
    const neighbor = side.slots[neighborIdx]; // @req REQ-TCG-11
    if (neighbor === null || neighbor === undefined) continue; // @req REQ-TCG-11
    const aura = AURA_TABLE[neighbor.cardId]; // @req REQ-TCG-11
    if (aura?.hp !== undefined) hp += aura.hp; // @req REQ-TCG-11
  }
  return Math.max(0, hp); // @req REQ-TCG-11
}

// --- Kampfaufbau ------------------------------------------------------------------

/** Fisher-Yates mit Mulberry32 (EINZIGER Zufallsmoment). // @req REQ-TCG-10 */
function shuffleWithSeed(cards: readonly string[], seed: number): string[] {
  const rng = mulberry32(seed); // @req REQ-TCG-10
  const pool = [...cards]; // @req REQ-TCG-10
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1)); // @req REQ-TCG-10
    [pool[i], pool[j]] = [pool[j], pool[i]]; // @req REQ-TCG-10
  }
  return pool; // @req REQ-TCG-10
}

/** Boss-Config-Lookup. // @req REQ-TCG-12 */
export function bossConfig(bossId: string) {
  return tcg.bosses.find((boss) => boss.id === bossId) ?? null; // @req REQ-TCG-12
}

/**
 * Startet einen Kampf: gemischtes Deck (Seed+Nonce), 4 Startkarten, Energie 2,
 * Boss bei vollem HP. // @req REQ-TCG-10, REQ-TCG-12
 */
export function startBattle(deckCards: readonly string[], seed: number, bossId: string, seals: readonly string[] = []): CombatState {
  const cfg = tcg.combat; // @req REQ-TCG-10
  const bossCfg = bossConfig(bossId); // @req REQ-TCG-12
  if (bossCfg === null) throw new Error(`Unbekannter Boss: ${bossId}`); // @req REQ-TCG-12
  const deck = shuffleWithSeed(deckCards, seed); // @req REQ-TCG-10
  const narrow = seals.includes('schmalerStart'); // @req REQ-TCG-19
  const openingSize = narrow ? 3 : cfg.openingHand; // @req REQ-TCG-19
  const startEnergy = narrow ? 1 : cfg.energyStart; // @req REQ-TCG-19
  const hand = deck.splice(0, openingSize); // @req REQ-TCG-10, REQ-TCG-19
  const steelSkin = seals.includes('stahlhaut'); // @req REQ-TCG-19
  const earlyStorm = seals.includes('fruehsturm'); // @req REQ-TCG-19
  const state: Draft = {
    turn: 1, // @req REQ-TCG-10
    phase: 'mulligan', // @req REQ-TCG-10
    player: { slots: [null, null, null], hp: cfg.playerHp, armor: 0 }, // @req REQ-TCG-11
    enemy: { slots: [null, null, null], hp: 0, armor: 0 }, // @req REQ-TCG-11
    boss: { cfgId: bossCfg.id, name: bossCfg.name, hp: bossCfg.hp, maxHp: bossCfg.hp, armor: steelSkin ? 6 : 0, atk: bossCfg.id === 'boss4' ? (earlyStorm ? 5 : 3) : earlyStorm ? 2 : 0, cycleIdx: 0, phase: bossCfg.id === 'boss6' ? 'bastion' : 'single' }, // @req REQ-TCG-12, REQ-TCG-17, REQ-TCG-19
    hand, // @req REQ-TCG-10
    deck, // @req REQ-TCG-10
    energy: startEnergy, // @req REQ-TCG-10, REQ-TCG-19
    reserved: 0, // @req REQ-TCG-10
    cardsPlayedThisTurn: 0, // @req REQ-TCG-11
    mulliganUsed: false, // @req REQ-TCG-10
    seals, // @req REQ-TCG-19
    log: [`Kampf gegen ${bossCfg.name} beginnt.${seals.length > 0 ? ` Siegel: ${seals.join(', ')}.` : ''}`], // @req REQ-TCG-14
    winner: null, // @req REQ-TCG-10
    nextUid: 1, // @req REQ-TCG-11
  };
  return freeze(clone(state)); // @req REQ-TCG-10
}
/** Selektiver Mulligan: getauschte Karten wandern unter den Stapel. // @req REQ-TCG-10 */
export function applyMulligan(state: CombatState, handIndices: readonly number[]): CombatState {
  if (state.phase !== 'mulligan' || state.mulliganUsed) return state; // @req REQ-TCG-10 — einmalig
  const draft = clone(state); // @req REQ-TCG-10
  const exchanged: string[] = []; // @req REQ-TCG-10
  const kept: string[] = []; // @req REQ-TCG-10
  draft.hand.forEach((cardId, index) => {
    if (handIndices.includes(index)) exchanged.push(cardId); // @req REQ-TCG-10
    else kept.push(cardId); // @req REQ-TCG-10
  });
  draft.deck.push(...exchanged); // @req REQ-TCG-10 — unter den Stapel
  const refill = draft.deck.splice(0, exchanged.length); // @req REQ-TCG-10
  draft.hand = [...kept, ...refill]; // @req REQ-TCG-10
  draft.mulliganUsed = true; // @req REQ-TCG-10
  draft.phase = 'playing'; // @req REQ-TCG-10
  draft.turn = 1; // @req REQ-TCG-10 — Zug 1 beginnt NACH dem Mulligan
  draft.log.push(`Mulligan: ${exchanged.length} Karten getauscht.`); // @req REQ-TCG-14
  return freeze(draft); // @req REQ-TCG-10
}

/** Mulligan ueberspringen. // @req REQ-TCG-10 */
export function skipMulligan(state: CombatState): CombatState {
  if (state.phase !== 'mulligan') return state; // @req REQ-TCG-10
  const draft = clone(state); // @req REQ-TCG-10
  draft.mulliganUsed = true; // @req REQ-TCG-10 — einmalig verbraucht
  draft.phase = 'playing'; // @req REQ-TCG-10
  return freeze(draft); // @req REQ-TCG-10
}

// --- Spieleraktionen ---------------------------------------------------------------

/** Kann die Karte mit aktueller Energie (+Reserve fuer Zauber) gespielt werden? // @req REQ-TCG-10 */
export function canPlayCard(state: CombatState, handIndex: number): boolean {
  if (state.phase !== 'playing') return false; // @req REQ-TCG-10
  const card = cardById(state.hand[handIndex]); // @req REQ-TCG-10
  if (card === null) return false; // @req REQ-TCG-10
  if (card.kind === 'creature') return state.energy >= card.cost; // @req REQ-TCG-10
  return state.energy >= card.cost || state.reserved > 0; // @req REQ-TCG-10 — Reserve finanziert Zauber
}

/**
 * Spielt eine Karte: Kreatur auf freien Slot (Kaskade-Bonus ab 2. Karte) oder
 * Zauber mit Ziel. Reserve wird nur bei Energiemangel HERANGEZOGEN (Zauber).
 * // @req REQ-TCG-10, REQ-TCG-11
 */
export function playCard(state: CombatState, handIndex: number, slot: number, target: BattleTarget = { kind: 'none' }): CombatState {
  if (!canPlayCard(state, handIndex)) return state; // @req REQ-TCG-10 — null Diff
  const draft = clone(state); // @req REQ-TCG-10
  const cardId = draft.hand[handIndex]; // @req REQ-TCG-10
  const card = cardById(cardId); // @req REQ-TCG-10
  if (card === null) return state; // @req REQ-TCG-10
  const cascadeActive = draft.cardsPlayedThisTurn >= 1; // @req REQ-TCG-11
  const bonus = cascadeActive ? tcg.combat.cascadeBonus : 0; // @req REQ-TCG-11

  if (card.kind === 'creature') {
    if (slot < 0 || slot >= draft.player.slots.length || draft.player.slots[slot] !== null) return state; // @req REQ-TCG-11 — Slot belegt
    draft.energy -= card.cost; // @req REQ-TCG-10
    draft.player.slots[slot] = {
      uid: draft.nextUid++, // @req REQ-TCG-11
      cardId, // @req REQ-TCG-11
      baseAtk: card.attack + bonus, // @req REQ-TCG-11
      baseHp: card.health, // @req REQ-TCG-11
      armor: 0, // @req REQ-TCG-11
      attackedThisTurn: true, // @req REQ-TCG-10 — Summoning-Sickness
    };
    draft.log.push(`${card.name} betritt Slot ${slot + 1}${bonus > 0 ? ` (Kaskade +${bonus} ATK)` : ''}.`); // @req REQ-TCG-14
  } else {
    const useReserve = draft.energy < card.cost; // @req REQ-TCG-10
    if (useReserve && draft.reserved <= 0) return state; // @req REQ-TCG-10
    if (useReserve) draft.reserved -= 1; // @req REQ-TCG-10
    else draft.energy -= card.cost; // @req REQ-TCG-10
    const spell = SPELL_TABLE[cardId]; // @req REQ-TCG-11
    if (spell !== undefined) spell(draft, card.attack + bonus, target); // @req REQ-TCG-11
    else draft.log.push(`${card.name} entfaltet ihre Wirkung.`); // @req REQ-TCG-14
  }

  draft.hand.splice(handIndex, 1); // @req REQ-TCG-10
  draft.cardsPlayedThisTurn += 1; // @req REQ-TCG-11
  return freeze(draft); // @req REQ-TCG-10
}

/** Ueberladung: 1 Reserve -> +2 ATK dauerhaft. // @req REQ-TCG-10 */
export function overcharge(state: CombatState, uid: number): CombatState {
  if (state.phase !== 'playing' || state.reserved <= 0) return state; // @req REQ-TCG-10
  const draft = clone(state); // @req REQ-TCG-10
  const creature = findAlly(draft, uid); // @req REQ-TCG-10
  if (creature === null) return state; // @req REQ-TCG-10
  draft.reserved -= 1; // @req REQ-TCG-10
  creature.baseAtk += tcg.combat.overchargeAtk; // @req REQ-TCG-10
  draft.log.push(`Ueberladung: ${creatureName(draft, creature)} +${tcg.combat.overchargeAtk} ATK.`); // @req REQ-TCG-14
  return freeze(draft); // @req REQ-TCG-10
}

/** Waechter-Interceptor: linkester feindlicher Waechter oder null. // @req REQ-TCG-11 */
function leftmostEnemyGuardian(draft: Draft): BattleCreature | null {
  for (const creature of livingEnemies(draft)) {
    const card = cardById(creature.cardId); // @req REQ-TCG-11
    if (card?.keywords.includes('waechter') === true) return creature; // @req REQ-TCG-11
  }
  return null; // @req REQ-TCG-11
}

/** Angriffsphasen-Flag: Phase wechselt nach dem Spielen. // @req REQ-TCG-10 */
export function enterAttackPhase(state: CombatState): CombatState {
  if (state.phase !== 'playing') return state; // @req REQ-TCG-10
  const draft = clone(state); // @req REQ-TCG-10
  draft.phase = 'attack'; // @req REQ-TCG-10
  return freeze(draft); // @req REQ-TCG-10
}

/**
 * Ein Angriff: Zielwahl mit Waechter-Intercept; Durchschlag umgeht Ruestung
 * und (gegen den Boss) den Intercept. // @req REQ-TCG-11
 */
export function attackWith(state: CombatState, uid: number, target: BattleTarget): CombatState {
  if (state.phase !== 'attack') return state; // @req REQ-TCG-10
  const draft = clone(state); // @req REQ-TCG-10
  const attacker = findAlly(draft, uid); // @req REQ-TCG-11
  if (attacker === null || attacker.attackedThisTurn) return state; // @req REQ-TCG-10
  const card = cardById(attacker.cardId); // @req REQ-TCG-11
  const pierces = card?.keywords.includes('durchschlag') === true; // @req REQ-TCG-11
  const power = effectiveAttack(draft.player, uid); // @req REQ-TCG-11
  if (power <= 0) return state; // @req REQ-TCG-11

  let finalTarget = target; // @req REQ-TCG-11
  if (target.kind === 'boss' && !pierces) {
    const guardian = leftmostEnemyGuardian(draft); // @req REQ-TCG-11
    if (guardian !== null) finalTarget = { kind: 'minion', uid: guardian.uid }; // @req REQ-TCG-11
  } else if (target.kind === 'minion' && !pierces) {
    const victim = findEnemy(draft, target.uid); // @req REQ-TCG-11
    const victimCard = victim !== null ? cardById(victim.cardId) : null; // @req REQ-TCG-11
    const victimGuards = victimCard?.keywords.includes('waechter') === true; // @req REQ-TCG-11
    if (!victimGuards) {
      const guardian = leftmostEnemyGuardian(draft); // @req REQ-TCG-11
      if (guardian !== null && guardian.uid !== target.uid) finalTarget = { kind: 'minion', uid: guardian.uid }; // @req REQ-TCG-11
    }
  }

  attacker.attackedThisTurn = true; // @req REQ-TCG-10
  if (finalTarget.kind === 'boss') {
    damageBossRaw(draft, power, pierces); // @req REQ-TCG-11
  } else if (finalTarget.kind === 'minion') {
    const victim = findEnemy(draft, finalTarget.uid); // @req REQ-TCG-11
    if (victim !== null) applyDamageToCreature(draft, victim, power, pierces); // @req REQ-TCG-11
  }
  return freeze(draft); // @req REQ-TCG-10
}

/**
 * Zugende: Reserve-Bankung (Cap 2), Boss-Zug, Ziehungen, Energie-Frische.
 * // @req REQ-TCG-10, REQ-TCG-12
 */
export function endPlayerTurn(state: CombatState, bossAct: (state: Draft) => void): CombatState {
  if (state.phase !== 'playing' && state.phase !== 'attack') return state; // @req REQ-TCG-10
  const draft = clone(state); // @req REQ-TCG-10
  // Reserve-Bankung am Zugende.
  const leftover = draft.energy; // @req REQ-TCG-10
  const room = Math.max(0, tcg.combat.reserveCap - draft.reserved); // @req REQ-TCG-10
  const banked = Math.min(leftover, room); // @req REQ-TCG-10
  if (banked > 0) {
    draft.reserved += banked; // @req REQ-TCG-10
    draft.log.push(`${banked} Reserve-Energie gespeichert.`); // @req REQ-TCG-14
  }
  draft.energy = 0; // @req REQ-TCG-10 — Verbrauchtes verfaellt, Frische folgt
  draft.cardsPlayedThisTurn = 0; // @req REQ-TCG-11
  for (const creature of livingAllies(draft)) creature.attackedThisTurn = true; // @req REQ-TCG-10

  // Boss-Zug (von bossAi geliefert).
  bossAct(draft); // @req REQ-TCG-12
  if (draft.phase === 'won') return freeze(draft); // @req REQ-TCG-10

  // Spieler-Held tot?
  if (draft.player.hp <= 0) {
    draft.phase = 'lost'; // @req REQ-TCG-10
    draft.winner = 'boss'; // @req REQ-TCG-10
    draft.log.push('Niederlage.'); // @req REQ-TCG-14
    return freeze(draft); // @req REQ-TCG-10
  }

  // Neuer Zug: Frische Energie + Ziehen ab Zug 2.
  draft.turn += 1; // @req REQ-TCG-10
  draft.energy = Math.min(tcg.combat.energyMax, tcg.combat.energyStart + (draft.turn - 1) * tcg.combat.energyPerTurn); // @req REQ-TCG-10
  if (draft.turn > 1 || tcg.combat.firstTurnDraw) drawCards(draft, 1); // @req REQ-TCG-10
  for (const creature of livingAllies(draft)) creature.attackedThisTurn = false; // @req REQ-TCG-10
  draft.phase = 'playing'; // @req REQ-TCG-10
  return freeze(draft); // @req REQ-TCG-10
}
