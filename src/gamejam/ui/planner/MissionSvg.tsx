// MissionSvg — Inline-SVG-Konstruktionsanzeige des Orbital-Relais (W1b):
// das Bauwerk waechst diskret mit jeder abgeschlossenen Leitstern-Etappe
// (stagesTotal + 1 Zustaende). Rein dekorativ — null Oekonomie-Kopplung,
// null Canvas, null Bitmap-Asset. Farbwelt des DESIGN_SYSTEMS: Geruest/
// Stuetzlinien kuehlen Cyan, vollendete Teile warmes Bernstein (NUR
// balanced/vivid via gate.salience; calm zeigt fertige Teile ruhig-metal-
// lisch), offene Module dezent Violett als gestichelte Silhouette. 0,25-s-
// Morphs im Bewegungsmodus, calm = statisches Endframe ohne jeden Lauf.
// // @req REQ-GJ-87

import { motion } from 'framer-motion';
import type { SenseGate } from '../../engine/render/senseGate.ts';

/**
 * Ein Ausbau-Modul des Relais: eigenes Geometrie-Fragment, gezeichnet relativ
 * zur Mast-Achse x=120. `draw` malt den SOLIDEN Zustand (Farben via Argument),
 * `ghost` die dezente Offen-Silhouette (Violett, gestrichelt).
 */
interface RelayModule {
  id: string;
  /** y-Anker des Fragments (untere Kante) — Aufbau von unten nach oben. */
  y: number;
  draw(ctx: { doneColor: string; doneFill: string; accent: boolean }): React.ReactNode;
  ghost(y: number): React.ReactNode;
}

const SLATE_LINE = 'rgba(148,163,184,0.35)';
const SURFACE = '#121826';
const CYAN = '#38BDF8';
const AMBER = '#F59E0B';
const VIOLET = '#A78BFA';

const MODULE_POOL: ReadonlyArray<RelayModule> = [
  {
    id: 'tower-segment',
    y: 84,
    draw: ({ doneColor, doneFill }) => (
      <g key="m0">
        <rect x={112} y={68} width={16} height={16} rx={2} fill={doneFill} stroke={doneColor} strokeWidth={1.4} />
        <line x1={112} y1={76} x2={128} y2={76} stroke={doneColor} strokeWidth={1} opacity={0.7} />
      </g>
    ),
    ghost: (y) => (
      <rect key="g0" x={112} y={y - 16} width={16} height={16} rx={2} fill="none" stroke={VIOLET} strokeWidth={1} strokeDasharray="3 3" opacity={0.5} />
    ),
  },
  {
    id: 'upper-segment',
    y: 68,
    draw: ({ doneColor, doneFill }) => (
      <g key="m1">
        <rect x={110} y={52} width={20} height={16} rx={2} fill={doneFill} stroke={doneColor} strokeWidth={1.4} />
        <circle cx={120} cy={60} r={2.2} fill={doneColor} opacity={0.85} />
      </g>
    ),
    ghost: (y) => (
      <rect key="g1" x={110} y={y - 16} width={20} height={16} rx={2} fill="none" stroke={VIOLET} strokeWidth={1} strokeDasharray="3 3" opacity={0.5} />
    ),
  },
  {
    id: 'side-arms',
    y: 52,
    draw: ({ doneColor }) => (
      <g key="m2">
        <line x1={110} y1={56} x2={88} y2={48} stroke={doneColor} strokeWidth={1.6} strokeLinecap="round" />
        <line x1={130} y1={56} x2={152} y2={48} stroke={doneColor} strokeWidth={1.6} strokeLinecap="round" />
        <circle cx={88} cy={48} r={2} fill={doneColor} />
        <circle cx={152} cy={48} r={2} fill={doneColor} />
      </g>
    ),
    ghost: (y) => (
      <g key="g2" opacity={0.5}>
        <line x1={110} y1={y - 12} x2={88} y2={y - 20} stroke={VIOLET} strokeWidth={1.2} strokeDasharray="3 3" />
        <line x1={130} y1={y - 12} x2={152} y2={y - 20} stroke={VIOLET} strokeWidth={1.2} strokeDasharray="3 3" />
      </g>
    ),
  },
  {
    id: 'relay-dish',
    y: 48,
    draw: ({ doneColor, doneFill }) => (
      <g key="m3">
        <path d="M 98 46 Q 120 30 142 46" fill={doneFill} stroke={doneColor} strokeWidth={1.5} />
        <line x1={120} y1={46} x2={120} y2={38} stroke={doneColor} strokeWidth={1.2} />
        <circle cx={120} cy={37} r={1.8} fill={doneColor} />
      </g>
    ),
    ghost: (y) => (
      <path key="g3" d={`M 98 ${y - 2} Q 120 ${y - 18} 142 ${y - 2}`} fill="none" stroke={VIOLET} strokeWidth={1.2} strokeDasharray="3 3" opacity={0.5} />
    ),
  },
  {
    id: 'solar-panels',
    y: 40,
    draw: ({ doneColor, doneFill }) => (
      <g key="m4">
        <rect x={84} y={30} width={22} height={9} rx={1.5} fill={doneFill} stroke={doneColor} strokeWidth={1.2} />
        <rect x={134} y={30} width={22} height={9} rx={1.5} fill={doneFill} stroke={doneColor} strokeWidth={1.2} />
        <line x1={95} y1={30} x2={95} y2={39} stroke={doneColor} strokeWidth={0.8} opacity={0.7} />
        <line x1={145} y1={30} x2={145} y2={39} stroke={doneColor} strokeWidth={0.8} opacity={0.7} />
      </g>
    ),
    ghost: (y) => (
      <g key="g4" opacity={0.5}>
        <rect x={84} y={y - 10} width={22} height={9} rx={1.5} fill="none" stroke={VIOLET} strokeWidth={1} strokeDasharray="3 3" />
        <rect x={134} y={y - 10} width={22} height={9} rx={1.5} fill="none" stroke={VIOLET} strokeWidth={1} strokeDasharray="3 3" />
      </g>
    ),
  },
  {
    id: 'coupling-ring',
    y: 30,
    draw: ({ doneColor }) => (
      <ellipse key="m5" cx={120} cy={22} rx={15} ry={5} fill="none" stroke={doneColor} strokeWidth={1.5} transform="rotate(-10 120 22)" />
    ),
    ghost: (y) => (
      <ellipse key="g5" cx={120} cy={y - 8} rx={15} ry={5} fill="none" stroke={VIOLET} strokeWidth={1} strokeDasharray="3 3" opacity={0.5} transform={`rotate(-10 120 ${y - 8})`} />
    ),
  },
];

function pickedIndices(total: number): number[] {
  if (total <= 1) return [0];
  const last = MODULE_POOL.length - 1;
  const idx: number[] = [];
  for (let i = 0; i < total; i += 1) {
    idx.push(Math.round((i * last) / (total - 1)));
  }
  return [...new Set(idx)];
}

export interface MissionSvgProps {
  /** Gesamtzahl der Etappen (4..6) — bestimmt die Modulauswahl. */
  stagesTotal: number;
  /** Anzahl ABGESCHLOSSENER Etappen = gebaute Module (diskreter Zustand). */
  stagesDone: number;
  gate: SenseGate;
  className?: string;
}

export function MissionSvg({ stagesTotal, stagesDone, gate, className }: MissionSvgProps) {
  const instant = gate.transitionMs === 0;
  const accent = gate.salience;
  const doneColor = accent ? AMBER : '#CBD5E1';
  const doneFill = accent ? 'rgba(245,158,11,0.14)' : 'rgba(148,163,184,0.10)';
  const total = Math.max(1, Math.min(MODULE_POOL.length, stagesTotal));
  const doneClamped = Math.max(0, Math.min(total, stagesDone));
  const indices = pickedIndices(total);
  const built = indices.slice(0, doneClamped);
  const builtSet = new Set(built);
  const complete = doneClamped >= total && total > 0;

  const palette = { doneColor, doneFill, accent };
  const reveal = instant
    ? {}
    : {
        initial: { opacity: 0, y: 5 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0 },
        transition: { duration: 0.25, ease: 'easeOut' as const },
      };

  return (
    <svg
      data-testid="svg-mission-relay"
      role="img"
      aria-label={`Missions-Bauwerk: ${doneClamped} von ${total} Modulen errichtet`}
      viewBox="0 0 240 132"
      className={className}
    >
      {/* Sternehintergrund — statisch, sehr dezent */}
      {[
        [42, 22],
        [204, 30],
        [64, 50],
        [192, 62],
        [34, 76],
        [210, 88],
      ].map(([cx, cy], i) => (
        <circle key={`star-${i}`} cx={cx} cy={cy} r={1} fill="#94A3B8" opacity={0.35} />
      ))}

      {/* Orbit-Bahn — taucht auf, sobald die Haelfte steht */}
      {doneClamped >= Math.ceil(total / 2) && (
        <ellipse
          cx={120}
          cy={30}
          rx={52}
          ry={13}
          fill="none"
          stroke={CYAN}
          strokeWidth={0.8}
          strokeDasharray="4 5"
          opacity={0.45}
          transform="rotate(-12 120 30)"
        />
      )}

      {/* Rampen-Plateau + Stuetzlinien (immer vorhanden, kühles Geruest) */}
      <rect x={36} y={112} width={168} height={8} rx={2} fill={SURFACE} stroke={SLATE_LINE} strokeWidth={1} />
      <line x1={70} y1={112} x2={88} y2={84} stroke={CYAN} strokeWidth={1.3} opacity={0.85} />
      <line x1={170} y1={112} x2={152} y2={84} stroke={CYAN} strokeWidth={1.3} opacity={0.85} />
      <line x1={88} y1={84} x2={152} y2={84} stroke={CYAN} strokeWidth={1} opacity={0.7} />
      <line x1={120} y1={112} x2={120} y2={84} stroke={CYAN} strokeWidth={1} opacity={0.55} />

      {/* Offene Module: dezente Violett-Silhouetten an ihrem kuenftigen Ort */}
      {MODULE_POOL.map((mod, poolIdx) =>
        indices.includes(poolIdx) && !builtSet.has(poolIdx) ? mod.ghost(mod.y) : null,
      )}

      {/* Gebaute Module: je abgeschlossener Etappe eines, mit sanftem Morph */}
      {built.map((poolIdx) => {
        const mod = MODULE_POOL[poolIdx];
        return (
          <motion.g key={`${mod.id}-built`} {...reveal}>
            {mod.draw(palette)}
          </motion.g>
        );
      })}

      {/* Krone des fertigen Bauwerks: ruhender Glanzpunkt (nie in calm) */}
      {complete && (
        <motion.circle
          cx={120}
          cy={14}
          r={2.6}
          fill={AMBER}
          initial={instant ? false : { opacity: 0.4 }}
          animate={gate.motion ? { opacity: [0.45, 1, 0.45] } : { opacity: 0.9 }}
          transition={gate.motion ? { duration: 2.4, repeat: Infinity, ease: 'easeInOut' } : { duration: 0 }}
        />
      )}
    </svg>
  );
}
