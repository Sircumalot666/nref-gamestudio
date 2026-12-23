// TimelineRail — vertikaler Zeitstrahl des Heute-Tabs (Phase 5A, W5):
// 06:00-22:00 (ausschliesslich aus config.jamParameters.timeblocks gelesen),
// Stunden-Gutter links, 30-Min-Slot-Zellen als Drop-Ziele rechts. Geplante
// Bloecke DES gewaehlten Tages (scheduledDate == dayKey, startMinute gesetzt,
// offen, nicht ruhend) liegen absolut und DAUERPROPORTIONAL — ein 5-Stunden-
// Block nimmt sichtbar den halben Tag ein. Zwei gleichberechtigte Wege:
// HTML5-Drag-and-Drop (Idiom aus WeekGrid: text/plain-Transfer, move-Effekt)
// und volle Klick-Steuerung je Block (‹ ›-Paare +-30 Min, geclampt in die
// Tagesbounds; natives <select> 06:00..21:30 im 30er-Raster). Der Pool
// "Ohne Zeit" unter dem Strahl listet Tagesaufgaben ohne Startminute —
// draggable MIT Klick-Fallback (sanfter Morgen-Anker 09:00). `Rest nach-
// schieben` nimmt den fruehesten offenen Block und schickt alles Spaetere
// weich +30 Min hinterher — ohne Marke, ohne Strafe (NREF-Fristenregel).
// Farben streng nach DESIGN_SYSTEM.md: #121826-Karte, Slate-Rand, #38BDF8
// dezent, Kategorie-Nuancen kuehl und ruhig (kein Amber, kein Rot). Keine
// Emojis, Lucide-Icons, ganzzahlige Anzeigen (Floor). SensoryMatrix: calm
// voellig statisch (keine Hover-Lifts, transition-none), balanced sanfte
// 250-ms-Uebergaenge auf Position/Farbe/Schatten, vivid zusaetzlich dein
// Glow auf dem AKTIVEN Block (Rampenlicht-Task). Keine Phase-5B-Elemente
// (kein Starten-Knopf, kein Countdown). Phase 5A (UI-4): Bloecke ab der
// doppelten Mindestteillaenge tragen klein und IMMER sichtbar den Scheren-
// Knopf `Teilen` in der Blockecke — ein Hook, dessen Callback der Drawer
// als Split-Dialog bedient; calm bleibt ohne Hover-Gimmick. Phase 5B: jeder
// Block traegt zusaetzlich den PROMINENTEN `Starten`-Knopf (Akzentton) —
// Klick startet den Mission-Run; bei Annahme stoest die Rail den Minimie-
// rungs-Kanal an (Drawer schliesst, Missions-Leiste uebernimmt).
// // @req REQ-GJ-95, REQ-GJ-97, REQ-GJ-98, REQ-GJ-107

import { useState, type ChangeEvent as ReactChangeEvent, type DragEvent as ReactDragEvent } from 'react';
import { CalendarPlus, ChevronLeft, ChevronRight, Clock, FastForward, GripVertical, Play, Scissors } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import { timeblocks } from '../../config/jamParameters.ts';
import { effectiveEstimateMin } from '../../engine/venture/schedule.ts';
import type { TaskItem, VentureState } from '../../engine/ventureTypes.ts';
import { BlockDetail } from './BlockDetail.tsx'; // @req REQ-GJ-62, REQ-GJ-97 — Klapp-Detail je Block
import { QUEST_ROUTINE_DRAG_TYPE } from './QuestBoard.tsx'; // @req REQ-GJ-96 — Kennzeichen-Payload
import { MISSION_RUN_ACCEPTED_EVENT } from '../stage/MissionBar.tsx'; // @req REQ-GJ-107 — Minimierungs-Kanal

/**
 * Pixeldichte des Strahls in CSS-Pixeln je Minute — reine LESBARKEITS-
 * groesse der Praesentation, kein Balance-Param (Oekonomie liegt allein
 * in jamParameters.ts). 1.25 px/Min => 16 h Spanne = 1200 px Gesamthoehe.
 */
const PX_PER_MINUTE = 1.25; // Praesentation, kein Balance-Param

/** Kategorie-Nuancen: kuehle Familie, ruhige Saettigung, kein Alarmton. */
const CATEGORY_TINT: Record<TaskItem['category'], string> = {
  Arbeit: '#38BDF8', // kuehles Cyan — Primaer-Akzent // @req REQ-GJ-95
  Studium: '#A78BFA', // ruhiges Violett
  Alltag: '#94A3B8', // Slate — fluesternde Nuance
  Projekt: '#7DD3FC', // helles Himmels-Cyan
};

/** HH:MM-Label einer Tagesminute (ganzzahlig, null-gepolstert). */
function hhmm(totalMinute: number): string {
  const safe = Math.max(0, Math.floor(totalMinute)); // ganzzahlig // @req REQ-GJ-95
  const hour = Math.floor(safe / 60);
  const minute = safe % 60;
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
}

/** Kompakter Testid-Stempel HHMM (ohne Doppelpunkt, z. B. 0900). */
function hhmmStamp(totalMinute: number): string {
  return hhmm(totalMinute).replace(':', '');
}

export interface TimelineRailProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  /** Gewaehlter Kalendertag (ISO-dayKey, identisch zu scheduledDate). // @req REQ-GJ-95 */
  dayKey: string;
  /**
   * Optionaler Testid des aeusseren Rahmens (Phase 5A, UI-5): Dieselbe
   * Rail-KOMPONENTE haengt im Heute-Tab UND gebunden an den gewaehlten
   * Tag im Woche-Tab. Bewusste Wahl: Die INNERHALB der Rail verwendeten
   * `tl-*`-Praefixe bleiben in beiden Instanzen GLEICH (E2E-Selektoren
   * funktionieren unverwechselt, da immer nur ein Tab-Panel gleichzeitig
   * gemountet ist); nur der aeussere Rahmen ist konfigurierbar, damit
   * keine doppelten Section-Testids entstehen koennen.
   * // @req REQ-GJ-95
   */
  outerTestId?: string;
  /** Aktiver Block (Rampenlicht-Task) fuer den dezenten vivid-Glow. // @req REQ-GJ-95 */
  highlightTaskId: string | null;
  /**
   * `Teilen`-Hook (Phase 5A, UI-4): Bloecke ab der doppelten Mindestteil-
   * laenge bekommen den kleinen Scheren-Knopf in der Blockecke; der Drawer
   * oeffnet darauf hin den Split-Dialog. Ohne Prop rendert die Rail exakt
   * wie bisher (Rueckwaarts-Kompatibilitaet).
   * // @req REQ-GJ-98
   */
  onSplitRequest?: (task: TaskItem) => void; // @req REQ-GJ-98
  /**
   * Optionaler Start-Hook (Phase 6, UI-3): feuert NACH erfolgter Run-Annahme
   * (startMissionRun accepted) — die Cockpit-Bruecke wechselt daraus die
   * Sicht zur Werkstatt-Buehne. Die interne Startlogik bleibt unveraendert;
   * der Startlauf lebt ausschliesslich hier in `startRun` (eine Stelle).
   * // @req REQ-GJ-110a
   */
  onRequestWorkshopStart?: (taskId: string) => void; // @req REQ-GJ-110a
  /**
   * Optionale Praesentations-Dichte (Phase 6, UI-3): Pixel je Minute des
   * Strahls — grosszugige Tages-Ansicht im Cockpit-Tab; ohne Prop gilt die
   * bewaehrte Drawer-Dichte. Rein lesbar, kein Balance-Param.
   * // @req REQ-GJ-110a
   */
  pxPerMinute?: number; // @req REQ-GJ-110a
}

/**
 * Lokales Abbild der Brett-Raster-Ordnung (Identitaet zur Engine):abrundend
 * aufs Raster, Untergrenze Tagesbeginn, Obergrenze dort, wo die eigene
 * Dauer noch vor Tagesende abschliesst. Rein praesentativ — die Engine
 * klampft unabhaengig davon ein zweites Mal sanft nach.
 * // @req REQ-GJ-95
 */
function clampStart(requestedMinute: number, durationMin: number): number {
  const gran = Math.max(1, Math.floor(timeblocks.slotGranularityMin)); // @req REQ-GJ-95
  const earliest = Math.floor(timeblocks.dayStartMinute); // @req REQ-GJ-95 (06:00)
  const latest = Math.floor(timeblocks.dayEndMinute); // @req REQ-GJ-95 (22:00)
  const duration = Math.max(1, Math.ceil(Number.isFinite(durationMin) ? durationMin : 1)); // @req REQ-GJ-94
  const requested = Number.isFinite(requestedMinute) ? Math.floor(requestedMinute) : earliest; // @req REQ-GJ-95
  const snapped = Math.floor(requested / gran) * gran; // Abrunden aufs Raster // @req REQ-GJ-95
  const latestFit = Math.floor((latest - duration) / gran) * gran; // Ende <= 22:00 // @req REQ-GJ-95
  const upper = Math.max(earliest, latestFit); // Dauer-Overflow: sanfter Morgen-Anker // @req REQ-GJ-95
  return Math.min(Math.max(snapped, earliest), upper); // @req REQ-GJ-95
}

export function TimelineRail({ state, actions, gate, dayKey, highlightTaskId, onSplitRequest, outerTestId, onRequestWorkshopStart, pxPerMinute }: TimelineRailProps) {
  const instant = gate.transitionMs === 0; // calm: alles statisch // @req REQ-GJ-95
  const ppm = Math.max(0.1, pxPerMinute ?? PX_PER_MINUTE); // Praesentation, kein Balance-Param // @req REQ-GJ-110a
  const gran = Math.max(1, Math.floor(timeblocks.slotGranularityMin)); // @req REQ-GJ-95
  const dayStart = Math.floor(timeblocks.dayStartMinute); // 06:00 // @req REQ-GJ-95
  const dayEnd = Math.floor(timeblocks.dayEndMinute); // 22:00 // @req REQ-GJ-95
  const spanMin = Math.max(gran, dayEnd - dayStart); // ganzzahlige Spanne // @req REQ-GJ-95
  const spanPx = Math.round(spanMin * ppm); // Praesentation, kein Balance-Param // @req REQ-GJ-110a
  const scaleY = spanPx / spanMin; // px je Minute (praesentativ)

  // Raster-Zellen und Stundenmarken rein aus den Parametern abgeleitet.
  const slotMinutes: number[] = [];
  for (let minute = dayStart; minute < dayEnd; minute += gran) slotMinutes.push(minute); // @req REQ-GJ-95
  const hourMarks: number[] = [];
  for (let minute = dayStart; minute <= dayEnd; minute += 60) hourMarks.push(minute); // @req REQ-GJ-95
  const selectOptions: number[] = [];
  for (let minute = dayStart; minute <= dayEnd - gran; minute += gran) selectOptions.push(minute); // 06:00..21:30 // @req REQ-GJ-95

  // Bloecke des Tages: offen, taggleich, mit Startminute — aufsteigend.
  const isOpenOfDay = (task: TaskItem): boolean =>
    task.status !== 'done' && // @req REQ-GJ-95
    task.scheduledDate === dayKey && // @req REQ-GJ-95
    !(task.chainLink !== null && task.chainLink !== undefined && task.chainLink.resting); // ruhend ruht
  const dayBlocks = state.tasks
    .filter((task) => isOpenOfDay(task) && task.startMinute !== null && task.startMinute !== undefined) // @req REQ-GJ-97
    .sort((a, b) => {
      const startDiff = (a.startMinute ?? 0) - (b.startMinute ?? 0); // @req REQ-GJ-95
      if (startDiff !== 0) return startDiff;
      return a.id.localeCompare(b.id); // deterministische Feinordnung
    });
  const poolTasks = state.tasks.filter((task) => isOpenOfDay(task) && (task.startMinute === null || task.startMinute === undefined)); // @req REQ-GJ-95

  // Lokaler Drag-Zustand (sitzungsbezogen, bewusst NICHT persistiert).
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);

  const startDrag = (event: ReactDragEvent<HTMLElement>, taskId: string): void => {
    event.dataTransfer.setData('text/plain', taskId); // @req REQ-GJ-95 — WeekGrid-Idiom
    event.dataTransfer.effectAllowed = 'move';
    setDragTaskId(taskId);
  };

  const endDrag = (): void => {
    setDragTaskId(null);
    setDragOverSlot(null);
  };

  const scheduleAt = (taskId: string, slotMinute: number): void => {
    actions.scheduleQuestBlock(taskId, dayKey, slotMinute); // @req REQ-GJ-97 — Engine klampft sanft
  };

  const handleDrop = (event: ReactDragEvent<HTMLDivElement>, slotMinute: number): void => {
    event.preventDefault();
    // Routine-Drop vom Quest-Brett (Kennzeichen-Payload): identische Engine-
    // Abholung wie der 1-Klick — Instanz entsteht, Vorlage bleibt bestehen.
    // Fallback-Kanal: praefixierter text/plain ('quest-template:<id>') wird
    // ebenso als Routine gelesen; nackter text/plain bleibt Task-Id. // @req REQ-GJ-96
    let routineTemplateId = event.dataTransfer.getData(QUEST_ROUTINE_DRAG_TYPE); // @req REQ-GJ-96
    if (routineTemplateId === '') {
      const plain = event.dataTransfer.getData('text/plain'); // @req REQ-GJ-96
      if (plain.startsWith('quest-template:')) routineTemplateId = plain.slice('quest-template:'.length); // @req REQ-GJ-96
    }
    setDragTaskId(null);
    setDragOverSlot(null);
    if (routineTemplateId !== '') {
      actions.claimQuestFromBoard(routineTemplateId, dayKey, slotMinute); // @req REQ-GJ-96
      return;
    }
    const droppedId = event.dataTransfer.getData('text/plain') || dragTaskId; // @req REQ-GJ-95
    if (droppedId !== null && droppedId !== '') scheduleAt(droppedId, slotMinute); // @req REQ-GJ-97
  };

  const stepBlock = (task: TaskItem, direction: -1 | 1): void => {
    const duration = effectiveEstimateMin(task); // @req REQ-GJ-94
    const current = task.startMinute ?? timeblocks.defaultStartMinute; // @req REQ-GJ-95
    const next = clampStart(current + direction * gran, duration); // +-30 Min, geclampt // @req REQ-GJ-95
    if (next !== current) scheduleAt(task.id, next); // @req REQ-GJ-97
  };

  const handleSelectChange = (task: TaskItem, event: ReactChangeEvent<HTMLSelectElement>): void => {
    const picked = Number.parseInt(event.target.value, 10); // ganzzahlig // @req REQ-GJ-95
    if (Number.isFinite(picked)) scheduleAt(task.id, clampStart(picked, effectiveEstimateMin(task))); // @req REQ-GJ-97
  };

  const handlePoolActivate = (taskId: string): void => {
    scheduleAt(taskId, timeblocks.defaultStartMinute); // Klick-Fallback: sanfter 09:00-Anker // @req REQ-GJ-95
  };

  /**
   * Run-Start aus dem Block (Phase 5B): die Aktion ist syn-by-design — der
   * Outcome liegt sofort vor; bei Annahme (outcome ok) stoesst die Rail den
   * Minimierungs-Kanal an, woraufhin JamRoot den Planer-Drawer schliesst.
   * // @req REQ-GJ-107
   */
  const startRun = (task: TaskItem): void => {
    const outcome = actions.startMissionRun(task.id); // @req REQ-GJ-107 — Await-Aequivalent: synchroner Outcome
    if (outcome.accepted) {
      window.dispatchEvent(new CustomEvent(MISSION_RUN_ACCEPTED_EVENT)); // @req REQ-GJ-107 — Drawer minimiert
      onRequestWorkshopStart?.(task.id); // @req REQ-GJ-110a — Bruecke feuert nur nach Annahme
    }
  };

  // Genau EIN Run gleichzeitig: solange einer laeuft, bleiben die Starten-
  // Knoepfe friedlich deaktiviert (freundliche Verweigerung vermeiden).
  // // @req REQ-GJ-107
  const runBusy = state.activeRun !== null && state.activeRun !== undefined; // @req REQ-GJ-107

  // Detail-Chevrons nur im Tageskontext: Heute-Tab der Drawer (aeusserer
  // Rahmen unkonfiguriert) und Cockpit-Tag-Tab; die Wochen-Uebersicht bleibt
  // bewusst kompakt ohne Panels. // @req REQ-GJ-97
  const detailsEnabled = outerTestId === undefined || outerTestId === 'timeline-cockpit-tag'; // @req REQ-GJ-97

  // Rest nachschieben: fruehester offener Block des Tages ist der Anker;
  // alles Gleichzeitige und Spaetere wandert weich um ein Raster nach hinten.
  const restPushEnabled = dayBlocks.length > 0; // @req REQ-GJ-95
  const handleRestPush = (): void => {
    const anchor = dayBlocks[0]?.startMinute;
    if (anchor === null || anchor === undefined) return; // @req REQ-GJ-95 — kein Block: still tun
    actions.cascadeShiftDayBlocks(dayKey, anchor, gran); // @req REQ-GJ-97 — ohne Strafe, ohne Verlust
  };

  return (
    <section data-testid={outerTestId ?? 'timeline-heute'} aria-label="Zeitstrahl" className="min-w-0">
      {/* Kopfzeile: stummer Titel + Zaehler + der eine 1-Klick-Zug */}
      <div className="flex items-center gap-1.5">
        <Clock size={13} aria-hidden="true" className="shrink-0 text-[#94A3B8]" />
        <span className="text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">Zeitstrahl</span>
        <span
          title="Geplante Bloecke des Tages"
          className="rounded border border-[rgba(148,163,184,0.12)] px-1 text-[10px] tabular-nums text-[#94A3B8]"
        >
          {dayBlocks.length} {/* ganzzahlig // @req REQ-GJ-95 */}
        </span>
        <button
          type="button"
          data-testid="tl-rest-push"
          aria-label="Rest nachschieben"
          title="Den Rest ab dem fruehesten Block weich 30 Minuten nach hinten schieben."
          disabled={!restPushEnabled}
          onClick={handleRestPush}
          className={cn(
            'ml-auto flex h-6 shrink-0 items-center gap-1 rounded-md border border-[rgba(148,163,184,0.12)] px-1.5 text-[10px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-40',
            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
            instant ? 'transition-none' : 'transition-colors duration-[250ms]',
          )}
        >
          <FastForward size={11} aria-hidden="true" />
          Rest nachschieben
        </button>
      </div>

      {/* Responsiver Leib: mobil Strahl in voller Breite, Pool darunter;
          ab sm Nebeneinander — Strahl links, Pool rechts. // @req REQ-GJ-95 */}
      <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-start">
        {/* Strahlkoerper: Gutter + Track, gemeinsam scrollbar (max ~60 vh). */}
        <div className="min-w-0 sm:max-w-[62%] sm:flex-1">
          {/* W5 (REQ-GJ-119): oberes Polster gibt dem 06:00-Label Raum — die
              Half-Translate-Marke wurde zuvor vom Scrollrand angeschnitten. */}
          <div className="max-h-[60vh] overflow-y-auto pb-1 pr-1 pt-2">
            <div className="flex min-w-0">
          {/* Stunden-Gutter: HH:MM je volle Stunde, gleicher Massstab. */}
          <div className="relative w-9 shrink-0 sm:w-10" style={{ height: spanPx }}>
            {hourMarks.map((minute) => (
              <span
                key={minute}
                className="absolute right-1 -translate-y-1/2 text-[10px] tabular-nums text-[rgba(148,163,184,0.6)]"
                style={{ top: Math.round(((minute - dayStart) / spanMin) * spanPx) }} // ganzzahlig // @req REQ-GJ-95
              >
                {hhmm(minute)}
              </span>
            ))}
          </div>

          {/* Track: 30-Min-Slot-Zellen als Drop-Ziele + absolute Bloecke. */}
          <div
            className="relative min-w-0 flex-1 rounded-md border border-[rgba(148,163,184,0.12)] bg-[#0B0F17]/40"
            style={{ height: spanPx }}
          >
            {slotMinutes.map((slotMinute, index) => {
              const cellTop = Math.round((index / slotMinutes.length) * spanPx); // exakte Partition // @req REQ-GJ-95
              const cellBottom = Math.round(((index + 1) / slotMinutes.length) * spanPx);
              const isActiveDrop = dragOverSlot === slotMinute && dragTaskId !== null;
              return (
                <div
                  key={slotMinute}
                  data-testid={`tl-slot-${hhmmStamp(slotMinute)}`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                    setDragOverSlot(slotMinute);
                  }}
                  onDragLeave={(event) => {
                    if (
                      dragOverSlot === slotMinute &&
                      !(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))
                    ) {
                      setDragOverSlot(null);
                    }
                  }}
                  onDrop={(event) => handleDrop(event, slotMinute)} // @req REQ-GJ-97
                  className={cn(
                    'absolute inset-x-0 border-t border-dashed border-[rgba(148,163,184,0.08)]',
                    isActiveDrop && 'bg-[rgba(56,189,248,0.07)] [box-shadow:inset_0_0_0_1px_rgba(56,189,248,0.35)]',
                    instant ? 'transition-none' : 'transition-colors duration-[250ms]',
                  )}
                  style={{ top: cellTop, height: cellBottom - cellTop }} // ganzzahlig // @req REQ-GJ-95
                />
              );
            })}

            {/* Bloecke: dauerproportional, kategorial getönt, klick-steuerbar. */}
            {dayBlocks.map((task) => {
              const start = task.startMinute ?? dayStart; // gefiltert: immer gesetzt // @req REQ-GJ-97
              const duration = effectiveEstimateMin(task); // @req REQ-GJ-94
              const top = Math.round((start - dayStart) * scaleY); // ganzzahlig // @req REQ-GJ-95
              const height = Math.max(28, Math.round(duration * scaleY)); // sichtbares Minimum // @req REQ-GJ-95
              const tint = CATEGORY_TINT[task.category]; // ruhige Kategorie-Nuance // @req REQ-GJ-95
              const glowing = gate.salience && highlightTaskId === task.id; // vivid: dezenter Glow // @req REQ-GJ-95
              const currentValue = clampStart(start, duration); // Raster-Mitgliedschaft garantieren
              const splitOk = duration >= Math.floor(timeblocks.splitMinPartMin) * 2; // >= 30 via Params // @req REQ-GJ-98
              const hasChecks = task.checklist.length > 0; // Detail nur mit echten Unterpunkten // @req REQ-GJ-62
              return (
                <div
                  key={task.id}
                  draggable
                  onDragStart={(event) => startDrag(event, task.id)} // @req REQ-GJ-95
                  onDragEnd={endDrag}
                  data-testid={`tl-block-${task.id}`}
                  className={cn(
                    'absolute inset-x-1 z-10 rounded-md border bg-[#121826] shadow-sm',
                    glowing
                      ? 'border-[rgba(56,189,248,0.45)] shadow-[0_0_12px_rgba(56,189,248,0.3)]'
                      : 'border-[rgba(148,163,184,0.12)]',
                    instant ? 'transition-none' : 'transition-[top,height,box-shadow,border-color] duration-[250ms]',
                  )}
                  style={{ top, height, zIndex: 10 + Math.round((start - dayStart) / 60) }} // ganzzahlig
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 w-0.5 rounded-l-md"
                    style={{ backgroundColor: tint }} // @req REQ-GJ-95
                  />
                  <div className="flex h-full min-h-0 items-center gap-1 pl-2 pr-1">
                    <GripVertical size={11} aria-hidden="true" className="shrink-0 cursor-grab text-[rgba(148,163,184,0.55)]" />
                    <span className="min-w-0 truncate text-[11px] text-[#F1F5F9]" title={task.title}>
                      {task.title}
                    </span>
                    <span
                      title="Geschaetzte Dauer"
                      className="shrink-0 rounded border border-[rgba(148,163,184,0.12)] px-1 text-[10px] tabular-nums text-[#94A3B8]"
                    >
                      {hhmm(Math.floor(duration))} {/* HH:MM-Dauer-Chip, ganzzahlig // @req REQ-GJ-95 */}
                    </span>
                    <div className="ml-auto flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        data-testid={`run-start-${task.id}`}
                        aria-label="Mission starten"
                        title="Mission starten"
                        disabled={runBusy}
                        onClick={() => startRun(task)}
                        className={cn(
                          'mr-1 flex h-5 items-center gap-1 rounded border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.14)] px-1.5 text-[10px] font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.22)] disabled:cursor-not-allowed disabled:opacity-40',
                          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                          instant ? 'transition-none' : 'transition-colors duration-[250ms]',
                        )}
                      >
                        <Play size={10} aria-hidden="true" />
                        Starten
                      </button>
                      <button
                        type="button"
                        data-testid={`tl-step-minus-${task.id}`}
                        aria-label={`${task.title}: Start 30 Minuten früher`}
                        title="30 Minuten früher"
                        onClick={() => stepBlock(task, -1)}
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                          instant ? 'transition-none' : 'transition-colors duration-[250ms]',
                        )}
                      >
                        <ChevronLeft size={10} aria-hidden="true" />
                      </button>
                      <select
                        data-testid={`tl-time-select-${task.id}`}
                        aria-label={`${task.title}: Startzeit wählen`}
                        title="Startzeit wählen"
                        value={currentValue}
                        onChange={(event) => handleSelectChange(task, event)}
                        className={cn(
                          'h-5 w-[46px] cursor-pointer appearance-none rounded border border-[rgba(148,163,184,0.12)] bg-[#0B0F17]/60 px-1 text-right text-[10px] tabular-nums text-[#94A3B8] outline-none hover:text-[#F1F5F9] focus:border-[#38BDF8]',
                          'focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                          instant ? 'transition-none' : 'transition-colors duration-[250ms]',
                        )}
                      >
                        {selectOptions.map((option) => (
                          <option key={option} value={option} className="bg-[#1A2234]">
                            {hhmm(option)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        data-testid={`tl-step-plus-${task.id}`}
                        aria-label={`${task.title}: Start 30 Minuten später`}
                        title="30 Minuten später"
                        onClick={() => stepBlock(task, 1)}
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                          instant ? 'transition-none' : 'transition-colors duration-[250ms]',
                        )}
                      >
                        <ChevronRight size={10} aria-hidden="true" />
                      </button>
                      {splitOk && onSplitRequest !== undefined && (
                        <button
                          type="button"
                          data-testid={`split-open-${task.id}`}
                          aria-label="Quest teilen"
                          title="Quest teilen"
                          onClick={() => onSplitRequest(task)} // @req REQ-GJ-98
                          className={cn(
                            'flex h-5 w-5 items-center justify-center rounded text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                            instant ? 'transition-none' : 'transition-colors duration-[250ms]',
                          )}
                        >
                          <Scissors size={10} aria-hidden="true" />
                        </button>
                      )}
                      {detailsEnabled && hasChecks && (
                        <BlockDetail
                          task={task}
                          gate={gate}
                          onToggle={(taskId, idx) => {
                            const item = task.checklist[idx];
                            if (item !== undefined) actions.checkSubItem(taskId, item.id); // @req REQ-GJ-62 — Engine buchtet (+10/+5 engine-seitig)
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>

      {/* Pool "Ohne Zeit": Tagesaufgaben ohne Startminute — draggable +
          Klick-Fallback; ruhige Leermelde ohne Drama. // @req REQ-GJ-95 */}
      <aside aria-label="Ohne Zeit" className="min-w-0 sm:w-[170px] sm:shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-medium uppercase tracking-wide text-[#94A3B8]">Ohne Zeit</span>
          <span className="text-[10px] tabular-nums text-[#94A3B8]">{poolTasks.length}</span>
        </div>
        {poolTasks.length === 0 ? (
          <p className="mt-1 rounded-md border border-dashed border-[rgba(148,163,184,0.2)] px-3 py-2 text-center text-[11px] text-[#94A3B8]">
            Nichts offen.
          </p>
        ) : (
          <div className="mt-1 flex flex-wrap gap-1.5">
            {poolTasks.map((task) => (
              <div
                key={task.id}
                draggable
                data-testid={`tl-pool-chip-${task.id}`} // @req REQ-GJ-95 — Vertrag der Bestandssuiten (Drag + Chip-Klick)
                role="button"
                aria-label={`${task.title} um 09:00 einplanen`}
                title="Hierher ziehen oder anklicken - landet sanft um 09:00."
                tabIndex={0}
                onDragStart={(event) => startDrag(event, task.id)} // @req REQ-GJ-95
                onDragEnd={endDrag}
                onClick={() => handlePoolActivate(task.id)} // Klick-Fallback wie frueher // @req REQ-GJ-95
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    handlePoolActivate(task.id); // @req REQ-GJ-95 — Tastaturvertrag
                  }
                }}
                className="flex cursor-pointer items-center gap-1 rounded-md border border-[rgba(148,163,184,0.12)] bg-[#121826]/80 px-1.5 py-1 hover:bg-[rgba(148,163,184,0.08)]"
              >
                <GripVertical size={11} aria-hidden="true" className="shrink-0 cursor-grab text-[rgba(148,163,184,0.55)]" />
                <span className="min-w-0 max-w-[110px] truncate text-[11px] text-[#F1F5F9]" title={task.title}>{task.title}</span>
                <span className="shrink-0 rounded border border-[rgba(148,163,184,0.12)] px-1 text-[10px] tabular-nums text-[#94A3B8]">
                  {Math.floor(effectiveEstimateMin(task))} Min {/* ganzzahlig // @req REQ-GJ-94 */}
                </span>
                {/* Politik F1: sichtbarer 1-Klick-Weg aus dem OHNE-ZEIT-Regal
                    in einen startbaren Block (09:00-Anker, wie bisher). Die
                    Affordaenz war vorher unsichtbar (Hover-Title only) — ein
                    Blindspieler fand den Weg zu den Marken nie.
                    // @req REQ-TCG-01 */}
                <button
                  type="button"
                  data-testid={`tl-pool-today-${task.id}`}
                  aria-label={`${task.title} heute einplanen`}
                  title="Heute einplanen — danach erscheint Starten am Block"
                  onClick={(event) => {
                    event.stopPropagation(); // @req REQ-TCG-01 — kein Doppel-Schedule via Chip-Klick
                    handlePoolActivate(task.id); // @req REQ-GJ-95, REQ-TCG-01
                  }}
                  className={cn(
                    'flex shrink-0 items-center gap-0.5 rounded border border-[rgba(56,189,248,0.5)] bg-[rgba(56,189,248,0.12)] px-1.5 py-0.5 text-[10px] font-medium text-[#38BDF8]',
                    'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                    instant ? 'transition-none' : 'transition-colors duration-[250ms] hover:bg-[rgba(56,189,248,0.2)]',
                  )}
                >
                  <CalendarPlus size={10} aria-hidden="true" />
                  Heute
                </button>
              </div>
            ))}
          </div>
        )}
      </aside>
      </div>
    </section>
  );
}
