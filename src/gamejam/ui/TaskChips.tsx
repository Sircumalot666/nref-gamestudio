// Kompakte Aufgaben-Chips: Auswahl, Fokus-Toggle, Abhaken (Einsammeln),
// Loeschen nur vor Abschluss. Paket-C-Naht: Canvas-Auswahl hebt den Chip
// sanft hervor (scrollIntoView), Chip-Hover beleuchtet das Orbitalstueck.
// Der Abschluss-Ping (REQ-GJ-30) nutzt dieselbe RewardPing-Instanz wie der
// Blitz — Optik-Paritaet zwischen echtem Abhaken und Sprint.
// // @req NJ-NODEGRA · REQ-GJ-20 · REQ-GJ-30

import { Check, Pause, Play, X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import type { JamTask } from '../engine/simTypes.ts';
import { RewardPing } from './panels/shell.tsx';
import { cn } from './cn.ts';

/** Abschluss-Ping fuer den Chip-Streifen (Gesamtlohn inkl. Meilenstein). */
export interface ChipPing {
  totalEarned: number;
  milestoneBonus: number;
  key: number;
  vivid: boolean;
}

function IconBtn({
  onClick,
  label,
  children,
}: {
  onClick: () => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded-full p-1 text-current opacity-70 transition hover:bg-white/10 hover:opacity-100 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#38BDF8]"
    >
      {children}
    </button>
  );
}

export function TaskChips({
  open,
  recent,
  focusId,
  highlightId,
  smooth,
  completionPing,
  onSelect,
  onToggleFocus,
  onComplete,
  onDelete,
  onHoverTask,
}: {
  open: JamTask[];
  recent: JamTask[];
  focusId: string | null;
  highlightId: string | null;
  smooth: boolean;
  completionPing: ChipPing | null;
  onSelect: (id: string) => void;
  onToggleFocus: (id: string) => void;
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
  onHoverTask: (taskId: string | null) => void;
}) {
  const rowRefs = useRef(new Map<string, HTMLDivElement>());

  // Canvas-Tap: zugehoeriger Chip rueckt sanft in den Blick (calm: sprungfrei).
  useEffect(() => {
    if (!highlightId) return;
    const el = rowRefs.current.get(highlightId);
    if (!el) return;
    try {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: smooth ? 'smooth' : 'auto' });
    } catch {
      /* aeltere Engines ohne Optionen */
    }
  }, [highlightId, smooth]);

  if (open.length === 0 && recent.length === 0 && !completionPing) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[4.75rem] flex justify-center px-4">
      <div className="pointer-events-auto flex max-w-[min(92vw,760px)] gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {open.map((t) => {
          const isActiveFocus = focusId === t.id;
          const isHighlighted = highlightId === t.id;
          return (
            <div
              key={t.id}
              ref={(el) => {
                if (el) rowRefs.current.set(t.id, el);
                else rowRefs.current.delete(t.id);
              }}
              onMouseEnter={() => onHoverTask(t.id)}
              onMouseLeave={() => onHoverTask(null)}
              onFocus={() => onHoverTask(t.id)}
              onBlur={() => onHoverTask(null)}
              className={cn(
                'flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs backdrop-blur transition-colors duration-200',
                isHighlighted
                  ? 'border-[#38BDF8]/80 bg-[#122032]/90 text-[#F1F5F9] shadow-[0_0_0_1px_rgba(56,189,248,0.35)]'
                  : isActiveFocus
                    ? 'border-[#38BDF8]/60 bg-[#122032]/85 text-[#F1F5F9]'
                    : 'border-white/10 bg-[#121826]/80 text-[#CBD5E1] hover:border-white/25',
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(t.id)}
                className="max-w-[220px] truncate focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#38BDF8]"
                title={t.label}
              >
                {t.label}
              </button>
              <IconBtn
                onClick={() => onToggleFocus(t.id)}
                label={isActiveFocus ? 'Fokus stoppen' : 'Fokus starten'}
              >
                {isActiveFocus ? <Pause size={13} /> : <Play size={13} />}
              </IconBtn>
              <IconBtn onClick={() => onComplete(t.id)} label="Erledigt — einsammeln">
                <Check size={13} />
              </IconBtn>
              <IconBtn onClick={() => onDelete(t.id)} label="Aufgabe löschen">
                <X size={13} />
              </IconBtn>
            </div>
          );
        })}
        {recent.map((t) => (
          <div
            key={t.id}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/25 bg-[#0F1B16]/80 px-2.5 py-1 text-xs text-[#A7F3D0]"
          >
            <Check size={13} aria-hidden />
            <span className="max-w-[180px] truncate">{t.label}</span>
          </div>
        ))}
      </div>
      {/*
        Abschluss-Ping (REQ-GJ-30): schwebt zentriert ueber dem Streifen,
        weil der abgehakte Chip zugleich in die Recent-Zone wandert. Bewusst
        DIESELBE RewardPing-Komponente wie im Blitz-Panel — gleiche Klasse,
        gleiche Groesse, gleiche Amplitude (Optik-Paritaet per Bauweise).
      */}
      {completionPing && (
        <div className="absolute -top-9 left-1/2 -translate-x-1/2">
          <RewardPing
            key={completionPing.key}
            amount={completionPing.totalEarned}
            vivid={completionPing.vivid}
            note={completionPing.milestoneBonus > 0 ? `Meilenstein +${completionPing.milestoneBonus}` : undefined}
          />
        </div>
      )}
    </div>
  );
}
