// bossAi — deterministische Boss-KI der Aether-Chronik (Stufe 2): fixe
// Telegrafie-Zyklen aus jamParameters.tcg.bosses, 100 % sichtbare Intents,
// Flanken-Drohnen, stapelnde Ruestung und eskalierende ATK. Jede Aktion ist
// eine reine Draft-Mutation; der Kampf bleibt reproduzierbar.
// // @req REQ-TCG-12

import { tcg } from '../../config/jamParameters.ts';
import { bossConfig, type BattleCreature, type CombatState, type Draft } from './combat.ts';

/** Der TELEGRAPHIERTE naechste Boss-Zug (Klartext fuer die UI). // @req REQ-TCG-12 */
export function nextBossIntent(state: CombatState): string {
  const cfg = bossConfig(state.boss.cfgId); // @req REQ-TCG-12
  if (cfg === null) return '—'; // @req REQ-TCG-12
  const action = cfg.cycle[state.boss.cycleIdx % cfg.cycle.length]; // @req REQ-TCG-12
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
  const action = cfg.cycle[draft.boss.cycleIdx % cfg.cycle.length]; // @req REQ-TCG-12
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
    case 'escalate':
      draft.boss.atk += 1; // @req REQ-TCG-12 — permanente Eskalation
      draft.log.push(`${cfg.name} verdreht die Zeit: ATK jetzt ${draft.boss.atk}.`); // @req REQ-TCG-14
      break; // @req REQ-TCG-12
    default:
      break; // @req REQ-TCG-12
  }

  // Drohnen schlagen jedes Boss-Zugfenster auf den Helden zu.
  droneStrikes(draft); // @req REQ-TCG-12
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
    armor: 0, // @req REQ-TCG-12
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
