// @req REQ-BEL-04
// @req REQ-REI-01
//
// Mehrschichtige SVG-Gebaeude je Modul und Stufe (Sprint 8, Basis-Grid).
// Jede Stufe veraendert das Gebaeude SICHTBAR (wird groesser/reicher);
// Stufe 0 ist ein leerer, vermessener Bauplatz. Ruhe in calm: keine Loops.

import { motion } from 'framer-motion';
import type { ReactElement } from 'react';
import type { ObservatoryModuleId } from '../../core/observatoryEngine.ts';
import { useSensory } from '../../context/SensoryContext.tsx';
import { cn } from '../../lib/utils.ts';

type ArtProps = { level: number; calm: boolean; vivid: boolean };

// ---------------------------------------------------------------------------
// Gemeinsame Bauten
// ---------------------------------------------------------------------------

function Ground() {
  return (
    <>
      <line x1={8} y1={112} x2={152} y2={112} stroke="rgba(148,163,184,0.28)" strokeWidth={1.4} />
      <line x1={20} y1={116} x2={140} y2={116} stroke="rgba(148,163,184,0.12)" strokeWidth={1} />
    </>
  );
}

function EmptyPlot() {
  return (
    <>
      <rect
        x={34}
        y={52}
        width={92}
        height={60}
        rx={10}
        fill="rgba(148,163,184,0.03)"
        stroke="rgba(148,163,184,0.3)"
        strokeWidth={1.2}
        strokeDasharray="5 5"
      />
      <path d="M80 68 L80 96 M66 82 L94 82" stroke="rgba(148,163,184,0.4)" strokeWidth={1.6} strokeLinecap="round" />
      <path d="M42 52 L42 44 M118 52 L118 44 M42 44 L46 44 M118 44 L114 44" stroke="rgba(56,189,248,0.5)" strokeWidth={1.2} />
      <circle cx={42} cy={44} r={1.6} fill="#38BDF8" opacity={0.75} />
      <circle cx={118} cy={44} r={1.6} fill="#38BDF8" opacity={0.75} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Fernrohr (Observatorium auf dem Huegel)
// ---------------------------------------------------------------------------

function TelescopeArt({ level, calm }: ArtProps) {
  return (
    <>
      <Ground />
      {level === 0 ? (
        <EmptyPlot />
      ) : (
        <>
          {/* Huegel */}
          <path d="M18 112 Q50 92 80 100 Q110 90 142 112 Z" fill="#131B29" stroke="rgba(148,163,184,0.16)" strokeWidth={1} />
          {/* Sockelgebaeude */}
          <path d="M46 100 L52 62 L108 62 L114 100 Z" fill="#1A2234" stroke="rgba(148,163,184,0.26)" strokeWidth={1.2} />
          <rect x={58} y={72} width={10} height={14} rx={1.5} fill="#F59E0B" opacity={calm ? 0.5 : 0.85} />
          <rect x={92} y={72} width={10} height={14} rx={1.5} fill="#F59E0B" opacity={calm ? 0.5 : 0.85} />
          {/* Kuppel */}
          <path d="M52 62 A28 26 0 0 1 108 62 Z" fill="#25304A" stroke="rgba(148,163,184,0.3)" strokeWidth={1.2} />
          <path d="M57 60 A23 21 0 0 1 103 60" fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth={1} />
          {/* Kuppelschlitz + Tubus */}
          <g transform="rotate(-24 80 62)">
            <rect x={76} y={30} width={8} height={34} rx={3} fill="#0B0F17" stroke="rgba(56,189,248,0.4)" strokeWidth={1} />
            <rect x={72} y={26} width={16} height={6} rx={3} fill="#38BDF8" opacity={0.8} />
            {level >= 2 && (
              <>
                {/* Zielfaden-Retikel am Himmel */}
                <circle cx={80} cy={12} r={10} fill="none" stroke="rgba(125,211,252,0.65)" strokeWidth={1.1} />
                <circle cx={80} cy={12} r={4.5} fill="none" stroke="rgba(125,211,252,0.5)" strokeWidth={1} />
                <path d="M80 0 L80 24 M68 12 L92 12" stroke="rgba(125,211,252,0.45)" strokeWidth={0.9} />
              </>
            )}
            {level >= 3 && (
              <>
                {/* Tiefenstarre Sterne + Lichtkegel */}
                <polygon points="80,26 52,2 108,10" fill="rgba(125,211,252,0.10)" />
                <circle cx={68} cy={9} r={1.8} fill="#E0F2FE" opacity={0.95} />
                <circle cx={92} cy={5} r={2.2} fill="#E0F2FE" opacity={0.9} />
                <circle cx={80} cy={3} r={1.5} fill="#7DD3FC" opacity={0.9} />
              </>
            )}
          </g>
          {/* Seitenturm ab Stufe 2 */}
          {level >= 2 && (
            <path d="M112 100 L116 74 L128 74 L132 100 Z" fill="#1A2234" stroke="rgba(148,163,184,0.22)" strokeWidth={1} />
          )}
          {level >= 3 && (
            <circle cx={124} cy={70} r={2.4} fill="#F59E0B" opacity={calm ? 0.55 : 0.95} />
          )}
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Astrolabium (Messinstrument auf Podest)
// ---------------------------------------------------------------------------

function AstrolabeArt({ level, calm, vivid }: ArtProps) {
  return (
    <>
      <Ground />
      {level === 0 ? (
        <EmptyPlot />
      ) : (
        <>
          {/* Podest */}
          <path d="M56 112 L62 84 L98 84 L104 112 Z" fill="#131B29" stroke="rgba(148,163,184,0.2)" strokeWidth={1} />
          <line x1={59} y1={94} x2={101} y2={94} stroke="rgba(148,163,184,0.16)" strokeWidth={1} />
          {/* Hauptarm */}
          <line x1={80} y1={84} x2={80} y2={44} stroke="#243044" strokeWidth={3.4} strokeLinecap="round" />
          {/* Hauptmessring */}
          <circle cx={80} cy={42} r={20} fill="none" stroke="rgba(56,189,248,0.7)" strokeWidth={2} />
          <circle cx={80} cy={42} r={2.2} fill="#7DD3FC" opacity={0.95} />
          {/* Alidade (Zeigernadel) */}
          <motion.g
            style={{ originX: '80px', originY: '42px' }}
            animate={calm ? { rotate: -18 } : { rotate: vivid ? 360 : 24 }}
            transition={
              calm
                ? { duration: 0 }
                : { duration: vivid ? 14 : 22, repeat: Infinity, ease: vivid ? 'linear' : 'easeInOut' }
            }
          >
            <line x1={80} y1={42} x2={96} y2={28} stroke="#FCD34D" strokeWidth={1.6} strokeLinecap="round" />
            <circle cx={96} cy={28} r={1.8} fill="#FCD34D" opacity={0.9} />
          </motion.g>
          {level >= 2 && (
            <>
              {/* Zweite, gekippte Ringbahn */}
              <ellipse
                cx={80}
                cy={42}
                rx={27}
                ry={9}
                fill="none"
                stroke="rgba(125,211,252,0.5)"
                strokeWidth={1.2}
                transform="rotate(-22 80 42)"
              />
              <ellipse
                cx={80}
                cy={42}
                rx={9}
                ry={27}
                fill="none"
                stroke="rgba(125,211,252,0.35)"
                strokeWidth={1}
                transform="rotate(22 80 42)"
              />
            </>
          )}
          {level >= 3 && (
            <>
              {/* Kalibrierglanz + Skalenstriche */}
              <circle cx={80} cy={42} r={30} fill="none" stroke="rgba(252,211,77,0.45)" strokeWidth={1.2} />
              {[0, 60, 120, 180, 240, 300].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <line
                    key={deg}
                    x1={80 + Math.cos(rad) * 24}
                    y1={42 + Math.sin(rad) * 24}
                    x2={80 + Math.cos(rad) * 27.5}
                    y2={42 + Math.sin(rad) * 27.5}
                    stroke="rgba(252,211,77,0.7)"
                    strokeWidth={1.4}
                  />
                );
              })}
              <ellipse cx={80} cy={42} rx={34} ry={34} fill="rgba(252,211,77,0.07)" />
            </>
          )}
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Relaisstation (Gittermast + Parabolspiegel)
// ---------------------------------------------------------------------------

function RelayArt({ level, calm, vivid }: ArtProps) {
  return (
    <>
      <Ground />
      {level === 0 ? (
        <EmptyPlot />
      ) : (
        <>
          {/* Huetchen am Fuss */}
          <path d="M46 112 L50 98 L70 98 L74 112 Z" fill="#1A2234" stroke="rgba(148,163,184,0.24)" strokeWidth={1} />
          <rect x={54} y={104} width={10} height={8} fill="#F59E0B" opacity={calm ? 0.4 : 0.7} />
          {/* Gittermast */}
          <line x1={80} y1={112} x2={80} y2={44} stroke="#243044" strokeWidth={3} strokeLinecap="round" />
          {[92, 78, 64].map((y) => (
            <line key={y} x1={70} y1={y} x2={90} y2={y} stroke="#243044" strokeWidth={1.4} />
          ))}
          <path d="M74 112 L80 92 M86 112 L80 92" stroke="rgba(148,163,184,0.35)" strokeWidth={1} />
          {level >= 2 && (
            <>
              {/* Parabolspiegel */}
              <path d="M64 46 Q80 32 96 46 Q80 54 64 46 Z" fill="#243044" stroke="rgba(56,189,248,0.45)" strokeWidth={1.1} />
              <line x1={80} y1={46} x2={80} y2={34} stroke="rgba(148,163,184,0.4)" strokeWidth={1} />
              <circle cx={80} cy={33} r={1.8} fill="#7DD3FC" opacity={0.9} />
              {/* Abspannseile */}
              <path d="M80 62 L58 92 M80 62 L102 92" stroke="rgba(148,163,184,0.28)" strokeWidth={0.9} />
            </>
          )}
          {level >= 3 && (
            <>
              {/* Empfangs-Pulslicht + Signalboegen */}
              {calm ? (
                <circle cx={80} cy={26} r={3} fill="#F59E0B" opacity={0.65} />
              ) : (
                <motion.circle
                  cx={80}
                  cy={26}
                  r={3}
                  fill="#F59E0B"
                  initial={false}
                  animate={{ opacity: [1, vivid ? 0.2 : 0.45, 1] }}
                  transition={{ duration: vivid ? 1.3 : 2.6, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}
              {[10, 18].map((r, i) => (
                <path
                  key={r}
                  d={`M ${80 - r} 26 A ${r} ${r} 0 0 1 ${80 + r} 26`}
                  fill="none"
                  stroke="rgba(245,158,11,0.4)"
                  strokeWidth={1}
                  opacity={calm ? 0.3 : 0.8 - i * 0.3}
                />
              ))}
            </>
          )}
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Biosphaere (Gewaechshaus-Kuppel)
// ---------------------------------------------------------------------------

function BiosphereArt({ level, calm, vivid }: ArtProps) {
  return (
    <>
      <Ground />
      {level === 0 ? (
        <EmptyPlot />
      ) : (
        <>
          {/* Sockelring */}
          <path d="M46 112 L50 96 L110 96 L114 112 Z" fill="#131B29" stroke="rgba(148,163,184,0.2)" strokeWidth={1} />
          {/* Kuppelrahmen */}
          <path d="M50 96 A30 40 0 0 1 110 96 Z" fill="none" stroke="rgba(56,189,248,0.55)" strokeWidth={1.6} />
          {level >= 2 && (
            <>
              {/* Glaspaneele */}
              <path d="M50 96 A30 40 0 0 1 110 96 Z" fill="rgba(56,189,248,0.10)" />
              <path d="M64 96 Q66 62 80 56 M96 96 Q94 62 80 56 M80 56 L80 96" stroke="rgba(125,211,252,0.4)" strokeWidth={1} fill="none" />
              {/* Tuere */}
              <rect x={74} y={102} width={12} height={10} rx={1.5} fill="#0B0F17" stroke="rgba(148,163,184,0.35)" strokeWidth={1} />
            </>
          )}
          {level >= 3 && (
            <>
              {/* Warmes Innenlicht + Gewaechs */}
              <ellipse cx={80} cy={88} rx={26} ry={20} fill="rgba(245,158,11,0.16)" />
              <path d="M66 96 L66 86 M66 90 L62 86 M66 90 L70 85" stroke="#7DD3FC" strokeWidth={1.4} strokeLinecap="round" />
              <path d="M94 96 L94 84 M94 88 L90 82 M94 88 L98 84" stroke="#7DD3FC" strokeWidth={1.4} strokeLinecap="round" />
              {calm ? (
                <circle cx={80} cy={78} r={2.6} fill="#FBBF24" opacity={0.6} />
              ) : (
                <motion.circle
                  cx={80}
                  cy={78}
                  r={2.6}
                  fill="#FBBF24"
                  initial={false}
                  animate={{ opacity: [0.55, vivid ? 1 : 0.85, 0.55] }}
                  transition={{ duration: vivid ? 1.8 : 3.2, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}
            </>
          )}
          {level >= 2 && level < 3 && (
            <circle cx={80} cy={84} r={2} fill="#7DD3FC" opacity={0.6} />
          )}
        </>
      )}
    </>
  );
}

const ART_BY_MODULE: Record<ObservatoryModuleId, (p: ArtProps) => ReactElement> = {
  telescope: TelescopeArt,
  astrolabe: AstrolabeArt,
  relay: RelayArt,
  biosphere: BiosphereArt,
};

export function ModuleStructureArt({
  moduleId,
  level,
  className,
}: {
  moduleId: ObservatoryModuleId;
  level: number;
  className?: string;
}) {
  const { profile } = useSensory();
  const calm = profile.mode === 'calm';
  const vivid = profile.mode === 'vivid';
  const Art = ART_BY_MODULE[moduleId];

  return (
    <svg
      viewBox="0 0 160 130"
      className={cn('block h-full w-full', className)}
      role="img"
      aria-label={`Bauansicht Stufe ${level}`}
      data-testid={`structure-art-${moduleId}`}
    >
      {/* Stufenwechsel weich einblenden (calm: sofort, ohne Bewegung) */}
      <motion.g
        key={level}
        initial={calm ? false : { opacity: 0.4, scale: 0.92 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 18 }}
        style={{ originX: '80px', originY: '112px' }}
      >
        <Art level={level} calm={calm} vivid={vivid} />
      </motion.g>
    </svg>
  );
}
