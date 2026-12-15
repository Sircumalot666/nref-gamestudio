// @req REQ-REI-01
import { motion } from 'framer-motion';
import { Wind, Gauge, Sparkles } from 'lucide-react';
import type { SensoryMode } from '../core/taskEngine.ts';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';

const OPTIONS: { mode: SensoryMode; label: string; Icon: typeof Wind }[] = [
  { mode: 'calm', label: 'Calm', Icon: Wind },
  { mode: 'balanced', label: 'Balanced', Icon: Gauge },
  { mode: 'vivid', label: 'Vivid', Icon: Sparkles },
];

export function SensoryRegler({ className }: { className?: string }) {
  const { sensoryMode, profile, setSensoryMode } = useSensory();

  return (
    <div
      className={cn(
        'relative inline-flex items-center gap-1 rounded-full border border-[rgba(148,163,184,0.16)] bg-[#121826]/70 p-1 backdrop-blur',
        className,
      )}
      role="group"
      aria-label="Reiz-Regler"
    >
      {OPTIONS.map(({ mode, label, Icon }) => {
        const active = sensoryMode === mode;
        return (
          <button
            key={mode}
            type="button"
            onClick={() => setSensoryMode(mode)}
            aria-pressed={active}
            title={label}
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition-colors',
              active
                ? 'text-[#0B0F17]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]',
            )}
          >
            {active && (
              <motion.span
                layoutId="sensory-pill"
                transition={{ duration: profile.transitionDuration }}
                className="absolute inset-0 rounded-full bg-[#38BDF8]"
              />
            )}
            <Icon className="relative h-3.5 w-3.5" strokeWidth={1.9} />
            <span className="relative">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
