// @req REQ-BEL-07
// @req REQ-REI-01
//
// Mehrschichtige SVG-Grafik je Diorama-Relikt (Sprint 9). Genutzt im
// Reaktor-Reveal, in der Vitrine und als Silhouette fuer Unentdecktes.
// Ruhe in calm (statisch), sanfter Puls nur in vivid.

import { motion } from 'framer-motion';
import type { ReactElement } from 'react';
import { cn } from '../../lib/utils.ts';
import { useSensory } from '../../context/SensoryContext.tsx';
import type { DioramaRelicDef, RelicRarity } from '../../core/reactorEngine.ts';

export const RARITY_ACCENT: Record<RelicRarity, string> = {
  standard: '#38BDF8',
  selten: '#A78BFA',
  mythisch: '#F59E0B',
};

export const RARITY_LABEL: Record<RelicRarity, string> = {
  standard: 'Standard',
  selten: 'Selten',
  mythisch: 'Mythisch',
};

type ArtProps = { accent: string; pulse: boolean };

function DroneArt({ accent, pulse }: ArtProps) {
  return (
    <>
      <motion.g
        initial={false}
        animate={pulse ? { y: [0, -4, 0] } : { y: 0 }}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
      >
        <rect x={44} y={38} width={32} height={10} rx={4} fill="#1A2234" stroke={accent} strokeWidth={1.2} />
        <line x1={40} y1={38} x2={32} y2={30} stroke="rgba(148,163,184,0.6)" strokeWidth={1.4} />
        <line x1={80} y1={38} x2={88} y2={30} stroke="rgba(148,163,184,0.6)" strokeWidth={1.4} />
        <ellipse cx={32} cy={29} rx={10} ry={2.4} fill="none" stroke={accent} strokeWidth={1.2} />
        <ellipse cx={88} cy={29} rx={10} ry={2.4} fill="none" stroke={accent} strokeWidth={1.2} />
        <circle cx={60} cy={43} r={2.2} fill={accent} />
      </motion.g>
      <polygon points="56,50 64,50 68,74 52,74" fill={`${accent}1f`} stroke={`${accent}55`} strokeWidth={0.8} />
      <circle cx={60} cy={74} r={1.6} fill={accent} opacity={0.7} />
    </>
  );
}

function PrismsArt({ accent, pulse }: ArtProps) {
  return (
    <>
      <path d="M46 74 L54 42 L64 74 Z" fill="#1A2234" stroke={accent} strokeWidth={1.2} />
      <path d="M60 74 L72 30 L84 74 Z" fill="#141C2C" stroke={`${accent}cc`} strokeWidth={1.3} />
      <path d="M78 74 L86 52 L94 74 Z" fill="#1A2234" stroke={accent} strokeWidth={1} />
      <path d="M54 42 L60 30 M72 30 L70 22" stroke={`${accent}88`} strokeWidth={0.9} />
      {pulse && (
        <motion.circle
          cx={72}
          cy={40}
          r={3}
          fill={accent}
          initial={false}
          animate={{ opacity: [0.2, 0.9, 0.2] }}
          transition={{ duration: 2.4, repeat: Infinity }}
        />
      )}
      <line x1={30} y1={74} x2={100} y2={74} stroke="rgba(148,163,184,0.3)" strokeWidth={1.2} />
    </>
  );
}

function LanternArt({ accent, pulse }: ArtProps) {
  return (
    <>
      <line x1={60} y1={18} x2={60} y2={30} stroke="rgba(148,163,184,0.55)" strokeWidth={1.2} />
      <path d="M44 30 L76 30 L70 62 L50 62 Z" fill="#1A2234" stroke={accent} strokeWidth={1.3} />
      <rect x={48} y={38} width={24} height={16} rx={2} fill={accent} opacity={pulse ? 0.75 : 0.5} />
      {pulse && (
        <motion.circle
          cx={60}
          cy={46}
          r={18}
          fill={accent}
          opacity={0.2}
          initial={false}
          animate={{ opacity: [0.12, 0.28, 0.12] }}
          transition={{ duration: 2.8, repeat: Infinity }}
        />
      )}
      <line x1={52} y1={62} x2={50} y2={72} stroke="rgba(148,163,184,0.5)" strokeWidth={1} />
      <line x1={68} y1={62} x2={70} y2={72} stroke="rgba(148,163,184,0.5)" strokeWidth={1} />
      <line x1={34} y1={74} x2={86} y2={74} stroke="rgba(148,163,184,0.3)" strokeWidth={1.2} />
    </>
  );
}

function CometMirrorArt({ accent, pulse }: ArtProps) {
  return (
    <>
      <path d="M40 74 Q44 58 52 52 L72 52 Q78 58 80 74 Z" fill="#141C2C" stroke="rgba(148,163,184,0.4)" strokeWidth={1} />
      <path d="M38 54 Q60 34 82 54 Q60 62 38 54 Z" fill="#1A2234" stroke={accent} strokeWidth={1.3} />
      <path d="M46 50 Q60 40 74 50" fill="none" stroke={`${accent}99`} strokeWidth={1} />
      <path d="M84 16 L64 40" stroke={accent} strokeWidth={1.6} strokeLinecap="round" />
      <circle cx={84} cy={16} r={3} fill={accent} />
      {pulse && (
        <motion.circle
          cx={84}
          cy={16}
          r={6}
          fill="none"
          stroke={accent}
          initial={false}
          animate={{ r: [4, 9], opacity: [0.6, 0] }}
          transition={{ duration: 1.6, repeat: Infinity }}
        />
      )}
    </>
  );
}

function SolarSailArt({ accent, pulse }: ArtProps) {
  return (
    <>
      <line x1={60} y1={20} x2={60} y2={72} stroke="rgba(148,163,184,0.55)" strokeWidth={1.6} />
      <path d="M60 20 Q92 34 88 62 Q68 50 60 56 Z" fill="#1A2234" stroke={accent} strokeWidth={1.3} />
      <path d="M60 30 Q80 38 80 56 M60 42 Q72 46 74 56" fill="none" stroke={`${accent}77`} strokeWidth={0.9} />
      {[24, 36, 48].map((y, i) => (
        <line
          key={y}
          x1={70 + i * 4}
          y1={y}
          x2={80 + i * 4}
          y2={y - 6}
          stroke={accent}
          strokeWidth={1}
          opacity={0.5 - i * 0.12}
        />
      ))}
      {pulse && (
        <motion.path
          d="M60 20 Q92 34 88 62 Q68 50 60 56 Z"
          fill={accent}
          initial={false}
          animate={{ opacity: [0.04, 0.14, 0.04] }}
          transition={{ duration: 3, repeat: Infinity }}
        />
      )}
      <line x1={36} y1={74} x2={88} y2={74} stroke="rgba(148,163,184,0.3)" strokeWidth={1.2} />
    </>
  );
}

function ResonanceBellArt({ accent, pulse }: ArtProps) {
  return (
    <>
      <path d="M46 52 Q46 30 60 28 Q74 30 74 52 L70 56 L50 56 Z" fill="#1A2234" stroke={accent} strokeWidth={1.3} />
      <circle cx={60} cy={58} r={2.4} fill={accent} />
      <path d="M52 56 Q60 62 68 56" fill="none" stroke={`${accent}88`} strokeWidth={1} />
      {pulse &&
        [8, 15].map((r, i) => (
          <motion.path
            key={r}
            d={`M ${60 - r} 42 A ${r} ${r} 0 0 1 ${60 + r} 42`}
            fill="none"
            stroke={accent}
            strokeWidth={1}
            initial={false}
            animate={{ opacity: [0.2, 0.8 - i * 0.25, 0.2] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.4 }}
          />
        ))}
      <line x1={40} y1={74} x2={80} y2={74} stroke="rgba(148,163,184,0.3)" strokeWidth={1.2} />
    </>
  );
}

function StarGlobeArt({ accent, pulse }: ArtProps) {
  return (
    <>
      <circle cx={60} cy={44} r={22} fill="#141C2C" stroke={accent} strokeWidth={1.4} />
      <ellipse cx={60} cy={44} rx={22} ry={7.5} fill="none" stroke={`${accent}88`} strokeWidth={0.9} />
      <ellipse cx={60} cy={44} rx={8} ry={22} fill="none" stroke={`${accent}66`} strokeWidth={0.9} />
      {[[52, 36], [68, 50], [56, 56], [66, 34]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.4} fill={accent} opacity={0.9} />
      ))}
      {pulse &&
        [0, 1].map((i) => (
          <motion.circle
            key={`tw-${i}`}
            cx={i === 0 ? 52 : 68}
            cy={i === 0 ? 36 : 50}
            r={2.6}
            fill="none"
            stroke={accent}
            initial={false}
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 2, repeat: Infinity, delay: i * 0.8 }}
          />
        ))}
      <path d="M48 64 L54 74 L66 74 L72 64" fill="none" stroke="rgba(148,163,184,0.55)" strokeWidth={1.3} />
      <line x1={50} y1={74} x2={70} y2={74} stroke="rgba(148,163,184,0.3)" strokeWidth={1.2} />
    </>
  );
}

function AuroraProjectorArt({ accent, pulse }: ArtProps) {
  return (
    <>
      <path d="M44 62 L76 62 L70 74 L50 74 Z" fill="#1A2234" stroke="rgba(148,163,184,0.45)" strokeWidth={1.1} />
      <rect x={50} y={50} width={20} height={12} rx={3} fill="#141C2C" stroke={accent} strokeWidth={1.2} />
      <circle cx={60} cy={56} r={2.6} fill={accent} opacity={0.9} />
      <path d="M52 46 Q60 24 70 14" fill="none" stroke={accent} strokeWidth={1.6} strokeLinecap="round" opacity={0.85} />
      <path d="M56 48 Q64 30 74 22" fill="none" stroke={`${accent}aa`} strokeWidth={1.1} strokeLinecap="round" />
      {pulse && (
        <motion.path
          d="M52 46 Q60 24 70 14"
          fill="none"
          stroke={accent}
          strokeWidth={2.4}
          initial={false}
          animate={{ opacity: [0.15, 0.5, 0.15] }}
          transition={{ duration: 2.6, repeat: Infinity }}
        />
      )}
      <line x1={40} y1={74} x2={80} y2={74} stroke="rgba(148,163,184,0.3)" strokeWidth={1.2} />
    </>
  );
}

const ART: Record<string, (p: ArtProps) => ReactElement> = {
  drone: DroneArt,
  prisms: PrismsArt,
  lantern: LanternArt,
  'comet-mirror': CometMirrorArt,
  'solar-sail': SolarSailArt,
  'resonance-bell': ResonanceBellArt,
  'star-globe': StarGlobeArt,
  'aurora-projector': AuroraProjectorArt,
};

export function RelicArt({
  def,
  className,
  /** true = unentdeckt: dunkle Silhouette ohne Inhaltsverrat. */
  silhouette = false,
}: {
  def: DioramaRelicDef;
  className?: string;
  silhouette?: boolean;
}) {
  const { profile } = useSensory();
  const Art = ART[def.id] ?? PrismsArt;
  const pulse = profile.mode === 'vivid' && !silhouette;

  return (
    <svg
      viewBox="0 0 120 90"
      className={cn('block h-full w-full', silhouette && 'opacity-30 grayscale', className)}
      role="img"
      aria-label={silhouette ? 'Unentdecktes Relikt' : def.name}
      data-testid={silhouette ? `relic-art-silhouette-${def.id}` : `relic-art-${def.id}`}
    >
      <Art accent={RARITY_ACCENT[def.rarity]} pulse={pulse} />
    </svg>
  );
}
