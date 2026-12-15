// @req REQ-ERF-04
// @req REQ-ERF-02
// @req REQ-REI-01
//
// Space Debris (Sprint 8): Brain-Dump-Eintraege als schwebende Truemmer-/
// Signal-Objekte im Orbit-Bereich der Bruecke — NICHT als verdeckende Leiste.
// Zwei Wege je Fragment: in die Mission uebernehmen oder als Schrott verwerten.
// calm: statisch ohne Schwebeloop; ueberfaellige Signale in ruhigem Violett.

import { motion, AnimatePresence } from 'framer-motion';
import { CornerDownLeft, Recycle, Radar } from 'lucide-react';
import { useSensory } from '../../context/SensoryContext.tsx';
import { playSfx } from '../../core/gameSfx.ts';
import { DEBRIS_SALVAGE_BONUS } from '../../config/designParameters.ts';
import { cn } from '../../lib/utils.ts';
import { useFloatingFeedback } from './FloatingFeedback.tsx';
import type { BrainDumpEntry } from '../../core/taskEngine.ts';

function DebrisArt({ overdue }: { overdue: boolean }) {
  const accent = overdue ? '#A78BFA' : '#38BDF8';
  const glow = overdue ? 'rgba(167,139,250,0.5)' : 'rgba(56,189,248,0.5)';
  return (
    <svg viewBox="0 0 56 44" className="h-11 w-14 shrink-0" aria-hidden="true">
      {/* Truemmerplatte mit gezacktem Rand */}
      <path
        d="M6 18 L16 8 L30 6 L40 12 L50 16 L46 26 L50 36 L36 40 L20 38 L8 30 Z"
        fill="#1A2234"
        stroke="rgba(148,163,184,0.4)"
        strokeWidth={1.2}
      />
      {/* Bruchlinie */}
      <path d="M14 12 L26 22 L20 32 M34 10 L30 20 L40 28" stroke={glow} strokeWidth={0.9} fill="none" />
      {/* Antenne */}
      <line x1={40} y1={12} x2={46} y2={2} stroke="rgba(148,163,184,0.55)" strokeWidth={1.2} />
      <circle cx={46} cy={2} r={1.8} fill={accent} />
      {/* Signalpuls-Punkte */}
      <circle cx={16} cy={16} r={1.6} fill={accent} opacity={0.9} />
      <circle cx={34} cy={32} r={1.3} fill={accent} opacity={0.6} />
    </svg>
  );
}

function DebrisFragment({
  entry,
  index,
  onAdopt,
  onSalvage,
}: {
  entry: BrainDumpEntry;
  index: number;
  onAdopt: (event: { currentTarget: EventTarget | null }, id: string) => void;
  onSalvage: (event: { currentTarget: EventTarget | null }, id: string) => void;
}) {
  const { profile } = useSensory();
  const calm = profile.mode === 'calm';
  const vivid = profile.mode === 'vivid';
  // @req REQ-ERF-02 — sanft wiedergekehrte Signale in ruhigem Violett, nie Rot.
  const overdue = entry.dueAt !== undefined && entry.dueAt < Date.now();

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: calm ? 0 : -12 }}
      animate={
        calm
          ? { opacity: 1, y: 0 }
          : vivid
            ? { opacity: 1, y: [0, -6, 0], rotate: [-0.8, 0.8, -0.8] }
            : { opacity: 1, y: [0, -4, 0] }
      }
      exit={{ opacity: 0, scale: 0.6, filter: 'blur(3px)' }}
      transition={
        calm
          ? { duration: 0 }
          : {
              y: { duration: vivid ? 3.2 : 4.6, repeat: Infinity, ease: 'easeInOut', delay: index * 0.35 },
              rotate: { duration: 5.4, repeat: Infinity, ease: 'easeInOut', delay: index * 0.3 },
              layout: { duration: 0.25 },
            }
      }
      className={cn(
        'flex w-[248px] max-w-full flex-col gap-2 rounded-2xl border p-3 backdrop-blur-md',
        overdue
          ? 'border-[rgba(167,139,250,0.34)] bg-[rgba(167,139,250,0.07)]'
          : 'border-[rgba(148,163,184,0.18)] bg-[#121826]/70',
      )}
      data-testid="debris-item"
    >
      <div className="flex items-start gap-2.5">
        <DebrisArt overdue={overdue} />
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'truncate text-[12px] font-medium',
              overdue ? 'text-[#DDD6FE]' : 'text-[#E2E8F0]',
            )}
            data-testid="debris-text"
            title={entry.text}
          >
            {entry.text}
          </p>
          <p
            className={cn(
              'mt-0.5 text-[10px] tracking-wide',
              overdue ? 'text-[#C4B5FD]' : 'text-[#94A3B8]',
            )}
          >
            {overdue ? 'Altes Signal — sanft zurueckgekehrt' : 'Signal im Orbit'}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => onAdopt(e, entry.id)}
          data-testid="debris-adopt"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[rgba(56,189,248,0.35)] bg-[rgba(56,189,248,0.08)] px-2.5 py-1.5 text-[11px] font-semibold text-[#7DD3FC] transition-colors hover:bg-[rgba(56,189,248,0.16)]"
          title="Als naechstes Etappenziel in die aktive Mission uebernehmen"
        >
          <CornerDownLeft className="h-3 w-3" strokeWidth={2.25} />
          Uebernehmen
        </button>
        <button
          type="button"
          onClick={(e) => onSalvage(e, entry.id)}
          data-testid="debris-salvage"
          className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[rgba(245,158,11,0.32)] bg-[rgba(245,158,11,0.06)] px-2.5 py-1.5 text-[11px] font-semibold text-[#FCD34D] transition-colors hover:bg-[rgba(245,158,11,0.14)]"
          title="Fragment als Schrott verwerten (kleiner Energie-Token)"
        >
          <Recycle className="h-3 w-3" strokeWidth={2.25} />
          Verwerten
        </button>
      </div>
    </motion.div>
  );
}

export function SpaceDebrisField({ className }: { className?: string }) {
  const { orbitDebris, adoptInbox, salvageDebrisAction, focusMode, profile } = useSensory();
  const feedback = useFloatingFeedback();

  // @req REQ-FOK-01 — waehrend des Fokus bleiben Nebensignale vom Deck.
  if (focusMode) return null;

  const handleAdopt = (
    event: { currentTarget: EventTarget | null },
    id: string,
  ) => {
    playSfx('click', profile.mode);
    adoptInbox(id);
    feedback.pushFromEvent('Signal uebernommen', event, feedback.containerRef, '#7DD3FC');
  };

  const handleSalvage = (
    event: { currentTarget: EventTarget | null },
    id: string,
  ) => {
    playSfx('salvage', profile.mode);
    salvageDebrisAction(id);
    feedback.pushFromEvent(
      `+${DEBRIS_SALVAGE_BONUS} Energie`,
      event,
      feedback.containerRef,
      '#FCD34D',
    );
  };

  return (
    <div ref={feedback.containerRef} className={cn('relative', className)}>
      {feedback.layer}
      <section
        className="rounded-3xl border border-[rgba(148,163,184,0.12)] bg-[#121826]/45 p-4 backdrop-blur-md"
        data-testid="debris-field"
        aria-label="Orbit-Feld"
      >
        <p className="mb-3 flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
          <Radar className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
          Orbit-Feld · {orbitDebris.length} Signal{orbitDebris.length === 1 ? '' : 'e'}
        </p>

        {orbitDebris.length === 0 ? (
          <p className="px-1 py-2 text-[12px] text-[#94A3B8]" data-testid="debris-empty">
            Orbit rein — keine offenen Signale im Feld.
          </p>
        ) : (
          <div className="flex flex-wrap gap-3">
            <AnimatePresence initial={false}>
              {orbitDebris.map((entry, i) => (
                <DebrisFragment
                  key={entry.id}
                  entry={entry}
                  index={i}
                  onAdopt={handleAdopt}
                  onSalvage={handleSalvage}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </section>
    </div>
  );
}
