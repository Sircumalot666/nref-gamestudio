// @req REQ-SOZ-02
import { motion } from 'framer-motion';
import { Orbit, Target, Zap, Compass } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';
import type { AtlasCard } from '../core/taskEngine.ts';

function fmt(n: number): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 0 });
}

function ConstellationSvg({ card }: { card: AtlasCard }) {
  const { profile } = useSensory();
  const vivid = profile.mode === 'vivid';
  const calm = profile.mode === 'calm';
  const lit = card.discovered;
  const stroke = lit ? 'rgba(56,189,248,0.85)' : card.unlocked ? 'rgba(56,189,248,0.35)' : 'rgba(148,163,184,0.30)';
  const dash = lit ? undefined : card.unlocked ? '2 3' : '3 4';

  return (
    <svg viewBox="0 0 100 60" className="h-16 w-full" aria-hidden="true">
      <motion.polyline
        points={card.stars.map(([x, y]) => `${x},${y}`).join(' ')}
        fill="none"
        stroke={stroke}
        strokeWidth={lit ? 1.4 : 1}
        strokeDasharray={dash}
        initial={{ pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: calm ? 0 : 0.6, ease: 'easeOut' }}
      />
      {card.stars.map(([x, y]: [number, number], i: number) => (
        <motion.circle
          key={i}
          cx={x}
          cy={y}
          r={lit ? 2.1 : 1.6}
          fill={lit ? '#7DD3FC' : card.unlocked ? 'rgba(125,211,252,0.6)' : 'rgba(148,163,184,0.4)'}
          animate={vivid && lit ? { opacity: [0.7, 1, 0.7] } : { opacity: 1 }}
          transition={vivid && lit ? { duration: 2.2, repeat: Infinity, delay: i * 0.3 } : undefined}
        />
      ))}
    </svg>
  );
}

export function StarAtlasPanel() {
  const { atlasCards, expedition, discoverSectorAction, depositExpeditionAction, profile } =
    useSensory();

  return (
    <div className="space-y-4" data-testid="atlas-panel">
      {/* ---------------------------------------------------------------
          Sternenatlas — 4 Sektoren, permanente Verzeichnung
          --------------------------------------------------------------- */}
      <section>
        <p className="mb-2 flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
          <Orbit className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
          Sternenatlas
        </p>
        <ul className="grid grid-cols-2 gap-2.5">
          {atlasCards.map((card) => (
            <li
              key={card.id}
              className={cn(
                'rounded-2xl border p-3 backdrop-blur-md',
                card.discovered
                  ? 'border-[rgba(56,189,248,0.30)] bg-[rgba(56,189,248,0.06)]'
                  : 'border-[rgba(148,163,184,0.10)] bg-[#121826]/55',
              )}
              data-testid={`atlas-tile-${card.id}`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[12px] font-semibold text-[#F1F5F9]">
                  {card.name}
                </span>
                {card.discovered && (
                  <span
                    className="rounded-full bg-[rgba(56,189,248,0.14)] px-2 py-0.5 text-[9px] font-bold tracking-wider text-[#7DD3FC] uppercase"
                    data-testid={`atlas-tag-${card.id}`}
                  >
                    Verzeichnet
                  </span>
                )}
              </div>

              <ConstellationSvg card={card} />

              {!card.unlocked && (
                <p className="mt-1 flex items-center gap-1 text-[10px] text-[#94A3B8]">
                  <Compass className="h-3 w-3 shrink-0" strokeWidth={2} />
                  Benötigt: {card.requirementText}
                </p>
              )}

              {card.unlocked && !card.discovered && (
                <button
                  type="button"
                  onClick={() => discoverSectorAction(card.id)}
                  data-testid={`atlas-cartograph-${card.id}`}
                  className="mt-1 w-full rounded-full bg-[#38BDF8] px-2 py-1 text-[11px] font-semibold text-[#0B0F17] transition-transform active:scale-[0.97]"
                >
                  Kartieren
                </button>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[10px] text-[#94A3B8]">
          Einmal kartiert, fuer immer auf deiner Karte.
        </p>
      </section>

      {/* ---------------------------------------------------------------
          Gemeinschafts-Expedition — kollektiver Fortschritt, kein Ranking
          --------------------------------------------------------------- */}
      <section
        className="rounded-2xl border border-[rgba(148,163,184,0.10)] bg-[#121826]/55 p-3 backdrop-blur-md"
        data-testid="expedition-box"
      >
        <p className="flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
          <Target className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
          Gemeinsame Expedition · Orion-Nebel
        </p>

        <div className="mt-3">
          <div
            className="h-2 w-full overflow-hidden rounded-full bg-[rgba(148,163,184,0.14)]"
            data-testid="expedition-meter"
          >
            <motion.div
              className="h-full rounded-full bg-[#38BDF8]"
              initial={{ width: 0 }}
              animate={{ width: `${expedition.percent}%` }}
              transition={{ duration: profile.transitionDuration || 0.3 }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between text-[10px] text-[#94A3B8]">
            <span data-testid="expedition-percent">{expedition.percent} %</span>
            <span className="tabular-nums" data-testid="expedition-total">
              {fmt(expedition.combined)} / {fmt(expedition.target)}
            </span>
          </div>
        </div>

        <p className="mt-2 text-[10px] leading-snug text-[#94A3B8]">
          Der Sammelbecken-Fortschritt enthaelt simulierte Beitraege der Sternenflotte (Demo).
          Keine Einzel-Rankings, keine Namen, keine Abwesenheits-Anzeige.
        </p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1 text-[11px] tabular-nums text-[#FCD34D]"
            data-testid="expedition-pending"
          >
            <Zap className="h-3 w-3 text-[#F59E0B]" strokeWidth={2} />
            Dein Potential: {fmt(expedition.pending)}
          </span>
          <button
            type="button"
            onClick={depositExpeditionAction}
            disabled={expedition.pending === 0}
            data-testid="expedition-deposit"
            className={cn(
              'rounded-full px-3 py-1 text-[11px] font-semibold transition-colors',
              expedition.pending > 0
                ? 'bg-[#38BDF8] text-[#0B0F17]'
                : 'cursor-not-allowed border border-[rgba(148,163,184,0.2)] text-[#94A3B8]',
            )}
          >
            Einzahlen
          </button>
        </div>

        {expedition.complete && (
          <p className="mt-2 text-[11px] text-[#7DD3FC]">
            Meilenstein erreicht — gemeinsam, ohne Druck.
          </p>
        )}
      </section>
    </div>
  );
}
