// 3-Punkt-Reiz-Umschalter + Mute — Zustand kommt vom Host (SensoryContext).

import { Volume2, VolumeX } from 'lucide-react';
import { cn } from './cn.ts';
import type { Sense } from '../engine/simTypes.ts';

const DOTS: Array<{ s: Sense; color: string; label: string }> = [
  { s: 'calm', color: '#94A3B8', label: 'Ruhig' },
  { s: 'balanced', color: '#38BDF8', label: 'Normal' },
  { s: 'vivid', color: '#F59E0B', label: 'Lebhaft' },
];

export function SenseBadge({
  sense,
  muted,
  onSense,
  onMuted,
}: {
  sense: Sense;
  muted: boolean;
  onSense: (s: Sense) => void;
  onMuted: (m: boolean) => void;
}) {
  return (
    <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/10 bg-[#121826]/70 px-2.5 py-1.5 backdrop-blur-sm" role="group" aria-label="Ruhe-Level wählen">
      <span className="sr-only">Ruhe-Level:</span>
      <div className="flex items-center gap-1.5">
        {DOTS.map((d) => (
          <button
            key={d.s}
            type="button"
            aria-label={`Ruhe-Level ${d.label}`}
            aria-pressed={sense === d.s}
            title={d.label}
            onClick={() => onSense(d.s)}
            className={cn(
              'h-3 w-3 rounded-full border transition-transform duration-200',
              sense === d.s ? 'scale-110 border-white/70' : 'border-transparent opacity-55 hover:opacity-100',
            )}
            style={{ backgroundColor: d.color }}
          />
        ))}
      </div>
      <span className="h-3.5 w-px bg-white/10" />
      <button
        type="button"
        aria-label={muted ? 'Ton einschalten' : 'Ton ausschalten'}
        title={muted ? 'Ton einschalten' : 'Ton ausschalten'}
        onClick={() => onMuted(!muted)}
        className="rounded p-0.5 text-[#94A3B8] transition hover:text-[#F1F5F9]"
      >
        {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
      </button>
    </div>
  );
}
