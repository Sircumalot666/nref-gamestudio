// CardFrame — gestochen scharfe Sammelkarte der Aether-Chronik (React/SVG,
// KEIN Canvas): Rahmenfarbe nach Seltenheit, Kosten-Orb, Fraktions-Sigel
// als Inline-SVG, Keyword-Zeile, ATK/HP-Footer und optionale Holo-Foil-
// Sheen (statisch im calm-Modus). // @req REQ-TCG-07, REQ-TCG-02

import { cn } from '../cn.ts';
import type { TcgCardConfig, TcgFaction, TcgRarity } from '../../engine/tcg/tcgTypes.ts';

/** Seltenheits-Palette (DESIGN_SYSTEM-Treue: Cyan/Bernstein/Violett). */
const RARITY_STYLE: Record<TcgRarity, { border: string; glow: string; label: string }> = {
  common: { border: 'rgba(148,163,184,0.55)', glow: '#94A3B8', label: 'Common' },
  rare: { border: 'rgba(56,189,248,0.65)', glow: '#38BDF8', label: 'Rare' },
  epic: { border: 'rgba(167,139,250,0.7)', glow: '#A78BFA', label: 'Epic' },
  legendary: { border: 'rgba(245,158,11,0.75)', glow: '#F59E0B', label: 'Legendary' },
};

/** Fraktions-Sigel: reine Stroke-SVGs, scharfkantig. */
function FactionSigil({ faction, size }: { faction: TcgFaction; size: number }) {
  const stroke = 'currentColor';
  if (faction === 'bastion') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <path d="M12 3 L20 7 V13 C20 17.5 16.5 20.4 12 21.5 C7.5 20.4 4 17.5 4 13 V7 Z" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M12 7 V17 M8 10.5 H16" stroke={stroke} strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (faction === 'kaskade') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <path d="M4 8 Q8 5 12 8 T20 8" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M4 13 Q8 10 12 13 T20 13" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M4 18 Q8 15 12 18 T20 18" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (faction === 'schwarm') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
        <path d="M12 3 L14.2 9.8 L21 12 L14.2 14.2 L12 21 L9.8 14.2 L3 12 L9.8 9.8 Z" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <circle cx="12" cy="12" r="7.5" fill="none" stroke={stroke} strokeWidth="1.5" />
      <path d="M12 6.5 L13.6 10.4 L17.8 10.6 L14.6 13.3 L15.7 17.4 L12 15 L8.3 17.4 L9.4 13.3 L6.2 10.6 L10.4 10.4 Z" fill="none" stroke={stroke} strokeWidth="1.1" strokeLinejoin="round" />
    </svg>
  );
}

/** Kartenruecken: Aether-Spirale, einheitlich fuer alle verdeckten Karten. */
export function CardBack({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl border border-[rgba(56,189,248,0.35)] bg-[linear-gradient(150deg,#121826_0%,#0B0F17_55%,#121826_100%)]',
        className,
      )}
    >
      <svg viewBox="0 0 64 88" className="h-full w-full" aria-hidden="true">
        <rect x="4" y="4" width="56" height="80" rx="8" fill="none" stroke="rgba(56,189,248,0.25)" strokeWidth="1.5" />
        {[10, 16, 22, 28].map((r) => (
          <circle key={r} cx="32" cy="44" r={r} fill="none" stroke="rgba(56,189,248,0.22)" strokeWidth="1.2" />
        ))}
        <path d="M32 44 L32 16 M32 44 L54 58 M32 44 L10 58" stroke="rgba(56,189,248,0.3)" strokeWidth="1.2" strokeLinecap="round" />
        <circle cx="32" cy="44" r="3.5" fill="#38BDF8" opacity="0.8" />
      </svg>
    </div>
  );
}

export interface CardFrameProps {
  card: TcgCardConfig;
  /** Besitzanzeige (x/Playset); undefiniert blendet die Zeile aus. */
  ownedCount?: number;
  /** Foil-Besitz (Sheen, kosmetisch). */
  foilCount?: number;
  size?: 'xs' | 'sm' | 'md';
  faceDown?: boolean;
  /** Reiz-Gate: false erzwingt statische Darstellung (calm). */
  animate?: boolean;
  /** Prismatik-Turnier-Rahmen (Siegel-Sieg, kosmetisch). // @req REQ-TCG-19 */
  prismFrame?: boolean;
  highlight?: boolean;
  onClick?: () => void;
  testid?: string;
}

const SIZE_CLASS: Record<NonNullable<CardFrameProps['size']>, string> = {
  xs: 'w-[64px]', // @req REQ-TCG-08 — Album-Raster
  sm: 'w-[104px]', // @req REQ-TCG-07 — Ritual-/Angebotskarten
  md: 'w-[148px]', // @req REQ-TCG-07 — Fokus-Karte des Rituals
};

export function CardFrame(props: CardFrameProps) {
  const {
    card,
    ownedCount,
    foilCount,
    size = 'sm',
    faceDown = false,
    animate = true,
    prismFrame = false,
    highlight = false,
    onClick,
    testid,
  } = props;
  const rarity = RARITY_STYLE[card.rarity];
  const interactive = typeof onClick === 'function';

  if (faceDown) {
    return (
      <button
        type="button"
        data-testid={testid}
        onClick={onClick}
        className={cn(SIZE_CLASS[size], 'aspect-[63/88] shrink-0', interactive && 'cursor-pointer')}
        aria-label="Verdeckte Karte"
      >
        <CardBack className="h-full w-full" />
      </button>
    );
  }

  return (
    <article
      data-testid={testid}
      onClick={interactive ? onClick : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      className={cn(
        SIZE_CLASS[size],
        'relative flex aspect-[63/88] select-none flex-col overflow-hidden rounded-xl border-2 bg-[#121826] text-[#F1F5F9]',
        interactive && 'cursor-pointer',
        highlight && 'ring-2 ring-offset-2 ring-offset-[#0B0F17]',
      )}
      style={{
        borderColor: prismFrame ? 'transparent' : rarity.border,
        ...(prismFrame
          ? {
              backgroundImage:
                'linear-gradient(#121826, #121826), linear-gradient(135deg, #38BDF8, #A78BFA, #F59E0B, #38BDF8)', // @req REQ-TCG-19 — Prismatik
              backgroundOrigin: 'border-box',
              backgroundClip: 'padding-box, border-box',
            }
          : {}),
        ...(highlight ? { boxShadow: `0 0 0 2px ${rarity.glow}` } : {}),
      }}
    >
      {/* Holo-Foil-Sheen: diagonaler Glanzstreifen; im calm-Modus statisch. */}
      {(foilCount ?? 0) > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1/2"
          style={
            animate
              ? { animation: 'sheenMove 2.8s ease-in-out infinite', background: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.16) 45%, rgba(56,189,248,0.14) 52%, transparent 68%)' }
              : { background: 'linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.10) 45%, rgba(56,189,248,0.10) 52%, transparent 68%)' }
          }
        />
      )}

      {/* Kopf: Kosten-Orb + Fraktions-Sigel. */}
      <header className="flex items-center justify-between px-1.5 pt-1.5">
        <span
          className="flex h-5 w-5 items-center justify-center rounded-full border border-[rgba(148,163,184,0.4)] bg-[#0B0F17] text-[10px] font-semibold tabular-nums text-[#F1F5F9]"
          title="Energie-Kosten"
        >
          {Math.floor(card.cost)}
        </span>
        <span
          className={cn(
            'shrink-0',
            card.faction === 'bastion' && 'text-[#38BDF8]',
            card.faction === 'kaskade' && 'text-[#A78BFA]',
            card.faction === 'schwarm' && 'text-[#F59E0B]',
            card.faction === 'neutral' && 'text-[#94A3B8]',
          )}
        >
          <FactionSigil faction={card.faction} size={14} />
        </span>
      </header>

      {/* Kunstzone: Fraktionsmotiv gross, scharf. */}
      <div className="mx-1.5 mt-1 flex flex-1 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] bg-[#0B0F17]">
        <span
          className={cn(
            'opacity-80',
            card.faction === 'bastion' && 'text-[#38BDF8]',
            card.faction === 'kaskade' && 'text-[#A78BFA]',
            card.faction === 'schwarm' && 'text-[#F59E0B]',
            card.faction === 'neutral' && 'text-[#94A3B8]',
          )}
        >
          <FactionSigil faction={card.faction} size={size === 'md' ? 44 : size === 'sm' ? 30 : 20} />
        </span>
      </div>

      {/* Name + Keywords + Text. */}
      <div className="px-1.5 pb-1 pt-1">
        <p className="truncate text-[9px] font-semibold leading-tight" title={card.name}>
          {card.name}
        </p>
        {card.keywords.length > 0 && (
          <p className="mt-0.5 truncate text-[8px] uppercase tracking-wide text-[#38BDF8]">
            {card.keywords
              .map((keyword) => (keyword === 'waechter' ? 'Waechter' : keyword.charAt(0).toUpperCase() + keyword.slice(1)))
              .join(' · ')}
          </p>
        )}
        {card.text.length > 0 && size !== 'xs' && (
          <p className="mt-0.5 line-clamp-2 text-[8px] leading-snug text-[#94A3B8]">{card.text}</p>
        )}
      </div>

      {/* Footer: ATK/HP bzw. Seltenheitslabel + Besitz. */}
      <footer className="flex items-center justify-between border-t border-[rgba(148,163,184,0.12)] px-1.5 py-0.5">
        {card.kind === 'creature' ? (
          <span className="flex items-center gap-1.5 text-[9px] font-semibold tabular-nums">
            <span className="text-[#F59E0B]" title="Angriff">{Math.floor(card.attack)}</span>
            <span className="text-[#94A3B8]">/</span>
            <span className="text-[#4ADE80]" title="Leben">{Math.floor(card.health)}</span>
          </span>
        ) : (
          <span className="text-[8px] uppercase tracking-wide text-[#94A3B8]">{rarity.label}</span>
        )}
        {ownedCount !== undefined && (
          <span className="text-[8px] tabular-nums text-[#94A3B8]">
            {Math.floor(ownedCount)}/{Math.floor(card.rarity === 'legendary' ? 1 : 2)}
          </span>
        )}
      </footer>
    </article>
  );
}
