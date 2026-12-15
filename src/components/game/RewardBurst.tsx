// @req REQ-REI-02
//
// Reward-Burst (Sprint 8): Licht-/Partikel-Explosion beim Schrittabschluss und
// Modul-Upgrade. AKTIV in balanced/vivid, STRUKTURELL DEAKTIVIERT in calm.
// Rein dekorativ: pointer-events-none, ueberdeckt/verblockt NIEMALS ein Bedienelement.

import { motion } from 'framer-motion';
import { useSensory } from '../../context/SensoryContext.tsx';
import { cn } from '../../lib/utils.ts';

const SPARK_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export function RewardBurst({
  trigger,
  accent = '#F59E0B',
  className,
  testId,
}: {
  /** Erhoeht sich pro Ereignis (Date/Key) — triggert genau einen Burst. */
  trigger: number;
  accent?: string;
  className?: string;
  testId?: string;
}) {
  const { profile } = useSensory();

  // @req REQ-REI-02 — calm kennt keine Partikel-Bursts.
  if (trigger <= 0 || profile.mode === 'calm') return null;

  return (
    <div
      key={`burst-${trigger}`}
      className={cn('pointer-events-none absolute inset-0 z-10 overflow-visible', className)}
      aria-hidden="true"
      data-testid={testId}
    >
        <svg
          viewBox="0 0 200 200"
          className="absolute left-1/2 top-1/2 h-48 w-48"
          style={{ transform: 'translate(-50%, -50%)' }}
        >
          {[0, 1].map((ring) => (
            <motion.circle
              key={`ring-${ring}`}
              cx={100}
              cy={100}
              r={12}
              fill="none"
              stroke={accent}
              strokeWidth={2.4 - ring}
              initial={{ opacity: 0.85, r: 12 }}
              animate={{ opacity: 0, r: 88 - ring * 18 }}
              transition={{ duration: 0.85, delay: ring * 0.14, ease: 'easeOut' }}
            />
          ))}
          {SPARK_ANGLES.map((angle, i) => {
            const rad = (angle * Math.PI) / 180;
            const x = 100 + Math.cos(rad) * 70;
            const y = 100 + Math.sin(rad) * 70;
            return (
              <motion.circle
                key={`spark-${i}`}
                cx={x}
                cy={y}
                r={2.6}
                fill={accent}
                initial={{ opacity: 0, scale: 0.2 }}
                animate={{ opacity: [0, 1, 0], scale: [0.2, 1.25, 0.4] }}
                transition={{ duration: 0.7, delay: 0.08 + i * 0.025, ease: 'easeOut' }}
                style={{ transformOrigin: `${x}px ${y}px` }}
              />
            );
          })}
          <motion.circle
            cx={100}
            cy={100}
            r={7}
            fill={accent}
            initial={{ opacity: 0.95, scale: 0.3 }}
            animate={{ opacity: 0, scale: 2.4 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            style={{ transformOrigin: '100px 100px' }}
          />
        </svg>
      </div>
  );
}
