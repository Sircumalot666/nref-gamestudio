// FocusDock — Paritaet FIX-1b: die Fokus-Mechanik «Nur 1 Ding jetzt» ist
// im Cockpit wieder erreichbar. Der ruhige Launcher (cyan, neben dem
// Tagesstrahl) oeffnet eine schlichte Wahl der heute geplanten offenen
// Bloecke; die Wahl ruft denselben enterFocus-Pfad wie bisher (straffrei,
// REQ-GJ-79), die bestehende FocusCard-KOMPONENTE laeuft 1:1 auf dem
// ephemeren Fokus-Kanal (startFocus/stopFocus/exitFocus UNVERAENDERT,
// REQ-GJ-82). Fokus-Abbrennen und Timer-Takt bleiben unangetastet (die
// interne Uhr + der Ablauf-Stopp geschehen in FocusCard selbst); der zen-
// trale Ablauf-Klang bleibt an seiner urspruenglichen Naht. Kein neues
// Panel-im-Panel, calm vollkommen statisch.
// // @req REQ-GJ-79, REQ-GJ-82, REQ-GJ-110a

import { useState } from 'react';
import { Crosshair } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import {
  selectFocusTimerPresets,
  type VentureFocusState,
  type VentureStoreActions,
} from '../../state/useVentureSnapshot.ts';
import { openScheduledTasksOnDay } from '../../engine/venture/cadence.ts';
import { effectiveEstimateMin } from '../../engine/venture/schedule.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';
import { FocusCard } from '../planner/FocusCard.tsx';

export interface FocusDockProps {
  state: VentureState;
  actions: VentureStoreActions;
  /** Ephamerer Fokus-Kanal (useVentureFocus) — identisch zur alten Naht. // @req REQ-GJ-82 */
  focus: VentureFocusState;
  gate: SenseGate;
  dayKey: string;
}

export function FocusDock({ state, actions, focus, gate, dayKey }: FocusDockProps) {
  const instant = gate.transitionMs === 0; // calm: alles statisch
  const [chooserOpen, setChooserOpen] = useState(false);
  const presets = selectFocusTimerPresets(); // @req REQ-GJ-82 — Angebote aus der Konfiguration
  const spotlightTask =
    state.focusActive === true && focus.taskId !== null
      ? (state.tasks.find((t) => t.id === focus.taskId) ?? null)
      : null;

  // Laufender Spot: die bestehende FocusCard 1:1 auf dem ephemeren Kanal.
  if (spotlightTask !== null) {
    return (
      <FocusCard
        task={spotlightTask}
        session={{
          active: focus.active, // @req REQ-GJ-82
          durationMs: focus.durationMs, // @req REQ-GJ-82
          startedAtMs: focus.startedAtMs, // @req REQ-GJ-82
        }}
        presets={presets}
        onStart={(minutes) => actions.startFocus(spotlightTask.id, minutes)} // @req REQ-GJ-82
        onStop={() => actions.stopFocus()} // Uhr still, Spotlight bleibt // @req REQ-GJ-82
        onFinish={() => actions.exitFocus()} // straffrei verlassen // @req REQ-GJ-79
        onExpire={() => {
          /* Ablauf-Klang bleibt am zentralen Audio-Gate der urspruenglichen
             Naht; der Uhren-Stopp geschieht intern in FocusCard. */ // @req REQ-GJ-82
        }}
        gate={gate}
      />
    );
  }

  const candidates = openScheduledTasksOnDay(state, dayKey); // @req REQ-GJ-80 — dieselbe Tagesliste

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          data-testid="cockpit-focus-launch"
          aria-expanded={chooserOpen}
          aria-controls="cockpit-focus-chooser"
          onClick={() => setChooserOpen((open) => !open)}
          className={cn(
            'flex h-7 items-center gap-1.5 rounded-md border border-[rgba(56,189,248,0.35)] px-2 text-[11px] font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.12)]',
            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          <Crosshair size={12} aria-hidden="true" />
          Nur 1 Ding jetzt
        </button>
      </div>
      {chooserOpen && (
        <div id="cockpit-focus-chooser" data-testid="cockpit-focus-chooser">
          {candidates.length === 0 ? (
            <p className="py-1 text-[11px] text-[#94A3B8]">Heute steht nichts offen.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-[rgba(148,163,184,0.12)]">
              {candidates.map((task) => (
                <li key={task.id} className="flex items-center gap-3 py-1.5">
                  <span className="min-w-0 flex-1 truncate text-[13px] text-[#F1F5F9]" title={task.title}>
                    {task.title}
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-[#94A3B8]">
                    {Math.floor(effectiveEstimateMin(task))} Min
                  </span>
                  <button
                    type="button"
                    data-testid={`cockpit-focus-pick-${task.id}`}
                    aria-label={`${task.title} in den Fokus nehmen`}
                    onClick={() => {
                      actions.enterFocus(task.id); // @req REQ-GJ-79 — identischer Pfad
                      setChooserOpen(false);
                    }}
                    className={cn(
                      'flex h-6 shrink-0 items-center rounded-md border border-[rgba(56,189,248,0.45)] px-2 text-[11px] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.14)]',
                      'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                      instant ? 'transition-none' : 'transition-colors duration-200',
                    )}
                  >
                    Fokus
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
