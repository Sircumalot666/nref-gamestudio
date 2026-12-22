// PrincipleModal — Phase 7 W6 (REQ-GJ-120): ruhige Erklaer-Karte mit dem
// Spielprinzip in VIER Klartext-Schritten (Quest-Zeit -> Bauteile & Energie
// -> Drohne/Kisten -> Schmieden & Ueber-Nacht-Ausbau). Muster folgt der
// DrawerShell: Esc schliesst, Fokus-Falle waehrend offen, Fokus-Restore
// beim Schliessen. calm (instant) rendert ohne jeden Bewegungsablauf.

import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function focusableIn(root: HTMLElement | null): HTMLElement[] {
  if (root === null) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}

const STEPS: readonly string[] = [
  'Im Cockpit eine Quest wählen und eine Zeit dafür setzen.',
  'Bauteile und Energie bereitstellen: Generator und Werkbank liefern und nehmen Ausbauten an.',
  'Die Drohne fliegt los, holt Material und bringt Kisten zur Rampe zurück.',
  'An der Schmiede Werkstücke fertigen; größere Ausbauten reifen über Nacht.',
];

export interface PrincipleModalProps {
  open: boolean;
  /** calm: Karte erscheint ohne Bewegung (0 ms). */
  instant?: boolean;
  onClose: () => void;
}

export function PrincipleModal({ open, instant = false, onClose }: PrincipleModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // Fokus-Falle + Esc + Restore NUR waehrend offen (DrawerShell-Muster).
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

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        onClick={() => onCloseRef.current()}
        className="absolute inset-0 bg-[#0B0F17]/70 backdrop-blur-[2px]"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        data-testid="ws-principle-modal"
        className={`relative w-full max-w-md rounded-xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234] p-5 shadow-2xl ${
          instant ? '' : '[animation:cm-in_0.2s_ease-out]'
        }`}
      >
        <header className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-sm font-medium text-[#F1F5F9]">
            Spielprinzip
          </h2>
          <button
            type="button"
            onClick={() => onCloseRef.current()}
            aria-label="Schliessen"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] transition-colors duration-200 hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </header>
        <ol className="mt-4 space-y-3">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-[rgba(56,189,248,0.4)] text-[11px] text-[#38BDF8]"
              >
                {index + 1}
              </span>
              <p className="text-sm leading-relaxed text-[#94A3B8]">{step}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[11px] text-[#94A3B8]">Esc schließt den Hinweis.</p>
        {!instant && (
          <style>{`@keyframes cm-in { from { opacity: 0; transform: scale(0.97); } to { opacity: 1; transform: none; } }`}</style>
        )}
      </div>
    </div>
  );
}
