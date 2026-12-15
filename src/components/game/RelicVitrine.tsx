// @req REQ-BEL-07
// @req REQ-REI-01
//
// Relikt-Vitrine (Sprint 9, im Chronik-Deck): entdeckte Relikte leuchten,
// unentdeckte erscheinen als dunkle Silhouetten — Neugier ohne Inhaltsverrat.

import { motion } from 'framer-motion';
import { Gem } from 'lucide-react';
import { useSensory } from '../../context/SensoryContext.tsx';
import { cn } from '../../lib/utils.ts';
import { RARITY_ACCENT, RARITY_LABEL, RelicArt } from './RelicArt.tsx';
import { REACTOR_MINI_BONUS_PER_MINUTE } from '../../config/designParameters.ts';

function fmt(n: number, digits = 1): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: digits });
}

export function RelicVitrine() {
  const { reactorView, profile } = useSensory();
  const calm = profile.mode === 'calm';

  return (
    <section data-testid="relic-vitrine" aria-label="Relikt-Vitrine">
      <p className="flex items-center justify-between gap-2 text-[11px] tracking-[0.22em] text-[#94A3B8] uppercase">
        <span className="flex items-center gap-2">
          <Gem className="h-3.5 w-3.5 text-[#F59E0B]" strokeWidth={2} />
          Relikt-Vitrine
        </span>
        <span className="tabular-nums text-[#94A3B8]" data-testid="vitrine-count">
          {reactorView.ownedCount}/{reactorView.totalCount}
        </span>
      </p>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="vitrine-grid">
        {reactorView.collection.map(({ def, owned }, index) => {
          const accent = RARITY_ACCENT[def.rarity];
          return (
            <motion.div
              key={def.id}
              initial={calm ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: profile.transitionDuration || 0, delay: calm ? 0 : index * 0.05 }}
              className={cn(
                'flex flex-col rounded-2xl border p-3',
                owned
                  ? 'border-[rgba(148,163,184,0.18)] bg-[#1A2234]/60'
                  : 'border-[rgba(148,163,184,0.08)] bg-[#0B0F17]/50',
              )}
              data-testid={`vitrine-slot-${def.id}`}
              data-owned={owned ? 'true' : 'false'}
            >
              <div className="relative h-20">
                <RelicArt def={def} silhouette={!owned} />
                {owned && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 bottom-0 h-8 rounded-full"
                    style={{ background: `${accent}1c`, filter: 'blur(6px)' }}
                  />
                )}
              </div>
              {owned ? (
                <>
                  <p className="mt-2 truncate text-[12px] font-semibold text-[#F1F5F9]">
                    {def.name}
                  </p>
                  <p className="text-[10px] tracking-wide uppercase" style={{ color: accent }}>
                    {RARITY_LABEL[def.rarity]}
                  </p>
                  <p className="mt-1 text-[10px] leading-snug text-[#94A3B8]" data-testid={`vitrine-effect-${def.id}`}>
                    {def.effectKind === 'rate'
                      ? `+${fmt(def.rateBonusUnits * REACTOR_MINI_BONUS_PER_MINUTE)}/min`
                      : `Licht: ${def.lightMood}`}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-2 truncate text-[12px] font-semibold text-[#475569]">
                    Unbekanntes Relikt
                  </p>
                  <p className="text-[10px] tracking-wide text-[#475569] uppercase">
                    {RARITY_LABEL[def.rarity]}
                  </p>
                </>
              )}
            </motion.div>
          );
        })}
      </div>

      <p className="mt-2 text-[10px] text-[#94A3B8]">
        Rate-Bonus aus Relikten: +{fmt(reactorView.rateBonusPerMinute)}/min
      </p>
    </section>
  );
}
