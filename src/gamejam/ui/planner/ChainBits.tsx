// ChainBits — Darstellung der Zerlege-Ketten im Heute-Fokus (Phase 4B,
// W5/W6-Darstellung): der BROCKEN-ANKER bleibt als Ketten-Kopf mit seinem
// Fertig-Kriterium sichtbar (kein direkter Abhak-Pfad mehr — die Kette
// traegt den Lohn), darunter die maximal sichtbaren offenen Schritte;
// ruhende Schritte erscheinen bewusst NIRGENDWO im Heute-Tab und zaehlen
// nicht zur Tages-Last. Fortschritt ganzzahlig, ohne Drucksprache.
// // @req REQ-GJ-91, REQ-GJ-92

import { Check, Pencil, Scissors } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskItem } from '../../engine/ventureTypes.ts';

export interface ChainGroupLite {
  chainId: string;
  total: number;
  done: number;
  restingCount: number;
}

export interface ChainAnchorCardProps {
  anchor: TaskItem | null;
  fallbackTitle: string | null;
  group: ChainGroupLite;
  steps: ReadonlyArray<TaskItem>; // exakt die sichtbaren offenen Schritte
  gate: SenseGate;
  onCompleteStep: (stepId: string, position: number) => void;
  onEdit: (task: TaskItem) => void;
}

export function ChainAnchorCard({ anchor, fallbackTitle, group, steps, gate, onCompleteStep, onEdit }: ChainAnchorCardProps) {
  const instant = gate.transitionMs === 0;
  const title = anchor?.title ?? fallbackTitle ?? 'Zerlegter Brocken';
  const criterion = anchor?.chainAnchor?.doneCriterion ?? '';

  return (
    <article
      data-testid="chain-anchor-card"
      data-title={title}
      className="rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/80 py-2.5 pl-3 pr-2 backdrop-blur-sm"
    >
      <div className="flex items-start gap-2">
        <Scissors size={13} className="mt-0.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h4 data-testid="planner-card-title" className="truncate text-sm font-medium text-[#F1F5F9]">
            {title}
          </h4>
          {criterion !== '' && (
            <p className="mt-0.5 truncate text-[11px] italic text-[#94A3B8]" title={`Fertig, wenn: ${criterion}`}>
              Fertig, wenn: {criterion}
            </p>
          )}
          <p className="mt-1 text-[11px] tabular-nums text-[#94A3B8]">
            {group.done} von {group.total}
            {group.restingCount > 0 && <span className="ml-1.5 text-[#A78BFA]">· {group.restingCount} ruhen</span>}
          </p>
        </div>
        {anchor !== null && (
          <button
            type="button"
            data-testid="planner-edit"
            aria-label="Bearbeiten"
            title="Bearbeiten"
            onClick={() => onEdit(anchor)}
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              instant ? 'transition-none' : 'transition-colors duration-200',
            )}
          >
            <Pencil size={13} aria-hidden="true" />
          </button>
        )}
      </div>

      {steps.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 border-l border-dotted border-[rgba(148,163,184,0.25)] pl-3">
          {steps.map((step) => (
            <li key={step.id} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38BDF8]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-xs text-[#F1F5F9]">{step.title}</span>
              <button
                type="button"
                data-testid={`chain-step-${step.chainLink?.position ?? 0}`}
                aria-label={`Schritt erledigt: ${step.title}`}
                title="Schritt erledigt"
                onClick={() => onCompleteStep(step.id, step.chainLink?.position ?? 0)}
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.1)] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.2)]',
                  instant ? 'transition-none' : 'transition-colors duration-200',
                )}
              >
                <Check size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
