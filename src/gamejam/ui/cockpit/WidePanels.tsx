// WidePanels — Begleiter der vollbreiten Cockpit-Reiter (Phase 6 UI-5):
// hier wohnt die Wochen-Rueckblick-Karte als 1:1-Uebernahme aus dem
// Planer-Drawer (identische Testids, identische ruhige Punkt-Reihe,
// identischer Klartext), damit der Rueckblick-Reiter im Cockpit denselben
// Modal-Pfad bedient wie zuvor der Drawer. Keine Eigendaensthkeit — die
// Reiz-Disziplin laeuft unverändert ueber den SenseGate.
// // @req REQ-GJ-86, REQ-GJ-110c

import { X } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';
import { selectWeeksReviewState } from '../../state/useVentureSnapshot.ts';
import { cadence as cadenceParams } from '../../config/jamParameters.ts';

interface WeeklyReviewCardProps {
  state: VentureState;
  gate: SenseGate;
  onClose: () => void;
}

/** Wochen-Rueckblick-Karte (Staffel B): KW-Fortschritt 0..Schwelle als
 * ruhige Punkt-Reihe (calm voellig statisch), kurzer wertschaetzender Ton,
 * Esc schliesst ueber den Cockpit-Dialogkanal. // @req REQ-GJ-86 */
export function WeeklyReviewCard({ state, gate, onClose }: WeeklyReviewCardProps) {
  const instant = gate.transitionMs === 0;
  const threshold = cadenceParams.weeklyCapsule.thresholdBalancedDays; // @req REQ-GJ-86
  const reached = Math.trunc(selectWeeksReviewState(state, Date.now())); // @req REQ-GJ-86 — ganzzahlig 0..Schwelle
  return (
    <section
      role="dialog"
      aria-label="Wochenrückblick"
      data-testid="weekly-review-modal"
      className="flex flex-col gap-3 rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/95 p-4 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#F1F5F9]">Wochenrückblick</h3>
        <button
          type="button"
          data-testid="weekly-review-close"
          aria-label="Schliessen"
          autoFocus
          onClick={onClose}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          <X size={13} aria-hidden="true" />
        </button>
      </div>
      <p className="text-[11px] text-[#94A3B8]">
        <span data-testid="weekly-review-count" className="font-medium tabular-nums text-[#F1F5F9]">
          {reached} von {threshold}
        </span>{' '}
        ausgewogenen Tagen diese Woche.
      </p>
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {Array.from({ length: threshold }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-2 w-2 rounded-full',
              i < reached ? 'bg-[#38BDF8]' : 'border border-[rgba(148,163,184,0.3)]',
            )}
          />
        ))}
      </div>
      <p className="text-[11px] leading-snug text-[#94A3B8]">
        Ausgewogene Tage füllen die Kapsel der Woche — jeder zählt, keiner verfällt.
      </p>
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={onClose}
          className={cn(
            'rounded-md border border-[rgba(148,163,184,0.12)] px-3 py-1.5 text-xs text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          Fertig
        </button>
      </div>
    </section>
  );
}
