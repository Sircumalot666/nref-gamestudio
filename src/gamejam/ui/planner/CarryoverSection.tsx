// CarryoverSection — Vortags-Rest still zur Entscheidung stellen: jede offene
// Aufgabe mit geplantem Datum vor heute bietet drei straffreiche Wege —
// Mitnehmen (heute), Morgenschieben, Zurück in den Vorrat. Bei Leerstand
// verschwindet der Abschnitt vollständig (kein leiser Leerraum). // @req REQ-GJ-79, REQ-GJ-81

import { CalendarClock } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskItem } from '../../engine/ventureTypes.ts';

export interface CarryoverSectionProps {
  tasks: readonly TaskItem[]; // Vortags-Kandidaten (Engine-sortiert) // @req REQ-GJ-79
  onTake: (taskId: string) => void; // -> heute // @req REQ-GJ-79
  onShift: (taskId: string) => void; // -> morgen // @req REQ-GJ-79
  onPark: (taskId: string) => void; // -> Vorrat // @req REQ-GJ-79
  gate: SenseGate;
}

export function CarryoverSection({ tasks, onTake, onShift, onPark, gate }: CarryoverSectionProps) {
  if (tasks.length === 0) return null; // still bei Leerstand // @req REQ-GJ-79
  const instant = gate.transitionMs === 0;
  const chip = cn(
    'flex h-6 shrink-0 items-center rounded-md border border-[rgba(148,163,184,0.12)] px-2 text-[11px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
    instant ? 'transition-none' : 'transition-colors duration-200',
  );
  return (
    <section
      data-testid="carryover-section"
      aria-label="Vom Vortag mitnehmen?"
      className="mb-2 border-b border-[rgba(148,163,184,0.12)] pb-2"
    >
      <h4 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">
        Vom Vortag mitnehmen?
      </h4>
      <ul className="flex flex-col gap-1.5">
        {tasks.map((task) => (
          <li key={task.id} className="flex items-center gap-2">
            <CalendarClock size={12} className="shrink-0 text-[#94A3B8]" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-xs text-[#F1F5F9]">{task.title}</span>
            <button
              type="button"
              data-testid={`carry-take-${task.id}`}
              aria-label={`${task.title}: heute übernehmen`}
              onClick={() => onTake(task.id)}
              className={chip}
            >
              Heute
            </button>
            <button
              type="button"
              data-testid={`carry-shift-${task.id}`}
              aria-label={`${task.title}: auf morgen schieben`}
              onClick={() => onShift(task.id)}
              className={chip}
            >
              Morgen
            </button>
            <button
              type="button"
              data-testid={`carry-park-${task.id}`}
              aria-label={`${task.title}: zurück in den Vorrat`}
              onClick={() => onPark(task.id)}
              className={chip}
            >
              Vorrat
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
