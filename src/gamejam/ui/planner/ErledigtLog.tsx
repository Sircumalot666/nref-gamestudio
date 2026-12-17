// ErledigtLog — chronologisches Erledigt-Log des dritten Tabs: Titel,
// erledigt-Datum-Uhrzeit und die Belohnungszeile in Worten ("+75 Bauteile
// · +2 Energiezellen · +40 XP"), absteigend chronologisch — die Engine legt
// jeden Abschluss an den Anfang des Aufgaben-Arrays (neueste zuerst,
// beweisbar ueber die DOM-Reihenfolge). Die Werte laufen ueber dieselbe
// exakte Formel wie die Buchung (previewTaskRewards). // @req REQ-GJ-60, REQ-GJ-61

import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskRewardPreview } from '../../engine/venture/tasks.ts';
import type { TaskItem } from '../../engine/ventureTypes.ts';
import { rewardText } from './rewardText.ts';

export interface ErledigtLogProps {
  tasks: readonly TaskItem[];
  previewFor: (task: TaskItem) => TaskRewardPreview;
  gate: SenseGate;
}

function formatDoneAt(ms: number | null): string {
  if (ms === null) return '';
  return new Date(ms).toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ErledigtLog({ tasks, previewFor, gate }: ErledigtLogProps) {
  if (tasks.length === 0) {
    return (
      <p
        data-testid="planner-empty-done"
        className="rounded-md border border-dashed border-[rgba(148,163,184,0.2)] px-3 py-6 text-center text-sm text-[#94A3B8]"
      >
        Noch nichts erledigt.
      </p>
    );
  }
  const warm = gate.floatStyle !== 'static';
  return (
    <ol data-testid="planner-done-list" className="flex flex-col gap-2">
      {tasks.map((task) => {
        const preview = previewFor(task);
        return (
          <li
            key={task.id}
            data-testid="planner-done-entry"
            data-title={task.title}
            className="rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/80 px-3 py-2.5 backdrop-blur-sm"
          >
            <h4 className="truncate text-sm font-medium text-[#F1F5F9]">{task.title}</h4>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
              <time
                data-testid="planner-done-when"
                dateTime={task.doneAtMs === null ? undefined : new Date(task.doneAtMs).toISOString()}
                className="text-[11px] tabular-nums text-[#94A3B8]"
              >
                {formatDoneAt(task.doneAtMs)}
              </time>
              <span
                data-testid="planner-done-reward"
                className={cn('text-[11px] tabular-nums', warm ? 'text-[#F59E0B]' : 'text-[#94A3B8]')}
              >
                {rewardText(preview.parts, preview.cells, preview.xp)}
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
