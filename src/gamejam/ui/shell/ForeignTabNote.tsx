// ForeignTabNote — P11: dezente Glas-Notiz unten links, NUR wenn der
// Multi-Tab-Waechter einen Fremd-Schrieb auf dem gemeinsamen Speicher
// bemerkt hat (REQ-GJ-56). Angebot: sanftes Neu laden (location.reload())
// oder lokale Dismissal; der Store-Zustand bleibt unangetastet (KEIN
// Blind-Rehydrate). calm rendert statisch ohne Gleit-Anim. // @req REQ-GJ-56

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, X } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';

export interface ForeignTabNoteProps {
  gate: SenseGate;
}

export function ForeignTabNote({ gate }: ForeignTabNoteProps) {
  const [dismissed, setDismissed] = useState(false);
  const instant = gate.transitionMs === 0;

  return (
    <AnimatePresence>
      {dismissed ? null : (
        <motion.aside
          key="foreign-tab-note"
          data-testid="venture-multitab-note"
          role="status"
          aria-live="polite"
          initial={instant ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: instant ? 1 : 0, y: instant ? 0 : 8 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className={cn(
            'absolute bottom-[64px] left-3 z-30 flex max-w-[340px] items-center gap-2 rounded-lg',
            'border border-[rgba(167,139,250,0.35)] bg-[#1A2234]/95 px-3 py-2 shadow-[0_8px_24px_rgba(11,15,23,0.55)]',
            'backdrop-blur-md',
          )}
        >
          <p className="min-w-0 flex-1 text-[11px] leading-snug text-[#F1F5F9]">
            Der Stand wurde in einem anderen Fenster aktualisiert.
          </p>
          <button
            type="button"
            data-testid="venture-multitab-reload"
            aria-label="Ansicht mit gespeichertem Stand neu laden"
            title="Neu laden"
            onClick={() => window.location.reload()}
            className={cn(
              'flex h-6 shrink-0 items-center gap-1 rounded-md border border-[rgba(148,163,184,0.2)] px-1.5',
              'text-[10px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              instant ? 'transition-none' : 'transition-colors duration-200',
            )}
          >
            <RefreshCw size={11} aria-hidden="true" />
            <span>Laden</span>
          </button>
          <button
            type="button"
            data-testid="venture-multitab-dismiss"
            aria-label="Hinweis ausblenden"
            title="Ausblenden"
            onClick={() => setDismissed(true)}
            className={cn(
              'flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#94A3B8]',
              'hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              instant ? 'transition-none' : 'transition-colors duration-200',
            )}
          >
            <X size={12} aria-hidden="true" />
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
