// TagTab — Cockpit-Reiter "Tag" (Phase 6, UI-3): dieselbe TimelineRail-
// KOMPONENTE wie im Planer-Drawer, jedoch in einem luftig aufgestellten
// Container (mehr Pixel je Minute, groessere Lesetypos ueber Container-
// Classes — KEINE Rail-Interna veraendert). Alle Funktionen bleiben 1:1:
// Verschieben (HTML5-DnD + Klick-Stepper), Rest nachschieben (Engine-
// Cascade), Teilen (Callback in den Cockpit-eigenen Split-Dialog) und der
// prominente Starten-Knopf, dessen Erfolg die Bruecke zur Werkstatt-
// Buehne triggert (onRequestWorkshopStart feuert NUR nach Annahme). Der
// Vorrat lebt als ruhiger Klappabschnitt unter dem Strahl; Foerderung
// nutzt die bestehenden Pfade promoteBacklog + assignToDay. Bewusst KEINE
// Schichten-UI (kein LayerBand, keine Start/Kern/Ausklang-Widgets) — die
// Layer-Daten bleiben unangetastet im Save. // @req REQ-GJ-110a

import { useState } from 'react';
import { ArrowUpRight, CalendarDays, ChevronDown } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import { selectTasksByView } from '../../state/useVentureSnapshot.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';
import type { TaskItem } from '../../engine/ventureTypes.ts';
import { timeblocks } from '../../config/jamParameters.ts';
import { effectiveEstimateMin } from '../../engine/venture/schedule.ts';
import { TimelineRail } from '../planner/TimelineRail.tsx';
import { useVentureFocus } from '../../state/useVentureSnapshot.ts';
import { SoftenControl } from './SoftenControl.tsx'; // @req REQ-GJ-80, REQ-GJ-91 — FIX-1b
import { FocusDock } from './FocusDock.tsx'; // @req REQ-GJ-79, REQ-GJ-82 — FIX-1b

/**
 * Praesentations-Dichte des Cockpit-Strahls: deutlich groesserzügiger als
 * die Drawer-Dichte (1.25 px/Min), damit der Tagesbogen atmet. Reine
 * Lesbarkeit — kein Balance-Param (Oekonomie bleibt in jamParameters.ts).
 * // @req REQ-GJ-110a
 */
const TAG_PX_PER_MINUTE = 1.7; // Praesentation, kein Balance-Param

/**
 * Container-Class-Upgrades fuer die festen Rail-Typo-Tokens (10/11 px ->
 * 12/13 px): wirkt NUR innerhalb dieses Tabs, die Rail-Interna und deren
 * Testids bleiben unberuehrt (E2E-Stabilitaet). // @req REQ-GJ-110a
 */
const TAG_UPSCALE_CLASSES =
  '[&_.text-\\[10px\\]]:text-[12px] [&_.text-\\[11px\\]]:text-[13px]';

/** HH:MM-Label einer Tagesminute (ganzzahlig, null-gepolstert). */
function hhmm(totalMinute: number): string {
  const safe = Math.max(0, Math.floor(totalMinute)); // ganzzahlig // @req REQ-GJ-95
  const hour = Math.floor(safe / 60);
  const minute = safe % 60;
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
}

export interface TagTabProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  /** Heutiger dayKey (Bridge-bewusst von CockpitView gereicht). // @req REQ-GJ-106 */
  dayKey: string;
  /**
   * Start-Bruecke (UI-3): feuert, nachdem die Rail einen Mission-Run
   * ERFOLGREICH angenommen hat — CockpitView schliesst Dialoge/Drawers und
   * wechselt die Sicht zur Werkstatt. Schaetzungs-Garantie unberuehrt.
   * // @req REQ-GJ-110a
   */
  onEnterWorkshop: () => void;
  /** Teilen-Bruecke in den Cockpit-eigenen Split-Dialog. // @req REQ-GJ-98 */
  onSplitRequest: (task: TaskItem) => void;
  /** Zerlege-Bruecke in den bestehenden Cockpit-Breakdown-Dialog (FIX-1b). // @req REQ-GJ-91 */
  onBreakdownRequest: (taskId: string) => void;
}

export function TagTab({ state, actions, gate, dayKey, onEnterWorkshop, onSplitRequest, onBreakdownRequest }: TagTabProps) {
  const instant = gate.transitionMs === 0; // calm: alles statisch
  const [vorratOpen, setVorratOpen] = useState(false);
  const focus = useVentureFocus(); // @req REQ-GJ-82 — ephamerer Kanal (FIX-1b)
  const backlogTasks = selectTasksByView(state, 'backlog'); // @req REQ-GJ-61
  const highlightTaskId = state.focusActive === true ? (state.focusTaskId ?? null) : null;
  const windowLabel = `${hhmm(Math.floor(timeblocks.dayStartMinute))}-${hhmm(Math.floor(timeblocks.dayEndMinute))}`;

  /** 1-Klick-Foerderung: Vorrat -> Heute-Liste -> heutige Vormerkung. */
  const promoteToToday = (taskId: string): void => {
    actions.promoteBacklog(taskId); // @req REQ-GJ-61 — Vorrat zuerst foerdern
    actions.assignToDay(taskId, dayKey); // @req REQ-GJ-79 — verlustfreie Vormerkung
  };

  return (
    <section aria-label="Tag" className="flex min-w-0 flex-col gap-5 px-4 pb-7 pt-4 sm:px-6">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-medium tracking-tight text-[#F1F5F9]">
          <CalendarDays size={17} aria-hidden="true" className="text-[#38BDF8]" />
          Tag
        </h2>
        <SoftenControl // @req REQ-GJ-80, REQ-GJ-91 — FIX-1b: nur bei geplanter Last > Limit
          state={state}
          actions={actions}
          gate={gate}
          dayKey={dayKey}
          onBreakdownRequest={onBreakdownRequest}
        />
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#94A3B8]">
          {windowLabel}
        </span>
      </header>

      {/* Luftiger Tagesstrahl: gleiche Rail, grosszuegige Dichte + Typos. */}
      <div className={cn(TAG_UPSCALE_CLASSES)}>
        <TimelineRail
          state={state}
          actions={actions}
          gate={gate}
          dayKey={dayKey}
          highlightTaskId={highlightTaskId}
          outerTestId="timeline-cockpit-tag"
          pxPerMinute={TAG_PX_PER_MINUTE} // @req REQ-GJ-110a — Praesentation
          onRequestWorkshopStart={() => onEnterWorkshop()} // @req REQ-GJ-110a
          onSplitRequest={onSplitRequest} // @req REQ-GJ-98
        />
      </div>

      {/* Fokus-Dock (FIX-1b): ruhiger Launcher + Wahl + FocusCard — identische Pfade. */}
      <FocusDock state={state} actions={actions} focus={focus} gate={gate} dayKey={dayKey} />

      {/* Vorrat: ruhiger Klappabschnitt, Foerderung per 1-Klick. */}
      <section
        aria-label="Vorrat"
        className="rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/40"
      >
        <button
          type="button"
          data-testid="cockpit-vorrat-toggle"
          aria-expanded={vorratOpen}
          aria-controls="cockpit-vorrat-panel"
          onClick={() => setVorratOpen((v) => !v)}
          className={cn(
            'flex w-full items-center gap-2 rounded-lg px-4 py-3 text-left hover:bg-[rgba(148,163,184,0.06)]',
            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={cn(
              'shrink-0 text-[#94A3B8]',
              instant ? '' : 'transition-transform duration-200',
              vorratOpen && 'rotate-180',
            )}
          />
          <span className="text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">
            Vorrat
          </span>
          <span className="ml-auto text-[11px] tabular-nums text-[#94A3B8]">
            {backlogTasks.length} {/* ganzzahlig */}
          </span>
        </button>
        {vorratOpen && (
          <div
            id="cockpit-vorrat-panel"
            data-testid="cockpit-vorrat-panel"
            className="border-t border-[rgba(148,163,184,0.12)] p-3"
          >
            {backlogTasks.length === 0 ? (
              <p className="rounded-md border border-dashed border-[rgba(148,163,184,0.2)] px-3 py-4 text-center text-[13px] text-[#94A3B8]">
                Dein Vorrat ist leer.
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {backlogTasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-3 rounded-md border border-[rgba(148,163,184,0.12)] bg-[#121826]/60 px-3 py-2.5"
                  >
                    <span
                      className="min-w-0 flex-1 truncate text-[13px] text-[#F1F5F9]"
                      title={task.title}
                    >
                      {task.title}
                    </span>
                    <span
                      title="Geschaetzte Dauer"
                      className="shrink-0 rounded border border-[rgba(148,163,184,0.12)] px-1.5 py-0.5 text-[11px] tabular-nums text-[#94A3B8]"
                    >
                      {Math.floor(effectiveEstimateMin(task))} Min {/* ganzzahlig // @req REQ-GJ-94 */}
                    </span>
                    <button
                      type="button"
                      data-testid={`cockpit-vorrat-promote-${task.id}`}
                      aria-label={`${task.title} heute einplanen`}
                      title="Heute einplanen"
                      onClick={() => promoteToToday(task.id)}
                      className={cn(
                        'flex h-7 shrink-0 items-center gap-1 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] px-2 text-[11px] font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.2)]',
                        'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                        instant ? 'transition-none' : 'transition-colors duration-200',
                      )}
                    >
                      <ArrowUpRight size={12} aria-hidden="true" />
                      Heute
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>
    </section>
  );
}
