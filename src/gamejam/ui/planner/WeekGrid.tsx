// WeekGrid — der Wochen-Tab des Planers (Staffel B): sieben Kalendertage
// (heute + 6 Folgetage) als ruhige Zeilen untereinander — schmalen Drawern
// (bis 390 px) entsprechend gestapelt statt gequetscht. Je Tag: Last-Balken
// mit ganzzahligem Label, Tages-Modus-Umschalter (Normal/Leicht/Ruhe/Eigen-
// wert via setDayConfig), die beiden Fix-Blocker-Toggles (langer Termin,
// voller Tag — violette Merkzeichen, keine Alarmfarbe) und die dezente
// Bernstein-Marke des Leitstern-Zieldatums (nur wenn gesetzt; calm grau).
// Umplanen auf zwei Wegen: HTML5-Drag-and-Drop (Vorrats-Karten und Chips
// zwischen Tageszellen) sowie barrierefrei per Klick — jedes Chip oeffnet
// ein kleines Tagewahl-Menue mit je einem Knopf je Tag. Grosse Brocken ohne
// Kette behalten ihren Zerlege-Einstieg. Vorrats-Karten foerdern beim
// Loslassen auf einen Tag (erst Vorrat -> Heute, dann Vormerkung). Alles
// ganzzahlig, straffrei, ohne Prosatexte. //
// @req REQ-GJ-79, REQ-GJ-80,
// REQ-GJ-81, REQ-GJ-61, REQ-GJ-84, REQ-GJ-87, REQ-GJ-91, REQ-GJ-95
//
// Phase 5A (UI-5) — Zeitstrahl-Anwesenheit im Woche-Tab (oekonomische
// Wiederverwendung, KEIN 7fach-Vollausbau): JEDE Tageszeile erhaelt im
// Kopf einen kompakten MINISTRIP (06:00-22:00-Achse, ca. 28 px), auf dem
// zeitgeordnete Bloecke als kleine Segmente an ihrer relativen Position
// sitzen (Breite anteilig zur Dauer). Klick auf den Streifen waehlt den
// Tag; unter dem Raster haengt die GETEILTE TimelineRail (exakt dieselbe
// Komponente wie im Heute-Tab) an diesem ausgewaehlten Tag — mit Step-
// pern, Selects und `Rest nachschieben`, das auf den GEWAEHLTAG wirkt.
// Default-Auswahl: heute. Der Teilen-Hook wird an die Rail durchgereicht
// (Paritaet zum Heute-Tab). Calm bleibt voellig statisch. // @req REQ-GJ-95

import { useEffect, useRef, useState, type DragEvent as ReactDragEvent, type ReactNode } from 'react';
import {
  CalendarClock,
  CalendarDays,
  ChevronDown,
  GripVertical,
  Inbox,
  Lightbulb,
} from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { selectActiveGoal, selectDayLoad, type VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import { dayLoad as dlParams } from '../../config/jamParameters.ts';
import { taskLoadPoints } from '../../engine/venture/cadence.ts';
import { dayIsoOf, previewWeightRewards, type TaskBooking } from '../../engine/venture/tasks.ts';
import type { DayMode, TaskItem, VentureState } from '../../engine/ventureTypes.ts';
import { TaskCard } from './TaskCard.tsx';
import { TimelineRail } from './TimelineRail.tsx'; // @req REQ-GJ-95 — geteilte Rail-Instanz
import { WeekMiniStrip } from './WeekMiniStrip.tsx'; // @req REQ-GJ-95 — Kompakt-Streifen je Tag
import { addDaysIso } from './plannerDates.ts';

const DAY_COUNT = 7; // heute + 6 Folgetage // @req REQ-GJ-79

const MODE_OPTIONS: ReadonlyArray<{ value: DayMode; label: string }> = [
  { value: 'normal', label: 'Normal' }, // @req REQ-GJ-79
  { value: 'leicht', label: 'Leicht' }, // @req REQ-GJ-79
  { value: 'ruhe', label: 'Ruhe' }, // @req REQ-GJ-79
];

/** Wochentag-Kurzlabel eines ISO-Tags (UTC-anchored, deutsch). */
function weekdayShort(iso: string): string {
  return new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

/** Kurzes Datum tt.mm. eines ISO-Tags. */
function shortDate(iso: string): string {
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
}

/** Ist die Aufgabe ein zerlegbarer Brocken (gross, kettenlos)? // @req REQ-GJ-91 */
function isBreakdownCandidate(task: TaskItem): boolean {
  return (
    task.weight === 'big' &&
    (task.chainAnchor == null || task.chainAnchor === undefined) &&
    (task.chainLink == null || task.chainLink === undefined)
  );
}

/** Offene, NICHT ruhende Aufgaben eines Tags (Deckungsgleich mit der Last). // @req REQ-GJ-80, REQ-GJ-92 */
function scheduledOnDay(state: Pick<VentureState, 'tasks'>, iso: string): TaskItem[] {
  return state.tasks.filter((t) => {
    if (t.status === 'done') return false; // @req REQ-GJ-80
    if (t.scheduledDate !== iso) return false; // @req REQ-GJ-80
    const link = t.chainLink; // @req REQ-GJ-92
    if (link !== null && link !== undefined && link.resting) return false; // @req REQ-GJ-92
    return true;
  });
}

export interface WeekGridProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  /** Zerlege-Werkbank fuer einen Brocken oeffnen (Drawer-Overlay). // @req REQ-GJ-91 */
  onBreakdownTask: (taskId: string) => void;
  /** Fuehrungs-Slot-Bauer der Drawer-Ebene (einheitlicher Zerlege-Knopf). // @req REQ-GJ-91 */
  breakdownSlotFor: (task: TaskItem) => ReactNode | null;
  onEditTask: (task: TaskItem) => void;
  onCompleteFloat: (booking: TaskBooking, anchor: { x: number; y: number }) => void;
  onCelebrate: (kind: 'sub' | 'complete') => void;
  /**
   * Optionaler Teilen-Hook (Phase 5A, UI-5 Paritaet): durchgereicht an die
   * geteilte Rail; ohne Prop verbirgt die Rail ihre Scheren-Knoepfe exakt
   * wie im Heute-Tab dokumentiert (Rueckwaerts-Kompatibilitaet).
   * // @req REQ-GJ-98
   */
  onSplitTask?: (task: TaskItem) => void; // @req REQ-GJ-98
}

/** Kompakter Last-Balken je Tag (analog Heute-Kopf, ganzzahlig). // @req REQ-GJ-80 */
function DayLoadBar(props: { iso: string; load: number; limit: number; instant: boolean }) {
  const { iso, load, limit, instant } = props;
  const flooredLoad = Math.floor(load); // @req REQ-GJ-80
  const flooredLimit = Math.floor(limit); // @req REQ-GJ-79
  const ratio = flooredLimit > 0 ? Math.min(1, Math.max(0, flooredLoad / flooredLimit)) : 0;
  const pct = Math.round(ratio * 100); // ganzzahlige Anzeige // @req REQ-GJ-80
  const over = flooredLoad > flooredLimit; // @req REQ-GJ-80
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <span
        className={cn(
          'shrink-0 text-[11px] font-medium tabular-nums',
          over ? 'text-[#A78BFA]' : 'text-[#F1F5F9]', // ueberladen: ruhiges Violett, nie Rot // @req REQ-GJ-80
        )}
      >
        {flooredLoad} / {flooredLimit}
      </span>
      <div
        data-testid={`day-load-bar-${iso}`}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={flooredLimit}
        aria-valuenow={flooredLoad}
        title="Tageslast"
        className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-[rgba(148,163,184,0.15)]"
      >
        <div
          className={cn('h-full rounded-full bg-[#38BDF8]', instant ? 'transition-none' : 'transition-all duration-[250ms]')}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/** Dragaufhaenger + Klick-Chip einer einzelnen Aufgabe. */
function TaskChip(props: {
  task: TaskItem;
  gate: SenseGate;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onDragStart: (event: ReactDragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onBreakdown: (() => void) | null;
}) {
  const { task, gate, menuOpen, onToggleMenu, onDragStart, onDragEnd, onBreakdown } = props;
  const instant = gate.transitionMs === 0;
  const points = taskLoadPoints(task.weight); // @req REQ-GJ-80
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      data-testid={`week-chip-${task.id}`}
      className={cn(
        'flex items-center gap-1 rounded-md border bg-[#121826]/80 pl-1 pr-1.5 backdrop-blur-sm',
        menuOpen ? 'border-[rgba(56,189,248,0.45)]' : 'border-[rgba(148,163,184,0.12)]',
        instant ? 'transition-none' : 'transition-colors duration-200',
      )}
    >
      <GripVertical size={11} aria-hidden="true" className="shrink-0 cursor-grab text-[rgba(148,163,184,0.55)]" />
      {onBreakdown !== null && (
        <button
          type="button"
          data-testid={`breakdown-open-${task.id}`}
          aria-label="In kleine Schritte zerlegen"
          title="In kleine Schritte zerlegen"
          onClick={onBreakdown}
          className={cn(
            'flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          <Lightbulb size={11} aria-hidden="true" />
        </button>
      )}
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={onToggleMenu}
        className={cn(
          'flex min-w-0 flex-1 items-center gap-1.5 py-1 text-left',
          instant ? 'transition-none' : 'transition-colors duration-200',
        )}
      >
        <span className="min-w-0 flex-1 truncate text-xs text-[#F1F5F9]">{task.title}</span>
        <span
          title="Lastpunkte"
          className="shrink-0 rounded border border-[rgba(148,163,184,0.12)] px-1 text-[10px] tabular-nums text-[#94A3B8]"
        >
          {points}
        </span>
      </button>
    </div>
  );
}

/** Tagewahl-Menue: sieben Knöpfe, je Ziel-Tag einer. // @req REQ-GJ-79 */
function DayMoveMenu(props: {
  taskId: string;
  fromIso: string;
  days: ReadonlyArray<string>;
  gate: SenseGate;
  onPick: (targetIso: string) => void;
}) {
  const { taskId, fromIso, days, gate, onPick } = props;
  const instant = gate.transitionMs === 0;
  return (
    <div
      role="menu"
      aria-label="Auf einen anderen Tag legen"
      className="mt-1 flex flex-wrap gap-1 rounded-md border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/95 p-1.5 backdrop-blur-sm"
    >
      {days.map((targetIso) => (
        <button
          key={targetIso}
          type="button"
          role="menuitem"
          data-testid={`day-move-${targetIso}-${taskId}`}
          onClick={() => onPick(targetIso)}
          className={cn(
            'rounded border border-[rgba(148,163,184,0.12)] px-1.5 py-1 text-[10px] tabular-nums',
            targetIso === fromIso ? 'text-[rgba(148,163,184,0.5)]' : 'text-[#94A3B8] hover:bg-[rgba(56,189,248,0.12)] hover:text-[#38BDF8]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          {shortDate(targetIso)}
        </button>
      ))}
    </div>
  );
}

export function WeekGrid(props: WeekGridProps) {
  const { state, actions, gate, onBreakdownTask, breakdownSlotFor, onEditTask, onCompleteFloat, onCelebrate, onSplitTask } = props;
  const instant = gate.transitionMs === 0;
  const warm = gate.floatStyle !== 'static';

  const nowStamp = Date.now();
  const todayIso = dayIsoOf(nowStamp); // @req REQ-GJ-79
  const days: string[] = [];
  for (let i = 0; i < DAY_COUNT; i += 1) days.push(addDaysIso(todayIso, i));

  // Lokaler Auswahl-/Drag-Zustand (sitzungsbezogen, bewusst NICHT persistiert).
  const [menu, setMenu] = useState<{ taskId: string; fromIso: string } | null>(null);
  const [poolOpen, setPoolOpen] = useState(false);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dragOverIso, setDragOverIso] = useState<string | null>(null);
  const menuZoneRef = useRef<HTMLDivElement | null>(null);
  // Gebundener Tag der geteilten Rail (UI-5): Default heute, gewechselt nur
  // per Streifen-Klick; sitzungsbezogen, bewusst NICHT persistiert. Kreuzt
  // eine Sitzung Mitternacht, bindet die Rail still an den alten Tag, bis
  // der naechste Streifen-Klick neu richtet — kein Fehlerfall. // @req REQ-GJ-95
  const [railDay, setRailDay] = useState<string>(() => todayIso); // @req REQ-GJ-95

  // Klick ausserhalb schliesst das Menue ruhig (Esc bleibt Drawer-Sache).
  useEffect(() => {
    if (menu === null) return undefined;
    const onPointerDown = (event: PointerEvent): void => {
      const zone = menuZoneRef.current;
      if (zone !== null && event.target instanceof Node && zone.contains(event.target)) return;
      setMenu(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [menu]);

  const backlogTasks = state.tasks.filter((t) => t.status === 'backlog'); // @req REQ-GJ-61
  const looseFocusTasks = state.tasks.filter(
    (t) =>
      t.status === 'focus' &&
      (t.scheduledDate === null || t.scheduledDate === undefined) &&
      !(t.chainLink !== null && t.chainLink !== undefined && t.chainLink.resting),
  );

  const activeGoal = selectActiveGoal(state); // @req REQ-GJ-87
  const goalDueIso =
    activeGoal !== null && activeGoal.targetDateMs !== null ? dayIsoOf(activeGoal.targetDateMs) : null; // @req REQ-GJ-87

  const moveTo = (taskId: string, targetIso: string): void => {
    const task = state.tasks.find((t) => t.id === taskId);
    if (task === undefined || task.status === 'done') return;
    if (task.status === 'backlog') {
      actions.promoteBacklog(taskId); // @req REQ-GJ-61 — Vorrat zuerst foerdern
    }
    actions.assignToDay(taskId, targetIso); // @req REQ-GJ-79 — verlustfreie Vormerkung
    setMenu(null);
  };

  const handleDrop = (event: ReactDragEvent<HTMLDivElement>, targetIso: string): void => {
    event.preventDefault();
    const droppedId = event.dataTransfer.getData('text/plain') || dragTaskId;
    setDragTaskId(null);
    setDragOverIso(null);
    if (droppedId !== null && droppedId !== '') moveTo(droppedId, targetIso); // @req REQ-GJ-79
  };

  return (
    <div className="flex flex-col" ref={menuZoneRef}>
      {/* Vorrat / Lose Aufgaben — Quelle der Drag-and-Drop-Umplanung */}
      <section aria-label="Vorrat und lose Aufgaben" className="mb-2 border-b border-[rgba(148,163,184,0.12)] pb-2">
        <button
          type="button"
          data-testid="week-pool-toggle"
          aria-expanded={poolOpen}
          aria-controls="week-pool-body"
          onClick={() => setPoolOpen((v) => !v)}
          className={cn(
            'flex w-full items-center gap-1.5 rounded px-1 py-1 text-left hover:bg-[rgba(148,163,184,0.08)]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          <Inbox size={13} aria-hidden="true" className="shrink-0 text-[#94A3B8]" />
          <span className="text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">Vorrat</span>
          <span className="ml-auto text-[11px] tabular-nums text-[#94A3B8]">{backlogTasks.length + looseFocusTasks.length}</span>
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={cn('shrink-0 text-[#94A3B8]', instant ? '' : 'transition-transform duration-200', poolOpen && 'rotate-180')}
          />
        </button>
        {poolOpen && (
          <div id="week-pool-body" className="mt-2 flex flex-col gap-2">
            {backlogTasks.length === 0 && looseFocusTasks.length === 0 ? (
              <p className="rounded-md border border-dashed border-[rgba(148,163,184,0.2)] px-3 py-4 text-center text-xs text-[#94A3B8]">
                Nichts zum Verteilen.
              </p>
            ) : (
              <>
                {backlogTasks.map((task) => (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', task.id); // @req REQ-GJ-79
                      event.dataTransfer.effectAllowed = 'move';
                      setDragTaskId(task.id);
                    }}
                    onDragEnd={() => {
                      setDragTaskId(null);
                      setDragOverIso(null);
                    }}
                  >
                    <TaskCard
                      task={task}
                      view="backlog"
                      preview={previewWeightRewards(state, task.weight)}
                      gate={gate}
                      actions={actions}
                      onBooked={onCelebrate}
                      onCompleteFloat={onCompleteFloat}
                      onEdit={onEditTask}
                      leadingSlot={breakdownSlotFor(task)}
                    />
                  </div>
                ))}
                {looseFocusTasks.map((task) => (
                  <TaskChip
                    key={task.id}
                    task={task}
                    gate={gate}
                    menuOpen={menu !== null && menu.taskId === task.id}
                    onToggleMenu={() =>
                      setMenu((cur) => (cur !== null && cur.taskId === task.id ? null : { taskId: task.id, fromIso: todayIso }))
                    }
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', task.id); // @req REQ-GJ-79
                      event.dataTransfer.effectAllowed = 'move';
                      setDragTaskId(task.id);
                    }}
                    onDragEnd={() => {
                      setDragTaskId(null);
                      setDragOverIso(null);
                    }}
                    onBreakdown={isBreakdownCandidate(task) ? () => onBreakdownTask(task.id) : null}
                  />
                ))}
              </>
            )}
          </div>
        )}
      </section>

      {/* 7-Tage-Raster: heute + 6 Folgetage, gestapelt (390-px-sicher) */}
      <div data-testid="week-grid" aria-label="Woche" className="flex flex-col">
        {days.map((iso) => {
          const loadView = selectDayLoad(state, iso); // @req REQ-GJ-80
          const config = state.dayConfigs[iso];
          const modeValue =
            config?.mode === 'eigen'
              ? `eigen:${Math.min(dlParams.customClampMax, Math.max(dlParams.customClampMin, Math.floor(config.customLimit ?? dlParams.limits.normal)))}`
              : (config?.mode ?? 'normal');
          const terminOn = config?.termin === true; // @req REQ-GJ-81
          const vollerOn = config?.voller === true; // @req REQ-GJ-81
          const dayTasks = scheduledOnDay(state, iso);
          const isToday = iso === todayIso;
          const isDropTarget = dragOverIso === iso && dragTaskId !== null;
          return (
            <div
              key={iso}
              data-testid={`week-day-${iso}`}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = 'move';
                setDragOverIso(iso);
              }}
              onDragLeave={(event) => {
                if (
                  dragOverIso === iso &&
                  !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))
                ) {
                  setDragOverIso(null);
                }
              }}
              onDrop={(event) => handleDrop(event, iso)}
              className={cn(
                'border-b border-[rgba(148,163,184,0.1)] py-2 last:border-b-0',
                isToday && '[box-shadow:inset_2px_0_0_#38BDF8] pl-2',
                isDropTarget && 'rounded-md bg-[rgba(56,189,248,0.06)] [box-shadow:inset_0_0_0_1px_rgba(56,189,248,0.4)]',
                instant ? 'transition-none' : 'transition-colors duration-200',
              )}
            >
              <div className="flex items-center gap-2">
                <span className={cn('shrink-0 text-xs font-medium', isToday ? 'text-[#F1F5F9]' : 'text-[#94A3B8]')}>
                  {weekdayShort(iso)} {shortDate(iso)}
                </span>
                {goalDueIso === iso && (
                  <span
                    data-testid={`goal-due-mark-${iso}`}
                    title={activeGoal === null ? 'Zieldatum' : `${activeGoal.title} — Zieldatum`}
                    aria-label="Leitstern-Zieldatum"
                    className={cn('h-1.5 w-1.5 shrink-0 rounded-full', warm ? 'bg-[#F59E0B]' : 'bg-[#94A3B8]')} // @req REQ-GJ-87
                  />
                )}
                <DayLoadBar iso={iso} load={loadView.load} limit={loadView.limit} instant={instant} />
              </div>
              {/* Kompaktes Zeitband (UI-5): relative Lage der zeitgeordneten
                  Bloecke; Klick waehlt den Tag fuer die geteilte Rail.
                  // @req REQ-GJ-95 */}
              <WeekMiniStrip
                iso={iso}
                tasks={dayTasks}
                gate={gate}
                selected={railDay === iso}
                onSelect={() => setRailDay(iso)} // @req REQ-GJ-95
              />
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <select
                  data-testid={`day-mode-select-${iso}`}
                  aria-label={`Tagesmodus ${shortDate(iso)}`}
                  value={modeValue}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (next.startsWith('eigen:')) {
                      actions.setDayConfig(iso, { mode: 'eigen', customLimit: Number(next.slice(6)) }); // @req REQ-GJ-79
                    } else {
                      actions.setDayConfig(iso, { mode: next as DayMode }); // @req REQ-GJ-79
                    }
                  }}
                  className={cn(
                    'h-6 min-w-0 max-w-[8.5rem] flex-1 rounded-md border border-[rgba(148,163,184,0.12)] bg-[#0B0F17]/60 px-1.5 text-[11px] text-[#F1F5F9] outline-none focus:border-[#38BDF8]',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                  )}
                >
                  {MODE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value} className="bg-[#1A2234]">
                      {option.label}
                    </option>
                  ))}
                  {Array.from(
                    { length: dlParams.customClampMax - dlParams.customClampMin + 1 },
                    (_, i) => dlParams.customClampMin + i,
                  ).map((n) => (
                    <option key={`eigen-${n}`} value={`eigen:${n}`} className="bg-[#1A2234]">
                      Eigen {n}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid={`blocker-toggle-termin-${iso}`}
                  aria-pressed={terminOn}
                  title="Langer Termin (-2 Last)"
                  onClick={() => actions.setDayConfig(iso, { termin: !terminOn })} // @req REQ-GJ-81
                  className={cn(
                    'flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10px]',
                    terminOn
                      ? 'border-[rgba(167,139,250,0.45)] bg-[rgba(167,139,250,0.14)] text-[#A78BFA]'
                      : 'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)]',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                  )}
                >
                  <CalendarClock size={11} aria-hidden="true" />
                  Termin
                </button>
                <button
                  type="button"
                  data-testid={`blocker-toggle-voller-${iso}`}
                  aria-pressed={vollerOn}
                  title="Voller Tag (-4 Last)"
                  onClick={() => actions.setDayConfig(iso, { voller: !vollerOn })} // @req REQ-GJ-81
                  className={cn(
                    'flex h-6 shrink-0 items-center gap-1 rounded-md border px-1.5 text-[10px]',
                    vollerOn
                      ? 'border-[rgba(167,139,250,0.45)] bg-[rgba(167,139,250,0.14)] text-[#A78BFA]'
                      : 'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)]',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                  )}
                >
                  <CalendarDays size={11} aria-hidden="true" />
                  Voller Tag
                </button>
              </div>
              <div className="mt-1.5 flex flex-col gap-1">
                {dayTasks.length === 0 ? (
                  <div
                    aria-hidden="true"
                    className={cn(
                      'h-5 rounded-md border border-dashed',
                      isDropTarget ? 'border-[rgba(56,189,248,0.5)]' : 'border-[rgba(148,163,184,0.2)]',
                    )}
                  />
                ) : (
                  dayTasks.map((task) => (
                    <div key={task.id}>
                      <TaskChip
                        task={task}
                        gate={gate}
                        menuOpen={menu !== null && menu.taskId === task.id && menu.fromIso === iso}
                        onToggleMenu={() =>
                          setMenu((cur) =>
                            cur !== null && cur.taskId === task.id && cur.fromIso === iso ? null : { taskId: task.id, fromIso: iso },
                          )
                        }
                        onDragStart={(event) => {
                          event.dataTransfer.setData('text/plain', task.id); // @req REQ-GJ-79
                          event.dataTransfer.effectAllowed = 'move';
                          setDragTaskId(task.id);
                        }}
                        onDragEnd={() => {
                          setDragTaskId(null);
                          setDragOverIso(null);
                        }}
                        onBreakdown={isBreakdownCandidate(task) ? () => onBreakdownTask(task.id) : null}
                      />
                      {menu !== null && menu.taskId === task.id && menu.fromIso === iso && (
                        <DayMoveMenu
                          taskId={task.id}
                          fromIso={iso}
                          days={days}
                          gate={gate}
                          onPick={(targetIso) => moveTo(task.id, targetIso)}
                        />
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bindungs-Zeile (UI-5): knappe Tagesmarke + Haarlinie — zeigt VISUELL,
          woran die Rail unten haengt (Anti-Dashboard: Zustand statt Prosa).
          // @req REQ-GJ-95 */}
      <div className="mt-2 flex items-center gap-2">
        <span
          data-testid="wk-selected-day-label"
          className="shrink-0 text-[11px] font-medium tabular-nums text-[#F1F5F9]"
        >
          {weekdayShort(railDay)} {shortDate(railDay)}
        </span>
        <span aria-hidden="true" className="h-px min-w-0 flex-1 bg-[rgba(148,163,184,0.12)]" />
      </div>
      {/* GETEILTE Rail (UI-5): EINE Instanz unter dem Raster, gebunden an
          railDay — dieselben Stepper, Selects und `Rest nachschieben`, alle
          wirksam auf den GEWAEHLTEN Tag. Bewusste Testid-Wahl: nur der
          aeussere Rahmen wird `timeline-woche`; die INNEREN `tl-*`-Praefixe
          bleiben komponentidentisch mit dem Heute-Tab (nur ein Tab-Panel ist
          je Zeitpunkt gemountet, Selektoren unverwechselt — Dokumentation in
          TimelineRail.tsx). Kein 7fach-Stapel. // @req REQ-GJ-95 */}
      <div className="mt-2">
        <TimelineRail
          state={state}
          actions={actions}
          gate={gate}
          dayKey={railDay} // @req REQ-GJ-95 — wirkt auf den gewaehlten Tag
          highlightTaskId={null} // Rampenlicht ist eine Heute-Inszenierung
          onSplitRequest={onSplitTask} // @req REQ-GJ-98 — Paritaet zum Heute-Tab
          outerTestId="timeline-woche" // @req REQ-GJ-95 — aeusserer Rahmen unterschieden
        />
      </div>
    </div>
  );
}
