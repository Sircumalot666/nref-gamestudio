// CockpitView — permanenter Cockpit-Arbeitstisch (Phase 7, W3/W4/W5):
// die fuenf Reiter sind entfernt. Statt dessen ein ruheloses Dauer-Raster:
// links die Planungsleiste (Spalte 26fr), rechts der Kalender (Spalte
// 74fr) — fr-Fractions wie FIX-1a, keine Prozent-Flex. Unter
// cockpit.stackBelowPx stapelt sich der Tisch: Planungsleiste OBEN,
// Kalender darunter, beide volle Breite. W5 fuellt die Kalenderflaeche:
// cal-head Traegt den Tag|Woche-Umschalter, 'Rest nachschieben' (Kaska-
// den-Pfad), das bedingte 'Sanft entlasten' und den Fokus-Launcher 'Nur 1
// Ding jetzt'; darunter atmet der Tagesstrahl in VOLLEN Hoehe (Pixeldichte
// aus der gemessenen Containerhoehe, Fallback 1.2) bzw. die 7-Spalten-
// Woche (unter dem Stapel-Bruch ruhige Horizontalrolle), am unteren Ende
// der einklappbare Vorrat mit 1-Klick-Foerderung. // @req REQ-GJ-108,
// REQ-GJ-116, REQ-GJ-117, REQ-GJ-119

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowUpRight, ChevronDown, FastForward } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import {
  selectTasksByView,
  useVentureFocus,
  useVentureSnapshot,
} from '../../state/useVentureSnapshot.ts';
import { cockpit, timeblocks } from '../../config/jamParameters.ts';
import { effectiveEstimateMin } from '../../engine/venture/schedule.ts';
import type { TaskItem } from '../../engine/ventureTypes.ts';
import HeaderHub from './HeaderHub.tsx';
import { GoalModal } from './GoalModal.tsx'; // @req REQ-GJ-116
import { RecapModal } from './RecapModal.tsx'; // @req REQ-GJ-117
import { TagTab } from './TagTab.tsx'; // @req REQ-GJ-119 — Tageskoerper der Kalenderflaeche
import { WeekColumns } from './WeekColumns.tsx'; // @req REQ-GJ-119 — 7-Spalten-Woche
import { FocusDock } from './FocusDock.tsx'; // @req REQ-GJ-79, REQ-GJ-82, REQ-GJ-119
import { SoftenControl } from './SoftenControl.tsx'; // @req REQ-GJ-80, REQ-GJ-91, REQ-GJ-119
import { SplitDialog } from '../planner/SplitDialog.tsx'; // @req REQ-GJ-98, REQ-GJ-119
import {
  GoalCreatePane,
  type GoalCreateSubmitPayload,
  type GoalCreateSubmitResult,
} from '../planner/GoalCreatePane.tsx'; // @req REQ-GJ-87 — gemeinsamer Anlege-Kanal
import { TaskFormDialog, type TaskFormDraft } from '../planner/TaskFormDialog.tsx'; // @req REQ-GJ-111, REQ-GJ-118
import {
  BreakdownDialog,
  type BreakdownSubmitPayload,
  type BreakdownSubmitResult,
} from '../planner/BreakdownDialog.tsx'; // @req REQ-GJ-91, REQ-GJ-118
import { PlanRail } from './PlanRail.tsx'; // @req REQ-GJ-118 — Planungsleisten-Inhalt (W4)
import {
  dayIsoOf,
  previewWeightRewards,
} from '../../engine/venture/tasks.ts'; // @req REQ-GJ-79, REQ-GJ-94

/** Hauptansichten des Shells: Cockpit-Overview oder Werkstatt-Buehne. */
export type CockpitViewName = 'cockpit' | 'workshop' | 'game'; // @req REQ-TCG-06 — 'game' = Aether-Chronik

/** Fach-Wege aus dem Cockpit heraus (Deckung mit den Dock-Eintraegen). */
export type CockpitDrawerKind = 'tasks' | 'stations' | 'expeditions' | 'forge' | 'research';

/**
 * Historische Einstiegs-Anker des alten Reitermodells (Kompatibilitaet
 * der Naht): werden konsumiert, lenken aber keine Flaeche mehr — der
 * permanente Tisch kennt keine Reiter. // @req REQ-GJ-100
 */
export type CockpitInitialTab = 'tag' | 'woche' | 'leitstern' | 'ideen' | 'rueckblick';

/** Stapel-Bruch: unter cockpit.stackBelowPx stapelt sich der Tisch. */
const STACK_QUERY = `(max-width: ${Math.floor(cockpit.stackBelowPx) - 1}px)`; // @req REQ-GJ-108

export interface CockpitViewProps {
  /** Sichtwechsel aus inneren Cockpit-Flaechen heraus (W6..W9-Naht). */
  onViewChange: (view: CockpitViewName) => void;
  /** Oeffnet den Fach-Drawer hinter dem jeweiligen Weg (W6..W9-Naht). */
  onOpenDrawer: (kind: CockpitDrawerKind) => void;
  /** Reiz-Profil: calm schaltet Uebergangszeiten auf null. */
  gate: SenseGate;
  /**
   * Einstiegs-Anker von aussen (historische Naht): wird genau EINMAL je
   * Ankunft konsumiert; die Flaechnwahl liegt allein beim Nutzer.
   * // @req REQ-GJ-100
   */
  initialTab?: CockpitInitialTab;
  /** Quittung des einmaligen Konsums (JamRoot stellt den Anker still). */
  onInitialTabConsumed?: () => void;
  /** Warmer Abschluss-/Buchungs-Cue (zentral in JamRoot gegated). */
  onCelebrate: (kind: 'sub' | 'complete') => void;
}

export default function CockpitView(props: CockpitViewProps) {
  const { state, actions } = useVentureSnapshot(); // @req REQ-GJ-109 — Snapshot-Naht

  // Einstiegs-Anker: jede NEUE Ankunft gilt genau einmal; der Wert wird
  // still konsumiert (kein Reiter-Zwang mehr). // @req REQ-GJ-100
  const consumedInitialRef = useRef<CockpitInitialTab | null>(null);
  useEffect(() => {
    if (props.initialTab === undefined) return;
    if (consumedInitialRef.current === props.initialTab) return;
    consumedInitialRef.current = props.initialTab;
    props.onInitialTabConsumed?.();
  }, [props.initialTab, props.onInitialTabConsumed]);

  // Responsiver Bruch live nachgefuehrt (gleiche Technik wie das Brett).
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

  // Dialog-Kanaele des permanenten Tisches: Leitstern-Dialog, Rueckblick-
  // Dialog und das gemeinsame Anlege-Pane (Funke/Uebergabe inklusive).
  // // @req REQ-GJ-116, REQ-GJ-117
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [recapModalOpen, setRecapModalOpen] = useState(false);
  const [goalCreate, setGoalCreate] = useState<{
    presetTitle: string | null;
    sparkId: string | null;
  } | null>(null);
  // W4-Dialog-Kanaele der Planungsleiste: Neuaufgaben-Dialog ('+ Neue
  // Quest') und die Zerlege-Werkbank fuer Funken — Host-State hier wie in
  // Phase 6, die Leiste stoesst nur an. // @req REQ-GJ-111, REQ-GJ-91, REQ-GJ-118
  const [taskFormOpen, setTaskFormOpen] = useState(false);
  // Zerlege-Quelle generalisiert (W5): 'spark' aus der Planungsleiste,
  // 'task' aus dem Sanft-Entlasten-Fallback des Kalenderkopfs. // @req REQ-GJ-91, REQ-GJ-119
  const [breakdownSource, setBreakdownSource] = useState<
    { kind: 'task' | 'spark'; id: string; title: string } | null
  >(null);

  // --- W5: Kalenderflaeche (cal-pane) -----------------------------------------
  // Heutiger ISO-DayKey (Bridge-bewusst, wie im Planer-Drawer). // @req REQ-GJ-79, REQ-GJ-119
  const todayIso = dayIsoOf(Date.now());

  // Ansicht des Kalenders: Tag (volle Hoehe, gemessene Dichte) oder Woche.
  // // @req REQ-GJ-119
  const [calView, setCalView] = useState<'tag' | 'woche'>('tag');
  const [vorratOpen, setVorratOpen] = useState(false);
  const [splitTask, setSplitTask] = useState<TaskItem | null>(null);
  const focus = useVentureFocus(); // @req REQ-GJ-82 — ephemerer Kanal
  const backlogTasks = selectTasksByView(state, 'backlog'); // @req REQ-GJ-61
  const highlightTaskId = state.focusActive === true ? (state.focusTaskId ?? null) : null;
  const instant = props.gate.transitionMs === 0; // calm: alles statisch

  // Tagespanne des Strahls (06:00-22:00 => 960 Minuten = 16*60) rein aus
  // den Parametern, ganzzahlig. // @req REQ-GJ-119, REQ-GJ-95
  const daySpanMinutes = Math.max(
    1,
    Math.floor(timeblocks.dayEndMinute) - Math.floor(timeblocks.dayStartMinute),
  );

  // Gemessene Pixeldichte des Tagesstrahls: Containerhoehe / Tagespanne;
  // Fallback 1.2 bis zur ersten Messung, kleinteilig nachgeführt via
  // ResizeObserver (jede Groessaenderung misst neu). // @req REQ-GJ-119
  const tagViewportRef = useRef<HTMLDivElement | null>(null);
  const [tagPxPerMinute, setTagPxPerMinute] = useState(1.2); // Fallback // @req REQ-GJ-119
  useEffect(() => {
    if (calView !== 'tag') return undefined;
    const el = tagViewportRef.current;
    if (el === null) return undefined;
    const measure = (): void => {
      const height = el.clientHeight; // ganzzahlig // @req REQ-GJ-119
      if (height > 0) setTagPxPerMinute(Math.max(0.1, height / daySpanMinutes));
    };
    measure();
    if (typeof ResizeObserver !== 'function') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [calView, daySpanMinutes]);

  // 'Rest nachschieben' im Kalenderkopf: derselbe Kaskaden-Pfad wie in der
  // Rail — fruehester offener Block des Tages ist der Anker, alles Spae-
  // tere wandert weich um ein Raster nach hinten (straffrei, verlustfrei).
  // // @req REQ-GJ-97, REQ-GJ-119
  const slotGranularity = Math.max(1, Math.floor(timeblocks.slotGranularityMin)); // @req REQ-GJ-95
  const todayOpenBlocks = state.tasks
    .filter(
      (task) =>
        task.status !== 'done' && // @req REQ-GJ-97
        task.scheduledDate === todayIso && // @req REQ-GJ-97
        task.startMinute !== null &&
        task.startMinute !== undefined && // @req REQ-GJ-97
        !(task.chainLink !== null && task.chainLink !== undefined && task.chainLink.resting), // ruhend ruht
    )
    .sort((a, b) => (a.startMinute ?? 0) - (b.startMinute ?? 0)); // @req REQ-GJ-97
  const handleRestPush = (): void => {
    const firstBlock = todayOpenBlocks[0] ?? null;
    if (firstBlock === null) return; // still: kein Block
    if (firstBlock.startMinute === null || firstBlock.startMinute === undefined) return;
    actions.cascadeShiftDayBlocks(todayIso, firstBlock.startMinute, slotGranularity); // @req REQ-GJ-97
  };

  /** 1-Klick-Foerderung: Vorrat -> Heute-Liste -> heutige Vormerkung. // @req REQ-GJ-61, REQ-GJ-79 */
  const promoteToToday = (taskId: string): void => {
    actions.promoteBacklog(taskId); // @req REQ-GJ-61
    actions.assignToDay(taskId, todayIso); // @req REQ-GJ-79
  };

  // Naht-Waechter (nur DEV): falsch verkabelte Stellen fallen frueh auf,
  // statt spaeter still ins Leere zu laufen. Produktion bleibt unbeeindruckt.
  // // @req REQ-GJ-108
  useEffect(() => {
    if (import.meta.env.PROD) return;
    const wired =
      typeof props.onViewChange === 'function' && typeof props.onOpenDrawer === 'function';
    if (!wired) {
      console.warn('[cockpit] Seams onViewChange/onOpenDrawer sind nicht korrekt verbunden.');
    }
  }, [props.onViewChange, props.onOpenDrawer]);

  // Leitstern-Anlege-Kontext: aktives Grossziel steuert den bewussten
  // Wechsel-Hinweis im Pane. // @req REQ-GJ-87
  const activeGoalForCreate = state.grandGoals.find((g) => g.status === 'active') ?? null;

  // Leitstern-Anlege im Cockpit-Kontext: Identik mit dem Drawer-Zweig —
  // Funke->Leitstern laeuft als EINE komponierte Transaktion, Freianlage
  // ueber createGrandGoal; beide Wege feiern Erfolg warm (JamRoot-gated).
  // // @req REQ-GJ-87, REQ-GJ-89
  const handleGoalCreate = (payload: GoalCreateSubmitPayload): GoalCreateSubmitResult => {
    if (goalCreate !== null && goalCreate.sparkId !== null) {
      const composed = actions.sparkToGoal(goalCreate.sparkId, payload); // @req REQ-GJ-89
      if (composed.goal.accepted) {
        props.onCelebrate('sub');
        return { accepted: true, refusalText: null };
      }
      return { accepted: false, refusalText: composed.goal.refusal?.text ?? null };
    }
    const outcome = actions.createGrandGoal(payload); // @req REQ-GJ-87
    if (outcome.accepted) {
      props.onCelebrate('sub');
      return { accepted: true, refusalText: null };
    }
    return { accepted: false, refusalText: outcome.refusal?.text ?? null };
  };

  const closeGoalModal = useCallback((): void => {
    setGoalModalOpen(false);
    setGoalCreate(null); // Anlege-Pane lebt im Kontext des Leitstern-Dialogs
  }, []);

  // Planungsleisten-Naht (W4): der heutige ISO-DayKey lebt oben im W5-
  // Block und dient hier wie dort. // @req REQ-GJ-79, REQ-GJ-118

  // Neuaufgaben-Dialog im Cockpit-Kontext: identischer Anlage-Pfad wie im
  // Planer — createTask mit additiver Schaetzung, optionale Heut-Einplanung
  // samt Startzeit-Block. // @req REQ-GJ-94, REQ-GJ-95, REQ-GJ-111
  const handleTaskFormSave = (draft: TaskFormDraft): void => {
    const placed = actions.createTask(
      {
        title: draft.title,
        category: draft.category,
        weight: draft.weight,
        checklist: draft.checklist,
        routine: draft.routine,
      },
      draft.estimatedMinutes, // @req REQ-GJ-94
    );
    if (placed !== undefined && draft.scheduleToday) {
      actions.assignToDay(placed.id, todayIso); // @req REQ-GJ-79
      if (draft.startMinute !== null) {
        actions.scheduleQuestBlock(placed.id, todayIso, draft.startMinute); // @req REQ-GJ-97
      }
    }
    setTaskFormOpen(false);
  };

  // Zerlege-Werkbank im Cockpit-Kontext: Quelle 'spark' (Planungsleiste)
  // oder 'task' (Sanft-Entlasten-Fallback) — dieselbe Kette, optionale
  // Zusatzschritte bis zur Kappengrenze, warmer Cue bei Erfolg.
  // // @req REQ-GJ-91, REQ-GJ-118, REQ-GJ-119
  const handleBreakdownSubmit = (payload: BreakdownSubmitPayload): BreakdownSubmitResult => {
    if (breakdownSource === null) return { accepted: false, refusalText: null };
    const outcome =
      breakdownSource.kind === 'task'
        ? actions.createChainFromTask(breakdownSource.id, payload.answers) // @req REQ-GJ-91
        : actions.createChainFromSpark(breakdownSource.id, payload.answers); // @req REQ-GJ-91
    if (!outcome.accepted) {
      return { accepted: false, refusalText: outcome.refusal?.text ?? null };
    }
    if (outcome.chainId !== null) {
      for (const title of payload.extraTitles) {
        actions.addChainStep(outcome.chainId, title); // @req REQ-GJ-91
      }
    }
    props.onCelebrate('sub');
    setBreakdownSource(null);
    return { accepted: true, refusalText: null };
  };

  // Permanentes Raster (FIX-1a-Paritaet): fr-Fraction-Spalten statt
  // Prozent-Flex — 26fr Planungsleiste / 74fr Kalender, volle Hoehe
  // zwischen Kopf und Dock; jedes Feld scrollt eigenverantwortlich.
  // Gestapelt (<960): Leiste OBEN, Kalender darunter, volle Breite.
  // // @req REQ-GJ-108
  const deskStyle: CSSProperties = stacked
    ? {}
    : {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 26fr) minmax(0, 74fr)',
        gap: '1rem',
      };

  const paneSurface =
    'h-full min-h-[14rem] rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/40';

  return (
    <div
      className={cn(
        stacked
          ? 'h-full overflow-y-auto px-4 pb-6 pt-4' // @req REQ-GJ-108 — Stapelfluss
          : 'flex h-full min-h-0 flex-col px-4 pb-4 pt-4', // @req REQ-GJ-108 — volles Hoehenband
      )}
    >
      <div className="shrink-0">
        <HeaderHub
          state={state}
          actions={actions}
          gate={props.gate}
          onViewChange={props.onViewChange}
          onOpenDrawer={props.onOpenDrawer}
          onRequestGoalModal={() => setGoalModalOpen(true)} // @req REQ-GJ-116
          onRequestRecapModal={() => setRecapModalOpen(true)} // @req REQ-GJ-117
        />
      </div>

      <main style={deskStyle} className={cn(stacked ? 'mt-3 flex flex-col gap-3' : 'mt-3 min-h-0 flex-1')}>
        {/* Planungsleiste: eigener Scrollraum, Inhalt seit W4 (PlanRail). */}
        <div
          data-testid="plan-rail"
          aria-label="Planungsleiste"
          className={cn('min-w-0', stacked ? 'w-full' : 'min-h-0 overflow-y-auto pr-0.5')}
        >
          <div className={cn(paneSurface, 'p-3')}>
            <PlanRail // @req REQ-GJ-118 — '+ Neue Quest'/Brett/Parkplatz/Ideen
              state={state}
              actions={actions}
              gate={props.gate}
              dayKey={todayIso}
              onOpenNewTask={() => setTaskFormOpen(true)} // @req REQ-GJ-111
              onBreakdownSpark={(sparkId) => {
                const spark = state.sparks.find((s) => s.id === sparkId);
                if (spark !== undefined) {
                  setBreakdownSource({ kind: 'spark', id: sparkId, title: spark.title });
                }
              }} // @req REQ-GJ-91
              onMakeGoal={(sparkId) => {
                const spark = state.sparks.find((s) => s.id === sparkId);
                if (spark !== undefined) setGoalCreate({ presetTitle: spark.title, sparkId });
              }} // @req REQ-GJ-89
            />
          </div>
        </div>

        {/* Kalender: eigener Scrollraum; seit W5 mit Kopf, Tagesstrahl/
            Woche und Vorrat gefuellt. // @req REQ-GJ-119 */}
        <div
          data-testid="cal-pane"
          aria-label="Kalender"
          className={cn('min-w-0', stacked ? 'w-full' : 'min-h-0 overflow-y-auto pl-0.5')}
        >
          <div className={cn(paneSurface, 'flex min-h-0 flex-col p-3')}>
            <header data-testid="cal-head" className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Kalenderansicht"
                className="flex overflow-hidden rounded-md border border-[rgba(148,163,184,0.12)]"
              >
                <button
                  type="button"
                  data-testid="cal-view-tag"
                  aria-pressed={calView === 'tag'}
                  onClick={() => setCalView('tag')}
                  className={cn(
                    'flex h-7 items-center px-2.5 text-[11px] font-medium',
                    calView === 'tag'
                      ? 'bg-[rgba(56,189,248,0.14)] text-[#38BDF8]'
                      : 'text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                    'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                  )}
                >
                  Tag
                </button>
                <button
                  type="button"
                  data-testid="cal-view-woche"
                  aria-pressed={calView === 'woche'}
                  onClick={() => setCalView('woche')}
                  className={cn(
                    'flex h-7 items-center px-2.5 text-[11px] font-medium',
                    calView === 'woche'
                      ? 'bg-[rgba(56,189,248,0.14)] text-[#38BDF8]'
                      : 'text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                    'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                  )}
                >
                  Woche
                </button>
              </div>
              <button
                type="button"
                data-testid="cal-rest-push"
                aria-label="Rest nachschieben"
                title="Den Rest ab dem fruehesten Block weich 30 Minuten nach hinten schieben."
                disabled={calView !== 'tag' || todayOpenBlocks.length === 0}
                onClick={handleRestPush}
                className={cn(
                  'flex h-7 items-center gap-1 rounded-md border border-[rgba(148,163,184,0.12)] px-2 text-[11px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-40',
                  'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                  instant ? 'transition-none' : 'transition-colors duration-200',
                )}
              >
                <FastForward size={12} aria-hidden="true" />
                Rest nachschieben
              </button>
              <div className="ml-auto">
                <SoftenControl
                  state={state}
                  actions={actions}
                  gate={props.gate}
                  dayKey={todayIso}
                  onBreakdownRequest={(taskId) => {
                    const victim = state.tasks.find((t) => t.id === taskId);
                    if (victim !== undefined) {
                      setBreakdownSource({ kind: 'task', id: taskId, title: victim.title });
                    }
                  }}
                />
              </div>
            </header>

            {/* Fokus-Launcher 'Nur 1 Ding jetzt': identischer Dock-Pfad in
                ruhiger Kopf-Nahe. // @req REQ-GJ-79, REQ-GJ-82, REQ-GJ-119 */}
            <div className="mt-2">
              <FocusDock
                state={state}
                actions={actions}
                focus={focus}
                gate={props.gate}
                dayKey={todayIso}
              />
            </div>

            {calView === 'tag' ? (
              <div ref={tagViewportRef} className="mt-2 min-h-0 flex-1">
                <TagTab
                  state={state}
                  actions={actions}
                  gate={props.gate}
                  dayKey={todayIso}
                  highlightTaskId={highlightTaskId}
                  pxPerMinute={tagPxPerMinute}
                  onEnterWorkshop={() => props.onViewChange('workshop')}
                  onSplitRequest={(task) => setSplitTask(task)}
                />
              </div>
            ) : (
              <div className="mt-2 min-h-0 w-full flex-1">
                <WeekColumns state={state} actions={actions} gate={props.gate} />
              </div>
            )}

            <section
              aria-label="Vorrat"
              className="mt-3 shrink-0 rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/40"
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
                            {Math.floor(effectiveEstimateMin(task))} Min{/* ganzzahlig // @req REQ-GJ-94 */}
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
          </div>
        </div>
      </main>

      {/* Leitstern-Dialog: komplette Leitstern-Flaeche, ESC/Aussenklick/
          Tab-Falle/Fokus-Restore. // @req REQ-GJ-116 */}
      <GoalModal
        open={goalModalOpen}
        state={state}
        actions={actions}
        gate={props.gate}
        onCreateRequest={(presetTitle) => setGoalCreate({ presetTitle, sparkId: null })}
        onCelebrate={props.onCelebrate}
        onClose={closeGoalModal}
      />

      {/* Rueckblick-Dialog: Zaehlerdeck + Erledigt-Log + Wochenkarte,
          exakt die frühere Rueckblick-Komposition. // @req REQ-GJ-117 */}
      <RecapModal
        open={recapModalOpen}
        state={state}
        gate={props.gate}
        onClose={() => setRecapModalOpen(false)}
      />

      {/* Neuaufgaben-Dialog der Planungsleiste ('+ Neue Quest'): identischer
          Selbsthost-Dialog wie im Planer, Anlage-Pfad identisch. // @req
          REQ-GJ-111, REQ-GJ-94, REQ-GJ-118 */}
      <TaskFormDialog
        open={taskFormOpen}
        task={null}
        gate={props.gate}
        previewFor={(weight) => previewWeightRewards(state, weight)}
        onSave={handleTaskFormSave}
        onClose={() => setTaskFormOpen(false)}
      />

      {/* Zerlege-Werkbank: Quelle 'spark' (Ideen-Flaeche) oder 'task'
          (Sanft-Entlasten-Fallback) — dieselbe Dialog-Naht. // @req
          REQ-GJ-91, REQ-GJ-118, REQ-GJ-119 */}
      {breakdownSource !== null && (
        <BreakdownDialog
          sourceKind={breakdownSource.kind}
          sourceTitle={breakdownSource.title}
          gate={props.gate}
          onSubmit={handleBreakdownSubmit}
          onClose={() => setBreakdownSource(null)}
        />
      )}

      {/* Split-Dialog der Kalender-Bloecke ('Teilen'): identischer Pfad wie
          im Planer — splitQuestBlock koppelt beide Teile. // @req REQ-GJ-98, REQ-GJ-119 */}
      {splitTask !== null && (
        <SplitDialog
          open
          task={splitTask}
          gate={props.gate}
          baseRewards={previewWeightRewards(state, splitTask.weight)}
          todayIso={todayIso}
          onCancel={() => setSplitTask(null)}
          onConfirm={(firstMinutes, secondDateKey, secondStartMinute) => {
            actions.splitQuestBlock(splitTask.id, firstMinutes, secondDateKey, secondStartMinute); // @req REQ-GJ-98
            setSplitTask(null);
          }}
        />
      )}

      {/* Gemeinsames Anlege-Pane: lebt UEBER dem Leitstern-Dialog (z>Modal),
          identische Props zum bisherigen Kanal. // @req REQ-GJ-87 */}
      {goalCreate !== null && (
        <div
          data-testid="cockpit-goal-create-layer"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setGoalCreate(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Leitstern anlegen"
            tabIndex={-1}
            className={cn(
              'w-full max-w-md rounded-lg border border-[rgba(148,163,184,0.2)] bg-[#1A2234] p-4 shadow-xl',
              props.gate.transitionMs === 0 ? 'transition-none' : 'transition-opacity duration-[250ms]',
            )}
          >
            <GoalCreatePane
              gate={props.gate}
              presetTitle={goalCreate.presetTitle}
              hasActiveGoal={activeGoalForCreate !== null}
              activeGoalTitle={activeGoalForCreate?.title ?? null}
              onSubmit={handleGoalCreate}
              onClose={() => setGoalCreate(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
