// bossAi — deterministische Boss-KI der Aether-Chronik (Stufe 2): fixe
// Telegrafie-Zyklen aus jamParameters.tcg.bosses, 100 % sichtbare Intents,
// Flanken-Drohnen, stapelnde Ruestung und eskalierende ATK. Jede Aktion ist
// eine reine Draft-Mutation; der Kampf bleibt reproduzierbar.
// // @req REQ-TCG-12

import { tcg } from '../../config/jamParameters.ts';
import { bossConfig, creatureName, ECHO_TABLE, type BattleCreature, type CombatState, type Draft } from './combat.ts';

/** Der TELEGRAPHIERTE naechste Boss-Zug (Klartext fuer die UI, phasenbewusst). // @req REQ-TCG-12, REQ-TCG-17 */
export function nextBossIntent(state: CombatState): string {
  const cfg = bossConfig(state.boss.cfgId); // @req REQ-TCG-12
  if (cfg === null) return '—'; // @req REQ-TCG-12
  const cycle = state.boss.phase === 'storm' && 'stormCycle' in cfg
    ? (cfg as { stormCycle: readonly string[] }).stormCycle // @req REQ-TCG-17
    : cfg.cycle; // @req REQ-TCG-12
  const action = cycle[state.boss.cycleIdx % cycle.length]; // @req REQ-TCG-12
  const labels: Record<string, string> = cfg.intentLabels; // @req REQ-TCG-12 — vereinheitlichte Lookup-Sicht
  return labels[action] ?? action; // @req REQ-TCG-12
}

/**
 * Fuehrt den Boss-Zug AUS (Draft-Mutation): Zyklus-Aktion plus Drone-
 * Schlagabtausch gegen den Helden. // @req REQ-TCG-12
 */
export function executeBossTurn(draft: Draft): void {
  const cfg = bossConfig(draft.boss.cfgId); // @req REQ-TCG-12
  if (cfg === null) return; // @req REQ-TCG-12

  // Phasenwechsel des Architekten (Stufe 3): ab <= 28 HP kippt er in den Sturm.
  // // @req REQ-TCG-17
  if (draft.boss.cfgId === 'boss6' && draft.boss.phase === 'bastion' && draft.boss.hp <= (cfg as { phaseThresholdHp?: number }).phaseThresholdHp!) {
    draft.boss.phase = 'storm'; // @req REQ-TCG-17
    draft.boss.cycleIdx = 0; // @req REQ-TCG-17 — Sturm-Zyklus startet frisch
    draft.log.push('PHASENWECHEL: Der Aether-Architekt entfesselt den Kaskaden-Sturm!'); // @req REQ-TCG-14
  }

  // Fruehsturm-Siegel (Stufe 3): Eskalation wirkt JEDEN Boss-Zug.
  // // @req REQ-TCG-19
  if (draft.seals.includes('fruehsturm') && (draft.boss.cfgId === 'boss4' || draft.boss.phase === 'storm')) {
    draft.boss.atk += 1; // @req REQ-TCG-19
    draft.log.push(`Fruehsturm: ATK steigt auf ${draft.boss.atk}.`); // @req REQ-TCG-14
  }

  const cycle = draft.boss.phase === 'storm' && 'stormCycle' in cfg
    ? (cfg as { stormCycle: readonly string[] }).stormCycle // @req REQ-TCG-17
    : cfg.cycle; // @req REQ-TCG-12
  const action = cycle[draft.boss.cycleIdx % cycle.length]; // @req REQ-TCG-12
  draft.boss.cycleIdx += 1; // @req REQ-TCG-12 — Zyklus wandert IMMER vorwaerts

  switch (action) {
    case 'attack4':
      strikeHero(draft, 4); // @req REQ-TCG-12
      break; // @req REQ-TCG-12
    case 'attack5':
      strikeHero(draft, 5); // @req REQ-TCG-12
      break; // @req REQ-TCG-12
    case 'attack6':
      strikeHero(draft, 6); // @req REQ-TCG-12
      break; // @req REQ-TCG-12
    case 'attack':
      strikeHero(draft, draft.boss.atk); // @req REQ-TCG-12 — eskalierende Staerke
      break; // @req REQ-TCG-12
    case 'summonDrone':
      summonDrone(draft); // @req REQ-TCG-12
      break; // @req REQ-TCG-12
    case 'buffDrones':
      buffDrones(draft); // @req REQ-TCG-12
      break; // @req REQ-TCG-12
    case 'armor4':
      draft.boss.armor += 4; // @req REQ-TCG-12 — stapelbar
      draft.log.push(`${cfg.name} härtet: +4 Ruestung (gesamt ${draft.boss.armor}).`); // @req REQ-TCG-14
      break; // @req REQ-TCG-12
    case 'armor6':
      draft.boss.armor += 6; // @req REQ-TCG-17
      draft.log.push(`${cfg.name} errichtet die Bastion: +6 Ruestung (gesamt ${draft.boss.armor}).`); // @req REQ-TCG-14
      break; // @req REQ-TCG-17
    case 'attack5':
      strikeHero(draft, 5); // @req REQ-TCG-17
      break; // @req REQ-TCG-17
    case 'escalate':
      draft.boss.atk += 1; // @req REQ-TCG-12 — permanente Eskalation
      draft.log.push(`${cfg.name} verdreht die Zeit: ATK jetzt ${draft.boss.atk}.`); // @req REQ-TCG-14
      break; // @req REQ-TCG-12
    case 'escalateStorm':
      draft.boss.atk += 1; // @req REQ-TCG-17 — Sturm-eskalation
      draft.log.push(`Der Sturm intensiviert: ATK jetzt ${draft.boss.atk}.`); // @req REQ-TCG-14
      break; // @req REQ-TCG-17
    case 'mirrorMiddle':
      mirrorMiddle(draft); // @req REQ-TCG-17
      break; // @req REQ-TCG-17
    case 'stormSurge':
      stormSurge(draft); // @req REQ-TCG-17
      break; // @req REQ-TCG-17
    default:
      break; // @req REQ-TCG-12
  }

  // Boss-Minions (Drohnen UND Spiegel-Klone) schlagen den Helden zu.
  droneStrikes(draft); // @req REQ-TCG-12, REQ-TCG-17
}

/**
 * Spiegel-Konstrukt: klont die MITTLERE eigene Kreatur des Spielers auf die
 * feindliche Mittelposition (gleiche Basiswerte). // @req REQ-TCG-17
 */
function mirrorMiddle(draft: Draft): void {
  const source = draft.player.slots[1]; // @req REQ-TCG-17 — Mitte
  if (source === null) {
    draft.log.push('Kein Spiegelbild — die Mitte ist leer.'); // @req REQ-TCG-14
    return; // @req REQ-TCG-17
  }
  const existing = draft.enemy.slots[1]; // @req REQ-TCG-17 — EIN Spiegel lebt: Refresh statt Stapel
  if (existing !== null && existing.cardId === 'token-mirror') {
    existing.baseAtk = source.baseAtk; // @req REQ-TCG-17
    existing.baseHp = source.baseHp; // @req REQ-TCG-17
    draft.log.push(`Spiegelbild erneuert sich (${existing.baseAtk}/${existing.baseHp}).`); // @req REQ-TCG-14
    return; // @req REQ-TCG-17
  }
  const clone_: BattleCreature = {
    uid: draft.nextUid++, // @req REQ-TCG-17
    cardId: 'token-mirror', // @req REQ-TCG-17
    baseAtk: source.baseAtk, // @req REQ-TCG-17
    baseHp: source.baseHp, // @req REQ-TCG-17
    armor: 0, // @req REQ-TCG-17
    attackedThisTurn: false, // @req REQ-TCG-17
  };
  draft.enemy.slots[1] = clone_; // @req REQ-TCG-17 — Mittelposition
  draft.log.push(`Spiegel-Klon (${clone_.baseAtk}/${clone_.baseHp}) erscheint in der Mitte.`); // @req REQ-TCG-14
}

/** Kaskaden-Sturm: 5+ATK an den Helden, 2 auf jede eigene Kreatur. // @req REQ-TCG-17 */
function stormSurge(draft: Draft): void {
  strikeHero(draft, 5 + draft.boss.atk); // @req REQ-TCG-17 — Eskalation zaehlt
  for (const creature of livingPlayerCreatures(draft)) {
    applyPlayerDamage(draft, creature, 2); // @req REQ-TCG-17
  }
  draft.log.push('Kaskaden-Sturm ueberrollt das Brett.'); // @req REQ-TCG-14
}

function livingPlayerCreatures(draft: Draft): BattleCreature[] {
  return draft.player.slots.filter((c): c is BattleCreature => c !== null); // @req REQ-TCG-17
}

/** Schaden auf eine SPIELER-Kreatur inkl. Echo-Behandlung. // @req REQ-TCG-17 */
function applyPlayerDamage(draft: Draft, creature: BattleCreature, amount: number): void {
  const effective = Math.max(0, amount - creature.armor); // @req REQ-TCG-17
  creature.armor = Math.max(0, creature.armor - amount); // @req REQ-TCG-17
  creature.baseHp -= effective; // @req REQ-TCG-17
  if (creature.baseHp <= 0) {
    const idx = draft.player.slots.findIndex((c) => c !== null && c.uid === creature.uid); // @req REQ-TCG-17
    if (idx >= 0) draft.player.slots[idx] = null; // @req REQ-TCG-17
    draft.log.push(`${creatureName(draft, creature)} zerstoert.`); // @req REQ-TCG-14
    const echo = ECHO_TABLE[creature.cardId]; // @req REQ-TCG-17
    if (echo !== undefined) echo(draft, creature); // @req REQ-TCG-17
  }
}

/** Helden-Schlag: Ruestung absorbiert stapelnd, HP danach. // @req REQ-TCG-12 */
function strikeHero(draft: Draft, rawAmount: number): void {
  const absorbed = Math.min(draft.player.armor, rawAmount); // @req REQ-TCG-12
  draft.player.armor -= absorbed; // @req REQ-TCG-12
  const dealt = rawAmount - absorbed; // @req REQ-TCG-12
  draft.player.hp = Math.max(0, draft.player.hp - dealt); // @req REQ-TCG-12
  draft.log.push(`Boss schlaegt zu: ${dealt} Schaden${absorbed > 0 ? ` (${absorbed} geblockt)` : ''}.`); // @req REQ-TCG-14
}

/** Flanken-Drohne (2/2) in den LINKSTEN freien Boss-Slot. // @req REQ-TCG-12 */
function summonDrone(draft: Draft): void {
  const slot = draft.enemy.slots.findIndex((c) => c === null); // @req REQ-TCG-12
  if (slot < 0) {
    draft.log.push('Kein Platz fuer eine Drohne.'); // @req REQ-TCG-14
    return; // @req REQ-TCG-12
  }
  const drone: BattleCreature = {
    uid: draft.nextUid++, // @req REQ-TCG-12
    cardId: 'token-drone', // @req REQ-TCG-12
    baseAtk: 2, // @req REQ-TCG-12
    baseHp: 2, // @req REQ-TCG-12
    armor: draft.seals.includes('stahlhaut') ? 1 : 0, // @req REQ-TCG-19 — Stahlhaut-Ruestung
    attackedThisTurn: false, // @req REQ-TCG-12
  };
  draft.enemy.slots[slot] = drone; // @req REQ-TCG-12
  draft.log.push('Eine Flanken-Drohne (2/2) landet.'); // @req REQ-TCG-14
}

/** Drohnen-Buff: +1 ATK auf alle Boss-Minions. // @req REQ-TCG-12 */
function buffDrones(draft: Draft): void {
  let buffed = 0; // @req REQ-TCG-12
  for (const creature of draft.enemy.slots) {
    if (creature !== null) {
      creature.baseAtk += 1; // @req REQ-TCG-12
      buffed += 1; // @req REQ-TCG-12
    }
  }
  draft.log.push(buffed > 0 ? `Drohnen staerken sich: +1 ATK (${buffed} betroffen).` : 'Keine Drohnen zu staerken.'); // @req REQ-TCG-14
}

/** Jede lebende Drohne schlaegt den Helden mit ihrer ATK. // @req REQ-TCG-12 */
function droneStrikes(draft: Draft): void {
  for (const creature of draft.enemy.slots) {
    if (creature === null) continue; // @req REQ-TCG-12
    const amount = Math.max(0, creature.baseAtk); // @req REQ-TCG-12
    if (amount <= 0) continue; // @req REQ-TCG-12
    const absorbed = Math.min(draft.player.armor, amount); // @req REQ-TCG-12
    draft.player.armor -= absorbed; // @req REQ-TCG-12
    draft.player.hp = Math.max(0, draft.player.hp - (amount - absorbed)); // @req REQ-TCG-12
    draft.log.push(`Drohne schlaegt zu: ${amount - absorbed} Schaden.`); // @req REQ-TCG-14
  }
}

/** Convenience: endPlayerTurn-Adapter fuer den Store/UI-Aufrufer. // @req REQ-TCG-12 */
export function bossTurnExecutor(): (state: Draft) => void {
  return executeBossTurn; // @req REQ-TCG-12
}

/** Zwei-Zeilen-Kontertipp eines Bosses (Niederlagen-Screen). // @req REQ-TCG-12 */
export function bossTips(bossId: string): readonly string[] {
  const cfg = bossConfig(bossId); // @req REQ-TCG-12
  if (cfg === null) return []; // @req REQ-TCG-12
  return [cfg.tip, cfg.tip2]; // @req REQ-TCG-12
}

/** Boss-Listen-Sicht fuer die Leiter-UI. // @req REQ-TCG-14 */
export function bossLadder(): readonly { id: string; name: string; hp: number }[] {
  return tcg.bosses.map((boss) => ({ id: boss.id, name: boss.name, hp: boss.hp })); // @req REQ-TCG-14
}
