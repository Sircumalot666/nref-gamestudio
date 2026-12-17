// PlannerDrawer — der Aufgaben-Planer: DrawerShell mit drei Tab-Segmenten
// (Heute im Fokus / Vorrat / Erledigt), Neue-Aufgabe-/Bearbeiten-Dialog und
// Karten/Zeilen direkt aus der Snapshot-Schicht (gleicher Store wie die
// Top-Bar — Buchungen spiegeln sofort). Tab-Zustand ist lokal und damit
// sitzungs-persistent; das erste Oeffnen der Sitzung startet ohne Vorrat im
// Heute-Fokus. Neue Aufgaben legt das Formular bewusst im Heute-Fokus an
// (Spec REQ-GJ-60: der Vorrat fuellt sich ueber die Routine-Rueckkehr; der
// Rueckweg Vorrat -> Heute laeuft ueber promoteBacklog, umgekehrt ist nicht
// gefordert). Esc schliesst bei offenem Dialog zuerst den Dialog, dann den
// Drawer (Kaskade in handleClose). // @req REQ-GJ-60, REQ-GJ-61, REQ-GJ-62

import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { cn } from '../cn.ts';
import { DrawerShell } from '../shell/DrawerShell.tsx';
import {
  selectTasksByView,
  useVentureSnapshot,
  type TaskView,
} from '../../state/useVentureSnapshot.ts';
import {
  previewTaskRewards,
  previewWeightRewards,
  type TaskBooking,
  type TaskEditPatch,
} from '../../engine/venture/tasks.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskItem } from '../../engine/ventureTypes.ts';
import { TaskCard } from './TaskCard.tsx';
import { ErledigtLog } from './ErledigtLog.tsx';
import { TaskFormDialog, type TaskFormDraft } from './TaskFormDialog.tsx';
import { FloatDelta, type FloatDeltaEvent } from './FloatDelta.tsx';
import { rewardText } from './rewardText.ts';

const TABS: ReadonlyArray<{ id: TaskView; label: string }> = [
  { id: 'focus', label: 'Heute im Fokus' },
  { id: 'backlog', label: 'Vorrat' },
  { id: 'done', label: 'Erledigt' },
];

const EMPTY_LINES: Record<TaskView, string> = {
  focus: 'Noch keine Aufgaben — lege deine erste an.',
  backlog: 'Dein Vorrat ist leer.',
  done: 'Noch nichts erledigt.',
};

type FormState = { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; task: TaskItem };

/** Abschluss-Float im Viewport-Anker der gerade erledigten Karte. */
interface DoneFloat extends FloatDeltaEvent {
  x: number;
  y: number;
}

function labelsEqual(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

export interface PlannerDrawerProps {
  open: boolean;
  onClose: () => void;
  gate: SenseGate;
  /** Audio-Cue + Funkenpuls (vivid) nach echter Buchung (verdrahtet in JamRoot). */
  onCelebrate: (kind: 'sub' | 'complete') => void;
}

export function PlannerDrawer({ open, onClose, gate, onCelebrate }: PlannerDrawerProps) {
  const { state, actions } = useVentureSnapshot();
  // Erstes Oeffnen der Sitzung ohne Voreinstellung im Heute-Fokus; der
  // gewaehlte Tab ueberlebt Schliessen/Neu-Oeffnen (lokaler Zustand).
  const [tab, setTab] = useState<TaskView>('focus');
  const [dialog, setDialog] = useState<FormState>({ mode: 'closed' });
  const [doneFloat, setDoneFloat] = useState<DoneFloat | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const floatSeq = useRef(0);
  const instant = gate.transitionMs === 0;

  const focusTasks = selectTasksByView(state, 'focus');
  const backlogTasks = selectTasksByView(state, 'backlog');
  const doneTasks = selectTasksByView(state, 'done');
  const previewForTask = (task: TaskItem) => previewTaskRewards(state, task);

  // Abschluss-Float: die erledigte Karte verlaesst die Liste; die Summe
  // steigt darum im Drawer-Overlay an der zuletzt gemessenen Karten-Position
  // auf (calm: stille Wert-Zeile an derselben Stelle, ohne Bewegung).
  const handleCompleteFloat = (booking: TaskBooking, anchor: { x: number; y: number }) => {
    floatSeq.current += 1;
    setDoneFloat({
      id: floatSeq.current,
      x: anchor.x,
      y: anchor.y,
      text:
        gate.floatStyle === 'static'
          ? rewardText(booking.parts, booking.cells, booking.xp)
          : `+${booking.parts}`,
    });
  };

  // Esc-Kaskade (Dialog-in-Drawer): bei offenem Dialog schliesst Esc NUR den
  // Dialog; erst der zweite Esc schliesst den Drawer.
  const handleClose = () => {
    if (dialog.mode !== 'closed') {
      setDialog({ mode: 'closed' });
      return;
    }
    onClose();
  };

  const handleFormSave = (draft: TaskFormDraft) => {
    if (dialog.mode === 'create') {
      // status bleibt unbesetzt: createTask legt neue Aufgaben im Heute-Fokus an.
      actions.createTask({
        title: draft.title,
        category: draft.category,
        weight: draft.weight,
        checklist: draft.checklist,
        routine: draft.routine,
      });
    } else if (dialog.mode === 'edit') {
      const task = dialog.task;
      const patch: TaskEditPatch = {
        title: draft.title,
        category: draft.category,
        weight: draft.weight,
        routine: draft.routine,
      };
      // Checkliste nur bei echter Aenderung ersetzen — unveraenderte Listen
      // behalten ihre Haken und Ids (Ersatz setzt Haken bewusst zurueck).
      if (!labelsEqual(draft.checklist, task.checklist.map((c) => c.label.trim()))) {
        patch.checklistLabels = draft.checklist;
      }
      actions.editTask(task.id, patch);
    }
    setDialog({ mode: 'closed' });
  };

  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const dir = event.key === 'ArrowRight' ? 1 : -1;
    const idx = TABS.findIndex((t) => t.id === tab);
    const next = (idx + dir + TABS.length) % TABS.length;
    setTab(TABS[next].id);
    tabRefs.current[next]?.focus();
  };

  const emptyBox =
    'rounded-md border border-dashed border-[rgba(148,163,184,0.2)] px-3 py-6 text-center text-sm text-[#94A3B8]';

  return (
    <>
      <DrawerShell open={open} onClose={handleClose} title="Aufgaben" instant={instant}>
        <motion.button
          type="button"
          data-testid="planner-new-task"
          onClick={() => setDialog({ mode: 'create' })}
          whileTap={instant ? undefined : { scale: 0.97 }}
          transition={{ duration: 0.15 }}
          className={cn(
            'mb-3 flex h-9 w-full items-center justify-center gap-2 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-sm font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          <Plus size={14} aria-hidden="true" />
          Neue Aufgabe
        </motion.button>

      <div
        role="tablist"
        aria-label="Aufgaben-Ansichten"
        onKeyDown={onTabKeyDown}
        className="mb-3 flex items-center gap-0.5 rounded-md border border-[rgba(148,163,184,0.12)] p-0.5"
      >
        {TABS.map((entry, index) => {
          const active = tab === entry.id;
          return (
            <button
              key={entry.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              data-testid={`planner-tab-${entry.id}`}
              id={`planner-tab-${entry.id}`}
              aria-selected={active}
              aria-controls={`planner-panel-${entry.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setTab(entry.id)}
              className={cn(
                'flex-1 whitespace-nowrap rounded px-2 py-1.5 text-xs',
                instant ? 'transition-none' : 'transition-colors duration-200',
                active
                  ? 'bg-[rgba(56,189,248,0.12)] text-[#F1F5F9] shadow-[inset_0_-2px_0_0_#38BDF8]'
                  : 'text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              )}
            >
              {entry.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`planner-panel-${tab}`}
        aria-labelledby={`planner-tab-${tab}`}
        data-testid={`planner-panel-${tab}`}
        className="flex flex-col gap-2"
      >
        {tab === 'focus' &&
          (focusTasks.length === 0 ? (
            <p data-testid="planner-empty-focus" className={emptyBox}>
              {EMPTY_LINES.focus}
            </p>
          ) : (
            focusTasks.map((task, index) => (
              <TaskCard
                key={task.id}
                task={task}
                view="focus"
                preview={previewForTask(task)}
                gate={gate}
                actions={actions}
                onBooked={onCelebrate}
                onCompleteFloat={handleCompleteFloat}
                onEdit={(t) => setDialog({ mode: 'edit', task: t })}
                isFirst={index === 0}
                isLast={index === focusTasks.length - 1}
              />
            ))
          ))}
        {tab === 'backlog' &&
          (backlogTasks.length === 0 ? (
            <p data-testid="planner-empty-backlog" className={emptyBox}>
              {EMPTY_LINES.backlog}
            </p>
          ) : (
            backlogTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                view="backlog"
                preview={previewForTask(task)}
                gate={gate}
                actions={actions}
                onBooked={onCelebrate}
                onCompleteFloat={handleCompleteFloat}
                onEdit={(t) => setDialog({ mode: 'edit', task: t })}
              />
            ))
          ))}
        {tab === 'done' && <ErledigtLog tasks={doneTasks} previewFor={previewForTask} gate={gate} />}
      </div>

        <TaskFormDialog
          open={dialog.mode !== 'closed'}
          task={dialog.mode === 'edit' ? dialog.task : null}
          gate={gate}
          previewFor={(weight) => previewWeightRewards(state, weight)}
          onSave={handleFormSave}
          onClose={() => setDialog({ mode: 'closed' })}
        />
      </DrawerShell>

      {/* Abschluss-Float: Viewport-verankert, ausserhalb der Drawer-Flaeche,
          damit er das Verschwinden der Karte ueberlebt. */}
      {doneFloat !== null && (
        <span
          aria-hidden="true"
          className="pointer-events-none fixed z-50"
          style={{ left: doneFloat.x, top: doneFloat.y }}
        >
          <FloatDelta event={doneFloat} gate={gate} testid="planner-float-complete" className="left-0 top-0" />
        </span>
      )}
    </>
  );
}
