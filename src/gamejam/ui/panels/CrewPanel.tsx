// K3 · Crew-Panel: ein Register je Mitglied — Name, jetziger Ort, Anker-Wahl
// als Segmente. Reine Ortsangabe ohne Leistungsrede; 'core' heißt Übernachten.
// Zugeklappt wie die Schmiede (Layoutbudget rechter Rand), Bestätigung neutral
// EINMAL im Kopf. // @req REQ-GJ-31

import { useEffect, useRef, useState } from 'react';
import { MoonStar, UsersRound, X } from 'lucide-react';
import type { CrewMember } from '../../engine/simTypes.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { workAnchors } from '../../config/jamParameters.ts';
import { Fold } from './shell.tsx';
import { cn } from '../cn.ts';

/** Nutzer-sichtbare Ortnamen (3-Sekunden-Sprache, stabile Ids). */
const PLACE_LABEL: Record<string, string> = {
  werkbank: 'Werkbank',
  'greenhouse-posten': 'Gewächshaus',
  'antenna-deck': 'Antennendeck',
  'labor-bank': 'Laborbank',
  'habitat-lounge': 'Aufenthaltsraum',
  core: 'Übernachten',
};

const OPTIONS = [...workAnchors.order, workAnchors.fallback] as string[];

export function CrewPanel({
  crew,
  gate,
  onAssign,
}: {
  crew: CrewMember[];
  gate: SenseGate;
  onAssign: (memberId: number, anchorId: string) => void;
}) {
  const [selfOpen, setSelfOpen] = useState(false);
  // Dezenter Pop je frischer Zuordnung — calm bleibt via Root-Klasse still.
  const [pulse, setPulse] = useState<{ id: number; key: number } | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => {
      for (const t of timers.current) window.clearTimeout(t);
    },
    [],
  );

  const assign = (memberId: number, anchorId: string) => {
    onAssign(memberId, anchorId);
    if (!gate.motion) return; // calm: statisch, kein Pop
    const key = Date.now();
    setPulse({ id: memberId, key });
    timers.current.push(window.setTimeout(() => setPulse(null), 650));
  };

  return (
    <Fold
      title="Crew"
      open={selfOpen}
      onToggle={() => setSelfOpen((v) => !v)}
      badge={
        <span className="ml-auto flex items-center gap-1.5 text-[11px] tabular-nums text-[#94A3B8]">
          {selfOpen ? (
            <X size={14} aria-hidden className="shrink-0 text-[#CBD5E1]" />
          ) : (
            <>
              <UsersRound size={13} aria-hidden className="shrink-0" />
              <span>{crew.length}</span>
            </>
          )}
        </span>
      }
    >
      <div className="max-h-[300px] space-y-3 overflow-y-auto pr-0.5">
        <p className="text-[11px] leading-relaxed text-[#94A3B8]">Alles okay — probier ruhig.</p>

        {crew.map((m) => (
          <div key={m.id} className="border-t border-[rgba(148,163,184,0.12)] pt-2 first:border-t-0 first:pt-0">
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="truncate text-xs font-medium text-[#F1F5F9]">{m.name}</span>
              <span className="flex shrink-0 items-center gap-1 text-[11px] text-[#94A3B8]">
                {PLACE_LABEL[m.workAnchorId] ?? 'Unterwegs'}
                {(m.workAnchorId === workAnchors.fallback || !(m.workAnchorId in PLACE_LABEL)) && (
                  <MoonStar size={12} aria-hidden className="text-[#A78BFA]" />
                )}
              </span>
            </div>
            <div role="radiogroup" aria-label={`Ort für ${m.name}`} className="grid grid-cols-3 gap-1">
              {OPTIONS.map((opt) => {
                const active = m.workAnchorId === opt;
                return (
                  <button
                    key={`${m.id}-${opt}`}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => assign(m.id, opt)}
                    className={cn(
                      'min-h-[44px] rounded-xl border px-1 text-[11px] font-medium gw-ease focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]',
                      active
                        ? 'border-[#38BDF8]/60 bg-[#122032]/90 text-[#F1F5F9]'
                        : 'border-[rgba(148,163,184,0.12)] bg-white/5 text-[#94A3B8] hover:bg-white/10',
                      pulse?.id === m.id && pulse.key && 'gw-balance-pop',
                    )}
                  >
                    {PLACE_LABEL[opt] ?? opt}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Fold>
  );
}
