// @req REQ-BEL-01
// @req REQ-REI-01
import { AnimatePresence, motion } from 'framer-motion';
import { Zap } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';

function fmt(n: number): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

export function RewardFeedback() {
  const { lastReward, profile, rewardTransparency } = useSensory();

  if (!lastReward) return null;

  // @req REQ-REI-01 / REQ-BEL-01 — calm: rein textlich, ohne Animation.
  if (profile.mode === 'calm') {
    return (
      <div className="mt-4 text-[12px] leading-relaxed text-[#94A3B8]" data-testid="reward-feedback">
        Schritt abgeschlossen. Erlag {fmt(lastReward.total)} Punkte (Multiplikator{' '}
        {fmt(lastReward.multiplier)})
        {lastReward.bonusGranted ? ', Bonus erhalten.' : '.'}
      </div>
    );
  }

  const vivid = profile.mode === 'vivid';

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={lastReward.id}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: profile.transitionDuration || 0.25 }}
        className="relative mt-4 overflow-visible"
        data-testid="reward-feedback"
      >
        {/* @req REQ-BEL-01 — vivid: SVG-Lichtimpuls */}
        {vivid && (
          <svg
            className="pointer-events-none absolute -left-3 -top-3 h-16 w-16"
            viewBox="0 0 64 64"
            aria-hidden="true"
          >
            {[0, 1].map((i) => (
              <motion.circle
                key={`${lastReward.id}-${i}`}
                cx={32}
                cy={32}
                r={10}
                fill="none"
                stroke="rgba(245,158,11,0.55)"
                strokeWidth={2}
                animate={{ r: [10, 30], opacity: [0.5, 0] }}
                transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.6, ease: 'easeOut' }}
              />
            ))}
          </svg>
        )}

        <div
          className={`inline-flex flex-wrap items-center gap-2 rounded-full border px-3 py-1.5 ${
            vivid
              ? 'border-[rgba(245,158,11,0.45)] bg-[rgba(245,158,11,0.14)]'
              : 'border-[rgba(245,158,11,0.30)] bg-[rgba(245,158,11,0.08)]'
          }`}
        >
          <Zap
            className={`h-3.5 w-3.5 text-[#F59E0B]${vivid ? '' : ' opacity-80'}`}
            strokeWidth={2}
          />
          <span className="text-[12px] font-medium text-[#FCD34D]">
            +{fmt(lastReward.total)} Punkte
          </span>
          <span className="text-[11px] text-[#94A3B8]">
            Basis {fmt(lastReward.core)} · Multiplikator {fmt(lastReward.multiplier)}
          </span>
          {lastReward.bonusGranted && (
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                vivid
                  ? 'bg-[#F59E0B] text-[#0B0F17]'
                  : 'bg-[rgba(245,158,11,0.18)] text-[#FBBF24]'
              }`}
              data-testid="reward-bonus"
            >
              Bonus ×{fmt(rewardTransparency.variableBonusMultiplier)}
            </span>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
