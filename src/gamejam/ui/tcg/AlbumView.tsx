// AlbumView — Sammelalbum der Aether-Chronik (Stufe 1): alle 60 Karten als
// scharfes Raster mit Besitz-/Foil-Markern, Filtern Fraktion x Seltenheit,
// Wildcard-Einloesung auf fehlenden Playset-Plaetzen und ehrlichem
// Arena-Hinweis ("Folgt in Stufe 2"). // @req REQ-TCG-08

import { useMemo, useState } from 'react';
import { Swords } from 'lucide-react';
import { allCards, copyLimitOf, ownedCopies, foiledCopies } from '../../engine/tcg/collection.ts';
import type { TcgFaction, TcgRarity, TcgState } from '../../engine/tcg/tcgTypes.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { cn } from '../cn.ts';
import { CardFrame } from './CardFrame.tsx';

export interface AlbumViewProps {
  tcgState: TcgState;
  gate: SenseGate;
  uniqueOwned: number;
  totalCount: number;
  onRedeemWildcard: (cardId: string) => { accepted: boolean; refusal?: string | null };
}

const FACTIONS: readonly (TcgFaction | 'all')[] = ['all', 'bastion', 'kaskade', 'schwarm', 'neutral'];
const RARITIES: readonly (TcgRarity | 'all')[] = ['all', 'common', 'rare', 'epic', 'legendary'];

const FACTION_LABEL: Record<string, string> = {
  all: 'Alle',
  bastion: 'Bastion',
  kaskade: 'Kaskade',
  schwarm: 'Schwarm',
  neutral: 'Neutral',
};

const RARITY_LABEL: Record<string, string> = {
  all: 'Alle',
  common: 'Common',
  rare: 'Rare',
  epic: 'Epic',
  legendary: 'Legendary',
};

export function AlbumView(props: AlbumViewProps) {
  const { tcgState, gate, uniqueOwned, totalCount, onRedeemWildcard } = props;
  const instant = gate.transitionMs === 0;
  const [faction, setFaction] = useState<TcgFaction | 'all'>('all');
  const [rarity, setRarity] = useState<TcgRarity | 'all'>('all');
  const [notice, setNotice] = useState<string | null>(null);

  const wildcardStock = tcgState.wildcards; // @req REQ-TCG-03

  const visible = useMemo(
    () =>
      allCards().filter(
        (card) =>
          (faction === 'all' || card.faction === faction) &&
          (rarity === 'all' || card.rarity === rarity),
      ),
    [faction, rarity],
  );

  const handleCardClick = (cardId: string, cardRarity: TcgRarity): void => {
    const stock = cardRarity === 'legendary' ? wildcardStock.legendary : wildcardStock.epic; // @req REQ-TCG-03
    if (stock <= 0) return; // @req REQ-TCG-03 — kein Stock, kein Klickpfad
    const outcome = onRedeemWildcard(cardId); // @req REQ-TCG-03
    setNotice(
      outcome.accepted
        ? 'Wildcard eingelöst — Karte vervollständigt.'
        : refusalText(outcome.refusal),
    ); // @req REQ-TCG-03
  };

  return (
    <section data-testid="tcg-album" className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#F1F5F9]">Deck &amp; Album</h2>
        <p className="text-[11px] tabular-nums text-[#94A3B8]" data-testid="tcg-album-progress">
          Sammlung {Math.floor(uniqueOwned)}/{Math.floor(totalCount)} · Foils {Math.floor(Object.values(tcgState.foiled).reduce((acc, n) => acc + n, 0))}
          {wildcardStock.epic + wildcardStock.legendary > 0 && (
            <> · Wildcards: Epic {Math.floor(wildcardStock.epic)}, Leg {Math.floor(wildcardStock.legendary)} (Karte anklicken)</>
          )}
        </p>
      </header>

      {notice !== null && <p data-testid="tcg-album-notice" className="text-[11px] text-[#A78BFA]">{notice}</p>}

      {/* Filter. */}
      <div className="flex flex-wrap items-center gap-2">
        <fieldset className="flex items-center gap-1 rounded-md border border-[rgba(148,163,184,0.12)] p-0.5">
          <legend className="sr-only">Fraktion filtern</legend>
          {FACTIONS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={faction === value}
              onClick={() => setFaction(value)}
              className={cn(
                'rounded px-2 py-0.5 text-[10px]',
                instant ? 'transition-none' : 'transition-colors duration-200',
                faction === value ? 'bg-[rgba(56,189,248,0.15)] text-[#38BDF8]' : 'text-[#94A3B8] hover:text-[#F1F5F9]',
              )}
            >
              {FACTION_LABEL[value]}
            </button>
          ))}
        </fieldset>
        <fieldset className="flex items-center gap-1 rounded-md border border-[rgba(148,163,184,0.12)] p-0.5">
          <legend className="sr-only">Seltenheit filtern</legend>
          {RARITIES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={rarity === value}
              onClick={() => setRarity(value)}
              className={cn(
                'rounded px-2 py-0.5 text-[10px]',
                instant ? 'transition-none' : 'transition-colors duration-200',
                rarity === value ? 'bg-[rgba(56,189,248,0.15)] text-[#38BDF8]' : 'text-[#94A3B8] hover:text-[#F1F5F9]',
              )}
            >
              {RARITY_LABEL[value]}
            </button>
          ))}
        </fieldset>
      </div>

      {/* Raster. */}
      <div className="flex flex-wrap gap-2">
        {visible.map((card) => {
          const owned = ownedCopies(tcgState, card.id); // @req REQ-TCG-08
          const limit = copyLimitOf(card.id); // @req REQ-TCG-08
          const foil = foiledCopies(tcgState, card.id); // @req REQ-TCG-08
          const stock = card.rarity === 'legendary' ? wildcardStock.legendary : wildcardStock.epic; // @req REQ-TCG-03
          const redeemable = owned < limit && stock > 0 && (card.rarity === 'epic' || card.rarity === 'legendary'); // @req REQ-TCG-03
          return (
            <CardFrame
              key={card.id}
              card={card}
              size="xs"
              ownedCount={owned}
              foilCount={foil}
              animate={!instant}
              highlight={redeemable}
              onClick={redeemable ? () => handleCardClick(card.id, card.rarity) : undefined}
              testid={`tcg-album-${card.id}`}
            />
          );
        })}
      </div>

      {/* Ehrlicher Arena-Hinweis (keine Attrappe). */}
      <div className="mt-2 flex items-center gap-2 rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/60 px-3 py-2 text-[#94A3B8]">
        <Swords size={14} aria-hidden="true" />
        <span className="text-[11px]" data-testid="tcg-arena-note">
          Arena: Deckbau und Bosse folgen in Stufe 2.
        </span>
      </div>
    </section>
  );
}

function refusalText(refusal: string | null | undefined): string {
  switch (refusal) {
    case 'emptyStock':
      return 'Kein Wildcard-Stock dieser Seltenheit.';
    case 'playsetFull':
      return 'Playset bereits voll.';
    case 'wrongRarity':
      return 'Wildcard passt nicht zu dieser Seltenheit.';
    default:
      return 'Einloesen derzeit nicht moeglich.';
  }
}
