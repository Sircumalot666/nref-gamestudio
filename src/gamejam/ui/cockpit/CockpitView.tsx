// CockpitView — Cockpit-Hauptansicht (Phase 6 UI-2 + UI-5): Kopfzeile
// (HeaderHub) und rechte Saeule (RightRail) haengen in einem 70/30-Raster;
// unter cockpit.stackBelowPx stapelt sich die Saeule ruhig unters Hauptfeld.
// Seit UI-5 tragen die drei Planer-Reiter LEITSTERN / IDEEN / RUECKBLICK
// echte Vollbreiten-Flaechen (entspannte Container, grosszuegige Gaenge) —
// die Panel-Kinder kommen UNVERAENDERT aus dem Planer-Bestand (LeitsternTab,
// IdeenTab, RueckblickTab + ErledigtLog); die Dialog-States (Neue Quest,
// Split, Zerlege, Leitstern-Anlege, Wochen-Rueckblick) leben hier und sind
// saemtlich gemountet. Der Tages-/Wochen-Reiter bleibt unangetastet. Keine
// Attrappen, keine Eigen-Animation — Reiz-Disziplin laeuft ueber den
// SenseGate. // @req REQ-GJ-108, REQ-GJ-109, REQ-GJ-110c, REQ-GJ-111

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { selectTasksByView, useVentureSnapshot } from '../../state/useVentureSnapshot.ts';
import { resolveNowMs, todayKeyOf } from '../../engine/venture/tempo.ts';
import { previewTaskRewards, previewWeightRewards } from '../../engine/venture/tasks.ts'; // @req REQ-GJ-61, REQ-GJ-111
import type { TaskItem } from '../../engine/ventureTypes.ts';
import { cockpit } from '../../config/jamParameters.ts';
import HeaderHub from './HeaderHub.tsx';
import { RightRail } from './RightRail.tsx';
import { TagTab } from './TagTab.tsx'; // @req REQ-GJ-110a
import { WeekColumns } from './WeekColumns.tsx'; // @req REQ-GJ-110b — Cockpit-Wochenpanel (echte 7-Spalten)
import { WeeklyReviewCard } from './WidePanels.tsx'; // @req REQ-GJ-86, REQ-GJ-110c
import { LeitsternTab } from '../planner/LeitsternTab.tsx'; // @req REQ-GJ-87, REQ-GJ-110c
import { IdeenTab } from '../planner/IdeenTab.tsx'; // @req REQ-GJ-89, REQ-GJ-110c
import { RueckblickTab } from '../planner/RueckblickTab.tsx'; // @req REQ-GJ-93, REQ-GJ-110c
import { ErledigtLog } from '../planner/ErledigtLog.tsx'; // @req REQ-GJ-61, REQ-GJ-110c
import { TaskFormDialog, type TaskFormDraft } from '../planner/TaskFormDialog.tsx'; // @req REQ-GJ-111
import { SplitDialog } from '../planner/SplitDialog.tsx'; // @req REQ-GJ-98, REQ-GJ-111
import {
  BreakdownDialog,
  type BreakdownSubmitPayload,
  type BreakdownSubmitResult,
} from '../planner/BreakdownDialog.tsx'; // @req REQ-GJ-91, REQ-GJ-110c
import {
  GoalCreatePane,
  type GoalCreateSubmitPayload,
  type GoalCreateSubmitResult,
} from '../planner/GoalCreatePane.tsx'; // @req REQ-GJ-87, REQ-GJ-89, REQ-GJ-110c

/** Hauptansichten des Shells: Cockpit-Overview oder Werkstatt-Buehne. */
export type CockpitViewName = 'cockpit' | 'workshop';

/** Fach-Wege aus dem Cockpit heraus (Deckung mit den Dock-Eintraegen). */
export type CockpitDrawerKind = 'tasks' | 'stations' | 'expeditions' | 'forge' | 'research';

const COCKPIT_TABS = [
  { id: 'tag', label: 'Tag' },
  { id: 'woche', label: 'Woche' },
  { id: 'leitstern', label: 'Leitstern' },
  { id: 'ideen', label: 'Ideen' },
  { id: 'rueckblick', label: 'Rueckblick' },
] as const;

type CockpitTabId = (typeof COCKPIT_TABS)[number]['id'];

/**
 * Von aussen anstossbarer Zielreiter (Nachfolger des Planer-Jumps,
 * REQ-GJ-100): wird EINMALIG beim Erscheinen/Anstoss konsumiert, danach
 * gilt der lokale Reiter-Zustand — kein Zwang, kein Wiederhol-Sprung.
 * // @req REQ-GJ-100, REQ-GJ-110c
 */
export type CockpitInitialTab = CockpitTabId; // @req REQ-GJ-110c

/** Vollbreite Reiter (UI-5): Tag/Woche behalten ihr 70/30-Raster. */
const WIDE_TAB_IDS: ReadonlyArray<CockpitTabId> = ['leitstern', 'ideen', 'rueckblick']; // @req REQ-GJ-110c

/** Stapel-Bruch: unter cockpit.stackBelowPx steht die Saeule unten. */
const STACK_QUERY = `(max-width: ${Math.floor(cockpit.stackBelowPx) - 1}px)`; // @req REQ-GJ-108

export interface CockpitViewProps {
  /** Sichtwechsel aus inneren Cockpit-Flaechen heraus (W6..W9-Naht). */
  onViewChange: (view: CockpitViewName) => void;
  /** Oeffnet den Fach-Drawer hinter dem jeweiligen Weg (W6..W9-Naht). */
  onOpenDrawer: (kind: CockpitDrawerKind) => void;
  /** Reiz-Profil: calm schaltet Uebergangszeiten auf null. */
  gate: SenseGate;
  /**
   * Einstiegs-Reiter von aussen (Kalender-Einstieg, REQ-GJ-100): wird
   * genau EINMAL je Ankunft konsumiert; danach entscheidet der lokale
   * Reiter-Zustand allein. // @req REQ-GJ-100, REQ-GJ-110c
   */
  initialTab?: CockpitInitialTab; // @req REQ-GJ-110c
  /** Quittung des einmaligen Konsums (JamRoot stellt den Anker still). */
  onInitialTabConsumed?: () => void; // @req REQ-GJ-110c
  /** Warmer Abschluss-/Buchungs-Cue (zentral in JamRoot gegated). */
  onCelebrate: (kind: 'sub' | 'complete') => void; // @req REQ-GJ-110c
}

export default function CockpitView(props: CockpitViewProps) {
  const { state, actions } = useVentureSnapshot(); // @req REQ-GJ-109 — Snapshot-Naht
  const [activeTab, setActiveTab] = useState<CockpitTabId>('tag');

  // Einstiegs-Anker (UI-5): jede NEUE Ankunft eines Zielreiters gilt genau
  // einmal; Wiederholungen desselben Werts und spaetere Veraenderungen
  // zwingen den Reiter nicht erneut. // @req REQ-GJ-100, REQ-GJ-110c
  const consumedInitialRef = useRef<CockpitInitialTab | null>(null);
  useEffect(() => {
    if (props.initialTab === undefined) return;
    if (consumedInitialRef.current === props.initialTab) return;
    consumedInitialRef.current = props.initialTab;
    setActiveTab(props.initialTab); // @req REQ-GJ-110c — EINMALIG beim Oeffnen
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

  // Dialog-States der W6..W9-Montagen — seit UI-5 SAEMTLICH gemountet:
  // Neue Quest, Split, Zerlege (Aufgabe ODER Funke), Leitstern-Anlege und
  // die Wochen-Rueckblick-Karte. // @req REQ-GJ-111, REQ-GJ-110c
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [splitTaskId, setSplitTaskId] = useState<string | null>(null);
  const [breakdownTarget, setBreakdownTarget] = useState<string | null>(null);
  const [weeklyReviewOpen, setWeeklyReviewOpen] = useState(false);
  const [goalCreate, setGoalCreate] = useState<{
    presetTitle: string | null;
    sparkId: string | null;
  } | null>(null);
  // Funken-Feld-Bruecke des Ideen-Reiters (wie im Drawer: der Schnellpfad
  // fokussiert das Erfassungsfeld, statt doppelt zu erfassen).
  const ideeInputRef = useRef<HTMLInputElement | null>(null); // @req REQ-GJ-89, REQ-GJ-110c

  const hover = props.gate.transitionMs === 0 ? 'transition-none' : 'transition-colors duration-200';

  // Naht-Waechter (nur DEV): falsch verkabelte W6..W9-Stellen fallen frueh
  // auf, statt spaeter still ins Leere zu laufen. Produktion bleibt unbeeindruckt.
  // // @req REQ-GJ-108
  useEffect(() => {
    if (import.meta.env.PROD) return;
    const wired =
      typeof props.onViewChange === 'function' && typeof props.onOpenDrawer === 'function';
    if (!wired) {
      console.warn('[cockpit] Seams onViewChange/onOpenDrawer sind nicht korrekt verbunden.');
    }
  }, [props.onViewChange, props.onOpenDrawer]);

  const todayKey = todayKeyOf(resolveNowMs(state)); // @req REQ-GJ-106 — Bridge gewinnt

  // Split-Ziel im Cockpit-Kontext (UI-3): Id -> Task-Aufloesung; unbekannte
  // Ids (geloeschte Quest) rendern still keinen Dialog.
  const splitTask =
    splitTaskId !== null
      ? (state.tasks.find((task) => task.id === splitTaskId) ?? null)
      : null;

  // Zerlege-Ziel im Cockpit-Kontext (UI-5): Id -> Brocke ODER Funke; die
  // Quelle bestimmt Untertitel und Aktionspfad (wie im Drawer-Zweig).
  // // @req REQ-GJ-91, REQ-GJ-110c
  const breakdownTask =
    breakdownTarget !== null
      ? (state.tasks.find((task) => task.id === breakdownTarget) ?? null)
      : null;
  const breakdownSpark =
    breakdownTask === null && breakdownTarget !== null
      ? (state.sparks.find((spark) => spark.id === breakdownTarget) ?? null)
      : null;

  // Leitstern-Anlege-Kontext (UI-5): aktives Grossziel steuert den bewussten
  // Wechsel-Hinweis im Pane (Identik mit dem Drawer-Zweig). // @req REQ-GJ-87
  const activeGoalForCreate = state.grandGoals.find((g) => g.status === 'active') ?? null;

  // Rueckblick-Beilage (UI-5): das Erledigt-Log haelt seinen Mount unter dem
  // Rueckblick bereit — Werte ueber dieselbe exakte Formel wie die Buchung.
  // // @req REQ-GJ-61, REQ-GJ-110c
  const doneTasks = selectTasksByView(state, 'done');
  const previewForTask = (task: TaskItem) => previewTaskRewards(state, task);

  // Start-Bruecke (UI-3): nach erfolgter Run-Annahme im Tag-Tab schliessen
  // sich Cockpit-Dialoge und die Sicht wechselt zur Werkstatt-Buehne; der
  // Planer-Drawer minimiert sich bereits ueber den bestehenden Kanal.
  // // @req REQ-GJ-110a
  const handleEnterWorkshop = useCallback((): void => {
    setNewTaskOpen(false);
    setSplitTaskId(null);
    props.onViewChange('workshop'); // @req REQ-GJ-110a
  }, [props.onViewChange]);

  // Erstellen im Cockpit-Kontext (UI-3): identischer Pfad wie im Drawer —
  // Pflicht-Schaetzung additiv, optionale Heut-Einplanung samt Block.
  // // @req REQ-GJ-94, REQ-GJ-95, REQ-GJ-111
  const handleCockpitFormSave = (draft: TaskFormDraft): void => {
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
    if (placed !== undefined && draft.scheduleToday) { // @req REQ-GJ-95
      actions.assignToDay(placed.id, todayKey); // @req REQ-GJ-79, REQ-GJ-95
      if (draft.startMinute !== null) {
        actions.scheduleQuestBlock(placed.id, todayKey, draft.startMinute); // @req REQ-GJ-97, REQ-GJ-95
      }
    }
    setNewTaskOpen(false);
  };

  // Leitstern-Anlege im Cockpit-Kontext (UI-5): Identik mit dem Drawer-Zweig —
  // Funke->Leitstern laeuft als EINE komponierte Transaktion, Freianlage ueber
  // createGrandGoal; beide Wege feiern Erfolg warm (JamRoot-gated).
  // // @req REQ-GJ-87, REQ-GJ-89, REQ-GJ-110c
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

  // Zerlege-Werkbank im Cockpit-Kontext (UI-5): Identik mit dem Drawer-Zweig —
  // Quelle entscheidet den Pfad, Extras laufen bis zur Kappengrenze still mit.
  // // @req REQ-GJ-91, REQ-GJ-110c
  const handleBreakdownSubmit = (payload: BreakdownSubmitPayload): BreakdownSubmitResult => {
    if (breakdownTarget === null) return { accepted: false, refusalText: null };
    const outcome =
      breakdownTask !== null
        ? actions.createChainFromTask(breakdownTask.id, payload.answers) // @req REQ-GJ-91
        : breakdownSpark !== null
          ? actions.createChainFromSpark(breakdownSpark.id, payload.answers) // @req REQ-GJ-91
          : null;
    if (outcome === null || !outcome.accepted) {
      return { accepted: false, refusalText: outcome === null ? null : (outcome.refusal?.text ?? null) };
    }
    if (outcome.chainId !== null) {
      for (const title of payload.extraTitles) {
        actions.addChainStep(outcome.chainId, title); // @req REQ-GJ-91
      }
    }
    props.onCelebrate('sub');
    return { accepted: true, refusalText: null };
  };

  // Vollbreite-Reiter-Schalter (UI-5): Tag/Woche bleiben im vertrauten
  // 70/30-Raster; Leitstern/Ideen/Rueckblick bekommen die ganze Flaeche mit
  // entspannten Containern — die Kinder selbst bleiben unangetastet.
  // // @req REQ-GJ-110c
  const wide = WIDE_TAB_IDS.includes(activeTab);

  // FIX-1a (Paritaet): Ursache der Vertikal-Stapelung ab 960 px war %-Flex —
  // 70 % + 30 % plus gap-4 lief ueber die Behaelterbreite hinaus und liess
  // Hauptspalte/Schiene klemmen (Pointer-Interception). Jetzt festes
  // fr-Grid: zwei Spalten 7fr/3fr nebeneinander oberhalb des Bruchs,
  // einspaltige Stapelung (Saeule UNTER der Hauptspalte) darunter. Der
  // Bruch kommt weiterhin ausschliesslich aus cockpit.stackBelowPx
  // (STACK_QUERY -> stacked); kein zweiter Magic-Wert im Markup. Align-
  // Start haelt die Saeule spaltenfremd und normalscrollend (kein Sticky-
  // Fang). // @req REQ-GJ-108, REQ-GJ-110c
  const twoColumns = !stacked && !wide;
  const boardStyle: CSSProperties = twoColumns
    ? {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 7fr) minmax(0, 3fr)',
        gap: '1rem',
        alignItems: 'start',
      } // @req REQ-GJ-108 — 70/30 nebeneinander
    : {
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr)',
        gap: '1rem',
        alignItems: 'start',
      }; // @req REQ-GJ-108 — gestapelt: Saeule unten

  return (
    <div className="h-full overflow-y-auto">
      <div
        style={boardStyle}
        className={cn(
          'mx-auto h-full w-full px-4 pb-6 pt-4',
          wide ? 'max-w-none px-6' : 'max-w-6xl', // @req REQ-GJ-110c — volle Breite, grosszuegige Luft
        )}
      >
        <section className="flex min-w-0 flex-col gap-3">
          {/* Kopfzeile: der alte Platzhalter-Anker bleibt als DOM-Naht erhalten. */}
          <div data-testid="cockpit-header-placeholder" className="contents">
            <HeaderHub
              state={state}
              actions={actions}
              gate={props.gate}
              onViewChange={props.onViewChange}
              onOpenDrawer={props.onOpenDrawer}
            />
          </div>
          <nav
            aria-label="Cockpit-Bereiche"
            className="flex shrink-0 items-center gap-1 rounded-md border border-[rgba(148,163,184,0.12)] p-0.5"
          >
            {COCKPIT_TABS.map((tab) => {
              const active = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`cockpit-tab-${tab.id}`}
                  aria-selected={active}
                  aria-controls={`cockpit-panel-${tab.id}`}
                  data-testid={`cockpit-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'whitespace-nowrap rounded px-2.5 py-1.5 text-xs',
                    hover,
                    active
                      ? 'bg-[rgba(56,189,248,0.15)] text-[#38BDF8]'
                      : 'text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
          {COCKPIT_TABS.filter((tab) => tab.id === activeTab).map((tab) => (
            <section
              key={tab.id}
              id={`cockpit-panel-${tab.id}`}
              role="tabpanel"
              aria-labelledby={`cockpit-tab-${tab.id}`}
              data-testid={`cockpit-panel-${tab.id}`}
              className={cn(
                'min-h-0 flex-1 rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/40',
                wide && 'p-4 sm:p-6', // @req REQ-GJ-110c — entspanntes Innenleben nur in der Vollbreite
              )}
            >
              {tab.id === 'tag' ? (
                <TagTab
                  state={state}
                  actions={actions}
                  gate={props.gate}
                  dayKey={todayKey}
                  onEnterWorkshop={handleEnterWorkshop} // @req REQ-GJ-110a
                  onSplitRequest={(task) => setSplitTaskId(task.id)} // @req REQ-GJ-98
                  onBreakdownRequest={(taskId) => setBreakdownTarget(taskId)} // @req REQ-GJ-91 — FIX-1b: SoftenControl-Fallback
                />
              ) : tab.id === 'woche' ? (
                /* Woche-Panel (UI-4): die echten 7 Spalten; der Legacy-Pfad
                   (Planer-Drawer) nutzte weiterhin WeekGrid. */
                <WeekColumns state={state} actions={actions} gate={props.gate} /> // @req REQ-GJ-110b
              ) : tab.id === 'leitstern' ? (
                /* Leitstern (UI-5): unveränderte Fläche aus dem Planer-Bestand;
                   das Anlege-Pane folgt ueber den gemeinsamen Dialogkanal. */
                <LeitsternTab
                  state={state}
                  actions={actions}
                  gate={props.gate}
                  onCreateRequest={(presetTitle) =>
                    setGoalCreate({ presetTitle, sparkId: null })
                  } // @req REQ-GJ-87, REQ-GJ-110c
                  onCelebrate={props.onCelebrate}
                />
              ) : tab.id === 'ideen' ? (
                /* Ideen (UI-5): unveränderte Fläche; Zerlege und Zum-Leitstern
                   laufen ueber die hier beheimateten Dialoge. */
                <IdeenTab
                  state={state}
                  actions={actions}
                  gate={props.gate}
                  inputRef={ideeInputRef}
                  onBreakdownSpark={(sparkId) => setBreakdownTarget(sparkId)} // @req REQ-GJ-91, REQ-GJ-110c
                  onMakeGoal={(sparkId) => {
                    const spark = state.sparks.find((s) => s.id === sparkId);
                    if (spark !== undefined) {
                      setGoalCreate({ presetTitle: spark.title, sparkId }); // @req REQ-GJ-89, REQ-GJ-110c
                    }
                  }}
                />
              ) : (
                /* Rueckblick (UI-5): Zaehlerdeck + Durchzogen-Chronik, darunter
                   der Erledigt-Log-Mount und der ruhige Wochenkarten-Einstieg. */
                <>
                  <RueckblickTab
                    state={state}
                    gate={props.gate}
                    onOpenWeeklyReview={() => setWeeklyReviewOpen(true)} // @req REQ-GJ-86, REQ-GJ-110c
                  />
                  <div data-testid="erledigt-log-mount">
                    <ErledigtLog tasks={doneTasks} previewFor={previewForTask} gate={props.gate} />
                  </div>
                </>
              )}
            </section>
          ))}

          {/* Unsichtbarer Seam-Marker: dokumentiert die W6..W9-Dialog-Anker
              ohne sichtbare Flaeche — die States leben trotzdem schon hier. */}
          <div
            data-cockpit-seams=""
            aria-hidden="true"
            className="hidden"
            data-seam-new-task-open={newTaskOpen ? 'true' : 'false'}
            data-seam-split-task-id={splitTaskId ?? ''}
            data-seam-breakdown-target={breakdownTarget ?? ''}
            data-seam-week-review-open={weeklyReviewOpen ? 'true' : 'false'}
          />
        </section>
        <aside
          data-testid="cockpit-right-rail"
          aria-label="Cockpit-Seitensäule"
          className="min-w-0"
        >
          <RightRail
            state={state}
            actions={actions}
            gate={props.gate}
            dayKey={todayKey}
            onOpenNewTask={() => setNewTaskOpen(true)} // @req REQ-GJ-111 — Dialog folgt W6
          />
        </aside>
      </div>

      {/* Dialog-Hosting im Cockpit-Kontext (UI-3/UI-5): identische Props zum
          Drawer-Gebrauch (Erstellen mit Pflicht-Schaetzung, Split mit
          modifier-bewusstem Basis-Ertrag, Zerlege fuer Brocke und Funken,
          Leitstern-Anlege samt Funken-Uebergabe, Wochen-Rueckblick-Karte).
          Mit dem Drawer-Rueckbau (UI-5) gibt es keinen Doppel-Mount mehr.
          // @req REQ-GJ-111, REQ-GJ-110c */}
      {newTaskOpen && (
        <TaskFormDialog
          open
          task={null}
          gate={props.gate}
          previewFor={(weight) => previewWeightRewards(state, weight)}
          onSave={handleCockpitFormSave}
          onClose={() => setNewTaskOpen(false)}
        />
      )}
      {splitTask !== null && (
        <SplitDialog
          open
          task={splitTask}
          gate={props.gate}
          baseRewards={previewWeightRewards(state, splitTask.weight)} // @req REQ-GJ-99
          todayIso={todayKey}
          onCancel={() => setSplitTaskId(null)}
          onConfirm={(firstMinutes, secondDateKey, secondStartMinute) => {
            actions.splitQuestBlock(splitTask.id, firstMinutes, secondDateKey, secondStartMinute); // @req REQ-GJ-98
            setSplitTaskId(null);
          }}
        />
      )}
      {(breakdownTask !== null || breakdownSpark !== null) && (
        <BreakdownDialog
          sourceKind={breakdownTask !== null ? 'task' : 'spark'}
          sourceTitle={
            breakdownTask !== null ? breakdownTask.title : (breakdownSpark?.title ?? '')
          }
          gate={props.gate}
          onSubmit={handleBreakdownSubmit}
          onClose={() => setBreakdownTarget(null)}
        />
      )}
      {goalCreate !== null && (
        <GoalCreatePane
          gate={props.gate}
          presetTitle={goalCreate.presetTitle}
          hasActiveGoal={activeGoalForCreate !== null}
          activeGoalTitle={activeGoalForCreate?.title ?? null}
          onSubmit={handleGoalCreate}
          onClose={() => setGoalCreate(null)}
        />
      )}
      {weeklyReviewOpen && (
        <WeeklyReviewCard
          state={state}
          gate={props.gate}
          onClose={() => setWeeklyReviewOpen(false)}
        />
      )}
    </div>
  );
}
