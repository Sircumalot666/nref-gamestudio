// TaskFormDialog — Erstellen & Bearbeiten einer Aufgabe als Dialog im
// Planer-Drawer: Titel (Pflicht, max 80 Zeichen), Kategorie- (4 Segmente)
// und Gewichts-Auswahl (3 Segmente) mit LIVE-Vorschau der exakten Belohnung
// (previewWeightRewards ueber den aktuellen Zustand — sofort aktuell bei
// jeder Aenderung), Checklisten-Editor (Plus-Zeile/X, erledigte Zeilen
// unantastbar) und optionale Tages-Routine mit ehrlichem Einzeiler.
// Fokus-Falle waehrend offen; Esc schliesst zuerst den Dialog, dann den
// Drawer (Verschachtelung: die Falle des Dialogs sitzt im DOM innerhalb der
// Drawer-Flaeche und gewinnt die Tab-Ordnung; die Esc-Kaskade verdrahtet
// PlannerDrawer). Phase 5A: Pflicht-Zeitschaetzung im ERSTELL-Modus — sieben
// Preset-Chips plus Freifeld (ganzzahlig, 15..480), Vorauswahl ist der
// weiche Fallback aus der Konfiguration; Speichern blockiert bis gueltig.
// Neben der Gewicht-Vorschau sitzt still die Dauer-Chip-Zeile.
// // @req REQ-GJ-61, REQ-GJ-94

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Briefcase, Check, Clock, FolderKanban, GraduationCap, Home, Plus, Repeat, X } from 'lucide-react';
import { cn } from '../cn.ts';
import { timeblocks } from '../../config/jamParameters.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskCategory, TaskItem, TaskWeight } from '../../engine/ventureTypes.ts';
import type { TaskRewardPreview } from '../../engine/venture/tasks.ts';
import { rewardText } from './rewardText.ts';

const CATEGORIES: ReadonlyArray<TaskCategory> = ['Arbeit', 'Studium', 'Alltag', 'Projekt'];
const CATEGORY_ICONS: Record<TaskCategory, typeof Home> = {
  Arbeit: Briefcase,
  Studium: GraduationCap,
  Alltag: Home,
  Projekt: FolderKanban,
};
const WEIGHTS: ReadonlyArray<TaskWeight> = ['small', 'standard', 'big'];
const WEIGHT_LABELS: Record<TaskWeight, string> = {
  small: 'Kleiner Schritt',
  standard: 'Standard',
  big: 'Großer Brocken',
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Formular-Ergebnis: vollstaendige, bereinigte Felder. // @req REQ-GJ-61 */
export interface TaskFormDraft {
  title: string;
  category: TaskCategory;
  weight: TaskWeight;
  checklist: string[];
  routine: boolean;
  /** Pflicht-Schaetzung in ganzen Minuten (nur Erstell-Modus signifikant). // @req REQ-GJ-94 */
  estimatedMinutes: number;
  /**
   * Heut-Einplanung (Phase 5A-Naht): true = die frische Quest bekommt den
   * heutigen dayKey (Pool-Chip) bzw. mit Startminute direkt einen Block.
   * false = altes Verhalten (ungeplanter Fokus-Eintrag). // @req REQ-GJ-95
   */
  scheduleToday: boolean;
  /** Explizit gewaehlte Startminute (null = ohne feste Zeit -> Pool-Chip). // @req REQ-GJ-95 */
  startMinute: number | null;
}

/** Schaetz-Bounds und Presets rein aus der Konfiguration (ganzzahlig). // @req REQ-GJ-94 */
const EST_PRESETS: readonly number[] = timeblocks.estimatePresetsMin.map((value) => Math.floor(value)); // @req REQ-GJ-94
const EST_FREE_MIN = Math.floor(timeblocks.estimateFreeMinMin); // @req REQ-GJ-94
const EST_FREE_MAX = Math.floor(timeblocks.estimateFreeMinMax); // @req REQ-GJ-94
const EST_FALLBACK = Math.floor(timeblocks.estimateFallbackMin); // @req REQ-GJ-94

/** Freifeld-Parser: nur Ziffernfolgen sind gueltig (ganzzahlig, kein Komma). // @req REQ-GJ-94 */
function parseEstimateMinutes(raw: string): number {
  const trimmed = raw.trim(); // @req REQ-GJ-94
  return /^\d+$/.test(trimmed) ? Number.parseInt(trimmed, 10) : Number.NaN; // @req REQ-GJ-94
}

/**
 * Startzeit-Raster des Erstell-Dialogs (Phase 5A-Naht): 06:00..21:30 im
 * 30er-Raster — identische Quelle wie der Zeitstrahl (jamParameters). // @req REQ-GJ-95
 */
const START_OPTIONS: readonly number[] = (() => {
  const gran = Math.max(1, Math.floor(timeblocks.slotGranularityMin)); // @req REQ-GJ-95
  const start = Math.floor(timeblocks.dayStartMinute); // 06:00 // @req REQ-GJ-95
  const end = Math.floor(timeblocks.dayEndMinute); // 22:00 // @req REQ-GJ-95
  const options: number[] = [];
  for (let minute = start; minute <= end - gran; minute += gran) options.push(minute); // @req REQ-GJ-95
  return options;
})();

/** HH:MM-Label einer Tagesminute (ganzzahlig, null-gepolstert). // @req REQ-GJ-95 */
function hhmmLabel(totalMinute: number): string {
  const safe = Math.max(0, Math.floor(totalMinute)); // ganzzahlig // @req REQ-GJ-95
  const hour = Math.floor(safe / 60);
  const minute = safe % 60;
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
}

export interface TaskFormDialogProps {
  open: boolean;
  /** null = Erstellen; Aufgabe = Bearbeiten (vorbefuellt). */
  task: TaskItem | null;
  gate: SenseGate;
  /** Live-Vorschau der exakten Belohnung nach Gewicht ueber den aktuellen Zustand. */
  previewFor: (weight: TaskWeight) => TaskRewardPreview;
  onSave: (draft: TaskFormDraft) => void;
  onClose: () => void;
}

interface EditorRow {
  label: string;
  locked: boolean;
}

function TaskFormPanel(props: Omit<TaskFormDialogProps, 'open'>) {
  const { task, gate, previewFor, onSave, onClose } = props;
  const [title, setTitle] = useState(task?.title ?? '');
  const [category, setCategory] = useState<TaskCategory>(task?.category ?? 'Arbeit');
  const [weight, setWeight] = useState<TaskWeight>(task?.weight ?? 'standard');
  const [routine, setRoutine] = useState(task?.routine ?? false);
  // Pflicht-Schaetzung: Vorauswahl ist der weiche Fallback (30 Min.) bzw. die
  // vorhandene Schaetzung im Bearbeiten-Modus; es gibt IMMER einen Wert.
  // // @req REQ-GJ-94
  const [estimateRaw, setEstimateRaw] = useState<string>(() =>
    String(Math.floor(task?.estimatedMinutes ?? EST_FALLBACK)), // @req REQ-GJ-94
  );
  // Heut-Einplanung (Phase 5A-Naht): Checkbox DEFAULT AN, Startzeit bewusst
  // ungesetzt — der Save ohne weitere Beruehrung landet als Pool-Chip; erst
  // eine explizite Wahl der Startzeit erzeugt einen Block. // @req REQ-GJ-95
  const [scheduleToday, setScheduleToday] = useState<boolean>(task === null); // @req REQ-GJ-95
  const [startMinute, setStartMinute] = useState<number | null>(null); // @req REQ-GJ-95
  // Erledigte (bereits gebuchte) Zeilen sind gesperrt: kein X, kein Umbenennen.
  const [rows, setRows] = useState<EditorRow[]>(
    () => (task?.checklist ?? []).map((c) => ({ label: c.label, locked: c.done })),
  );
  const panelRef = useRef<HTMLDivElement | null>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const titleId = useId();
  const instant = gate.transitionMs === 0;

  // Fokus-Falle: Titel zuerst, Tab bleibt im Dialog (laeuft nach der
  // Drawer-Falle und gewinnt), Fokus-Restore beim Schliessen.
  useEffect(() => {
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    titleRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (panel === null) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      const first = items.at(0);
      const last = items.at(-1);
      if (first === undefined || last === undefined) return;
      const active = document.activeElement;
      const within = active instanceof Node && panel.contains(active);
      if (event.shiftKey && (active === first || !within)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !within)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      const restore = restoreRef.current;
      restoreRef.current = null;
      if (restore !== null && document.contains(restore)) restore.focus();
    };
  }, []);

  const trimmedTitle = title.trim();
  // Pflicht-Charakter: Speichern blockiert, bis die Schaetzung eine ganze
  // Zahl im Konfigurationsfenster ist (im Bearbeiten-Modus gilt nur Titel).
  // // @req REQ-GJ-94
  const parsedEstimate = parseEstimateMinutes(estimateRaw); // @req REQ-GJ-94
  const estimateValid =
    Number.isInteger(parsedEstimate) && parsedEstimate >= EST_FREE_MIN && parsedEstimate <= EST_FREE_MAX; // @req REQ-GJ-94
  const estimateFinal = estimateValid ? parsedEstimate : EST_FALLBACK; // @req REQ-GJ-94
  const canSave = trimmedTitle.length > 0 && trimmedTitle.length <= 80 && (task !== null || estimateValid); // @req REQ-GJ-94
  const preview = previewFor(weight);
  const warm = gate.floatStyle !== 'static';

  const handleSave = () => {
    if (!canSave) return;
    const placeToday = task === null && scheduleToday; // Bearbeiten-Modus: Placement unberuehrt // @req REQ-GJ-95
    onSave({
      title: trimmedTitle,
      category,
      weight,
      checklist: rows.map((r) => r.label.trim()).filter((label) => label.length > 0),
      routine,
      estimatedMinutes: estimateFinal, // @req REQ-GJ-94
      scheduleToday: placeToday, // @req REQ-GJ-95
      startMinute: placeToday ? startMinute : null, // @req REQ-GJ-95
    });
  };

  const chipActive = 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8]';
  const chipIdle =
    'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]';
  const chipClass = cn(
    'flex items-baseline gap-0.5 rounded-md border px-1.5 py-1 text-[10px] tabular-nums',
    instant ? 'transition-none' : 'transition-colors duration-200',
  );

  const segmentActive = 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8]';
  const segmentIdle =
    'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]';
  const segmentClass = cn(
    'flex flex-col items-center gap-1 rounded-md border px-1 py-1.5 text-[10px]',
    instant ? 'transition-none' : 'transition-colors duration-200',
  );
  const inputClass = cn(
    'w-full rounded-md border border-[rgba(148,163,184,0.18)] bg-[#0B0F17]/60 px-2.5 py-1.5 text-sm text-[#F1F5F9] outline-none placeholder:text-[#64748B] focus:border-[#38BDF8]',
  );

  return (
    <motion.div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="planner-form"
      initial={instant ? false : { opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      onClick={(event) => event.stopPropagation()}
      className="relative z-10 flex max-h-full w-full max-w-[400px] flex-col overflow-hidden rounded-xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234] shadow-2xl"
    >
      <header className="flex shrink-0 items-center justify-between border-b border-[rgba(148,163,184,0.12)] px-4 py-3">
        <h3 id={titleId} className="truncate text-sm font-medium text-[#F1F5F9]">
          {task === null ? 'Neue Aufgabe' : 'Aufgabe bearbeiten'}
        </h3>
        <button
          type="button"
          data-testid="planner-form-close"
          aria-label="Abbrechen"
          title="Abbrechen"
          onClick={onClose}
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Titel</span>
            <input
              ref={titleRef}
              data-testid="planner-form-title"
              type="text"
              value={title}
              maxLength={80}
              title="Maximal 80 Zeichen"
              onChange={(e) => setTitle(e.target.value)}
              placeholder="z. B. Raum lüften"
              className={inputClass}
            />
          </label>

          <fieldset className="border-0 p-0">
            <legend className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Kategorie</legend>
            <div className="grid grid-cols-4 gap-1">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                const CategoryIcon = CATEGORY_ICONS[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    data-testid={`planner-form-category-${cat}`}
                    aria-pressed={active}
                    onClick={() => setCategory(cat)}
                    className={cn(segmentClass, active ? segmentActive : segmentIdle)}
                  >
                    <CategoryIcon size={14} aria-hidden="true" />
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="border-0 p-0">
            <legend className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Gewicht</legend>
            <div className="grid grid-cols-3 gap-1">
              {WEIGHTS.map((w) => {
                const active = weight === w;
                return (
                  <button
                    key={w}
                    type="button"
                    data-testid={`planner-form-weight-${w}`}
                    aria-pressed={active}
                    onClick={() => setWeight(w)}
                    className={cn(segmentClass, active ? segmentActive : segmentIdle)}
                  >
                    <span className="pt-1">{WEIGHT_LABELS[w]}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p
                data-testid="planner-form-preview"
                className={cn('text-xs tabular-nums', warm ? 'text-[#F59E0B]' : 'text-[#94A3B8]')}
              >
                {rewardText(preview.parts, preview.cells, preview.xp)}
              </p>
              {(task === null && estimateValid) && (
                <p
                  data-testid="est-duration-chip"
                  title="Geplante Blockdauer"
                  className="text-[11px] tabular-nums text-[#94A3B8]"
                >
                  Block: {parsedEstimate} Min. {/* ganzzahlig // @req REQ-GJ-94 */}
                </p>
              )}
            </div>
          </fieldset>

          {task === null && (
            <fieldset data-testid="est-section" className="border-0 p-0">
              <legend className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Zeitschätzung</legend>
              <div className="flex flex-wrap gap-1">
                {EST_PRESETS.map((preset) => {
                  const active = estimateValid && parsedEstimate === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      data-testid={`est-preset-${preset}`}
                      aria-pressed={active}
                      onClick={() => setEstimateRaw(String(preset))}
                      className={cn(chipClass, active ? chipActive : chipIdle)}
                    >
                      <span>{preset}</span>
                      <span className="text-[9px] opacity-70">Min</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  data-testid="est-free-input"
                  type="number"
                  inputMode="numeric"
                  min={EST_FREE_MIN}
                  max={EST_FREE_MAX}
                  step={1}
                  value={estimateRaw}
                  aria-invalid={!estimateValid}
                  aria-label="Dauer in Minuten (Freifeld)"
                  onChange={(e) => setEstimateRaw(e.target.value)}
                  className={cn(
                    inputClass,
                    'max-w-[120px]',
                    !estimateValid && 'border-[rgba(167,139,250,0.55)]',
                  )}
                />
                <span className="text-[10px] tabular-nums text-[#94A3B8]">
                  Minuten · {EST_FREE_MIN}–{EST_FREE_MAX}
                </span>
              </div>
              {!estimateValid && (
                <p aria-live="polite" className="mt-1 text-[11px] text-[#A78BFA]">
                  Ganze Zahl von {EST_FREE_MIN} bis {EST_FREE_MAX} Minuten nötig.
                </p>
              )}
            </fieldset>
          )}

          {task === null && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="est-schedule-today"
                aria-pressed={scheduleToday}
                onClick={() => setScheduleToday((value) => !value)}
                className={cn(
                  'flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs',
                  instant ? 'transition-none' : 'transition-colors duration-200',
                  scheduleToday
                    ? 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8]'
                    : 'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                )}
              >
                <Clock size={13} aria-hidden="true" />
                Heute einplanen
              </button>
              {scheduleToday && (
                <select
                  data-testid="est-start-select"
                  aria-label="Startzeit wählen (optional)"
                  title="Ohne Wahl landet die Quest im Tagespool"
                  value={startMinute === null ? '' : String(startMinute)}
                  onChange={(event) => {
                    const raw = event.target.value; // '' = ohne feste Zeit // @req REQ-GJ-95
                    setStartMinute(raw === '' ? null : Number.parseInt(raw, 10)); // ganzzahlig // @req REQ-GJ-95
                  }}
                  className={cn(
                    'h-8 rounded-md border border-[rgba(148,163,184,0.18)] bg-[#0B0F17]/60 px-2 text-xs tabular-nums text-[#F1F5F9] outline-none focus:border-[#38BDF8]',
                    instant ? 'transition-none' : 'transition-colors duration-200',
                  )}
                >
                  <option value="">Ohne feste Zeit</option>
                  {START_OPTIONS.map((option) => (
                    <option key={option} value={option} className="bg-[#1A2234]">
                      {hhmmLabel(option)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <fieldset className="border-0 p-0">
            <legend className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Unterpunkte</legend>
            <ul className="space-y-1.5">
              {rows.map((row, index) => (
                <li key={index} className="flex items-center gap-1.5">
                  {row.locked ? (
                    <span className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-transparent bg-[rgba(148,163,184,0.06)] px-2 py-1.5 text-xs text-[#94A3B8]">
                      <Check size={12} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
                      <span className="truncate">{row.label}</span>
                    </span>
                  ) : (
                    <>
                      <input
                        type="text"
                        data-testid="planner-form-item"
                        value={row.label}
                        maxLength={80}
                        placeholder="Unterpunkt"
                        onChange={(e) =>
                          setRows(rows.map((r, i) => (i === index ? { ...r, label: e.target.value } : r)))
                        }
                        className={cn(inputClass, 'min-w-0 flex-1')}
                      />
                      <button
                        type="button"
                        data-testid="planner-form-remove"
                        aria-label="Unterpunkt entfernen"
                        title="Unterpunkt entfernen"
                        onClick={() => setRows(rows.filter((_, i) => i !== index))}
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                          instant ? 'transition-none' : 'transition-colors duration-200',
                        )}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
            <button
              type="button"
              data-testid="planner-form-add"
              onClick={() => setRows([...rows, { label: '', locked: false }])}
              className={cn(
                'mt-1.5 flex h-7 items-center gap-1 rounded-md border border-[rgba(148,163,184,0.12)] px-2 text-[11px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                instant ? 'transition-none' : 'transition-colors duration-200',
              )}
            >
              <Plus size={13} aria-hidden="true" />
              Unterpunkt hinzufügen
            </button>
          </fieldset>

          <div>
            <button
              type="button"
              data-testid="planner-form-routine"
              aria-pressed={routine}
              onClick={() => setRoutine(!routine)}
              className={cn(
                'flex h-8 items-center gap-1.5 rounded-md border px-2 text-xs',
                instant ? 'transition-none' : 'transition-colors duration-200',
                routine
                  ? 'border-[rgba(167,139,250,0.45)] bg-[rgba(167,139,250,0.12)] text-[#A78BFA]'
                  : 'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              )}
            >
              <Repeat size={13} aria-hidden="true" />
              Tages-Routine
            </button>
            {routine && (
              <p className="mt-1.5 text-[11px] leading-snug text-[#94A3B8]">
                Kehrt morgen in den Vorrat zurück — ohne Strafe
              </p>
            )}
          </div>
        </div>
      </div>
      <footer className="flex shrink-0 justify-end gap-2 border-t border-[rgba(148,163,184,0.12)] px-4 py-3">
        <button
          type="button"
          data-testid="planner-form-cancel"
          onClick={onClose}
          className={cn(
            'flex h-8 items-center rounded-md border border-[rgba(148,163,184,0.12)] px-3 text-xs text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          Abbrechen
        </button>
        <button
          type="button"
          data-testid="planner-form-save"
          onClick={handleSave}
          disabled={!canSave}
          aria-disabled={!canSave}
          title={canSave ? 'Speichern' : 'Titel fehlt'}
          className={cn(
            'flex h-8 items-center rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] px-3 text-xs font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]',
            instant ? 'transition-none' : 'transition-colors duration-200',
            !canSave && 'cursor-not-allowed opacity-40',
          )}
        >
          Speichern
        </button>
      </footer>
    </motion.div>
  );
}

export function TaskFormDialog(props: TaskFormDialogProps) {
  const { open, gate } = props;
  const instant = gate.transitionMs === 0;
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="form-backdrop"
          data-testid="planner-form-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: instant ? 0 : 0.25 }}
          onClick={props.onClose}
          className="fixed inset-0 z-10 flex items-center justify-center bg-[#0B0F17]/60 p-4 backdrop-blur-[2px]"
        >
          <TaskFormPanel {...props} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
