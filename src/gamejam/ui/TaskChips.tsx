// Kompakte Aufgaben-Chips: Auswahl, Fokus-Toggle, Abhaken (Zeremonie-Trigger),
// Loeschen nur vor Abschluss. // @req NJ-NODEGRA

import { Check, Pause, Play, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { JamTask } from '../engine/simTypes.ts';
import { cn } from './cn.ts';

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
  onSelect,
  onToggleFocus,
  onComplete,
  onDelete,
}: {
  open: JamTask[];
  recent: JamTask[];
  focusId: string | null;
  onSelect: (id: string) => void;
  onToggleFocus: (id: string) => void;
  onComplete: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  if (open.length === 0 && recent.length === 0) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[4.75rem] flex justify-center px-4">
      <div className="pointer-events-auto flex max-w-[min(92vw,760px)] gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {open.map((t) => {
          const isActiveFocus = focusId === t.id;
          return (
            <div
              key={t.id}
              className={cn(
                'flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs backdrop-blur transition-colors duration-200',
                isActiveFocus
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
              <IconBtn onClick={() => onComplete(t.id)} label="Abschließen — Stern zünden">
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
    </div>
  );
}
