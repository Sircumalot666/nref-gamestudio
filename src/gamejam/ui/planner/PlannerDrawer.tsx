// PlannerDrawer — der Aufgaben-Planer: DrawerShell mit FUENF Tab-Segmenten
// (Heute im Fokus / Woche / Leitstern / Ideen / Rueckblick — die drei letzten
// seit Phase 4B echte Flaechen statt Platzhalter), Neue-Aufgabe-/Bearbeiten-
// Dialog, Zerlege-Werkbank, Leitstern-Anlege-Pane und dem kopfbehaustlichen
// Funken-Schnellknopf (aus JEDEM Tab erreichbar). Der fruehere Vorrat-Tab
// lebt als einklappbarer Abschnitt am Kopf des Heute-Fokus weiter, der
// Erledigt-Log haelt seinen Mount unter dem Rueckblick bereit. Karten/Zeilen
// direkt aus der Snapshot-Schicht (gleicher Store wie die Top-Bar — Buchun-
// gen spiegeln sofort). Tab-Zustand ist lokal und damit sitzungs-persistent.
// Staffel A-2 rüstet den Heute-Fokus weiter aus: Tageslast-Kopf (Balken,
// Modus-Chip, Puffer-Zellen), ruhige Überladungs-Zeile mit «Sanft entlasten»,
// Vortags-Übernahme, Schichten-Band und die Rampenlicht-Kompaktkarte mit
// straffreiem Timer.
// Esc schliesst bei offenem Overlay zuerst das Overlay, dann den Drawer
// (Kaskade in handleClose). Phase 5A (UI-4): Pflicht-Zeitschaetzung im
// Erstell-Dialog (estimatedMinutes wird additiv durchgereicht) und der
// Split-Dialog, erreicht ueber die Scheren-Knoepfe an Zeitstrahl-Bloecken
// und Heute-Zeilen. // @req REQ-GJ-60, REQ-GJ-61, REQ-GJ-62,
// REQ-GJ-87, REQ-GJ-89, REQ-GJ-91, REQ-GJ-92, REQ-GJ-94, REQ-GJ-98, REQ-GJ-99

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, Lightbulb, Plus, X } from 'lucide-react';
import { cn } from '../cn.ts';
import { DrawerShell } from '../shell/DrawerShell.tsx';
import {
  selectBufferCharges,
  selectCarriedFromYesterday,
  selectChainGroups,
  selectDayLoad,
  selectFocusPresets,
  selectTasksByView,
  selectWeeksReviewState,
  useVentureFocus,
  useVentureSnapshot,
} from '../../state/useVentureSnapshot.ts';
import { cadence as cadenceParams, pacing } from '../../config/jamParameters.ts';
import { effectiveDayMode } from '../../engine/venture/cadence.ts';
import { resolveNowMs, todayKeyOf, workedMinutesForDate } from '../../engine/venture/tempo.ts'; // @req REQ-GJ-107, REQ-GJ-104, REQ-GJ-106
import {
  dayIsoOf,
  previewTaskRewards,
  previewWeightRewards,
  type TaskBooking,
  type TaskEditPatch,
} from '../../engine/venture/tasks.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { Layer, SparkEntry, TaskItem } from '../../engine/ventureTypes.ts';
import type { ChainGroupView } from '../../engine/venture/breakdown.ts';
import { TaskCard } from './TaskCard.tsx';
import { ErledigtLog } from './ErledigtLog.tsx';
import { TaskFormDialog, type TaskFormDraft } from './TaskFormDialog.tsx';
import { SplitDialog } from './SplitDialog.tsx'; // @req REQ-GJ-98
import { FloatDelta, type FloatDeltaEvent } from './FloatDelta.tsx';
import { rewardText } from './rewardText.ts';
import { LeitsternTab } from './LeitsternTab.tsx';
import { IdeenTab } from './IdeenTab.tsx';
import { RueckblickTab } from './RueckblickTab.tsx';
import { BreakdownDialog, type BreakdownSubmitPayload, type BreakdownSubmitResult } from './BreakdownDialog.tsx';
import { GoalCreatePane, type GoalCreateSubmitPayload, type GoalCreateSubmitResult } from './GoalCreatePane.tsx';
import { ChainAnchorCard } from './ChainBits.tsx';
import { LoadBar } from './LoadBar.tsx';
import { SoftenRow } from './SoftenRow.tsx';
import { CarryoverSection } from './CarryoverSection.tsx';
import { LayerBand } from './LayerBand.tsx';
import { FocusCard } from './FocusCard.tsx';
import { WeekGrid } from './WeekGrid.tsx';
import { TimelineRail } from './TimelineRail.tsx'; // @req REQ-GJ-95
import { QuestBoard } from './QuestBoard.tsx'; // @req REQ-GJ-96
import { addDaysIso } from './plannerDates.ts';

type PlannerTab = 'focus' | 'woche' | 'leitstern' | 'ideen' | 'rueckblick';

/**
 * Von aussen anstossbare Zieltabs (derzeit nur der Kalender-Einstieg,
 * REQ-GJ-100): wird GENAU am Offen-Uebergang angewendet, danach gilt wie-
 * der das sitzungspersistente Tab-Gedaechtnis.
 * // @req REQ-GJ-100
 */
export type PlannerInitialTab = PlannerTab; // @req REQ-GJ-100

const TABS: ReadonlyArray<{ id: PlannerTab; label: string; testid?: string }> = [
  { id: 'focus', label: 'Heute im Fokus' },
  { id: 'woche', label: 'Woche', testid: 'nav-tab-woche' },
  { id: 'leitstern', label: 'Leitstern', testid: 'nav-tab-leitstern' }, // @req REQ-GJ-87
  { id: 'ideen', label: 'Ideen', testid: 'nav-tab-ideen' }, // @req REQ-GJ-89
  { id: 'rueckblick', label: 'Rueckblick', testid: 'nav-tab-rueckblick' }, // @req REQ-GJ-93
];

const EMPTY_LINES: Record<'focus' | 'backlog', string> = {
  focus: 'Noch keine Aufgaben — lege deine erste an.',
  backlog: 'Dein Vorrat ist leer.',
};

type BreakdownSource = { kind: 'task'; task: TaskItem } | { kind: 'spark'; spark: SparkEntry };

type Overlay =
  | { mode: 'closed' }
  | { mode: 'create' }
  | { mode: 'edit'; task: TaskItem }
  | { mode: 'goal-create'; presetTitle: string | null; sparkId: string | null }
  | { mode: 'breakdown'; source: BreakdownSource }
  | { mode: 'spark' }
  | { mode: 'weekly-review' } // @req REQ-GJ-86 — ruhige KW-Karte, Esc schliesst
  | { mode: 'split'; task: TaskItem }; // @req REQ-GJ-98 — Quest teilen, Esc schliesst

/** Abschluss-Float im Viewport-Anker der gerade erledigten Karte. */
interface DoneFloat extends FloatDeltaEvent {
  x: number;
  y: number;
}

function labelsEqual(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

/** Titel eines kettenlosen Ankers finden (Funke oder Brocken irgendwo im Staat). */
function chainFallbackTitle(state: ReturnType<typeof useVentureSnapshot>['state'], chainId: string): string | null {
  const spark = state.sparks.find((s) => s.chainId === chainId);
  if (spark !== undefined) return spark.title;
  const anchor = state.tasks.find(
    (t) => t.chainAnchor !== null && t.chainAnchor !== undefined && t.chainAnchor.chainId === chainId,
  );
  return anchor?.title ?? null;
}

/** Zusammengebauter Heute-Fokus: normale Karten + Ketten-Anker mit sichtbaren Schritten. */
type FocusNode =
  | { kind: 'task'; task: TaskItem }
  | {
      kind: 'anchor';
      anchor: TaskItem | null;
      fallbackTitle: string | null;
      group: ChainGroupView;
      steps: ReadonlyArray<TaskItem>;
    };

function composeFocusNodes(state: ReturnType<typeof useVentureSnapshot>['state']): FocusNode[] {
  const groups = selectChainGroups(state); // @req REQ-GJ-92
  const groupById = new Map(groups.map((g) => [g.chainId, g]));
  const processed = new Set<string>();
  const nodes: FocusNode[] = [];
  for (const task of selectTasksByView(state, 'focus')) {
    const link = task.chainLink;
    if (link !== null && link !== undefined) {
      if (link.resting) continue; // ruhende Schritte erscheinen NIE im Heute-Tab // @req REQ-GJ-92
      if (processed.has(link.chainId)) continue;
      const group = groupById.get(link.chainId);
      if (group === undefined) continue;
      if (group.done >= group.total) continue; // komplett durchgezogen — nichts mehr zu sehen
      processed.add(link.chainId);
      nodes.push({
        kind: 'anchor',
        anchor: null,
        fallbackTitle: chainFallbackTitle(state, link.chainId),
        group,
        steps: group.visible,
      });
      continue;
    }
    const anchor = task.chainAnchor;
    if (anchor !== null && anchor !== undefined) {
      if (processed.has(anchor.chainId)) continue;
      processed.add(anchor.chainId);
      const group = groupById.get(anchor.chainId);
      nodes.push({
        kind: 'anchor',
        anchor: task,
        fallbackTitle: null,
        group:
          group ?? { chainId: anchor.chainId, visible: [], restingCount: 0, total: 0, done: 0 },
        steps: group?.visible ?? [],
      });
      continue;
    }
    nodes.push({ kind: 'task', task });
  }
  return nodes;
}

export interface PlannerDrawerProps {
  open: boolean;
  onClose: () => void;
  gate: SenseGate;
  /** Audio-Cue + Funkenpuls (vivid) nach echter Buchung (verdrahtet in JamRoot). */
  onCelebrate: (kind: 'sub' | 'complete') => void;
  /** Ablauf-Chime des Fokus-Timers (JamRoot spielt 'spark.chime'; calm bleibt stumm). // @req REQ-GJ-82 */
  onFocusExpire?: () => void;
  /**
   * Tages-Einstieg (REQ-GJ-100): Zielansicht fuer DEN EINEN Offen-Ueber-
   * gang (Kalender-Einstieg landet im Tab Woche/Flugplan). Danach gilt
   * wieder das sitzungspersistente Tab-Gedaechtnis; ohne Prop verhaelt
   * sich der Drawer exakt wie bisher (Rueckwaerts-Kompatibilitaet).
   * // @req REQ-GJ-100
   */
  initialTabOnOpen?: PlannerInitialTab; // @req REQ-GJ-100
}

export function PlannerDrawer({ open, onClose, gate, onCelebrate, onFocusExpire, initialTabOnOpen }: PlannerDrawerProps) {
  const { state, actions } = useVentureSnapshot();
  // Erstes Oeffnen der Sitzung ohne Voreinstellung im Heute-Fokus; der
  // gewaehlte Tab ueberlebt Schliessen/Neu-Oeffnen (lokaler Zustand).
  const [tab, setTab] = useState<PlannerTab>('focus');
  // Vorrat-Abschnitt startet eingeklappt: der Heute-Fokus bleibt ruhig, der
  // Bestand ist einen Klick entfernt (ebenso sitzungspersistent wie der Tab).
  const [vorratOpen, setVorratOpen] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>({ mode: 'closed' });
  const [doneFloat, setDoneFloat] = useState<DoneFloat | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const floatSeq = useRef(0);
  const ideeInputRef = useRef<HTMLInputElement | null>(null);
  const instant = gate.transitionMs === 0;

  // Tages-Einstieg (REQ-GJ-100): eine von aussen gesetzte Zielansicht wird
  // GENAU am Offen-Uebergang (false -> true) angewendet — danach gilt wie-
  // der das sitzungspersistente Tab-Gedaechtnis (Dock-Oeffnungen springen
  // nicht). Ohne Prop bleibt jeder Pfad exakt wie bisher.
  const prevOpenRef = useRef(open);
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = open;
    if (open && !wasOpen && initialTabOnOpen !== undefined) {
      setTab(initialTabOnOpen); // @req REQ-GJ-100 — Einstieg landet im Flugplan
    }
  }, [open, initialTabOnOpen]);

  // --- Kadenz-Kopf des Heute-Fokus (Staffel A-2) -------------------------------
  const focusSession = useVentureFocus(); // ephemerer Sitzungszustand // @req REQ-GJ-82
  const nowStamp = Date.now();
  const todayIso = dayIsoOf(nowStamp); // @req REQ-GJ-79
  const tomorrowIso = addDaysIso(todayIso, 1); // @req REQ-GJ-79
  const dayLoad = selectDayLoad(state, todayIso); // @req REQ-GJ-80
  const dayMode = effectiveDayMode(state, todayIso); // @req REQ-GJ-79
  const carried = selectCarriedFromYesterday(state, nowStamp); // @req REQ-GJ-81
  const bufferCharges = selectBufferCharges(state); // @req REQ-GJ-85
  // Ausbeute-Desk (UIB-3): die Engine-Domaene entscheidet (simClock-Bridge
  // VOR Date.now), welcher dayKey heute ist; der transparente Tracker lie-
  // fert die gearbeiteten Minuten, der Deckel stammt aus den Parametern.
  // // @req REQ-GJ-107, REQ-GJ-102, REQ-GJ-104, REQ-GJ-106
  const yieldDayKey = todayKeyOf(resolveNowMs(state));
  const workedTodayMin = workedMinutesForDate(state, yieldDayKey);
  const fullYieldCap = pacing.dailyFullYieldMinutes;
  const yieldPct =
    fullYieldCap > 0 ? Math.min(100, Math.round((workedTodayMin / fullYieldCap) * 100)) : 0;
  const yieldReached = workedTodayMin >= fullYieldCap;
  const yieldMeterText = `${workedTodayMin} / ${fullYieldCap} Min. volle Ausbeute — danach Puffer-Ladung${
    yieldReached ? ' — Puffer-Ladung aktiv' : ''
  }`;
  const focusPresets = selectFocusPresets(); // @req REQ-GJ-82
  const spotlightTask =
    focusSession.taskId !== null && focusSession.taskId !== undefined
      ? (state.tasks.find((t) => t.id === focusSession.taskId) ?? null)
      : null;
  const spotlightLive = focusSession.active === true && spotlightTask !== null && spotlightTask.status === 'focus';
  // Heutige Plan-Auswahl fuer das Schichten-Band: Rampenlicht gewinnt, sonst
  // fuehrt die erste offene heutige Aufgabe (ruhende Kettenschritte ruhen).
  const todayPlanned = state.tasks.filter(
    (t) => t.status === 'focus' && t.scheduledDate === todayIso && !(t.chainLink != null && t.chainLink.resting),
  );
  const layerCounts: Record<Layer, number> = { start: 0, kern: 0, ausklang: 0 }; // @req REQ-GJ-79
  for (const planned of todayPlanned) {
    if (planned.layer !== null && planned.layer !== undefined) layerCounts[planned.layer] += 1;
  }
  const layerTarget: TaskItem | null =
    spotlightTask !== null && spotlightTask.status === 'focus' && spotlightTask.scheduledDate === todayIso
      ? spotlightTask
      : (todayPlanned[0] ?? null);

  // Verwaistes Rampenlicht (Aufgabe geloescht/verschoben) still abbauen.
  useEffect(() => {
    if (focusSession.active === true && spotlightTask === null) actions.exitFocus(); // @req REQ-GJ-82
  }, [focusSession.active, spotlightTask, actions]);

  const handleCarryTake = (taskId: string): void => {
    actions.assignToDay(taskId, todayIso); // @req REQ-GJ-79
  };
  const handleCarryShift = (taskId: string): void => {
    actions.assignToDay(taskId, tomorrowIso); // @req REQ-GJ-79
  };
  const handleCarryPark = (taskId: string): void => {
    actions.unassignFromDate(taskId); // @req REQ-GJ-79 — straffrei parken
  };
  const handleLayerPick = (layer: Layer): void => {
    if (layerTarget !== null) actions.setLayer(layerTarget.id, layer); // @req REQ-GJ-79
  };
  const handleToggleFocus = (taskId: string): void => {
    if (state.focusActive === true && state.focusTaskId === taskId) actions.exitFocus(); // @req REQ-GJ-82
    else actions.enterFocus(taskId); // @req REQ-GJ-82
  };
  const handleFocusFinished = (): void => {
    actions.stopFocus(); // Uhr weg, ohne Kosten // @req REQ-GJ-82
    actions.exitFocus(); // Spotlight verlassen, ohne Kosten // @req REQ-GJ-82
  };

  const backlogTasks = selectTasksByView(state, 'backlog');
  const doneTasks = selectTasksByView(state, 'done');
  const previewForTask = (task: TaskItem) => previewTaskRewards(state, task);
  const overlayOpen = overlay.mode !== 'closed';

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

  // Esc-Kaskade (Overlay-im-Drawer): bei offenem Overlay schliesst Esc NUR
  // das Overlay; erst der zweite Esc schliesst den Drawer.
  const handleClose = () => {
    if (overlayOpen) {
      setOverlay({ mode: 'closed' });
      return;
    }
    onClose();
  };

  const handleFormSave = (draft: TaskFormDraft) => {
    if (overlay.mode === 'create') {
      // status bleibt unbesetzt: createTask legt neue Aufgaben im Heute-Fokus an.
      // Die Pflicht-Schaetzung wird ADDITIV durchgereicht (Signatur-Erweiterung
      // der Action, alte Aufrufe unberuehrt). // @req REQ-GJ-94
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
      // Heut-Einplanung (Phase 5A-Naht): direkt nach der Anlage bekommt die
      // frische Quest den heutigen dayKey — ohne Startzeit als Pool-Chip,
      // mit Startzeit zusaetzlich als Block im Raster. Checkbox aus = altes
      // Verhalten (ungeplant). // @req REQ-GJ-95
      if (placed !== undefined && draft.scheduleToday) {
        actions.assignToDay(placed.id, todayIso); // @req REQ-GJ-79, REQ-GJ-95
        if (draft.startMinute !== null) {
          actions.scheduleQuestBlock(placed.id, todayIso, draft.startMinute); // @req REQ-GJ-97, REQ-GJ-95
        }
      }
    } else if (overlay.mode === 'edit') {
      const task = overlay.task;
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
    setOverlay({ mode: 'closed' });
  };

  const handleGoalCreate = (payload: GoalCreateSubmitPayload): GoalCreateSubmitResult => {
    if (overlay.mode === 'goal-create' && overlay.sparkId !== null) {
      // Funke -> Leitstern: EINE komponierte Transaktion im Store. // @req REQ-GJ-89
      const composed = actions.sparkToGoal(overlay.sparkId, payload);
      if (composed.goal.accepted) {
        onCelebrate('sub');
        return { accepted: true, refusalText: null };
      }
      return { accepted: false, refusalText: composed.goal.refusal?.text ?? null };
    }
    const outcome = actions.createGrandGoal(payload); // @req REQ-GJ-87
    if (outcome.accepted) {
      onCelebrate('sub');
      return { accepted: true, refusalText: null };
    }
    return { accepted: false, refusalText: outcome.refusal?.text ?? null };
  };

  const handleBreakdownSubmit = (payload: BreakdownSubmitPayload): BreakdownSubmitResult => {
    if (overlay.mode !== 'breakdown') return { accepted: false, refusalText: null };
    const { source } = overlay;
    const outcome =
      source.kind === 'task'
        ? actions.createChainFromTask(source.task.id, payload.answers) // @req REQ-GJ-91
        : actions.createChainFromSpark(source.spark.id, payload.answers); // @req REQ-GJ-91
    if (!outcome.accepted) {
      return { accepted: false, refusalText: outcome.refusal?.text ?? null };
    }
    // Optionale Zusatzschritte bis zur Kappengrenze — freundliche Ablehnungen
    // oberhalb von maxStepsPerChain werden still ignoriert (kein Drama).
    if (outcome.chainId !== null) {
      for (const title of payload.extraTitles) {
        actions.addChainStep(outcome.chainId, title); // @req REQ-GJ-91
      }
    }
    onCelebrate('sub');
    return { accepted: true, refusalText: null };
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

  const focusNodes = composeFocusNodes(state);

  const breakdownSlotFor = (task: TaskItem): ReactNode | null => {
    // 'Zerlegen' nur fuer echte grosse Brocken ohne bestehende Kette. // @req REQ-GJ-91
    const eligible =
      task.weight === 'big' &&
      (task.chainAnchor == null || task.chainAnchor === undefined) &&
      (task.chainLink == null || task.chainLink === undefined);
    if (!eligible) return null;
    return (
      <button
        type="button"
        data-testid={`breakdown-open-${task.id}`}
        aria-label="In kleine Schritte zerlegen"
        title="In kleine Schritte zerlegen"
        onClick={() => setOverlay({ mode: 'breakdown', source: { kind: 'task', task } })}
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
          instant ? 'transition-none' : 'transition-colors duration-200',
        )}
      >
        <Lightbulb size={13} aria-hidden="true" />
      </button>
    );
  };

  const activeGoalForCreate = state.grandGoals.find((g) => g.status === 'active') ?? null;

  return (
    <>
      <DrawerShell open={open} onClose={handleClose} title="Aufgaben" instant={instant}>
        {!overlayOpen && (
          <>
            <div className="mb-3 flex items-center gap-2">
              <motion.button
                type="button"
                data-testid="planner-new-task"
                onClick={() => setOverlay({ mode: 'create' })}
                whileTap={instant ? undefined : { scale: 0.97 }}
                transition={{ duration: 0.15 }}
                className={cn(
                  'flex h-9 min-w-0 flex-1 items-center justify-center gap-2 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-sm font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]',
                  instant ? 'transition-none' : 'transition-colors duration-200',
                )}
              >
                <Plus size={14} aria-hidden="true" />
                Neue Aufgabe
              </motion.button>
              {/* Funken-Schnellknopf: aus JEDEM Tab heraus bedienbar. // @req REQ-GJ-89 */}
              <motion.button
                type="button"
                data-testid="spark-quick-btn"
                aria-label="Idee parken"
                title="Idee parken (Funke)"
                onClick={() => {
                  if (tab === 'ideen') {
                    ideeInputRef.current?.focus();
                    return;
                  }
                  setOverlay({ mode: 'spark' });
                }}
                whileTap={instant ? undefined : { scale: 0.94 }}
                transition={{ duration: 0.15 }}
                className={cn(
                  'flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-[rgba(167,139,250,0.45)] bg-[rgba(167,139,250,0.1)] px-2.5 text-xs font-medium text-[#A78BFA] hover:bg-[rgba(167,139,250,0.18)]',
                  instant ? 'transition-none' : 'transition-colors duration-200',
                )}
              >
                <Lightbulb size={14} aria-hidden="true" />
                Funke
              </motion.button>
            </div>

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
                    data-testid={entry.testid ?? `planner-tab-${entry.id}`}
                    id={`planner-tab-${entry.id}`}
                    aria-selected={active}
                    aria-controls={`planner-panel-${entry.id}`}
                    tabIndex={active ? 0 : -1}
                    onClick={() => setTab(entry.id)}
                    className={cn(
                      'flex-1 whitespace-nowrap rounded px-1.5 py-1.5 text-[11px]',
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
          </>
        )}

        {overlayOpen ? (
          <div
            role="tabpanel"
            data-testid="planner-overlay-pane"
            className="flex flex-col gap-2"
          >
            {overlay.mode === 'create' || overlay.mode === 'edit' ? (
              <TaskFormDialog
                open
                task={overlay.mode === 'edit' ? overlay.task : null}
                gate={gate}
                previewFor={(weight) => previewWeightRewards(state, weight)}
                onSave={handleFormSave}
                onClose={() => setOverlay({ mode: 'closed' })}
              />
            ) : null}
            {overlay.mode === 'goal-create' && (
              <GoalCreatePane
                gate={gate}
                presetTitle={overlay.presetTitle}
                hasActiveGoal={activeGoalForCreate !== null}
                activeGoalTitle={activeGoalForCreate?.title ?? null}
                onSubmit={handleGoalCreate}
                onClose={() => setOverlay({ mode: 'closed' })}
              />
            )}
            {overlay.mode === 'breakdown' && (
              <BreakdownDialog
                sourceKind={overlay.source.kind}
                sourceTitle={overlay.source.kind === 'task' ? overlay.source.task.title : overlay.source.spark.title}
                gate={gate}
                onSubmit={handleBreakdownSubmit}
                onClose={() => setOverlay({ mode: 'closed' })}
              />
            )}
            {overlay.mode === 'spark' && (
              <SparkQuickCapture actions={actions} gate={gate} onClose={() => setOverlay({ mode: 'closed' })} />
            )}
            {overlay.mode === 'weekly-review' && (
              <WeeklyReviewCard state={state} gate={gate} onClose={() => setOverlay({ mode: 'closed' })} />
            )}
            {overlay.mode === 'split' && (
              <SplitDialog
                open
                task={overlay.task}
                gate={gate}
                baseRewards={previewWeightRewards(state, overlay.task.weight)} // @req REQ-GJ-99 — Modifier-bewusste Basis
                todayIso={todayIso}
                onCancel={() => setOverlay({ mode: 'closed' })}
                onConfirm={(firstMinutes, secondDateKey, secondStartMinute) => {
                  actions.splitQuestBlock(overlay.task.id, firstMinutes, secondDateKey, secondStartMinute); // @req REQ-GJ-98
                  setOverlay({ mode: 'closed' });
                }}
              />
            )}
          </div>
        ) : (
          <div
            role="tabpanel"
            id={`planner-panel-${tab}`}
            aria-labelledby={`planner-tab-${tab}`}
            data-testid={`planner-panel-${tab}`}
            className="flex flex-col gap-2"
          >
            {tab === 'focus' && (
              <>
                {/* Tageslast-Kopf (Staffel A-2): Balken, Modus-Chip, Puffer-
                    Zellen (nur leicht/ruhe) — alles ganzzahlig. // @req REQ-GJ-80, REQ-GJ-85 */}
                <LoadBar
                  load={dayLoad.load}
                  limit={dayLoad.limit}
                  mode={dayMode}
                  charges={bufferCharges}
                  cap={cadenceParams.bufferCell.cap}
                  redeemAllowed={dayMode === 'leicht' || dayMode === 'ruhe'}
                  onRedeem={() => {
                    actions.redeemBuffer(); // @req REQ-GJ-85 — Engine bewacht Modus/Bestand
                  }}
                  gate={gate}
                />
                {/* Ausbeute-Balken (UIB-3): ruhige Klartext-Zeile mit Mini-
                    Streifen unter der Tageslast — wann der Tag volles Gehalt
                    traegt und wann nur noch der Puffer ladet; nie Warnrot,
                    nie Druck, statisch in calm. // @req REQ-GJ-107, REQ-GJ-102, REQ-GJ-104 */}
                <p
                  data-testid="yield-meter"
                  className="flex items-center gap-2 px-1 text-[11px] text-[#94A3B8]"
                >
                  <span className="h-1 w-16 shrink-0 overflow-hidden rounded-full bg-[rgba(148,163,184,0.15)]">
                    <span
                      data-testid="yield-meter-fill"
                      className={cn(
                        'block h-full rounded-full bg-[rgba(56,189,248,0.65)]',
                        instant ? '' : 'transition-all duration-[250ms]',
                      )}
                      style={{ width: `${yieldPct}%` }}
                    />
                  </span>
                  {yieldMeterText}
                </p>
                {/* Ruhige Überladungs-Zeile: violett, nie rot; «Sanft entlasten»
                    schiebt den jüngsten Brocken oder öffnet die Zerlege-Werkbank. // @req REQ-GJ-80, REQ-GJ-84 */}
                <SoftenRow
                  state={state}
                  todayIso={todayIso}
                  overloaded={dayLoad.overloaded}
                  actions={actions}
                  onBreakdown={(taskId) => {
                    const victim = state.tasks.find((t) => t.id === taskId);
                    if (victim !== undefined) setOverlay({ mode: 'breakdown', source: { kind: 'task', task: victim } });
                  }}
                  gate={gate}
                />
                {/* Vortags-Rest: drei straffreiche Wege je Aufgabe, still weg
                    bei Leerstand. // @req REQ-GJ-79, REQ-GJ-81 */}
                <CarryoverSection
                  tasks={carried}
                  onTake={handleCarryTake}
                  onShift={handleCarryShift}
                  onPark={handleCarryPark}
                  gate={gate}
                />
                {/* Frueherer Vorrat-Tab als ruhiger Klappabschnitt am Kopf
                    des Heute-Fokus; Foerderung (Nach Heute) und Zerlegen
                    bleiben voll erhalten. // @req REQ-GJ-61 */}
                <section
                  data-testid="vorrat-collapse"
                  aria-label="Vorrat / Ungeplant"
                  className="mb-1 border-b border-[rgba(148,163,184,0.12)] pb-2"
                >
                  <button
                    type="button"
                    data-testid="vorrat-toggle"
                    aria-expanded={vorratOpen}
                    aria-controls="vorrat-list"
                    onClick={() => setVorratOpen((v) => !v)}
                    className={cn(
                      'flex w-full items-center gap-1.5 rounded px-1 py-1 text-left hover:bg-[rgba(148,163,184,0.08)]',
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
                      Vorrat / Ungeplant
                    </span>
                    <span className="ml-auto text-[11px] tabular-nums text-[#94A3B8]">{backlogTasks.length}</span>
                  </button>
                  {vorratOpen && (
                    <div id="vorrat-list" className="mt-2 flex flex-col gap-2">
                      {backlogTasks.length === 0 ? (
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
                            onEdit={(t) => setOverlay({ mode: 'edit', task: t })}
                            leadingSlot={breakdownSlotFor(task)}
                          />
                        ))
                      )}
                    </div>
                  )}
                </section>
                {/* Schichten-Band: Start/Kern/Ausklang auf der heutigen Auswahl
                    (Rampenlicht, sonst fuehrende heutige Aufgabe). // @req REQ-GJ-79 */}
                <LayerBand target={layerTarget} counts={layerCounts} onSelect={handleLayerPick} gate={gate} />
                {/* Rampenlicht-Kompaktkarte: Titel / Timer / Fertig, straffrei. // @req REQ-GJ-82 */}
                {spotlightLive && spotlightTask !== null && (
                  <FocusCard
                    task={spotlightTask}
                    session={{
                      active: focusSession.active === true,
                      durationMs: focusSession.durationMs,
                      startedAtMs: focusSession.startedAtMs,
                    }}
                    presets={focusPresets}
                    onStart={(minutes) => {
                      actions.startFocus(spotlightTask.id, minutes); // @req REQ-GJ-82
                    }}
                    onStop={() => {
                      actions.stopFocus(); // @req REQ-GJ-82
                    }}
                    onFinish={handleFocusFinished}
                    onExpire={() => {
                      onFocusExpire?.(); // Ablauf-Chime, zentral gegated // @req REQ-GJ-82
                    }}
                    gate={gate}
                  />
                )}
                {/* Zeitstrahl + Quest-Brett (Phase 5A): gemeinsame respon-
                    sive Reihe — mobil Column mit Brett (einklappbar) OBEN,
                    ab lg nebeneinander: Rail links, Brett rechts. Keine
                    Box-in-Box-Verschachtelung. // @req REQ-GJ-95, REQ-GJ-96 */}
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
                  <QuestBoard state={state} actions={actions} gate={gate} dayKey={todayIso} />
                  <div className="order-last min-w-0 lg:order-first lg:flex-1">
                    <TimelineRail
                      state={state}
                      actions={actions}
                      gate={gate}
                      dayKey={todayIso}
                      highlightTaskId={spotlightLive && spotlightTask !== null ? spotlightTask.id : null}
                      onSplitRequest={(t) => setOverlay({ mode: 'split', task: t })} // @req REQ-GJ-98
                    />
                  </div>
                </div>
                {focusNodes.length === 0 ? (
                  <p data-testid="planner-empty-focus" className={emptyBox}>
                    {EMPTY_LINES.focus}
                  </p>
                ) : (
                  focusNodes.map((node, index) =>
                    node.kind === 'task' ? (
                      <TaskCard
                        key={node.task.id}
                        task={node.task}
                        view="focus"
                        preview={previewForTask(node.task)}
                        gate={gate}
                        actions={actions}
                        onBooked={onCelebrate}
                        onCompleteFloat={handleCompleteFloat}
                        onEdit={(t) => setOverlay({ mode: 'edit', task: t })}
                        leadingSlot={breakdownSlotFor(node.task)}
                        onSplit={(t) => setOverlay({ mode: 'split', task: t })} // @req REQ-GJ-98
                        onToggleFocus={handleToggleFocus}
                        spotlit={spotlightLive && node.task.id === focusSession.taskId}
                        dimmed={spotlightLive && node.task.id !== focusSession.taskId}
                        isFirst={index === 0}
                        isLast={index === focusNodes.length - 1}
                      />
                    ) : (
                      <ChainAnchorCard
                        key={node.group.chainId}
                        anchor={node.anchor}
                        fallbackTitle={node.fallbackTitle}
                        group={{
                          chainId: node.group.chainId,
                          total: node.group.total,
                          done: node.group.done,
                          restingCount: node.group.restingCount,
                        }}
                        steps={node.steps}
                        gate={gate}
                        onCompleteStep={(stepId) => {
                          actions.completeTask(stepId); // @req REQ-GJ-92 — Nachruecken regelt die Engine
                          onCelebrate('complete');
                        }}
                        onEdit={(t) => setOverlay({ mode: 'edit', task: t })}
                      />
                    ),
                  )
                )}
              </>
            )}
            {tab === 'woche' && (
              <WeekGrid
                state={state}
                actions={actions}
                gate={gate}
                onBreakdownTask={(taskId) => {
                  const victim = state.tasks.find((t) => t.id === taskId);
                  if (victim !== undefined) setOverlay({ mode: 'breakdown', source: { kind: 'task', task: victim } });
                }}
                breakdownSlotFor={breakdownSlotFor}
                onEditTask={(t) => setOverlay({ mode: 'edit', task: t })}
                 onCompleteFloat={handleCompleteFloat}
                 onCelebrate={onCelebrate}
                 onSplitTask={(t) => setOverlay({ mode: 'split', task: t })} // @req REQ-GJ-98 — Rail-Paritaet im Woche-Tab
               />
            )}
            {tab === 'rueckblick' && (
              <>
                <RueckblickTab
                  state={state}
                  gate={gate}
                  onOpenWeeklyReview={() => setOverlay({ mode: 'weekly-review' })} // @req REQ-GJ-86
                />
                {/* Erledigt-Log haelt seinen Mount unter dem Rueckblick bereit;
                    Staffel B fuellt ihn weiter. */}
                <div data-testid="erledigt-log-mount">
                  <ErledigtLog tasks={doneTasks} previewFor={previewForTask} gate={gate} />
                </div>
              </>
            )}
            {tab === 'leitstern' && (
              <LeitsternTab
                state={state}
                actions={actions}
                gate={gate}
                onCreateRequest={(presetTitle) => setOverlay({ mode: 'goal-create', presetTitle, sparkId: null })}
                onCelebrate={onCelebrate}
              />
            )}
            {tab === 'ideen' && (
              <IdeenTab
                state={state}
                actions={actions}
                gate={gate}
                inputRef={ideeInputRef}
                onBreakdownSpark={(sparkId) => {
                  const spark = state.sparks.find((s) => s.id === sparkId);
                  if (spark !== undefined) setOverlay({ mode: 'breakdown', source: { kind: 'spark', spark } });
                }}
                onMakeGoal={(sparkId) => {
                  const spark = state.sparks.find((s) => s.id === sparkId);
                  if (spark !== undefined) setOverlay({ mode: 'goal-create', presetTitle: spark.title, sparkId });
                }}
              />
            )}
          </div>
        )}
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

/** Funken-Sofort-Erfassung im Drawer (Schnellknopf-Pfad): eine Zeile, Enter
 * parkt, Esc bricht ohne Verlust ab; der Park-Bonus des Tages erscheint als
 * stille Zeile mit warmem Okafor-Spruch. // @req REQ-GJ-89, REQ-GJ-90 */
function SparkQuickCapture(props: {
  actions: ReturnType<typeof useVentureSnapshot>['actions'];
  gate: SenseGate;
  onClose: () => void;
}) {
  const { actions, gate, onClose } = props;
  const instant = gate.transitionMs === 0;
  const warm = gate.floatStyle !== 'static';
  const [draft, setDraft] = useState('');
  const [note, setNote] = useState<{ xp: number; saying: string | null } | null>(null);

  const capture = () => {
    const title = draft.trim();
    if (title.length === 0) return;
    const outcome = actions.captureSpark(title); // @req REQ-GJ-89, REQ-GJ-90
    if (outcome.accepted) {
      setDraft('');
      setNote({ xp: outcome.bonusXp, saying: outcome.saying });
    }
  };

  return (
    <section aria-label="Idee parken" className="flex flex-col gap-3 pt-2">
      <div className="flex items-center gap-2">
        <Lightbulb size={15} className="shrink-0 text-[#A78BFA]" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-[#F1F5F9]">Idee parken</h3>
      </div>
      <input
        data-testid="spark-input"
        type="text"
        autoFocus
        maxLength={120}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            capture();
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          }
        }}
        placeholder="Idee parken..."
        aria-label="Idee parken"
        className="w-full rounded-md border border-[rgba(148,163,184,0.18)] bg-[#0B0F17]/60 px-2.5 py-2 text-sm text-[#F1F5F9] outline-none placeholder:text-[#64748B] focus:border-[#38BDF8]"
      />
      {note !== null && (
        <p role="status" className="text-[11px] leading-snug text-[#94A3B8]">
          {note.xp > 0 && (
            <span className={cn('mr-1.5 font-medium', warm ? 'text-[#F59E0B]' : 'text-[#38BDF8]')}>+{note.xp} XP</span>
          )}
          {note.saying ?? 'Geparkt.'}
        </p>
      )}
      <p className="text-[11px] text-[#94A3B8]">Enter parket den Funken — Esc kehrt ruhig zurück.</p>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className={cn(
            'rounded-md border border-[rgba(148,163,184,0.12)] px-3 py-1.5 text-xs text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          Fertig
        </button>
      </div>
    </section>
  );
}

/** Wochen-Rueckblick-Karte (Staffel B): KW-Fortschritt 0..Schwelle als
 * ruhige Punkt-Reihe (calm voellig statisch), kurzer wertschaetzender Ton,
 * Esc schliesst ueber die Drawer-Kaskade. // @req REQ-GJ-86 */
function WeeklyReviewCard(props: {
  state: ReturnType<typeof useVentureSnapshot>['state'];
  gate: SenseGate;
  onClose: () => void;
}) {
  const { state, gate, onClose } = props;
  const instant = gate.transitionMs === 0;
  const threshold = cadenceParams.weeklyCapsule.thresholdBalancedDays; // @req REQ-GJ-86
  const reached = Math.trunc(selectWeeksReviewState(state, Date.now())); // @req REQ-GJ-86 — ganzzahlig 0..Schwelle
  return (
    <section
      role="dialog"
      aria-label="Wochenrückblick"
      data-testid="weekly-review-modal"
      className="flex flex-col gap-3 rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/95 p-4 backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#F1F5F9]">Wochenrückblick</h3>
        <button
          type="button"
          data-testid="weekly-review-close"
          aria-label="Schliessen"
          autoFocus
          onClick={onClose}
          className={cn(
            'flex h-7 w-7 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          <X size={13} aria-hidden="true" />
        </button>
      </div>
      <p className="text-[11px] text-[#94A3B8]">
        <span data-testid="weekly-review-count" className="font-medium tabular-nums text-[#F1F5F9]">
          {reached} von {threshold}
        </span>{' '}
        ausgewogenen Tagen diese Woche.
      </p>
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {Array.from({ length: threshold }, (_, i) => (
          <span
            key={i}
            className={cn(
              'h-2 w-2 rounded-full',
              i < reached ? 'bg-[#38BDF8]' : 'border border-[rgba(148,163,184,0.3)]',
            )}
          />
        ))}
      </div>
      <p className="text-[11px] leading-snug text-[#94A3B8]">
        Ausgewogene Tage füllen die Kapsel der Woche — jeder zählt, keiner verfällt.
      </p>
      <div className="flex items-center justify-end">
        <button
          type="button"
          onClick={onClose}
          className={cn(
            'rounded-md border border-[rgba(148,163,184,0.12)] px-3 py-1.5 text-xs text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          Fertig
        </button>
      </div>
    </section>
  );
}
