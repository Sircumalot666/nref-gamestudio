// ResetDialog — geschuetzter Neustart des Ventures (Phase 6, REQ-GJ-113):
// sachliches Bestaetigungsmodal ohne Drama (kein Rot, keine Dramaturgie),
// ESC schliesst, Backdrop-Klick bricht ab, Fokus-Falle haelt die Taste im
// Dialog; Bestaetigung fuehrt actions.resetVenture() aus und schliesst.
// // @req REQ-GJ-113

import { useCallback, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ShieldAlert } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';

export interface ResetDialogProps {
  open: boolean;
  gate: SenseGate;
  onCancel: () => void;
  onConfirm: () => void;
}

/** Sammelt die fokussierbaren Elemente des Panels (DOM-Reihenfolge). */
function focusablesWithin(panel: HTMLElement): HTMLElement[] {
  const candidates = panel.querySelectorAll<
    HTMLButtonElement | HTMLInputElement | HTMLAnchorElement | HTMLElement
  >('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  return Array.from(candidates).filter((el) => !el.hasAttribute('disabled'));
}

export function ResetDialog(props: ResetDialogProps) {
  const { open, gate, onCancel, onConfirm } = props;
  const instant = gate.transitionMs === 0; // calm: statisch // @req REQ-GJ-113
  const panelRef = useRef<HTMLDivElement | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return undefined;
    confirmRef.current?.focus(); // Bestaetigung zuerst — bewusster Moment
    return undefined;
  }, [open]);

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCancel(); // ESC schliesst // @req REQ-GJ-113
        return;
      }
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (panel === null) return;
      const items = focusablesWithin(panel);
      if (items.length === 0) return;
      const currentIndex = items.indexOf(document.activeElement as HTMLElement);
      const lastIndex = items.length - 1;
      event.preventDefault();
      if (event.shiftKey) {
        items[currentIndex <= 0 ? lastIndex : currentIndex - 1].focus();
      } else {
        items[currentIndex === lastIndex || currentIndex < 0 ? 0 : currentIndex + 1].focus();
      }
    },
    [onCancel],
  );

  if (!open) return null;

  return (
    <div
      data-testid="cockpit-reset-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCancel(); // Backdrop bricht ab
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cockpit-reset-title"
        data-testid="cockpit-reset-dialog"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={cn(
          'w-full max-w-sm rounded-lg border border-[rgba(148,163,184,0.2)] bg-[#1A2234] p-4 shadow-xl',
          instant ? 'transition-none' : 'transition-opacity duration-[250ms]',
        )}
      >
        <div className="flex items-center gap-2">
          <ShieldAlert size={16} aria-hidden="true" className="shrink-0 text-[#94A3B8]" />
          <h2 id="cockpit-reset-title" className="text-sm font-semibold text-[#F1F5F9]">
            Neustart bestätigen
          </h2>
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-[#94A3B8]">
          Der gesamte Spielstand wird zurückgesetzt und mit einem frischen Stand neu
          gestartet. Bauteile, Energierzellen, Aufgaben und Fortschritt gehen dabei
          verloren. Diese Entscheidung lässt sich nicht rückgängig machen.
        </p>
        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            data-testid="cockpit-reset-cancel"
            onClick={onCancel}
            className={cn(
              'flex h-8 items-center rounded-md border border-[rgba(148,163,184,0.25)] px-3 text-[12px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
              instant ? 'transition-none' : 'transition-colors duration-[250ms]',
            )}
          >
            Behalten
          </button>
          <button
            type="button"
            ref={confirmRef}
            data-testid="cockpit-reset-confirm"
            onClick={onConfirm}
            className={cn(
              'flex h-8 items-center rounded-md border border-[rgba(148,163,184,0.35)] bg-[rgba(148,163,184,0.12)] px-3 text-[12px] font-semibold text-[#F1F5F9] hover:bg-[rgba(148,163,184,0.2)]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]',
              instant ? 'transition-none' : 'transition-colors duration-[250ms]',
            )}
          >
            Neustart ausführen
          </button>
        </div>
      </div>
    </div>
  );
}
