// @req REQ-BEL-04
import { motion } from 'framer-motion';
import { Orbit, Zap, Layers } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';
import { StarAtlasPanel } from './StarAtlasPanel.tsx';
import type { ObservatoryModuleId } from '../core/observatoryEngine.ts';

function fmtEnergy(n: number): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

// ---------------------------------------------------------------------------
// Mehrschichtige SVG-Szene — Waechst sichtbar mit jeder Stufe.
// ---------------------------------------------------------------------------
function ObservatoryScene({ levels }: { levels: Record<ObservatoryModuleId, number> }) {
  const { profile } = useSensory();
  const lively = profile.mode !== 'calm';
  const vivid = profile.mode === 'vivid';
  const dim = profile.mode === 'calm';

  const tele = levels.telescope ?? 0;
  const astro = levels.astrolabe ?? 0;
  const relay = levels.relay ?? 0;
  const bio = levels.biosphere ?? 0;

  const pop = (lvl: number) => ({
    initial: { opacity: 0, scale: 0.7 },
    animate: { opacity: 1, scale: 1 },
    transition: { duration: lively ? 0.35 : 0, ease: 'easeOut' as const },
    style: { opacity: lvl > 0 ? 1 : 0, transformOrigin: 'center' },
  });

  return (
    <svg
      viewBox="0 0 320 240"
      className="w-full rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#0B0F17]"
      role="img"
      aria-label="Illustration der Sternwarte"
      data-testid="obs-scene"
    >
      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0B0F17" />
          <stop offset="100%" stopColor="#121A2B" />
        </linearGradient>
        <radialGradient id="bioGlow" cx="50%" cy="70%" r="60%">
          <stop offset="0%" stopColor="rgba(245,158,11,0.35)" />
          <stop offset="100%" stopColor="rgba(245,158,11,0)" />
        </radialGradient>
      </defs>

      {/* L1 Himmel + Sterne */}
      <rect x="0" y="0" width="320" height="240" fill="url(#skyGrad)" />
      {[
        [30, 28], [70, 44], [120, 22], [180, 40], [240, 26], [286, 52], [52, 78], [150, 66], [262, 88],
      ].map(([cx, cy], i) => (
        <motion.circle
          key={`star-${i}`}
          cx={cx}
          cy={cy}
          r={vivid ? 1.6 : 1.2}
          fill="#CBD5E1"
          animate={vivid ? { opacity: [0.35, 0.9, 0.35] } : { opacity: dim ? 0.35 : 0.6 }}
          transition={vivid ? { duration: 2.4 + (i % 3), repeat: Infinity, delay: i * 0.35 } : undefined}
        />
      ))}

      {/* L2 Horizontketten */}
      <path d="M0 168 Q80 138 160 158 T320 150 L320 240 L0 240 Z" fill="#101724" />
      <path d="M0 196 Q110 176 210 190 T320 184 L320 240 L0 240 Z" fill="#0D1420" />

      {/* L3 Plattform */}
      <ellipse cx="160" cy="212" rx="120" ry="16" fill="#141C2C" />

      {/* Kuppel (immer da, Ruhezustand geschlossen) */}
      <path d="M118 176 A42 34 0 0 1 202 176 L202 190 L118 190 Z" fill="#1A2234" stroke="rgba(148,163,184,0.25)" />
      <path d="M118 176 A42 34 0 0 1 202 176" fill="none" stroke="rgba(56,189,248,0.35)" strokeWidth="1.5" />

      {/* TELESCOPE */}
      <motion.g {...pop(tele)}>
        <motion.rect
          x="152"
          y={tele >= 3 ? 108 : tele >= 2 ? 116 : 124}
          width="16"
          height="46"
          rx="4"
          fill="#243044"
          stroke="rgba(56,189,248,0.4)"
          animate={lively && tele >= 2 ? { rotate: [-4, 4, -4] } : { rotate: 0 }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          style={{ originX: '160px', originY: '170px' }}
        />
        {tele >= 2 && <line x1="160" y1="112" x2="160" y2="128" stroke="rgba(125,211,252,0.8)" strokeWidth="1" />}
        {tele >= 3 &&
          [[196, 96], [214, 84]].map(([sx, sy], i) => (
            <circle key={`tg-${i}`} cx={sx} cy={sy} r="1.8" fill="#7DD3FC" opacity="0.9" />
          ))}
      </motion.g>

      
      <motion.g {...pop(astro)}>
        <rect x="42" y="176" width="10" height="18" fill="#1E293B" />
        {astro >= 1 && (
          <motion.circle
            cx="47" cy="168" r="16" fill="none" stroke="rgba(56,189,248,0.55)" strokeWidth="1.5"
            animate={lively ? { rotate: 360 } : { rotate: 0 }}
            transition={{ duration: 14, repeat: Infinity, ease: 'linear' }}
            style={{ originX: '47px', originY: '168px' }}
          />
        )}
        {astro >= 2 && (
          <motion.ellipse
            cx="47" cy="168" rx="20" ry="7" fill="none" stroke="rgba(125,211,252,0.4)" strokeWidth="1"
            animate={lively ? { rotate: -360 } : { rotate: 0 }}
            transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
            style={{ originX: '47px', originY: '168px' }}
          />
        )}
        {astro >= 3 && <path d="M31 168 A16 16 0 0 1 47 152" fill="none" stroke="#FCD34D" strokeWidth="1.5" opacity="0.85" />}
      </motion.g>

      {/* RELAY */}
      <motion.g {...pop(relay)}>
        {relay >= 1 && <line x1="268" y1="196" x2="268" y2="150" stroke="#243044" strokeWidth="3" />}
        {relay >= 2 && <path d="M256 150 Q268 136 280 150 Q268 158 256 150 Z" fill="#243044" stroke="rgba(56,189,248,0.4)" />}
        {relay >= 3 && (
          <motion.circle
            cx="268" cy="146" r="2.5" fill="#F59E0B"
            animate={vivid ? { opacity: [1, 0.2, 1] } : { opacity: 0.85 }}
            transition={vivid ? { duration: 1.6, repeat: Infinity } : undefined}
          />
        )}
      </motion.g>

      {/* BIOSPHAERE */}
      <motion.g {...pop(bio)}>
        {bio >= 1 && <path d="M84 196 L104 178 L124 196 Z" fill="none" stroke="rgba(148,163,184,0.5)" strokeWidth="1.5" />}
        {bio >= 2 && <path d="M84 196 L104 178 L124 196 Z" fill="rgba(56,189,248,0.10)" stroke="rgba(56,189,248,0.35)" />}
        {bio >= 3 && (
          <>
            <ellipse cx="104" cy="190" rx="26" ry="16" fill="url(#bioGlow)" />
            <circle cx="104" cy="190" r="4" fill="#FBBF24" opacity={dim ? 0.5 : 0.85} />
          </>
        )}
      </motion.g>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Deck: Szene + Upgrade-Karten (nur full-Modus gemountet).
// ---------------------------------------------------------------------------
export function ObservatoryDeck() {
  const { observatoryCards, upgradeObs, points, profile } = useSensory();

  return (
    <aside
      className="hidden w-[340px] shrink-0 xl:w-[400px] lg:block"
      data-testid="observatory-deck"
      aria-label="Sternwarte"
    >
      <div className="sticky top-6 space-y-4 rounded-3xl border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 p-5 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-2">
          <p className="flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
            <Orbit className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
            Sternwarte
          </p>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(245,158,11,0.24)] bg-[rgba(245,158,11,0.07)] px-2.5 py-1 text-[11px] font-medium tabular-nums text-[#FCD34D]"
            data-testid="obs-energy"
            title="Verfuegbare Fokus-Energie"
          >
            <Zap className="h-3 w-3 text-[#F59E0B]" strokeWidth={2} />
            {fmtEnergy(points)}
          </span>
        </div>

        <ObservatorySceneWrapper />

        <div className="flex items-center gap-2 text-[10px] text-[#94A3B8]">
          <Layers className="h-3 w-3" strokeWidth={2} />
          Ausbau sofort wirksam — kein Verfall, keine Wartezeit.
        </div>

        <ul className="space-y-2.5">
          {observatoryCards.map((card) => {
            const maxed = card.level >= card.maxLevel;
            const affordable = points >= card.nextCost;
            const buyable = !maxed && affordable;
            return (
              <li
                key={card.id}
                className={cn(
                  'rounded-2xl border p-3 transition-colors',
                  card.level > 0
                    ? 'border-[rgba(56,189,248,0.28)] bg-[rgba(56,189,248,0.05)]'
                    : 'border-[rgba(148,163,184,0.12)] bg-[#1A2234]/50',
                )}
                data-testid={`obs-card-${card.id}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#F1F5F9]">{card.name}</span>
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
                <p className="mt-0.5 text-[10px] text-[#94A3B8]">{card.blurb}</p>
                {!maxed && (
                  <>
                    <p className="mt-2 text-[11px] italic leading-snug text-[#A5B4CE]">
                      Stufe {card.level + 1}: {card.nextEffect}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 text-[11px] tabular-nums text-[#FCD34D]">
                        <Zap className="h-3 w-3 text-[#F59E0B]" strokeWidth={2} />
                        {fmtEnergy(card.nextCost)}
                      </span>
                      <motion.button
                        type="button"
                        whileTap={buyable && profile.mode !== 'calm' ? { scale: 0.96 } : undefined}
                        onClick={() => buyable && upgradeObs(card.id)}
                        disabled={!buyable}
                        data-testid={`obs-buy-${card.id}`}
                        className={cn(
                          'rounded-full px-3 py-1 text-[11px] font-semibold transition-colors',
                          buyable
                            ? 'bg-[#38BDF8] text-[#0B0F17]'
                            : 'cursor-not-allowed border border-[rgba(148,163,184,0.2)] text-[#94A3B8]',
                        )}
                      >
                        {maxed ? 'Ausgebaut' : affordable ? 'Ausbauen' : 'Zu wenig Energie'}
                      </motion.button>
                    </div>
                  </>
                )}
                {maxed && (
                  <p className="mt-2 text-[11px] text-[#7DD3FC]">Völlig ausgebaut — bleibt permanent.</p>
                )}
              </li>
            );
          })}
        </ul>

        <StarAtlasPanel />
      </div>
    </aside>
  );
}

function ObservatorySceneWrapper() {
  const { observatoryCards } = useSensory();
  const levels = {} as Record<ObservatoryModuleId, number>;
  for (const c of observatoryCards) levels[c.id] = c.level;
  return <ObservatoryScene levels={levels} />;
}
