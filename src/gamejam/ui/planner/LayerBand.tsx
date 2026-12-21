// LayerBand — Schichten-Band des Heute-Fokus: Start/Kern/Ausklang als
// Segmentstreifen mit ganzzahligen Belegungs-Zählern des heutigen Plans.
// Ein Klick setzt die Ebene auf die aktuelle Auswahl (Rampenlicht, sonst
// führende heutige Aufgabe); vivid antwortet mit einem kurzen Glow-Ring
// (max 0,25 s), balanced mit einem matteren Hauch, calm völlig flach.
// // @req REQ-GJ-79

import { useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { Layer, TaskItem } from '../../engine/ventureTypes.ts';

const SEGMENTS: ReadonlyArray<{ id: Layer; label: string }> = [
  { id: 'start', label: 'Start' }, // @req REQ-GJ-79
  { id: 'kern', label: 'Kern' }, // @req REQ-GJ-79
  { id: 'ausklang', label: 'Ausklang' }, // @req REQ-GJ-79
];

export interface LayerBandProps {
  target: TaskItem | null; // heutige Auswahl (Rampenlicht oder Führungskarte)
  counts: Record<Layer, number>; // Belegung des heutigen Plans (ganzzahlig)
  onSelect: (layer: Layer) => void; // @req REQ-GJ-79
  gate: SenseGate;
}

export function LayerBand({ target, counts, onSelect, gate }: LayerBandProps) {
  const instant = gate.transitionMs === 0;
  const [ring, setRing] = useState<{ layer: Layer; seq: number } | null>(null);

  const fire = (layer: Layer) => {
    if (target === null) return;
    onSelect(layer); // @req REQ-GJ-79
    if (gate.motion) setRing({ layer, seq: (ring?.seq ?? 0) + 1 }); // calm: flach
  };

  return (
    <div
      data-testid="layer-band"
      role="group"
      aria-label="Tagesebenen"
      className="mb-2 flex items-center gap-0.5 rounded-md border border-[rgba(148,163,184,0.12)] p-0.5"
    >
      {SEGMENTS.map((seg) => {
        const active = target !== null && target.layer === seg.id;
        const flashing = ring !== null && ring.layer === seg.id;
        return (
          <button
            key={seg.id}
            type="button"
            data-testid={`layer-set-${seg.id}`}
            aria-pressed={active}
            aria-label={`Ebene ${seg.label} setzen`}
            disabled={target === null}
            onClick={() => fire(seg.id)}
            className={cn(
              'relative flex flex-1 items-center justify-center gap-1 rounded px-1.5 py-1 text-[11px]',
              instant ? 'transition-none' : 'transition-colors duration-200',
              target === null && 'cursor-not-allowed opacity-40',
              active
                ? 'bg-[rgba(148,163,184,0.14)] text-[#F1F5F9]'
                : 'text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            )}
          >
            {seg.label}
            <span className="tabular-nums text-[10px] text-[rgba(148,163,184,0.7)]">
              {Math.floor(counts[seg.id])}
            </span>
            {flashing && (
              <motion.span
                key={ring.seq}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded"
                initial={{ boxShadow: `0 0 0 0 rgba(241,245,249,${gate.particles >= 2 ? 0.3 : 0.15})` }}
                animate={{ boxShadow: '0 0 0 6px rgba(241,245,249,0)' }}
                transition={{ duration: 0.25 }} // Glow-Ring <= 0,25 s
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
