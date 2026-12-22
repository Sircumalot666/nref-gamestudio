// RecapModal — Rueckblick als ruhiges Cockpit-Modal (Phase 7, W3): die
// exakte Zusammensetzung des ehemaligen Rueckblick-Reiters (Zaehlerdeck +
// Chronik, Erledigt-Log-Mount, Wochen-Rueckblick-Karte) zieht 1:1 in einen
// Fokus-fallen-gesicherten Dialog um. Testids bleiben unveraendert
// (weekly-review-*, erledigt-log-mount). Muster identisch mit ResetDialog/
// GoalModal: ESC, Aussenklick, Tab-Falle, Fokus-Restore; calm bleibt
// vollkommen statisch. // @req REQ-GJ-117

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { X } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';
import { selectTasksByView } from '../../state/useVentureSnapshot.ts';
import { previewTaskRewards } from '../../engine/venture/tasks.ts'; // @req REQ-GJ-61
import type { TaskItem } from '../../engine/ventureTypes.ts';
import { RueckblickTab } from '../planner/RueckblickTab.tsx'; // @req REQ-GJ-93 — Deck 1:1
import { ErledigtLog } from '../planner/ErledigtLog.tsx'; // @req REQ-GJ-61 — Log 1:1
import { WeeklyReviewCard } from './WidePanels.tsx'; // @req REQ-GJ-86 — Karte 1:1

export interface RecapModalProps {
  open: boolean;
  state: VentureState;
  gate: SenseGate;
  onClose: () => void;
}

/** Sammelt die fokussierbaren Elemente des Panels (DOM-Reihenfolge). */
function focusablesWithin(panel: HTMLElement): HTMLElement[] {
  const candidates = panel.querySelectorAll<
    HTMLButtonElement | HTMLInputElement | HTMLAnchorElement | HTMLElement
  >('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
  return Array.from(candidates).filter((el) => !el.hasAttribute('disabled'));
}

export function RecapModal(props: RecapModalProps) {
  const { open, state, gate, onClose } = props;
  const instant = gate.transitionMs === 0; // calm: statisch // @req REQ-GJ-117
  const panelRef = useRef<HTMLDivElement | null>(null);
  const originRef = useRef<HTMLElement | null>(null);
  const [weeklyOpen, setWeeklyOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    originRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panelRef.current?.focus();
    return () => {
      originRef.current?.focus();
      originRef.current = null;
    };
  }, [open]);

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        if (weeklyOpen) {
          setWeeklyOpen(false); // innere Karte zuerst
          return;
        }
        onClose();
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
    [onClose, weeklyOpen],
  );

  if (!open) return null;

  const doneTasks = selectTasksByView(state, 'done'); // @req REQ-GJ-61 — gleiche Quelle wie vormals
  const previewForTask = (task: TaskItem) => previewTaskRewards(state, task);

  return (
    <div
      data-testid="cockpit-recap-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="cockpit-recap-modal-title"
        data-testid="cockpit-recap-modal"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className={cn(
          'flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-[rgba(148,163,184,0.2)] bg-[#1A2234] shadow-xl',
          instant ? 'transition-none' : 'transition-opacity duration-[250ms]',
        )}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-[rgba(148,163,184,0.12)] px-4 py-3">
          <h2 id="cockpit-recap-modal-title" className="text-sm font-semibold text-[#F1F5F9]">
            Rueckblick
          </h2>
          <button
            type="button"
            data-testid="cockpit-recap-close"
            aria-label="Rueckblick-Dialog schliessen"
            onClick={onClose}
            className={cn(
              'ml-auto flex h-7 w-7 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
              instant ? 'transition-none' : 'transition-colors duration-[250ms]',
            )}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          <RueckblickTab
            state={state}
            gate={gate}
            onOpenWeeklyReview={() => setWeeklyOpen(true)} // @req REQ-GJ-86 — Kanal wie vormals
          />
          <div data-testid="erledigt-log-mount" className="mt-4">
            <ErledigtLog tasks={doneTasks} previewFor={previewForTask} gate={gate} />
          </div>
          {weeklyOpen && (
            <div className="mt-4">
              <WeeklyReviewCard state={state} gate={gate} onClose={() => setWeeklyOpen(false)} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
