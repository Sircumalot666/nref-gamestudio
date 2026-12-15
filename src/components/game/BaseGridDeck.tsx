// @req REQ-BEL-04
// @req REQ-BEL-05
// @req REQ-REI-01
// @req REQ-REI-02
//
// Basis-Deck (Sprint 8): interaktives 2x2-Bau-Raster der vier Observatoriums-
// Module mit mehrschichtigem SVG-Baukasten (je Stufe sichtbar anders), dazu
// der klickbare "Ertrag einsammeln"-Kern mit Fortschrittsring.
// NREF-Schutzregeln: Upgrades sofort, kein Verfall, transparente Kosten;
// passiver Ertrag additiv, mit fairer Kappe, niemals bestrafend.

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Zap, BatteryCharging, Layers } from 'lucide-react';
import { useSensory } from '../../context/SensoryContext.tsx';
import { getModuleYieldPerMinute } from '../../core/observatoryEngine.ts';
import { playSfx } from '../../core/gameSfx.ts';
import { cn } from '../../lib/utils.ts';
import { HudFrame } from '../HudFrame.tsx';
import { ModuleStructureArt } from './ModuleStructureArt.tsx';
import { RewardBurst } from './RewardBurst.tsx';
import { useFloatingFeedback } from './FloatingFeedback.tsx';
import type { ObservatoryCard } from '../../core/taskEngine.ts';

function fmt(n: number, digits = 2): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: digits });
}

// ---------------------------------------------------------------------------
// Sammel-Kern: Reaktor mit Fortschrittsring (Fuellstand = accrued / Kappe)
// ---------------------------------------------------------------------------

const CORE_R = 66;
const CORE_C = 2 * Math.PI * CORE_R;

function CollectCore({
  fillFraction,
  accrued,
  maxStore,
  rate,
  calm,
}: {
  fillFraction: number;
  accrued: number;
  maxStore: number;
  rate: number;
  calm: boolean;
}) {
  const offset = CORE_C * (1 - Math.min(1, Math.max(0, fillFraction)));
  const canCollect = accrued >= 0.01;

  return (
    <svg viewBox="0 0 160 160" className="h-40 w-40 shrink-0" data-testid="collect-core" role="img" aria-label="Basis-Reaktor">
      <defs>
        <linearGradient id="core-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#7DD3FC" />
        </linearGradient>
        <radialGradient id="core-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(56,189,248,0.30)" />
          <stop offset="100%" stopColor="rgba(56,189,248,0)" />
        </radialGradient>
      </defs>

      <circle cx={80} cy={80} r={78} fill="url(#core-glow)" />
      <circle cx={80} cy={80} r={CORE_R} fill="none" stroke="rgba(148,163,184,0.16)" strokeWidth={9} />
      <motion.circle
        cx={80}
        cy={80}
        r={CORE_R}
        fill="none"
        stroke="url(#core-grad)"
        strokeWidth={9}
        strokeLinecap="round"
        strokeDasharray={CORE_C}
        initial={false}
        animate={{ strokeDashoffset: offset }}
        transition={{ duration: calm ? 0 : 0.35, ease: 'easeOut' }}
        transform={`rotate(-90 80 80)`}
      />

      {/* Innerer Reaktorkern */}
      {calm ? (
        <circle cx={80} cy={80} r={30} fill="rgba(56,189,248,0.14)" stroke="rgba(56,189,248,0.5)" strokeWidth={1.4} />
      ) : (
        <motion.circle
          cx={80}
          cy={80}
          r={30}
          fill="rgba(56,189,248,0.14)"
          stroke="rgba(56,189,248,0.5)"
          strokeWidth={1.4}
          initial={false}
          animate={{ scale: [1, 1.06, 1], opacity: [0.85, 1, 0.85] }}
          transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '80px 80px' }}
        />
      )}
      <path d="M80 62 L80 98 M62 80 L98 80 M69 69 L91 91 M91 69 L69 91" stroke="rgba(125,211,252,0.4)" strokeWidth={1.2} />

      {/* Fuellstand-Ziffern */}
      <text
        x={80}
        y={76}
        textAnchor="middle"
        className="fill-[#F1F5F9] text-[19px] font-bold tabular-nums"
        data-testid="collect-amount"
      >
        {fmt(accrued)}
      </text>
      <text x={80} y={94} textAnchor="middle" className="fill-[#94A3B8] text-[9px]">
        von {fmt(maxStore, 0)} Kappe
      </text>
      <text x={80} y={136} textAnchor="middle" className="fill-[#7DD3FC] text-[10px] tabular-nums">
        +{fmt(rate)}/min
      </text>
      <title>Angelaufener Basis-Ertrag</title>
      <desc>{`Speicher: ${fmt(accrued)} von ${fmt(maxStore)} Energie; Rate ${fmt(rate)} pro Minute.`}</desc>
      {/* canCollect wird ausserhalb gezeichnet; dieses Flag haelt den Wert strukturell sichtbar. */}
      <metadata>{canCollect ? 'collectable' : 'empty'}</metadata>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Modul-Kachel
// ---------------------------------------------------------------------------

function ModuleTile({
  card,
  points,
  onUpgrade,
}: {
  card: ObservatoryCard;
  points: number;
  onUpgrade: (event: { currentTarget: EventTarget | null }, card: ObservatoryCard) => void;
}) {
  const { profile } = useSensory();
  const maxed = card.level >= card.maxLevel;
  const affordable = points >= card.nextCost;
  const buyable = !maxed && affordable;

  // Upgrade-Burst nur bei tatsaechlichem Stufensprung (kein Mount-Burst).
  const prevLevel = useRef(card.level);
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (card.level > prevLevel.current) setBurst((b) => b + 1);
    prevLevel.current = card.level;
  }, [card.level]);

  return (
    <div
      className={cn(
        'relative flex flex-col rounded-3xl border p-4 backdrop-blur-md',
        card.level > 0
          ? 'border-[rgba(56,189,248,0.30)] bg-[rgba(56,189,248,0.05)]'
          : 'border-[rgba(148,163,184,0.14)] bg-[#1A2234]/50',
      )}
      data-testid={`obs-card-${card.id}`}
    >
      <RewardBurst trigger={burst} accent="#FCD34D" testId={`grid-burst-${card.id}`} />

      <div className="mb-2 flex items-start justify-between gap-2">
        <div>
          <p className="text-[13px] font-semibold text-[#F1F5F9]">{card.name}</p>
          <p className="mt-0.5 text-[10px] text-[#94A3B8]">
            liefert +{fmt(getModuleYieldPerMinute(card.level))}/min
          </p>
        </div>
        <span className="flex items-center gap-1" data-testid={`obs-level-${card.id}`}>
          {Array.from({ length: card.maxLevel }).map((_, i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 w-4 rounded-full',
                i < card.level ? 'bg-[#38BDF8]' : 'bg-[rgba(148,163,184,0.2)]',
              )}
            />
          ))}
        </span>
      </div>

      <div className="relative mx-auto w-full max-w-[220px]">
        <ModuleStructureArt moduleId={card.id} level={card.level} className="h-36" />
      </div>

      {!maxed && (
        <>
          <p className="mt-2 text-[11px] italic leading-snug text-[#A5B4CE]">
            Stufe {card.level + 1}: {card.nextEffect}
          </p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-3">
            <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-[#FCD34D]">
              <Zap className="h-3 w-3 text-[#F59E0B]" strokeWidth={2} />
              {fmt(card.nextCost, 0)}
            </span>
            <motion.button
              type="button"
              whileTap={buyable && profile.mode !== 'calm' ? { scale: 0.95 } : undefined}
              onClick={(e) => buyable && onUpgrade(e, card)}
              disabled={!buyable}
              data-testid={`obs-buy-${card.id}`}
              className={cn(
                'rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors',
                buyable
                  ? 'bg-[#38BDF8] text-[#0B0F17]'
                  : 'cursor-not-allowed border border-[rgba(148,163,184,0.2)] text-[#94A3B8]',
              )}
            >
              {affordable ? 'Ausbauen' : 'Zu wenig Energie'}
            </motion.button>
          </div>
        </>
      )}
      {maxed && (
        <p className="mt-auto pt-3 text-[11px] text-[#7DD3FC]">
          Voll ausgebaut — bleibt dauerhaft aktiv.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Deck
// ---------------------------------------------------------------------------

export function BaseGridDeck() {
  const {
    observatoryCards,
    upgradeObs,
    points,
    profile,
    getBaseYieldSnapshot,
    collectBaseYieldAction,
  } = useSensory();
  const feedback = useFloatingFeedback();
  const [now, setNow] = useState(() => Date.now());
  const [collectBurst, setCollectBurst] = useState(0);

  // @req REQ-BEL-05 — Live-Ticker fuer den Fuellstand (calm: schonender 5s-Rhythmus).
  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), profile.mode === 'calm' ? 5000 : 1000);
    return () => window.clearInterval(iv);
  }, [profile.mode]);

  const view = getBaseYieldSnapshot(now);
  const canCollect = view.accrued >= 0.01;

  const handleCollect = (event: { currentTarget: EventTarget | null }) => {
    if (!canCollect) return;
    const granted = collectBaseYieldAction();
    if (granted <= 0) return;
    playSfx('collect', profile.mode);
    feedback.pushFromEvent(`+${fmt(granted)} Energie`, event, feedback.containerRef, '#FCD34D');
    setCollectBurst((b) => b + 1);
  };

  const handleUpgrade = (event: { currentTarget: EventTarget | null }, card: ObservatoryCard) => {
    upgradeObs(card.id);
    playSfx('upgrade', profile.mode);
    feedback.pushFromEvent(
      `${card.name} · Stufe ${card.level + 1}`,
      event,
      feedback.containerRef,
      '#7DD3FC',
    );
  };

  return (
    <div ref={feedback.containerRef} className="relative">
      {feedback.layer}
      <HudFrame className="space-y-6 p-5 sm:p-7" testId="base-grid">
        {/* Kopf: Deck-Titel + Energie + passive Rate */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-[11px] tracking-[0.22em] text-[#94A3B8] uppercase">
              <Layers className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
              Basis-Grid
            </p>
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              Ausbau sofort wirksam — jedes Modul traegt passiv zur Energie-Rate bei.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(245,158,11,0.24)] bg-[rgba(245,158,11,0.07)] px-3 py-1.5 text-[12px] font-medium tabular-nums text-[#FCD34D]"
              data-testid="obs-energy"
              title="Verfuegbare Fokus-Energie"
            >
              <Zap className="h-3 w-3 text-[#F59E0B]" strokeWidth={2} />
              {fmt(points)}
            </span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(56,189,248,0.28)] bg-[rgba(56,189,248,0.07)] px-3 py-1.5 text-[12px] font-medium tabular-nums text-[#7DD3FC]"
              data-testid="yield-rate"
              title="Passive Energie-Rate pro Minute"
            >
              <BatteryCharging className="h-3 w-3 text-[#38BDF8]" strokeWidth={2} />
              +{fmt(view.ratePerMinute)}/min
            </span>
          </div>
        </div>

        {/* Sammel-Kern */}
        <div className="relative flex flex-col items-center gap-5 rounded-3xl border border-[rgba(56,189,248,0.20)] bg-[rgba(56,189,248,0.04)] p-5 sm:flex-row sm:gap-8">
          <RewardBurst trigger={collectBurst} accent="#38BDF8" testId="collect-burst" />
          <CollectCore
            fillFraction={view.fillFraction}
            accrued={view.accrued}
            maxStore={view.maxStore}
            rate={view.ratePerMinute}
            calm={profile.mode === 'calm'}
          />
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <p className="text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
              Basis-Reaktor
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-[#CBD5E1]">
              Deine Module erzeugen passiv Energie — ruhig weiter, auch wenn du weg bist.
              Nichts verfaellt; die Kappe ({fmt(view.maxStore, 0)} Energie) stoppt nur das
              Weiterwuachsen, nimmt aber nichts weg.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 sm:justify-start">
              <button
                type="button"
                onClick={(e) => handleCollect(e)}
                disabled={!canCollect}
                data-testid="collect-button"
                className={cn(
                  'inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition-transform active:scale-[0.98]',
                  canCollect
                    ? 'bg-[#38BDF8] text-[#0B0F17]'
                    : 'cursor-not-allowed border border-[rgba(148,163,184,0.2)] text-[#94A3B8]',
                )}
              >
                <BatteryCharging className="h-4 w-4" strokeWidth={2.25} />
                Ertrag einsammeln
              </button>
              <span className="text-[11px] tabular-nums text-[#94A3B8]" data-testid="collect-caption">
                {canCollect ? `${fmt(view.accrued)} Energie bereit` : 'Speicher leer — wartet auf ersten Ausbau'}
              </span>
            </div>
          </div>
        </div>

        {/* 2x2-Raster */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" data-testid="base-grid-raster">
          {observatoryCards.map((card) => (
            <ModuleTile key={card.id} card={card} points={points} onUpgrade={handleUpgrade} />
          ))}
        </div>
      </HudFrame>
    </div>
  );
}
