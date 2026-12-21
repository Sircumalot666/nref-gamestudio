// TaskCard — eine offene Aufgabe im Planer: Titel, Kategorie als dezentes
// Icon+Label (Arbeit=Briefcase, Studium=GraduationCap, Alltag=Home,
// Projekt=FolderKanban), Gewicht als lesbares Wort und die EXAKTE
// Vorschau-Zeile aus previewTaskRewards (niemals Basiswerte, wenn Faktoren
// wirken). Checklisten-Fortschritt als duenne Linie + "x von y" in Worten,
// Routine-Kennzeichnung dezent (Repeat + "Routine"). Aktionen je Ansicht:
// Heute: ChevronUp/Down (erste/letzte Karte deaktiviert) + Erledigen;
// Vorrat: "Nach Heute" in einem Klick; Bearbeiten und Loeschen (mit
// Zwei-Klick-Bestaetigung) nur auf offenen Karten. Phase 5A: Heute-Zeilen
// ab der doppelten Mindestteillaenge tragen den IMMER sichtbaren `Teilen`-
// Knopf (Schere), der den Split-Dialog oeffnet; Aufgaben ganz ohne ge-
// speicherte Schaetzung zeigen dezent den Fallback als Legacy-Badge.
// Phase 5B: HEUTE-geplante Zeilen tragen zusaetzlich den `Starten`-Knopf
// (Akzentton, Play-Icon) — Klick startet den Mission-Run; bei Annahme
// stoest die Karte den Minimierungs-Kanal an (Drawer schliesst, die
// Missions-Leiste uebernimmt). // @req REQ-GJ-60, REQ-GJ-61, REQ-GJ-62,
// REQ-GJ-94, REQ-GJ-98, REQ-GJ-107

import { useRef, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  FolderKanban,
  Focus,
  GraduationCap,
  Home,
  Pencil,
  Play,
  Repeat,
  Scissors,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskBooking, TaskRewardPreview } from '../../engine/venture/tasks.ts';
import { dayIsoOf } from '../../engine/venture/tasks.ts';
import type { Layer, TaskCategory, TaskItem } from '../../engine/ventureTypes.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import { timeblocks } from '../../config/jamParameters.ts';
import { effectiveEstimateMin } from '../../engine/venture/schedule.ts';
import { ChecklistRow } from './ChecklistRow.tsx';
import { rewardText } from './rewardText.ts';
import { MISSION_RUN_ACCEPTED_EVENT } from '../stage/MissionBar.tsx'; // @req REQ-GJ-107 — Minimierungs-Kanal

const CATEGORY_ICONS: Record<TaskCategory, LucideIcon> = {
  Arbeit: Briefcase,
  Studium: GraduationCap,
  Alltag: Home,
  Projekt: FolderKanban,
};

const WEIGHT_LABELS = {
  small: 'Kleiner Schritt',
  standard: 'Standard',
  big: 'Großer Brocken',
} as const;

const LAYER_LABELS = {
  start: 'Start',
  kern: 'Kern',
  ausklang: 'Ausklang',
} as const;

const TONES = {
  neutral: 'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
  accent: 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.15)] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.22)]',
  violet: 'border-[rgba(167,139,250,0.45)] bg-[rgba(167,139,250,0.14)] text-[#A78BFA] hover:bg-[rgba(167,139,250,0.2)]',
} as const;

function CardIconButton(props: {
  testid: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tone?: keyof typeof TONES;
  instant: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      data-testid={props.testid}
      aria-label={props.label}
      title={props.label}
      aria-disabled={props.disabled}
      disabled={props.disabled}
      onClick={props.onClick}
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border',
        props.instant ? 'transition-none' : 'transition-colors duration-200',
        props.disabled ? 'cursor-not-allowed opacity-40' : TONES[props.tone ?? 'neutral'],
      )}
    >
      {props.children}
    </button>
  );
}

export interface TaskCardProps {
  task: TaskItem;
  view: 'focus' | 'backlog';
  preview: TaskRewardPreview;
  gate: SenseGate;
  actions: VentureStoreActions;
  /** Audio-Cue + Funkenpuls (vivid) nach echter Buchung. */
  onBooked: (kind: 'sub' | 'complete') => void;
  /**
   * Abschluss-Float: die Karte verlaesst beim Erledigen die Liste — der
   * "+N"-Aufstieg lebt darum im Drawer-Overlay an der zuletzt gemessenen
   * Karten-Position weiter (Viewport-Koordinaten).
   */
  onCompleteFloat: (booking: TaskBooking, anchor: { x: number; y: number }) => void;
  onEdit: (task: TaskItem) => void;
  /** Optionaler Fuehrungs-Slot vor der Aktionsgruppe (z. B. 'Zerlegen' bei grossen Brocken). // @req REQ-GJ-91 */
  leadingSlot?: ReactNode;
  /**
   * `Teilen`-Angebot (Phase 5A): nur Heute-Zeilen ab der doppelten Mindest-
   * teillaenge erhalten den Scheren-Knopf; der Callback oeffnet den Split-
   * Dialog im Drawer. Ohne Prop bleibt die Karte exakt wie bisher.
   * // @req REQ-GJ-98
   */
  onSplit?: (task: TaskItem) => void; // @req REQ-GJ-98
  /** Rampenlicht-Umschalter (nur Ansicht focus): ein Klick dimmt die Geschwister. // @req REQ-GJ-82 */
  onToggleFocus?: (taskId: string) => void;
  /** Diese Karte steht gerade im Rampenlicht. // @req REQ-GJ-82 */
  spotlit?: boolean;
  /** Geschwister-Dimmung, solange eine andere Karte im Rampenlicht steht. // @req REQ-GJ-82 */
  dimmed?: boolean;
  /** Nur Ansicht focus: Randposition fuer Pfeil-Deaktivierung. */
  isFirst?: boolean;
  isLast?: boolean;
}

export function TaskCard(props: TaskCardProps) {
  const { task, view, preview, gate, actions, onBooked, onCompleteFloat, onEdit, leadingSlot = null, onSplit, onToggleFocus, spotlit = false, dimmed = false, isFirst = false, isLast = false } = props;
  const [armed, setArmed] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);
  const instant = gate.transitionMs === 0;
  const warm = gate.floatStyle !== 'static';

  const handleComplete = () => {
    const rect = cardRef.current?.getBoundingClientRect();
    const booking: TaskBooking = actions.completeTask(task.id);
    if (booking.parts <= 0 && booking.xp <= 0) return;
    onBooked('complete');
    if (rect !== undefined) {
      onCompleteFloat(booking, { x: rect.right - 40, y: rect.top + 4 });
    }
  };

  const doneCount = task.checklist.filter((c) => c.done).length;
  const totalCount = task.checklist.length;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const CategoryIcon = CATEGORY_ICONS[task.category];
  // Plan-Metadaten (Phase 4A, additiv): dezente Pills nur, wenn wirklich
  // etwas geplant ist — ältere v4-Staende ohne Felder bleiben unberührt.
  // // @req REQ-GJ-79
  const scheduledIso = task.scheduledDate ?? null; // @req REQ-GJ-79
  const layerTag: Layer | null = task.layer ?? null; // @req REQ-GJ-79
  const scheduledShort =
    scheduledIso !== null
      ? `${scheduledIso.slice(8, 10)}.${scheduledIso.slice(5, 7)}.` // @req REQ-GJ-79
      : null;
  const layerLabel = layerTag !== null ? LAYER_LABELS[layerTag] : null; // @req REQ-GJ-79
  // Phase 5A: effektive Schaetzung (Alt-Bestand erhaelt den weichen Fall-
  // back) und die Teilen-Bedingung (>= doppelte Mindestteillaenge).
  // // @req REQ-GJ-94, REQ-GJ-98
  const hasOwnEstimate = task.estimatedMinutes !== null && task.estimatedMinutes !== undefined; // @req REQ-GJ-94
  const estimateMin = Math.floor(effectiveEstimateMin(task)); // ganzzahlig // @req REQ-GJ-94
  const splitEligible =
    view === 'focus' && estimateMin >= Math.floor(timeblocks.splitMinPartMin) * 2; // >= 30 via Params // @req REQ-GJ-98
  // Phase 5B: der Starten-Knopf lebt NUR auf Zeilen, die FUER HEUTE geplant
  // sind (gleiche dayIsoOf-Domaene wie scheduledDate). // @req REQ-GJ-107
  const startsToday = task.scheduledDate === dayIsoOf(Date.now()); // @req REQ-GJ-107

  /**
   * Run-Start aus der Zeile (syn-by-design): bei Annahme (outcome ok) stoesst
   * die Karte den Minimierungs-Kanal an — JamRoot schliesst den Planer-Drawer
   * und die Missions-Leiste uebernimmt. // @req REQ-GJ-107
   */
  const startRun = (): void => {
    const outcome = actions.startMissionRun(task.id); // @req REQ-GJ-107 — Await-Aequivalent: synchroner Outcome
    if (outcome.accepted) {
      window.dispatchEvent(new CustomEvent(MISSION_RUN_ACCEPTED_EVENT)); // @req REQ-GJ-107 — Drawer minimiert
    }
  };

  return (
    <article
      ref={cardRef}
      data-testid="planner-card"
      data-title={task.title}
      className={cn(
        'relative rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/80 py-2.5 pl-3 pr-2 backdrop-blur-sm',
        'hover:[box-shadow:inset_2px_0_0_#38BDF8] focus-within:[box-shadow:inset_2px_0_0_#38BDF8]',
        instant ? 'transition-none' : 'transition-[box-shadow,opacity] duration-[250ms]',
        dimmed && 'pointer-events-none select-none opacity-40', // Geschwister-Dimmung // @req REQ-GJ-82
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h4 data-testid="planner-card-title" className="truncate text-sm font-medium text-[#F1F5F9]">
            {task.title}
          </h4>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-none text-[#94A3B8]">
            <span className="flex items-center gap-1">
              <CategoryIcon size={12} aria-hidden="true" />
              {task.category}
            </span>
            <span aria-hidden="true" className="text-[rgba(148,163,184,0.4)]">
              ·
            </span>
            <span>{WEIGHT_LABELS[task.weight]}</span>
            {task.routine && (
              <>
                <span aria-hidden="true" className="text-[rgba(148,163,184,0.4)]">
                  ·
                </span>
                <span className="flex items-center gap-1" title="Tages-Routine">
                  <Repeat size={12} aria-hidden="true" />
                  Routine
                </span>
              </>
            )}
          </div>
          {(scheduledShort !== null || layerLabel !== null || !hasOwnEstimate) && (
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {scheduledShort !== null && (
                <span
                  title="Geplant"
                  className="rounded border border-[rgba(148,163,184,0.12)] px-1.5 py-0.5 text-[10px] tabular-nums text-[#94A3B8]"
                >
                  {scheduledShort} {/* @req REQ-GJ-79 */}
                </span>
              )}
              {layerLabel !== null && (
                <span
                  title="Tagesebene"
                  className="rounded border border-[rgba(148,163,184,0.12)] px-1.5 py-0.5 text-[10px] text-[#94A3B8]"
                >
                  {layerLabel} {/* @req REQ-GJ-79 */}
                </span>
              )}
              {!hasOwnEstimate && (
                <span
                  data-testid="est-badge-legacy"
                  title="Weicher Standard, weil keine Schaetzung gespeichert ist"
                  className="rounded border border-[rgba(148,163,184,0.12)] px-1.5 py-0.5 text-[10px] tabular-nums text-[#94A3B8]"
                >
                  ~{estimateMin} Min. (Standard) {/* ganzzahlig // @req REQ-GJ-94 */}
                </span>
              )}
            </div>
          )}
          <p
            data-testid="planner-preview"
            className={cn('mt-1.5 text-xs tabular-nums', warm ? 'text-[#F59E0B]' : 'text-[#94A3B8]')}
          >
            {rewardText(preview.parts, preview.cells, preview.xp)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {armed ? (
            <>
              <span className="text-[11px] text-[#94A3B8]">Löschen?</span>
              <CardIconButton
                testid="planner-delete-confirm"
                label="Löschen bestätigen"
                tone="violet"
                instant={instant}
                onClick={() => actions.deleteTask(task.id)}
              >
                <Check size={13} aria-hidden="true" />
              </CardIconButton>
              <CardIconButton
                testid="planner-delete-abort"
                label="Behalten"
                instant={instant}
                onClick={() => setArmed(false)}
              >
                <X size={13} aria-hidden="true" />
              </CardIconButton>
            </>
          ) : (
            <>
              {startsToday && (
                <button
                  type="button"
                  data-testid={`run-start-${task.id}`}
                  aria-label="Mission starten"
                  title="Mission starten"
                  onClick={startRun}
                  className={cn(
                    'flex h-7 shrink-0 items-center gap-1 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.14)] px-2 text-[11px] font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.22)]',
                    'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                  )}
                >
                  <Play size={12} aria-hidden="true" />
                  Starten
                </button>
              )}
              {leadingSlot}
              {splitEligible && onSplit !== undefined && (
                <CardIconButton
                  testid={`split-open-${task.id}`}
                  label="Quest teilen"
                  instant={instant}
                  onClick={() => onSplit(task)} // @req REQ-GJ-98
                >
                  <Scissors size={13} aria-hidden="true" />
                </CardIconButton>
              )}
              {view === 'focus' && (
                <>
                  {onToggleFocus !== undefined && (
                    <CardIconButton
                      testid={`focus-toggle-${task.id}`}
                      label={spotlit ? 'Rampenlicht verlassen' : 'Ins Rampenlicht'}
                      tone={spotlit ? 'accent' : 'neutral'}
                      instant={instant}
                      onClick={() => onToggleFocus(task.id)} // @req REQ-GJ-82
                    >
                      <Focus size={13} aria-hidden="true" />
                    </CardIconButton>
                  )}
                  <CardIconButton
                    testid="planner-move-up"
                    label="Nach oben"
                    disabled={isFirst}
                    instant={instant}
                    onClick={() => actions.moveTaskUp(task.id)}
                  >
                    <ChevronUp size={14} aria-hidden="true" />
                  </CardIconButton>
                  <CardIconButton
                    testid="planner-move-down"
                    label="Nach unten"
                    disabled={isLast}
                    instant={instant}
                    onClick={() => actions.moveTaskDown(task.id)}
                  >
                    <ChevronDown size={14} aria-hidden="true" />
                  </CardIconButton>
                  <CardIconButton
                    testid="planner-complete"
                    label="Erledigt"
                    tone="accent"
                    instant={instant}
                    onClick={handleComplete}
                  >
                    <Check size={14} aria-hidden="true" />
                  </CardIconButton>
                </>
              )}
              {view === 'backlog' && (
                <button
                  type="button"
                  data-testid="planner-promote"
                  aria-label="Nach Heute"
                  title="Nach Heute"
                  onClick={() => actions.promoteBacklog(task.id)}
                  className={cn(
                    'flex h-7 shrink-0 items-center gap-1 rounded-md border border-[rgba(56,189,248,0.45)] px-2 text-[11px] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.12)]',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                  )}
                >
                  <ArrowUpRight size={13} aria-hidden="true" />
                  Nach Heute
                </button>
              )}
              <CardIconButton
                testid="planner-edit"
                label="Bearbeiten"
                instant={instant}
                onClick={() => onEdit(task)}
              >
                <Pencil size={13} aria-hidden="true" />
              </CardIconButton>
              <CardIconButton
                testid="planner-delete"
                label="Löschen"
                instant={instant}
                onClick={() => setArmed(true)}
              >
                <Trash2 size={13} aria-hidden="true" />
              </CardIconButton>
            </>
          )}
        </div>
      </div>
      {totalCount > 0 && (
        <div className="mt-2 border-t border-[rgba(148,163,184,0.1)] pt-2">
          <div className="flex items-center gap-2">
            <span className="h-0.5 flex-1 overflow-hidden rounded-full bg-[rgba(148,163,184,0.15)]">
              <span
                className={cn(
                  'block h-full rounded-full bg-[#38BDF8]',
                  instant ? 'transition-none' : 'transition-all duration-[250ms]',
                )}
                style={{ width: `${progressPct}%` }}
              />
            </span>
            <span data-testid="planner-progress" className="shrink-0 text-[11px] tabular-nums text-[#94A3B8]">
              {doneCount} von {totalCount}
            </span>
          </div>
          <ul className="mt-1.5">
            {task.checklist.map((item) => (
              <ChecklistRow
                key={item.id}
                taskId={task.id}
                item={item}
                gate={gate}
                interactive={view === 'focus'}
                onCheck={actions.checkSubItem}
                onBooked={() => onBooked('sub')}
              />
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
