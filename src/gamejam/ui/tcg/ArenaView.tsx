// ArenaView — die Arena der Aether-Chronik (Stufe 2): Boss-Leiter 1-4,
// 3-Slot-Spielfeld mit Intent-Telegraphing, Energie- und Reserve-Kristalle,
// Handfane mit Ziel-/Slot-Wahl, Sieg-Belohnung und straffreier Niederlagen-
// Screen mit 2-Zeilen-Kontertipp. Reiz-Disziplin: calm still/statik.
// // @req REQ-TCG-14

import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Heart, Shield, Swords, Zap } from 'lucide-react';
import { tcg } from '../../config/jamParameters.ts';
import { cardById } from '../../engine/tcg/collection.ts';
import {
  attackWith,
  canPlayCard,
  effectiveAttack,
  effectiveHealth,
  endPlayerTurn,
  enterAttackPhase,
  overcharge,
  playCard,
  skipMulligan,
  spellTargetOptions,
  startBattle,
  applyMulligan,
  type BattleTarget,
  type CombatState,
} from '../../engine/tcg/combat.ts';
import { bossLadder, bossTips, executeBossTurn, nextBossIntent } from '../../engine/tcg/bossAi.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { cn } from '../cn.ts';
import { CardFrame } from './CardFrame.tsx';

export interface ArenaViewProps {
  activeDeckCards: readonly string[];
  defeatedBosses: readonly string[];
  sealsUnlocked: boolean; // @req REQ-TCG-19 — nach Boss-6-Erstsieg
  bountyAvailable: boolean; // @req REQ-TCG-21 — Kopfgeld heute noch frei
  gate: SenseGate;
  onStartBattle: () => number; //_nonce-Zug (Journal) // @req REQ-TCG-10
  onClaimVictory: (bossId: string) => { accepted: boolean; firstWin: boolean }; // @req REQ-TCG-13
  onClaimSeal: (sealId: string, deckCards: readonly string[]) => { accepted: boolean; firstWin: boolean }; // @req REQ-TCG-19
  onSound: (cue: 'hit' | 'win' | 'loss' | 'flip') => void;
  onGoDeckbuilder: () => void;
}

type Screen = 'ladder' | 'battle';

export const ArenaView = memo(function ArenaView(props: ArenaViewProps) {
  const { activeDeckCards, defeatedBosses, sealsUnlocked, bountyAvailable, gate, onStartBattle, onClaimVictory, onClaimSeal, onSound, onGoDeckbuilder } = props;
  const instant = gate.transitionMs === 0;
  const [screen, setScreen] = useState<Screen>('ladder');
  const [bossId, setBossId] = useState<string>('boss1');
  const [battle, setBattle] = useState<CombatState | null>(null);
  const [selectedHand, setSelectedHand] = useState<number | null>(null);
  const [mulliganSelection, setMulliganSelection] = useState<Set<number>>(new Set());
  const [activeSeals, setActiveSeals] = useState<readonly string[]>([]); // @req REQ-TCG-19

  const ladder = useMemo(() => bossLadder(), []); // @req REQ-TCG-14
  const unlockedThrough = useMemo(() => {
    let unlocked = 1; // @req REQ-TCG-14 — Boss 1 immer offen
    for (let i = 0; i < ladder.length - 1; i += 1) {
      if (defeatedBosses.includes(ladder[i].id)) unlocked = i + 2; // @req REQ-TCG-14
      else break; // @req REQ-TCG-14
    }
    return unlocked; // @req REQ-TCG-14
  }, [defeatedBosses, ladder]);

  const beginFight = useCallback(
    (targetBossId: string): void => {
      const nonce = onStartBattle(); // @req REQ-TCG-10 — Journal-Nonce
      const seed = (0x9e3779b9 ^ (nonce * 2654435761)) >>> 0; // @req REQ-TCG-10
      setBossId(targetBossId); // @req REQ-TCG-14
      setBattle(startBattle(activeDeckCards, seed, targetBossId, activeSeals)); // @req REQ-TCG-10, REQ-TCG-19
      setSelectedHand(null); // @req REQ-TCG-14
      setMulliganSelection(new Set()); // @req REQ-TCG-14
      setScreen('battle'); // @req REQ-TCG-14
    },
    [activeDeckCards, activeSeals, onStartBattle],
  );

  // Sieg/Niederlage-Cues genau einmal pro Phase-Wechsel.
  const celebratedWinner = useState<{ key: string; winner: 'player' | 'boss' | null }>({ key: '', winner: null })[0];
  void celebratedWinner;
  useEffect(() => {
    if (battle === null) return; // @req REQ-TCG-14
    if (battle.winner === 'player') {
      onSound('win'); // @req REQ-TCG-14
      onClaimVictory(bossId); // @req REQ-TCG-13 — Ledger bewacht Double
      for (const seal of activeSeals) onClaimSeal(seal, activeDeckCards); // @req REQ-TCG-19 — Frames-Union, Ledger bewacht
    } else if (battle.winner === 'boss') {
      onSound('loss'); // @req REQ-TCG-14
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battle?.winner, battle === null]);

  // DEV-TEST-HOOK (tcg:autopilot-step): EIN Greedy-Zug via Window-Event —
  // ausschliesslich fuer Playwright-Abnahmen (Analogo devForceSignalDue);
  // ohne das Event existiert der Pfad nicht. HART KAPPIERT (Defense-in-
  // Depth gegen Unvorhersehbares). // @req REQ-TCG-14 testhook
  useEffect(() => {
    const onStep = (): void => {
      setBattle((current) => {
        if (current === null || current.winner !== null) return current; // @req REQ-TCG-14
        try {
          let staged = current.phase === 'mulligan' ? skipMulligan(current) : current; // @req REQ-TCG-14
          if (staged.phase === 'playing') {
            let playBudget = 20; // @req REQ-TCG-14 testhook — Kappe
            for (;;) {
              if (playBudget-- <= 0) break; // @req REQ-TCG-14 testhook
              let played = false; // @req REQ-TCG-14
              for (let i = 0; i < staged.hand.length; i += 1) {
                if (!canPlayCard(staged, i)) continue; // @req REQ-TCG-14
                const card = cardById(staged.hand[i]); // @req REQ-TCG-14
                if (card === null) continue; // @req REQ-TCG-14
                if (card.kind === 'creature') {
                  const slot = staged.player.slots.findIndex((c) => c === null); // @req REQ-TCG-14
                  if (slot < 0) break; // @req REQ-TCG-14
                  const next = playCard(staged, i, slot); // @req REQ-TCG-14
                  if (next === staged) continue; // @req REQ-TCG-14 — Refusion: weiter probieren
                  staged = next; // @req REQ-TCG-14
                  played = true; // @req REQ-TCG-14
                  break; // @req REQ-TCG-14
                }
                const options = spellTargetOptions(staged.hand[i]); // @req REQ-TCG-14
                let attempted: CombatState = staged; // @req REQ-TCG-14
                if (options.length === 1 && options[0] === 'none') {
                  attempted = playCard(staged, i, 0, { kind: 'none' }); // @req REQ-TCG-14
                } else if (options.includes('boss')) {
                  attempted = playCard(staged, i, 0, { kind: 'boss' }); // @req REQ-TCG-14
                } else if (options.includes('self') && staged.player.hp < tcg.combat.playerHp) {
                  attempted = playCard(staged, i, 0, { kind: 'allySelf' }); // @req REQ-TCG-14 — Heilung nur bei echtem Schaden
                }
                if (attempted !== staged) {
                  staged = attempted; // @req REQ-TCG-14
                  played = true; // @req REQ-TCG-14
                  break; // @req REQ-TCG-14
                }
              }
              if (!played) break; // @req REQ-TCG-14
            }
          }
        const attacking = staged.phase === 'playing' ? enterAttackPhase(staged) : staged; // @req REQ-TCG-14
        let fighting = attacking; // @req REQ-TCG-14
        let attackBudget = 6; // @req REQ-TCG-14 testhook — 3 Slots x 2 Sicherheit
        for (;;) {
          if (attackBudget-- <= 0) break; // @req REQ-TCG-14 testhook
          const attacker = fighting.player.slots.find(
            (c): c is NonNullable<typeof c> => c !== null && !c.attackedThisTurn && effectiveAttack(fighting.player, c.uid) > 0, // @req REQ-TCG-14
          );
          if (attacker === undefined) break; // @req REQ-TCG-14
          // Strategie (Stufe 3): Bedrohungen zuerst — linkester feindlicher
          // Minion (Spiegel/Drohne) vor dem Boss. // @req REQ-TCG-17
          const threat = fighting.enemy.slots.find((c): c is NonNullable<typeof c> => c !== null); // @req REQ-TCG-17
          const target = threat !== undefined
            ? ({ kind: 'minion', uid: threat.uid } as const) // @req REQ-TCG-17
            : ({ kind: 'boss' } as const); // @req REQ-TCG-14
          const next = attackWith(fighting, attacker.uid, target); // @req REQ-TCG-14
          if (next === fighting) break; // @req REQ-TCG-14 — Refusion: Stille brechen
          fighting = next; // @req REQ-TCG-14
        }
        return endPlayerTurn(fighting, executeBossTurn); // @req REQ-TCG-12
        } catch {
          return current; // @req REQ-TCG-14 testhook — Anomalie: unveränderter Stand
        }
      });
    };
    window.addEventListener('tcg:autopilot-step', onStep); // @req REQ-TCG-14 testhook
    return () => window.removeEventListener('tcg:autopilot-step', onStep); // @req REQ-TCG-14 testhook
  }, []); // @req REQ-TCG-14 testhook

  const bossCfg = useMemo(() => tcg.bosses.find((boss) => boss.id === bossId) ?? null, [bossId]); // @req REQ-TCG-14

  const doPlaySelected = (slot: number, target: BattleTarget): void => {
    if (battle === null || selectedHand === null) return; // @req REQ-TCG-14
    const next = playCard(battle, selectedHand, slot, target); // @req REQ-TCG-10
    if (next !== battle) onSound('flip'); // @req REQ-TCG-14
    setBattle(next); // @req REQ-TCG-14
    setSelectedHand(null); // @req REQ-TCG-14
  };

  const doAttack = (uid: number, target: BattleTarget): void => {
    if (battle === null) return; // @req REQ-TCG-14
    const next = attackWith(battle, uid, target); // @req REQ-TCG-11
    if (next !== battle) onSound('hit'); // @req REQ-TCG-14
    setBattle(next); // @req REQ-TCG-14
  };

  const doEndTurn = (): void => {
    if (battle === null) return; // @req REQ-TCG-14
    const staged = battle.phase === 'playing' ? enterAttackPhase(battle) : battle; // @req REQ-TCG-10
    setBattle(endPlayerTurn(staged, executeBossTurn)); // @req REQ-TCG-12
  };

  // --- Ladder-Screen -----------------------------------------------------------
  if (screen === 'ladder' || battle === null) {
    return (
      <section data-testid="tcg-arena" className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-4">
        <header className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#F1F5F9]">Arena</h2>
          <p className="text-[11px] text-[#94A3B8]">Niederlage kostet nichts — nur Kontertipps.</p>
        </header>
        {/* Taegliches Boss-Kopfgeld (Klartext-Banner). // @req REQ-TCG-21 */}
        <p data-testid="tcg-bounty-banner" className={cn('text-[11px]', bountyAvailable ? 'text-[#F59E0B]' : 'text-[#94A3B8]')}>
          {bountyAvailable ? 'Kopfgeld bereit: +25 Staub fuer den naechsten Boss-Sieg.' : 'Kopfgeld heute bereits erhalten.'}
        </p>
        {/* Siegel-Auswahl (nach Boss 6). // @req REQ-TCG-19 */}
        {sealsUnlocked && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[rgba(167,139,250,0.3)] bg-[#121826]/70 p-2" data-testid="tcg-seal-selector">
            <span className="text-[10px] text-[#94A3B8]">Herausforderungs-Siegel:</span>
            {tcg.seals.map((seal) => {
              const active = activeSeals.includes(seal.id); // @req REQ-TCG-19
              return (
                <button
                  key={seal.id}
                  type="button"
                  data-testid={`tcg-seal-${seal.id}`}
                  aria-pressed={active}
                  title={seal.effect}
                  onClick={() => setActiveSeals((prev) => (active ? prev.filter((s) => s !== seal.id) : [...prev, seal.id]))}
                  className={cn(
                    'rounded-md border px-2 py-0.5 text-[10px]',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                    active ? 'border-[rgba(167,139,250,0.7)] bg-[rgba(167,139,250,0.15)] text-[#A78BFA]' : 'border-[rgba(148,163,184,0.2)] text-[#94A3B8]',
                  )}
                >
                  {seal.name}
                </button>
              );
            })}
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ladder.map((boss, index) => {
            const locked = index + 1 > unlockedThrough; // @req REQ-TCG-14
            const beaten = defeatedBosses.includes(boss.id); // @req REQ-TCG-14
            return (
              <button
                key={boss.id}
                type="button"
                data-testid={`tcg-boss-entry-${boss.id}`}
                disabled={locked}
                onClick={() => beginFight(boss.id)}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl border p-3 text-left',
                  instant ? 'transition-none' : 'transition-colors duration-200',
                  locked
                    ? 'cursor-not-allowed border-[rgba(148,163,184,0.1)] opacity-45'
                    : 'border-[rgba(148,163,184,0.2)] bg-[#121826]/80 hover:border-[rgba(56,189,248,0.5)]',
                )}
              >
                <span className="flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]">
                  <Swords size={13} className={beaten ? 'text-[#4ADE80]' : 'text-[#F59E0B]'} aria-hidden="true" />
                  {index + 1}. {boss.name}
                </span>
                <span className="text-[10px] tabular-nums text-[#94A3B8]">{Math.floor(boss.hp)} HP</span>
                <span className="text-[10px] text-[#94A3B8]">
                  {beaten ? 'Besiegt — Praxislauf ohne Loot' : locked ? 'Besiege erst den Vorigen' : 'Bereit'}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  // --- Battle-Screen -----------------------------------------------------------
  const intent = nextBossIntent(battle); // @req REQ-TCG-12
  const bossDefeated = battle.winner === 'player'; // @req REQ-TCG-13
  const playerLost = battle.winner === 'boss'; // @req REQ-TCG-14

  return (
    <section data-testid="tcg-arena-battle" className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-3">
      {/* Boss-Kopf: Name, HP, Ruestung, INTENT. */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[rgba(148,163,184,0.15)] bg-[#121826]/80 px-3 py-2">
        <span className="flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]">
          <Swords size={13} className="text-[#F59E0B]" aria-hidden="true" />
          {battle.boss.name}
          {battle.boss.phase !== 'single' && (
            <span data-testid="tcg-boss-phase" className="rounded-full border border-[rgba(167,139,250,0.5)] bg-[rgba(167,139,250,0.12)] px-1.5 py-0.5 text-[9px] text-[#A78BFA]">
              {battle.boss.phase === 'bastion' ? 'Phase 1: Bastion' : 'Phase 2: Sturm'}
            </span>
          )}
          <span className="tabular-nums text-[#94A3B8]">
            {Math.floor(battle.boss.hp)}/{Math.floor(battle.boss.maxHp)} HP
            {battle.boss.armor > 0 && <span className="ml-1 text-[#38BDF8]"><Shield size={10} className="inline" aria-hidden="true" /> {Math.floor(battle.boss.armor)}</span>}
          </span>
        </span>
        <span data-testid="tcg-boss-intent" className="rounded-full border border-[rgba(245,158,11,0.45)] bg-[rgba(245,158,11,0.1)] px-2 py-0.5 text-[10px] text-[#F59E0B]">
          Naechster Zug: {intent}
        </span>
      </div>

      {/* Feindliche Slots. */}
      <div className="flex justify-center gap-3">
        {battle.enemy.slots.map((creature, idx) => (
          <div key={idx} className="flex h-[89px] w-[104px] items-center justify-center rounded-xl border border-dashed border-[rgba(148,163,184,0.2)]">
            {creature !== null && (
              <button
                type="button"
                data-testid={`tcg-enemy-${creature.uid}`}
                onClick={() => selectedHand !== null ? undefined : undefined}
                className="h-full w-full"
                title="Feindliche Kreatur"
              >
                <EnemyToken atk={creature.baseAtk} hp={effectiveHealth(battle.enemy, creature.uid)} />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Spieler-Held + Energie/Reserve. */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[rgba(148,163,184,0.15)] bg-[#121826]/80 px-3 py-2">
        <span className="flex items-center gap-2 text-xs text-[#F1F5F9]">
          <Heart size={13} className="text-[#4ADE80]" aria-hidden="true" />
          <span className="tabular-nums">{Math.floor(battle.player.hp)}/{Math.floor(tcg.combat.playerHp)}</span>
          {battle.player.armor > 0 && <span className="tabular-nums text-[#38BDF8]"><Shield size={10} className="inline" aria-hidden="true" /> {Math.floor(battle.player.armor)}</span>}
        </span>
        <span className="flex items-center gap-2 text-[11px] tabular-nums text-[#94A3B8]" data-testid="tcg-energy-display">
          <Zap size={12} className="text-[#F59E0B]" aria-hidden="true" />
          {Math.floor(battle.energy)} Energie
          <span className="text-[#A78BFA]">· {Math.floor(battle.reserved)} Reserve</span>
          <span>Zug {Math.floor(battle.turn)}</span>
        </span>
      </div>

      {/* Eigene Slots. */}
      <div className="flex justify-center gap-3">
        {battle.player.slots.map((creature, idx) => (
          <div key={idx} className="flex h-[104px] w-[104px] items-center justify-center rounded-xl border border-dashed border-[rgba(56,189,248,0.3)]">
            {creature !== null ? (
              <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-xl border border-[rgba(56,189,248,0.4)] bg-[#121826] p-1">
                <span className="max-w-full truncate text-[9px] font-semibold text-[#F1F5F9]" title={cardById(creature.cardId)?.name}>
                  {cardById(creature.cardId)?.name ?? 'Wesen'}
                </span>
                <span className="text-[10px] font-bold tabular-nums">
                  <span className="text-[#F59E0B]">{Math.floor(effectiveAttack(battle.player, creature.uid))}</span>
                  <span className="text-[#94A3B8]">/</span>
                  <span className="text-[#4ADE80]">{Math.floor(effectiveHealth(battle.player, creature.uid))}</span>
                </span>
                <div className="flex gap-1">
                  {battle.phase === 'attack' && !creature.attackedThisTurn && effectiveAttack(battle.player, creature.uid) > 0 && (
                    <>
                      <button
                        type="button"
                        data-testid={`tcg-attack-${creature.uid}-boss`}
                        onClick={() => doAttack(creature.uid, { kind: 'boss' })}
                        className="rounded border border-[rgba(245,158,11,0.5)] px-1 text-[8px] text-[#F59E0B]"
                      >
                        Boss
                      </button>
                      {battle.enemy.slots.some((c) => c !== null) && (
                        <button
                          type="button"
                          onClick={() => {
                            const victim = battle.enemy.slots.find((c) => c !== null); // @req REQ-TCG-11 — erster Feind
                            if (victim !== undefined && victim !== null) doAttack(creature.uid, { kind: 'minion', uid: victim.uid }); // @req REQ-TCG-11
                          }}
                          className="rounded border border-[rgba(148,163,184,0.3)] px-1 text-[8px] text-[#94A3B8]"
                        >
                          Wesen
                        </button>
                      )}
                    </>
                  )}
                  {battle.phase === 'playing' && battle.reserved > 0 && (
                    <button
                      type="button"
                      data-testid={`tcg-overcharge-${creature.uid}`}
                      onClick={() => {
                        const next = overcharge(battle, creature.uid); // @req REQ-TCG-10
                        setBattle(next); // @req REQ-TCG-10
                      }}
                      className="rounded border border-[rgba(167,139,250,0.5)] px-1 text-[8px] text-[#A78BFA]"
                      title="+2 ATK fuer 1 Reserve"
                    >
                      +2
                    </button>
                  )}
                </div>
              </div>
            ) : (
              selectedHand !== null && battle.phase === 'playing' && (
                <button
                  type="button"
                  data-testid={`tcg-slot-${idx}`}
                  onClick={() => doPlaySelected(idx, { kind: 'none' })}
                  className="h-full w-full rounded-xl text-[10px] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.08)]"
                >
                  hier
                </button>
              )
            )}
          </div>
        ))}
      </div>

      {/* Hand. */}
      <div className="flex min-h-[110px] flex-wrap items-end justify-center gap-2 rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#0B0F17]/60 p-2">
        {battle.phase === 'mulligan' ? (
          <>
            <p className="w-full text-center text-[11px] text-[#94A3B8]">Mulligan: Karten waehlen (1x tauschen) oder behalten.</p>
            {battle.hand.map((cardId, index) => {
              const card = cardById(cardId); // @req REQ-TCG-14
              if (card === null) return null; // @req REQ-TCG-14
              const selected = mulliganSelection.has(index); // @req REQ-TCG-14
              return (
                <button
                  key={`${cardId}-${index}`}
                  type="button"
                  data-testid={`tcg-mulligan-${index}`}
                  onClick={() => setMulliganSelection((prev) => { const next = new Set(prev); if (next.has(index)) next.delete(index); else next.add(index); return next; })}
                  className={cn(selected && 'outline outline-2 outline-[#F59E0B]')}
                >
                  <CardFrame card={card} size="sm" animate={!instant} />
                </button>
              );
            })}
            <div className="flex w-full justify-center gap-2">
              <button
                type="button"
                data-testid="tcg-mulligan-apply"
                onClick={() => {
                  const indices = [...mulliganSelection]; // @req REQ-TCG-10
                  setBattle(indices.length > 0 ? applyMulligan(battle, indices) : skipMulligan(battle)); // @req REQ-TCG-10
                  setMulliganSelection(new Set()); // @req REQ-TCG-14
                }}
                className="rounded-md border border-[rgba(56,189,248,0.5)] bg-[rgba(56,189,248,0.12)] px-3 py-1 text-[11px] text-[#38BDF8]"
              >
                Fertig ({Math.floor(mulliganSelection.size)} getauscht)
              </button>
            </div>
          </>
        ) : (
          battle.hand.map((cardId, index) => {
            const card = cardById(cardId); // @req REQ-TCG-14
            if (card === null) return null; // @req REQ-TCG-14
            const playable = battle.phase === 'playing' && canPlayCard(battle, index); // @req REQ-TCG-10
            const selected = selectedHand === index; // @req REQ-TCG-14
            return (
              <button
                key={`${cardId}-${index}`}
                type="button"
                data-testid={`tcg-hand-${index}`}
                disabled={!playable}
                onClick={() => {
                  if (!playable) return; // @req REQ-TCG-14
                  const options = card.kind === 'spell' ? spellTargetOptions(cardId) : ['none']; // @req REQ-TCG-11
                  if (card.kind === 'creature') { setSelectedHand(index); return; } // @req REQ-TCG-14 — Slot-Wahl folgt
                  if (options.length === 1 && options[0] === 'none') { doPlaySelected(0, { kind: 'none' }); return; } // @req REQ-TCG-11
                  setSelectedHand(index); // @req REQ-TCG-14 — Ziel-Wahl folgt
                }}
                className={cn(
                  'shrink-0',
                  !playable && 'opacity-45',
                  selected && 'outline outline-2 outline-[#38BDF8]',
                )}
              >
                <CardFrame card={card} size="sm" animate={!instant} />
              </button>
            );
          })
        )}
      </div>

      {/* Ziel-Menue fuer Zauber. */}
      {selectedHand !== null && battle.phase === 'playing' && battle.hand[selectedHand] !== undefined && cardById(battle.hand[selectedHand])?.kind === 'spell' && (
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border border-[rgba(167,139,250,0.3)] bg-[#121826]/80 p-2" data-testid="tcg-target-menu">
          <span className="text-[10px] text-[#94A3B8]">Ziel:</span>
          {spellTargetOptions(battle.hand[selectedHand]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                if (option === 'boss') doPlaySelected(0, { kind: 'boss' }); // @req REQ-TCG-11
                else if (option === 'minion') {
                  const victim = battle.enemy.slots.find((c) => c !== null); // @req REQ-TCG-11
                  if (victim !== undefined && victim !== null) doPlaySelected(0, { kind: 'minion', uid: victim.uid }); // @req REQ-TCG-11
                  else doPlaySelected(0, { kind: 'none' }); // @req REQ-TCG-11
                } else if (option === 'ally') {
                  const friend = battle.player.slots.find((c) => c !== null); // @req REQ-TCG-11
                  if (friend !== undefined && friend !== null) doPlaySelected(0, { kind: 'ally', uid: friend.uid }); // @req REQ-TCG-11
                  else doPlaySelected(0, { kind: 'allySelf' }); // @req REQ-TCG-11
                } else if (option === 'self') {
                  doPlaySelected(0, { kind: 'allySelf' }); // @req REQ-TCG-11
                } else {
                  doPlaySelected(0, { kind: 'none' }); // @req REQ-TCG-11
                }
              }}
              className="rounded border border-[rgba(167,139,250,0.5)] px-2 py-0.5 text-[10px] text-[#A78BFA]"
            >
              {option === 'boss' ? 'Boss' : option === 'minion' ? 'Wesen' : option === 'ally' ? 'Verbündeter' : option === 'self' ? 'Held' : 'Wirken'}
            </button>
          ))}
          <button type="button" onClick={() => setSelectedHand(null)} className="text-[10px] text-[#94A3B8]">Abbrechen</button>
        </div>
      )}

      {/* Kampf-Log + Endturn. */}
      <div className="flex items-center justify-between gap-3">
        <p data-testid="tcg-battle-log" className="min-w-0 flex-1 truncate text-[10px] text-[#94A3B8]">
          {battle.log[battle.log.length - 1] ?? ''}
        </p>
        {battle.phase === 'playing' && (
          <button
            type="button"
            data-testid="tcg-attack-phase"
            onClick={() => setBattle(enterAttackPhase(battle))}
            className="rounded-md border border-[rgba(148,163,184,0.3)] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:text-[#F1F5F9]"
          >
            Angreifen
          </button>
        )}
        {(battle.phase === 'playing' || battle.phase === 'attack') && (
          <button
            type="button"
            data-testid="tcg-end-turn"
            onClick={doEndTurn}
            className="rounded-md border border-[rgba(56,189,248,0.5)] bg-[rgba(56,189,248,0.12)] px-3 py-1 text-[11px] font-medium text-[#38BDF8]"
          >
            Zug beenden
          </button>
        )}
      </div>

      {/* Ergebnis-Overlays. */}
      <AnimatePresence>
        {(bossDefeated || playerLost) && bossCfg !== null && (
          <motion.div
            key="tcg-result"
            data-testid={bossDefeated ? 'tcg-victory-modal' : 'tcg-defeat-modal'}
            role="dialog"
            aria-modal="true"
            initial={instant ? undefined : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={instant ? undefined : { opacity: 0 }}
            transition={instant ? { duration: 0 } : { duration: 0.25 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(11,15,23,0.85)] p-4"
          >
            <div className="w-full max-w-md rounded-2xl border border-[rgba(148,163,184,0.2)] bg-[#1A2234] p-5 text-center">
              {bossDefeated ? (
                <>
                  <p className="text-sm font-semibold text-[#4ADE80]">Sieg!</p>
                  <p className="mt-1 text-[11px] text-[#94A3B8]" data-testid="tcg-victory-text">
                    {defeatedBosses.includes(`boss:${bossId}`)
                      ? 'Praxislauf — die Erst-Sieg-Belohnung hast du bereits.'
                      : `Erstsieg: ${rewardText(bossCfg)}`}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-[#F1F5F9]">Niederlage — kein Verlust.</p>
                  <div className="mt-2 space-y-1 text-left" data-testid="tcg-loss-tips">
                    {bossTips(bossId).map((tip, idx) => (
                      <p key={idx} className="text-[11px] text-[#94A3B8]">{tip}</p>
                    ))}
                  </div>
                  <button
                    type="button"
                    data-testid="tcg-go-deckbuilder"
                    onClick={() => { setBattle(null); setScreen('ladder'); onGoDeckbuilder(); }}
                    className="mt-3 rounded-md border border-[rgba(56,189,248,0.5)] bg-[rgba(56,189,248,0.12)] px-3 py-1.5 text-[11px] text-[#38BDF8]"
                  >
                    Zum Deckbuilder
                  </button>
                </>
              )}
              <div className="mt-3 flex justify-center gap-2">
                <button
                  type="button"
                  data-testid="tcg-rematch"
                  onClick={() => beginFight(bossId)}
                  className="rounded-md border border-[rgba(148,163,184,0.3)] px-3 py-1 text-[11px] text-[#94A3B8]"
                >
                  Nochmal
                </button>
                <button
                  type="button"
                  data-testid="tcg-back-ladder"
                  onClick={() => { setBattle(null); setScreen('ladder'); }}
                  className="rounded-md border border-[rgba(148,163,184,0.3)] px-3 py-1 text-[11px] text-[#94A3B8]"
                >
                  Zur Leiter
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}); // @req REQ-TCG-14 — memo-Grenze gegen Shell-Rerender-Wellen

function EnemyToken({ atk, hp }: { atk: number; hp: number }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 rounded-xl border border-[rgba(245,158,11,0.4)] bg-[#121826] p-1">
      <span className="text-[9px] font-semibold text-[#F1F5F9]">Drohne</span>
      <span className="text-[10px] font-bold tabular-nums">
        <span className="text-[#F59E0B]">{Math.floor(atk)}</span>
        <span className="text-[#94A3B8]">/</span>
        <span className="text-[#4ADE80]">{Math.floor(hp)}</span>
      </span>
    </div>
  );
}

function rewardText(cfg: (typeof tcg.bosses)[number]): string {
  const parts: string[] = []; // @req REQ-TCG-13
  if (cfg.reward.standardPacks > 0) parts.push(`${Math.floor(cfg.reward.standardPacks)}x Standard-Booster`);
  if (cfg.reward.fractionPacks > 0) parts.push(`${Math.floor(cfg.reward.fractionPacks)}x Fraktions-Booster`);
  if (cfg.reward.prismaticPacks > 0) parts.push(`${Math.floor(cfg.reward.prismaticPacks)}x Prismatic-Booster`);
  if (cfg.reward.dust > 0) parts.push(`${Math.floor(cfg.reward.dust)} Staub`);
  if (cfg.reward.cardBack !== null) parts.push('Kartenruecken I');
  return parts.join(' + '); // @req REQ-TCG-13
}

