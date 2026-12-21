// WeekColumns — Cockpit-Wochenpanel (Phase 6, UI-4): DIESE Komponente
// rendert die Woche als ECHTE 7-Spalten-Ansicht Montag-Start nebeneinan-
// der (Desktop-Grid-7; unter cockpit.stackBelowPx ruhige Horizontalrolle
// mit ~150-px-Spalten, 390-px-sicher scrollbar). Je Spalte: Datum mit KW-
// Marke, kompakter ganzzahliger Last-Balken, der Tages-Modus als KLAPP-
// CHIP (Genau EIN Popover zugleich, ESC/Aussenklick schliesst; es liegt
// SCHWEBEND ueber der Spalte und deren Nachbarn — der offene Artikel
// traegt relativ+z-30, damit kein Folgetag-Artikel es ueberdecken kann) mit DEN
// SELBEN Steueraktionen wie der Woche-Tab des Planers (Modus, Eigen-Kapa-
// citaet, Fix-Blocker — nur kondensierte Praesentation, keine zweite Busi-
// ness-Logik), darunter die geplanten Quests mit Dauer. Umplanen auf zwei
// Wegen: HTML5-Dual-Channel-Drag (identisches Payload-Format wie WeekGrid/
// QuestBoard — Abschrift, keine Neu-Erfindung) und barrierefrei per Klick-
// Menue je Segment mit je einem Ziel-Knopf je Spaltentag. Beim Drop legt
// assignToDay die Quest auf den Zieltag; trifaellt dabei ein zeitgeordne-
// ter Block in eine belegte Zone, schiebt cascadeShiftDayBlocks die Kette
// DES ZIELTAGS weich nach hinten (straffrei, verlustfrei). Calm bleibt
// vollkommen statisch. // @req REQ-GJ-110b, REQ-GJ-79, REQ-GJ-80, REQ-GJ-81, REQ-GJ-97

import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from 'react';
import {
  CalendarClock,
  CalendarDays,
  ChevronDown,
  GripVertical,
  MoreVertical,
} from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import {
  selectActiveGoal,
  selectDayLoad,
  type VentureStoreActions,
} from '../../state/useVentureSnapshot.ts';
import { cockpit, dayLoad as dlParams, timeblocks } from '../../config/jamParameters.ts';
import { taskLoadPoints } from '../../engine/venture/cadence.ts';
import { effectiveEstimateMin } from '../../engine/venture/schedule.ts';
import type { DayMode, TaskItem, VentureState } from '../../engine/ventureTypes.ts';
import { resolveNowMs, todayKeyOf } from '../../engine/venture/tempo.ts';
import { buildWeekColumns, kwNumberOf, parseDraggedTaskId } from './weekColumnsModel.ts'; // @req REQ-GJ-110b

/** Spaltenbreite der Horizontalrolle unter dem Stapel-Bruch (CSS-Metrik). */
export const SCROLL_COLUMN_MIN_PX = 150; // @req REQ-GJ-110b — 390-px-sicheres Rollmass; gepaart mit der statischen Klasse `w-[150px]`

/** Stapel-Bruch analog CockpitView: unter stackBelowPx rollt die Reihe. */
const STACK_QUERY = `(max-width: ${Math.floor(cockpit.stackBelowPx) - 1}px)`; // @req REQ-GJ-108, REQ-GJ-110b

const MODE_OPTIONS: ReadonlyArray<{ value: DayMode; label: string }> = [
  { value: 'normal', label: 'Normal' }, // @req REQ-GJ-79
  { value: 'leicht', label: 'Leicht' }, // @req REQ-GJ-79
  { value: 'ruhe', label: 'Ruhe' }, // @req REQ-GJ-79
];

/** Wochentag-Kurzlabel eines ISO-Tags (UTC-anchored, deutsch). */
function weekdayShort(iso: string): string {
  return new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`),
  ); // @req REQ-GJ-110b
}

/** Kurzes Datum tt.mm. eines ISO-Tags. */
function shortDate(iso: string): string {
  return `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`; // @req REQ-GJ-110b
}

/** Ganzzahlige effektive Dauer in Minuten (sanfter Engine-Fallback, geflint). */
function durationMinOf(task: TaskItem): number {
  return Math.max(timeblocks.slotGranularityMin, Math.floor(effectiveEstimateMin(task))); // @req REQ-GJ-94, REQ-GJ-110b
}

/** Chronologie INNERHALB einer Spalte: Startminute, dann stabile Id. */
function byStartThenId(a: TaskItem, b: TaskItem): number {
  const startA = a.startMinute ?? Number.MAX_SAFE_INTEGER; // @req REQ-GJ-110b
  const startB = b.startMinute ?? Number.MAX_SAFE_INTEGER; // @req REQ-GJ-110b
  if (startA !== startB) return startA - startB; // @req REQ-GJ-110b
  return a.id.localeCompare(b.id); // @req REQ-GJ-110b
}

/** Offene, NICHT ruhende Aufgaben einer Spalte (Deckung mit der Last). */
function columnQuests(state: Pick<VentureState, 'tasks'>, iso: string): TaskItem[] {
  return state.tasks
    .filter((task) => {
      if (task.status === 'done') return false; // @req REQ-GJ-80
      if (task.scheduledDate !== iso) return false; // @req REQ-GJ-80
      const link = task.chainLink; // @req REQ-GJ-92
      if (link !== null && link !== undefined && link.resting) return false; // @req REQ-GJ-92
      return true;
    })
    .sort(byStartThenId); // @req REQ-GJ-110b — lesbare Tageschronologie
}

/** Weiche Kaskaden-Planung: erste zeitliche Kollision auf dem ZIELTAG. */
interface CascadePlan {
  fromMinute: number; // @req REQ-GJ-97
  deltaMinutes: number; // @req REQ-GJ-97
}

/**
 * Rein: sucht auf dem Zieltag den FRUEHESTEN belegten Block, den die ein-
 * ziehende Quest zeitlich ueberlagert, und bemisst den weichen Schiebe-
 * bedarf aufs Slot-Raster. Die Ausfuehrung bleibt GANZ in der Engine
 * (cascadeShiftDayBlocks schiebt alle Blocks ab fromMinute weich, Clamp
 * bewahrt Tagesgrenzen, nichts geht verloren, nichts straft) — hier ent-
 * steht bloss die harmlose Frage "wie weit?", keine zweite Buchhaltung.
 * Ohne Startminute oder ohne Kollision: null (referenzidentischer Pfad).
 * // @req REQ-GJ-97, REQ-GJ-110b
 */
function planCascade(tasks: readonly TaskItem[], mover: TaskItem, targetIso: string): CascadePlan | null {
  if (mover.startMinute === null || mover.startMinute === undefined) return null; // @req REQ-GJ-97 — ohne Zeitband keine Kollision
  const moverStart = mover.startMinute; // @req REQ-GJ-97
  const moverEnd = moverStart + durationMinOf(mover); // @req REQ-GJ-97
  const gran = timeblocks.slotGranularityMin; // @req REQ-GJ-95 — Raster aus DEM Parametersystem
  interface Occupant {
    start: number; // @req REQ-GJ-97
    end: number; // @req REQ-GJ-97
  }
  const occupants: Occupant[] = [];
  for (const task of tasks) {
    if (task.id === mover.id) continue; // @req REQ-GJ-97 — der Ziehende selbst zaehlt nicht
    if (task.status === 'done') continue; // @req REQ-GJ-97
    if (task.scheduledDate !== targetIso) continue; // @req REQ-GJ-97
    const start = task.startMinute; // @req REQ-GJ-97
    if (start === null || start === undefined) continue; // @req REQ-GJ-97 — ohne Zeitband keine Kollision
    const link = task.chainLink; // @req REQ-GJ-92
    if (link !== null && link !== undefined && link.resting) continue; // @req REQ-GJ-92
    occupants.push({ start, end: start + durationMinOf(task) }); // @req REQ-GJ-97
  }
  occupants.sort((a, b) => a.start - b.start); // @req REQ-GJ-97 — fruehester Block zuerst
  for (const occ of occupants) {
    const overlap = Math.min(moverEnd, occ.end) - occ.start; // @req REQ-GJ-97
    if (overlap > 0) {
      const delta = Math.max(gran, Math.ceil(overlap / gran) * gran); // @req REQ-GJ-97 — ganzzahlig aufs Raster gerundet
      return { fromMinute: occ.start, deltaMinutes: delta }; // @req REQ-GJ-97
    }
  }
  return null; // @req REQ-GJ-97 — freie Bahn: keine Kaskade
}

/** Match-Media-Haken des Stapel-Bruchs (Technik wie CockpitView). */
function useStackedLayout(): boolean {
  const [stacked, setStacked] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia(STACK_QUERY).matches; // @req REQ-GJ-108
  });
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia(STACK_QUERY);
    const handleChange = (event: MediaQueryListEvent): void => {
      setStacked(event.matches); // @req REQ-GJ-108
    };
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);
  return stacked; // @req REQ-GJ-110b
}

export interface WeekColumnsProps {
  state: VentureState; // @req REQ-GJ-110b
  actions: VentureStoreActions; // @req REQ-GJ-110b
  gate: SenseGate; // @req REQ-GJ-110b
}

/** Kompakter Last-Balken der Spalte (ganzzahlig, violett nur bei Mehrlast). */
function ColumnLoadBar(props: { iso: string; load: number; limit: number; instant: boolean }) {
  const { iso, load, limit, instant } = props;
  const flooredLoad = Math.floor(load); // @req REQ-GJ-80
  const flooredLimit = Math.floor(limit); // @req REQ-GJ-79
  const ratio = flooredLimit > 0 ? Math.min(1, Math.max(0, flooredLoad / flooredLimit)) : 0;
  const pct = Math.round(ratio * 100); // ganzzahlige Anzeige // @req REQ-GJ-80
  const over = flooredLoad > flooredLimit; // @req REQ-GJ-80
  return (
    <div
      data-testid={`wk-load-${iso}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={flooredLimit}
      aria-valuenow={flooredLoad}
      title="Tageslast"
      className="flex items-center gap-1.5"
    >
      <span
        className={cn(
          'shrink-0 text-[10px] font-medium tabular-nums',
          over ? 'text-[#A78BFA]' : 'text-[#94A3B8]', // ueberladen: ruhiges Violett, nie Rot // @req REQ-GJ-80
        )}
      >
        {flooredLoad}/{flooredLimit}
      </span>
      <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-[rgba(148,163,184,0.15)]">
        <div
          className={cn('h-full rounded-full bg-[#38BDF8]', instant ? 'transition-none' : 'transition-all duration-[250ms]')}
          style={{ width: `${pct}%` }} // @req REQ-GJ-80
        />
      </div>
    </div>
  );
}

export function WeekColumns(props: WeekColumnsProps) {
  const { state, actions, gate } = props;
  const instant = gate.transitionMs === 0; // @req REQ-GJ-110b — calm: statisch
  const warm = gate.floatStyle !== 'static'; // @req REQ-GJ-110b — Bernstein nur jenseits von calm

  const stacked = useStackedLayout(); // @req REQ-GJ-108
  const todayIso = todayKeyOf(resolveNowMs(state)); // @req REQ-GJ-106 — Uhr-Bridge gewinnt
  const columns = buildWeekColumns(todayIso); // @req REQ-GJ-110b — Montag-Start, 7 Tage

  const activeGoal = selectActiveGoal(state); // @req REQ-GJ-87
  const goalDueIso =
    activeGoal !== null && activeGoal.targetDateMs !== null ? todayKeyOf(activeGoal.targetDateMs) : null; // @req REQ-GJ-87

  // Lokaler Sitzungszustand (bewusst NICHT persistiert): genau EIN Popover,
  // genau EIN Segment-Menue, ein Drag-Kanalpaar.
  const [popIdx, setPopIdx] = useState<number | null>(null); // @req REQ-GJ-110b
  const [menuTaskId, setMenuTaskId] = useState<string | null>(null); // @req REQ-GJ-110b
  const [dragTaskId, setDragTaskId] = useState<string | null>(null); // @req REQ-GJ-110b
  const [dragOverIso, setDragOverIso] = useState<string | null>(null); // @req REQ-GJ-110b
  const rootRef = useRef<HTMLDivElement | null>(null);

  // ESC schliesst Popover und Menue ruhig; Klick ausserhalb ebenso.
  useEffect(() => {
    if (popIdx === null && menuTaskId === null) return undefined;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setPopIdx(null); // @req REQ-GJ-110b
        setMenuTaskId(null); // @req REQ-GJ-110b
      }
    };
    const onPointerDown = (event: PointerEvent): void => {
      const zone = rootRef.current;
      if (zone !== null && event.target instanceof Node && zone.contains(event.target)) return;
      setPopIdx(null); // @req REQ-GJ-110b
      setMenuTaskId(null); // @req REQ-GJ-110b
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [popIdx, menuTaskId]);

  /** Klick-Verschiebung (keyboard-tauglich): foerdern, vormerken, kaskadieren. */
  const moveTo = (taskId: string, targetIso: string): void => {
    const task = state.tasks.find((candidate) => candidate.id === taskId); // @req REQ-GJ-110b
    if (task === undefined || task.status === 'done') return; // @req REQ-GJ-110b
    const cascade = planCascade(state.tasks, task, targetIso); // @req REQ-GJ-97 — Plan VOR dem Verbuchen
    if (task.status === 'backlog') {
      actions.promoteBacklog(taskId); // @req REQ-GJ-61 — Vorrat zuerst foerdern
    }
    actions.assignToDay(taskId, targetIso); // @req REQ-GJ-79 — verlustfreie Vormerkung
    if (cascade !== null) {
      actions.cascadeShiftDayBlocks(targetIso, cascade.fromMinute, cascade.deltaMinutes); // @req REQ-GJ-97 — Zielketten-Nachschieben
    }
    setMenuTaskId(null); // @req REQ-GJ-110b
  };

  const handleDrop = (event: ReactDragEvent<HTMLElement>, targetIso: string): void => {
    event.preventDefault(); // @req REQ-GJ-110b
    const droppedId = parseDraggedTaskId(event.dataTransfer.getData('text/plain'), dragTaskId); // @req REQ-GJ-110b — Dual-Channel wie WeekGrid
    setDragTaskId(null);
    setDragOverIso(null);
    if (droppedId !== null) moveTo(droppedId, targetIso); // @req REQ-GJ-79
  };

  return (
    <div
      ref={rootRef}
      data-testid="week-columns"
      aria-label="Woche"
      className={cn(
        stacked ? 'flex gap-2 overflow-x-auto pb-1' : 'grid grid-cols-7 gap-2', // @req REQ-GJ-110b — Rolle unterm Bruch, Raster darüber
      )}
    >
      {columns.map((iso, index) => {
        const loadView = selectDayLoad(state, iso); // @req REQ-GJ-80
        const config = state.dayConfigs[iso];
        const terminOn = config?.termin === true; // @req REQ-GJ-81
        const vollerOn = config?.voller === true; // @req REQ-GJ-81
        const dayTasks = columnQuests(state, iso); // @req REQ-GJ-80
        const isToday = iso === todayIso; // @req REQ-GJ-110b
        const kw = kwNumberOf(iso); // @req REQ-GJ-110b
        const isDropTarget = dragOverIso === iso && dragTaskId !== null; // @req REQ-GJ-110b
        const popOpen = popIdx === index; // @req REQ-GJ-110b
        const modeShort =
          config?.mode === 'eigen'
            ? `Eigen ${Math.min(dlParams.customClampMax, Math.max(dlParams.customClampMin, Math.floor(config.customLimit ?? dlParams.limits.normal)))}`
            : (MODE_OPTIONS.find((option) => option.value === (config?.mode ?? 'normal'))?.label ?? 'Normal'); // @req REQ-GJ-110b
        return (
          <article
            key={iso}
            data-testid={`wkcol-${iso}`} // @req REQ-GJ-110b
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move'; // @req REQ-GJ-110b
              setDragOverIso(iso);
            }}
            onDragLeave={(event) => {
              if (
                dragOverIso === iso &&
                !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))
              ) {
                setDragOverIso(null); // @req REQ-GJ-110b
              }
            }}
            onDrop={(event) => handleDrop(event, iso)}
            className={cn(
              'flex min-w-0 flex-col rounded-md border bg-[#121826]/40 p-1.5',
              isDropTarget
                ? 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.06)]' // @req REQ-GJ-110b
                : 'border-[rgba(148,163,184,0.12)]',
              isToday && '[box-shadow:inset_0_0_0_1px_rgba(56,189,248,0.35)]', // @req REQ-GJ-110b
              stacked && 'w-[150px] shrink-0', // @req REQ-GJ-110b — Rollmass ~150 px (SCROLL_COLUMN_MIN_PX)
              instant ? 'transition-none' : 'transition-colors duration-200',
              // Stapel-Isolation: der OFFENE Spaltenartikel hebt sich als eigener
              // Kontext (position:relative + z-30) ueber die Nachbarspalten, damit
              // das absolute Popover dort natuerlich klickbar bleibt.
              popOpen && 'relative z-30', // @req REQ-GJ-110b
            )}
          >
            <header className="flex items-baseline gap-1">
              <span className={cn('truncate text-xs font-medium', isToday ? 'text-[#F1F5F9]' : 'text-[#94A3B8]')}>
                {weekdayShort(iso)} {shortDate(iso)} {/* @req REQ-GJ-110b */}
              </span>
              {kw !== null && (
                <span
                  data-testid={`wk-kw-${iso}`}
                  className="ml-auto shrink-0 rounded border border-[rgba(148,163,184,0.12)] px-1 text-[9px] tabular-nums text-[#94A3B8]"
                >
                  KW{kw} {/* @req REQ-GJ-110b — KW-Ziffer aus der Engine-Wahrheit */}
                </span>
              )}
              {goalDueIso === iso && (
                <span
                  data-testid={`goal-due-mark-${iso}`}
                  title={activeGoal === null ? 'Zieldatum' : `${activeGoal.title} — Zieldatum`}
                  aria-label="Leitstern-Zieldatum"
                  className={cn('h-1.5 w-1.5 shrink-0 rounded-full', warm ? 'bg-[#F59E0B]' : 'bg-[#94A3B8]')} // @req REQ-GJ-87
                />
              )}
            </header>
            <div className="mt-1">
              <ColumnLoadBar iso={iso} load={loadView.load} limit={loadView.limit} instant={instant} /> {/* @req REQ-GJ-80 */}
            </div>
            <button
              type="button"
              data-testid={`week-mode-chip-${index}`} // @req REQ-GJ-110b
              aria-haspopup="dialog"
              aria-expanded={popOpen}
              onClick={() => setPopIdx(popOpen ? null : index)}
              className={cn(
                'mt-1.5 flex h-6 w-full items-center justify-between rounded-md border px-1.5 text-[10px]',
                popOpen
                  ? 'border-[rgba(56,189,248,0.45)] text-[#38BDF8]'
                  : 'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                instant ? 'transition-none' : 'transition-colors duration-200',
              )}
            >
              <span className="truncate tabular-nums">{modeShort}</span>
              <ChevronDown
                size={11}
                aria-hidden="true"
                className={cn('shrink-0', instant ? '' : 'transition-transform duration-200', popOpen && 'rotate-180')}
              />
            </button>
            {popOpen && (
              <div
                data-testid={`week-popover-${index}`} // @req REQ-GJ-110b
                role="group"
                aria-label={`Tageseinstellung ${shortDate(iso)}`}
                className="absolute left-1/2 top-full z-30 mt-1 flex w-max min-w-[calc(100%+0.75rem)] -translate-x-1/2 flex-col gap-1 rounded-md border border-[rgba(148,163,184,0.12)] bg-[#1A2234] p-1.5 shadow-[0_10px_30px_rgba(2,6,23,0.5)]"
              >
                <div className="flex gap-1">
                  {MODE_OPTIONS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      data-testid={`week-mode-opt-${iso}-${option.value}`}
                      aria-pressed={(config?.mode ?? 'normal') === option.value}
                      onClick={() => actions.setDayConfig(iso, { mode: option.value })} // @req REQ-GJ-79 — dieselbe Aktion wie WeekGrid
                      className={cn(
                        'flex-1 rounded border px-1 py-1 text-[10px]',
                        (config?.mode ?? 'normal') === option.value
                          ? 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.14)] text-[#38BDF8]'
                          : 'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)]',
                        instant ? 'transition-none' : 'transition-colors duration-200',
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <select
                  data-testid={`week-eigen-select-${iso}`}
                  aria-label={`Eigenkapazitaet ${shortDate(iso)}`}
                  value={config?.mode === 'eigen' ? `eigen:${Math.min(dlParams.customClampMax, Math.max(dlParams.customClampMin, Math.floor(config.customLimit ?? dlParams.limits.normal)))}` : ''}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (next.startsWith('eigen:')) {
                      actions.setDayConfig(iso, { mode: 'eigen', customLimit: Number(next.slice(6)) }); // @req REQ-GJ-79
                    }
                  }}
                  className={cn(
                    'h-6 w-full rounded-md border border-[rgba(148,163,184,0.12)] bg-[#0B0F17]/60 px-1.5 text-[10px] text-[#F1F5F9] outline-none focus:border-[#38BDF8]',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                  )}
                >
                  <option value="" className="bg-[#1A2234]">
                    Kapazitaet…
                  </option>
                  {Array.from(
                    { length: dlParams.customClampMax - dlParams.customClampMin + 1 },
                    (_, i) => dlParams.customClampMin + i,
                  ).map((n) => (
                    <option key={`eigen-${n}`} value={`eigen:${n}`} className="bg-[#1A2234]">
                      Eigen {n}
                    </option>
                  ))}
                </select>
                <div className="flex gap-1">
                  <button
                    type="button"
                    data-testid={`wkblk-termin-${iso}`}
                    aria-pressed={terminOn}
                    title="Langer Termin (-2 Last)"
                    onClick={() => actions.setDayConfig(iso, { termin: !terminOn })} // @req REQ-GJ-81 — dieselbe Aktion wie WeekGrid
                    className={cn(
                      'flex h-6 flex-1 items-center justify-center gap-1 rounded-md border px-1 text-[10px]',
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
                    data-testid={`wkblk-voller-${iso}`}
                    aria-pressed={vollerOn}
                    title="Voller Tag (-4 Last)"
                    onClick={() => actions.setDayConfig(iso, { voller: !vollerOn })} // @req REQ-GJ-81 — dieselbe Aktion wie WeekGrid
                    className={cn(
                      'flex h-6 flex-1 items-center justify-center gap-1 rounded-md border px-1 text-[10px]',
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
              </div>
            )}
            <div className="mt-1.5 flex flex-col gap-1">
              {dayTasks.length === 0 ? (
                <div
                  aria-hidden="true"
                  className={cn(
                    'min-h-6 rounded-md border border-dashed',
                    isDropTarget ? 'border-[rgba(56,189,248,0.5)]' : 'border-[rgba(148,163,184,0.2)]',
                  )}
                />
              ) : (
                dayTasks.map((task) => {
                  const menuOpen = menuTaskId === task.id; // @req REQ-GJ-110b
                  const points = taskLoadPoints(task.weight); // @req REQ-GJ-80
                  const mins = task.estimatedMinutes; // @req REQ-GJ-94
                  return (
                    <div key={task.id}>
                      <div
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.setData('text/plain', task.id); // @req REQ-GJ-79 — Kanal 1 des Dual-Formats
                          event.dataTransfer.effectAllowed = 'move';
                          setDragTaskId(task.id); // @req REQ-GJ-110b — Kanal 2 (Fallback)
                        }}
                        onDragEnd={() => {
                          setDragTaskId(null);
                          setDragOverIso(null);
                        }}
                        data-testid={`wkseg-${task.id}`} // @req REQ-GJ-110b
                        className={cn(
                          'flex items-center gap-1 rounded-md border bg-[#121826]/80 pl-1 pr-1 backdrop-blur-sm',
                          menuOpen ? 'border-[rgba(56,189,248,0.45)]' : 'border-[rgba(148,163,184,0.12)]',
                          instant ? 'transition-none' : 'transition-colors duration-200',
                        )}
                      >
                        <GripVertical size={11} aria-hidden="true" className="shrink-0 cursor-grab text-[rgba(148,163,184,0.55)]" />
                        <button
                          type="button"
                          aria-haspopup="menu"
                          aria-expanded={menuOpen}
                          onClick={() => setMenuTaskId(menuOpen ? null : task.id)}
                          className="flex min-w-0 flex-1 items-center gap-1 py-1 text-left"
                        >
                          <span className="min-w-0 flex-1 truncate text-xs text-[#F1F5F9]">{task.title}</span>
                          {typeof mins === 'number' && Number.isFinite(mins) && (
                            <span
                              title="Dauer"
                              className="shrink-0 text-[10px] tabular-nums text-[#94A3B8]"
                            >
                              {Math.floor(mins)}m {/* @req REQ-GJ-94 — ganzzahlig */}
                            </span>
                          )}
                          <span
                            title="Lastpunkte"
                            className="shrink-0 rounded border border-[rgba(148,163,184,0.12)] px-1 text-[10px] tabular-nums text-[#94A3B8]"
                          >
                            {points}
                          </span>
                        </button>
                        <button
                          type="button"
                          data-testid={`wkseg-menu-btn-${task.id}`}
                          aria-label="Auf einen anderen Tag legen"
                          title="Auf einen anderen Tag legen"
                          onClick={() => setMenuTaskId(menuOpen ? null : task.id)}
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                            instant ? 'transition-none' : 'transition-colors duration-200',
                          )}
                        >
                          <MoreVertical size={11} aria-hidden="true" />
                        </button>
                      </div>
                      {menuOpen && (
                        <div
                          role="menu"
                          aria-label="Auf einen anderen Tag legen"
                          data-testid={`wkseg-menu-${task.id}`} // @req REQ-GJ-110b
                          className="mt-1 grid grid-cols-3 gap-1 rounded-md border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/95 p-1.5 backdrop-blur-sm"
                        >
                          {columns.map((targetIso) => (
                            <button
                              key={targetIso}
                              type="button"
                              role="menuitem"
                              data-testid={`wkmove-${targetIso}-btn`} // @req REQ-GJ-110b — je Ziel-Tag einer
                              title={`${weekdayShort(targetIso)} ${shortDate(targetIso)}`}
                              onClick={() => moveTo(task.id, targetIso)}
                              className={cn(
                                'rounded border border-[rgba(148,163,184,0.12)] px-1 py-1 text-[10px] tabular-nums',
                                targetIso === iso
                                  ? 'text-[rgba(148,163,184,0.5)]'
                                  : 'text-[#94A3B8] hover:bg-[rgba(56,189,248,0.12)] hover:text-[#38BDF8]',
                                instant ? 'transition-none' : 'transition-colors duration-200',
                              )}
                            >
                              {shortDate(targetIso)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
