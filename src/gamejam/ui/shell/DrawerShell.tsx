// DrawerShell — generische Seitenschublade von rechts: Glas-Panel mit max.
// 460 px Breite, Fokus-Falle waehrend offen, Fokus-Restore beim Schliessen,
// Esc- und Backdrop-Schliessen. Das Overlay fuellt NUR den Bereich zwischen
// TopBar (52 px) und BottomDock (56 px) — Inset top 52 / bottom 56, Hoehe
// calc(100 % - 108 px) — und liegt mit z-30 UEBER dem z-20-BottomDock
// (FIX-1a: sonst blieben Footer-Buttons im Dialogbereich unerreichbar),
// während TopBar/HUD-Flächen unangetastet bleiben: Optik und Insets sind
// identisch. GESCHLOSSEN wird nichts ueber der Buehne gerendert — kein
// Overlay-Rest, 0 px Overhang. Einflug 0,25 s via Framer Motion, in calm
// sofort ohne Bewegung. // @req REQ-GJ-59

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export interface DrawerShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** calm: Ein- und Ausflug ohne Bewegung (0 ms). */
  instant?: boolean;
  children: ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableIn(root: HTMLElement | null): HTMLElement[] {
  if (root === null) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}

export function DrawerShell({ open, onClose, title, instant = false, children }: DrawerShellProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const duration = instant ? 0 : 0.25;

  // Fokus-Falle + Esc + Restore NUR waehrend offen: der keydown-Listener
  // wird sauber registriert und entfernt, der Fokus kehrt zum Ausloeser
  // zurueck. Geschlossen haengt nichts ueber der Buehne.
  useEffect(() => {
    if (!open) return undefined;
    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const initial = focusableIn(panelRef.current)[0] ?? panelRef.current;
    initial?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (panel === null) return;
      const items = focusableIn(panel);
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const withinPanel = active instanceof Node && panel.contains(active);
      if (event.shiftKey) {
        if (active === first || !withinPanel) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !withinPanel) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      const restore = restoreRef.current;
      restoreRef.current = null;
      if (restore !== null && document.contains(restore)) restore.focus();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          // FIX-1a (Okklusion): z-30 hebt Dialog/Backdrop UEBER den z-20-
          // BottomDock — robuster als pb-Reserve, da Okklusion ein Stapel-
          // problem ist, kein Abstandsproblem; Insets/Optik unveraendert.
          // // @req REQ-GJ-108
          className="fixed bottom-[56px] left-0 right-0 top-[52px] z-30"
          initial={false}
        >
          <motion.div
            data-testid="venture-drawer-backdrop"
            className="absolute inset-0 bg-[#0B0F17]/60 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration }}
            onClick={() => onCloseRef.current()}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            data-testid="venture-drawer"
            className="absolute right-0 top-0 flex h-full w-full max-w-[460px] flex-col border-l border-[rgba(148,163,184,0.12)] bg-[#1A2234]/95 shadow-2xl backdrop-blur-xl"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration, ease: 'easeOut' }}
          >
            <header className="flex h-[52px] shrink-0 items-center justify-between border-b border-[rgba(148,163,184,0.12)] px-4">
              <h2 id={titleId} className="truncate text-sm font-medium text-[#F1F5F9]">
                {title}
              </h2>
              <button
                type="button"
                data-testid="venture-drawer-close"
                onClick={() => onCloseRef.current()}
                aria-label="Schliessen"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] transition-colors duration-200 hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
