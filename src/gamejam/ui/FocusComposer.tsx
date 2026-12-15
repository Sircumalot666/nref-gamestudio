// 2-Sekunden-Aufgabenkomponist: Auto-Fokus, Enter speichert, ESC behaelt
// den Entwurf. // @req NJ-INITIATION

import { CornerDownLeft, PenLine, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const PLACEHOLDERS = [
  'Literaturrecherche Kapitel 2 öffnen',
  'Versuchsreihe notieren',
  'E-Mail an Betreuer entwerfen',
  '30 Min Prototyp-Debugging',
];

export function FocusComposer({
  open,
  setOpen,
  onSubmit,
  placeholderSeed,
}: {
  open: boolean;
  setOpen: (o: boolean) => void;
  onSubmit: (label: string) => void;
  placeholderSeed: number;
}) {
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (!open) {
    return (
      <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="pointer-events-auto flex items-center gap-2 rounded-full border border-[#38BDF8]/40 bg-[#121826]/80 px-4 py-2 text-sm text-[#F1F5F9] shadow-lg shadow-black/30 backdrop-blur transition-colors duration-200 hover:border-[#38BDF8]/80 hover:bg-[#1A2234]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
        >
          <Plus size={15} aria-hidden />
          Neue Aufgabe…
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-center px-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const v = text.trim();
          if (!v) return;
          onSubmit(v);
          setText('');
          setOpen(false);
        }}
        className="pointer-events-auto flex w-full max-w-xl items-center gap-2 rounded-2xl border border-white/10 bg-[#121826]/85 px-3 py-2 shadow-xl shadow-black/40 backdrop-blur"
      >
        <PenLine size={15} className="shrink-0 text-[#38BDF8]" aria-hidden />
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
          maxLength={120}
          placeholder={PLACEHOLDERS[placeholderSeed % PLACEHOLDERS.length]}
          aria-label="Neue echte Aufgabe benennen"
          className="min-w-0 flex-1 bg-transparent text-sm text-[#F1F5F9] outline-none placeholder:text-[#94A3B8]/70"
        />
        <button
          type="submit"
          aria-label="Aufgabe speichern"
          className="rounded-lg p-1.5 text-[#38BDF8] transition hover:bg-white/5 focus-visible:outline focus-visible:outline-1 focus-visible:outline-[#38BDF8]"
        >
          <CornerDownLeft size={16} />
        </button>
      </form>
    </div>
  );
}
