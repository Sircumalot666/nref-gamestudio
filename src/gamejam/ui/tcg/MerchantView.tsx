// MerchantView — Tages-Haendler der Aether-Chronik (Stufe 1): drei
// rotierende 0-RNG-Einzelkarten gegen Marken plus direktes Staub-Crafting
// fehlender Karten (aufsteigend nach Seltenheit). Klartext, ganzzahlig.
// // @req REQ-TCG-05

import { useMemo, useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
import { tcg } from '../../config/jamParameters.ts';
import { allCards, cardById, copyLimitOf, ownedCopies } from '../../engine/tcg/collection.ts';
import type { TcgRarity, TcgState } from '../../engine/tcg/tcgTypes.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { cn } from '../cn.ts';
import { CardFrame } from './CardFrame.tsx';

export interface MerchantViewProps {
  tcgState: TcgState;
  offers: readonly { cardId: string; price: number; sold: boolean }[];
  gate: SenseGate;
  onBuyOffer: (cardId: string) => { accepted: boolean; reason?: string };
  onCraft: (cardId: string) => { accepted: boolean; reason?: string };
}

const RARITY_ORDER: readonly TcgRarity[] = ['common', 'rare', 'epic', 'legendary'];

export function MerchantView(props: MerchantViewProps) {
  const { tcgState, offers, gate, onBuyOffer, onCraft } = props;
  const instant = gate.transitionMs === 0;
  const [notice, setNotice] = useState<string | null>(null);

  const craftCandidates = useMemo(() => {
    return allCards()
      .filter((card) => ownedCopies(tcgState, card.id) < copyLimitOf(card.id))
      .sort((a, b) => {
        const rarityDelta = RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity); // @req REQ-TCG-05
        if (rarityDelta !== 0) return rarityDelta; // @req REQ-TCG-05
        return a.name.localeCompare(b.name, 'de'); // @req REQ-TCG-05
      });
  }, [tcgState]);

  const handleBuy = (cardId: string): void => {
    const outcome = onBuyOffer(cardId); // @req REQ-TCG-05
    if (outcome.accepted) {
      setNotice('Karte gekauft.'); // @req REQ-TCG-05
    } else {
      setNotice(reasonText(outcome.reason)); // @req REQ-TCG-05
    }
  };

  const handleCraft = (cardId: string): void => {
    const outcome = onCraft(cardId); // @req REQ-TCG-05
    if (outcome.accepted) {
      setNotice('Karte gefertigt.'); // @req REQ-TCG-05
    } else {
      setNotice(reasonText(outcome.reason)); // @req REQ-TCG-05
    }
  };

  return (
    <section data-testid="tcg-merchant" className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-4">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-[#F1F5F9]">Haendler</h2>
        <p className="flex items-center gap-1 text-[11px] text-[#94A3B8]">
          <RotateCcw size={12} aria-hidden="true" />
          Taegliche Rotation — 0 Zufall, feste Preise
        </p>
      </header>

      {notice !== null && (
        <p data-testid="tcg-merchant-notice" className="text-[11px] text-[#A78BFA]">{notice}</p>
      )}

      {/* Tagesangebote. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {offers.map((offer) => {
          const card = cardById(offer.cardId);
          if (card === null) return null;
          const affordable = tcgState.marks >= offer.price;
          return (
            <div
              key={offer.cardId}
              data-testid="tcg-merchant-offer"
              data-card-id={offer.cardId} // @req REQ-TCG-05 — stabile Test-Anker
              className="flex items-center gap-3 rounded-xl border border-[rgba(148,163,184,0.15)] bg-[#121826]/80 p-3"
            >
              <CardFrame card={card} size="sm" ownedCount={ownedCopies(tcgState, card.id)} animate={!instant} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="truncate text-xs font-semibold text-[#F1F5F9]">{card.name}</span>
                <span className="text-[10px] capitalize text-[#94A3B8]">{card.rarity}</span>
                {offer.sold ? (
                  <span className="text-[11px] text-[#94A3B8]">Heute verkauft</span>
                ) : (
                  <button
                    type="button"
                    data-testid={`tcg-buy-${offer.cardId}`}
                    disabled={!affordable}
                    onClick={() => handleBuy(offer.cardId)}
                    className={cn(
                      'inline-flex w-fit items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium tabular-nums',
                      instant ? 'transition-none' : 'transition-colors duration-200',
                      affordable
                        ? 'border-[rgba(245,158,11,0.5)] bg-[rgba(245,158,11,0.1)] text-[#F59E0B] hover:bg-[rgba(245,158,11,0.18)]'
                        : 'cursor-not-allowed border-[rgba(148,163,184,0.15)] text-[#94A3B8] opacity-60',
                    )}
                  >
                    <Sparkles size={11} aria-hidden="true" />
                    {Math.floor(offer.price)} Marken
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {offers.length === 0 && (
          <p className="text-[11px] text-[#94A3B8]">Alle Seltenheits-Stufen sind heute schon voll — der Haendler ruht.</p>
        )}
      </div>

      {/* Staub-Crafting. */}
      <div className="rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 p-3">
        <h3 className="mb-2 text-xs font-semibold text-[#F1F5F9]">Direktes Crafting aus Staub</h3>
        <p className="mb-2 text-[11px] text-[#94A3B8]">
          Preise: Common {Math.floor(tcg.craftDust.common)} · Rare {Math.floor(tcg.craftDust.rare)} · Epic {Math.floor(tcg.craftDust.epic)} · Legendary {Math.floor(tcg.craftDust.legendary)} Staub
        </p>
        <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {craftCandidates.map((card) => {
            const price = tcg.craftDust[card.rarity];
            const affordable = tcgState.dust >= price;
            return (
              <div key={card.id} className="flex items-center justify-between gap-2 rounded-md border border-[rgba(148,163,184,0.08)] px-2 py-1.5">
                <span className="min-w-0 truncate text-[11px] text-[#F1F5F9]">
                  {card.name}
                  <span className="ml-2 text-[10px] capitalize text-[#94A3B8]">{card.rarity}</span>
                </span>
                <button
                  type="button"
                  data-testid={`tcg-craft-${card.id}`}
                  disabled={!affordable}
                  onClick={() => handleCraft(card.id)}
                  className={cn(
                    'shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-medium tabular-nums',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                    affordable
                      ? 'border-[rgba(167,139,250,0.5)] bg-[rgba(167,139,250,0.1)] text-[#A78BFA] hover:bg-[rgba(167,139,250,0.18)]'
                      : 'cursor-not-allowed border-[rgba(148,163,184,0.12)] text-[#94A3B8] opacity-60',
                  )}
                >
                  {Math.floor(price)} Staub
                </button>
              </div>
            );
          })}
          {craftCandidates.length === 0 && (
            <p className="text-[11px] text-[#94A3B8]">Playsets voll — nichts zu craften.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function reasonText(reason: string | undefined): string {
  switch (reason) {
    case 'tooPoor':
      return 'Zu wenig Guthaben.';
    case 'alreadySold':
      return 'Dieses Angebot war heute schon dran.';
    case 'unsoldOffer':
      return 'Diese Karte gehoert heute nicht zum Sortiment.';
    case 'nothingToGain':
      return 'Playset bereits voll.';
    case 'unknownCard':
      return 'Unbekannte Karte.';
    default:
      return 'Versuch ruhig noch einmal.';
  }
}
