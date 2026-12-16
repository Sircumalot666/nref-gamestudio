// OverlayShell — DIE EINE Glas-Dialogfamilie der Werkstatt-Overlays:
// Fokus-Falle, Esc schliesst, Fokus-Restore, milde Abdunklung mit leichtem
// Blur, max-width ~420px, mobil tauglich. Vier Mieter, ein Hausmeister.
// // @req REQ-GJ-48, REQ-GJ-49, REQ-GJ-50

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { SenseGate } from '../../../engine/render/senseGate.ts';

export interface OverlayShellProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  gate: SenseGate;
  footer?: ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function OverlayShell({ open, title, onClose, children, gate, footer }: OverlayShellProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Fokus-Restore: Merken bei Oeffnung, zurueckgeben beim Abbau.
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const raf = window.requestAnimationFrame(() => closeRef.current?.focus());
    return () => {
      window.cancelAnimationFrame(raf);
      prev?.focus();
    };
  }, [open]);

  // Esc + Tab-Falle: Zyklus bleibt IM Panel (ohne Gefangenschaft zu Schaeden).
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const list = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (list.length === 0) {
        e.preventDefault();
        closeRef.current?.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const cur = document.activeElement;
      if (e.shiftKey && (cur === first || !panel.contains(cur))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && cur === last) {
        e.preventDefault();
        first.focus();
      } else if (!panel.contains(cur)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="overlay-backdrop"
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          initial={gate.motion ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={gate.motion ? { opacity: 0, transition: { duration: 0.2 } } : { opacity: 0 }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            data-overlay-shell=""
            className="max-h-[min(86vh,640px)] w-full max-w-[420px] overflow-y-auto overscroll-contain rounded-2xl border border-[rgba(148,163,184,0.16)] bg-[#1A2234]/95 p-4 shadow-2xl shadow-black/50 backdrop-blur-md sm:p-5"
            initial={gate.motion ? { opacity: 0, y: 12, scale: 0.985 } : false}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={gate.motion ? { opacity: 0, y: 8, transition: { duration: 0.2 } } : { opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <h2 id={titleId} className="pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
                {title}
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Schließen"
                className="-mr-1 -mt-1 rounded-lg p-2 text-[#94A3B8] transition-colors duration-200 hover:bg-white/5 hover:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
              >
                <X size={16} aria-hidden />
              </button>
            </div>
            {children}
            {footer != null && (
              <div className="mt-4 border-t border-[rgba(148,163,184,0.12)] pt-3">{footer}</div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
