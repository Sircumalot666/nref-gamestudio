// @req REQ-REI-01
// @req REQ-FOK-01
import { motion } from 'framer-motion';
import { useSensory } from '../context/SensoryContext.tsx';

const SIZE = 260;
const STROKE = 10;
const R = SIZE / 2 - STROKE;
const C = 2 * Math.PI * R;

export function OrbitalProgress({ progress }: { progress: number }) {
  const { profile } = useSensory();
  const clamped = Math.min(1, Math.max(0, progress));
  const offset = C * (1 - clamped);

  const angle = -Math.PI / 2 + clamped * 2 * Math.PI;
  const dotX = SIZE / 2 + R * Math.cos(angle);
  const dotY = SIZE / 2 + R * Math.sin(angle);

  const accent = profile.mode === 'vivid' ? '#F59E0B' : '#38BDF8';

  return (
    <div className="relative grid place-items-center" style={{ width: SIZE, height: SIZE }}>
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="block"
        role="img"
        aria-label={`Fortschritt ${Math.round(clamped * 100)} Prozent`}
      >
        <defs>
          <linearGradient id="orbital-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#7DD3FC" />
          </linearGradient>
          <radialGradient id="orbital-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(56,189,248,0.22)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0)" />
          </radialGradient>
        </defs>

        <circle cx={SIZE / 2} cy={SIZE / 2} r={SIZE / 2 - 2} fill="url(#orbital-glow)" />

        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke="rgba(148,163,184,0.14)"
          strokeWidth={STROKE}
        />

        {profile.rewardAccentAnimated && (
          <motion.circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R - 16}
            fill="none"
            stroke="rgba(245,158,11,0.10)"
            strokeWidth={1.5}
            animate={
              profile.mode === 'vivid'
                ? { rotate: 360 }
                : { rotate: 0 }
            }
            transition={{
              duration: 9,
              repeat: Infinity,
              ease: 'linear',
            }}
            style={{ transformOrigin: 'center' }}
          />
        )}

        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke="url(#orbital-grad)"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        >
          {profile.mode !== 'calm' && (
            <animate
              attributeName="stroke-dashoffset"
              from={C}
              to={offset}
              dur="0.4s"
              fill="freeze"
            />
          )}
          {profile.mode === 'calm' && (
            <set attributeName="stroke-dashoffset" to={offset} />
          )}
        </circle>

        {profile.mode !== 'calm' && (
          <motion.circle
            cx={dotX}
            cy={dotY}
            r={7}
            fill={accent}
            animate={
              profile.mode === 'vivid'
                ? { scale: [1, 1.35, 1] }
                : { scale: 1 }
            }
            transition={{
              duration: 1.6,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        )}
        {profile.mode === 'calm' && <circle cx={dotX} cy={dotY} r={6} fill={accent} />}
      </svg>

      <div className="absolute text-center">
        <p className="text-3xl font-semibold tracking-tight text-[#F1F5F9] tabular-nums">
          {Math.round(clamped * 100)}%
        </p>
        <p className="mt-1 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
          Fokus-Anker
        </p>
      </div>
    </div>
  );
}
