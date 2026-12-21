// SplitDialog — Quest in zwei verknuepfte Teile teilen (Phase 5A, W5):
// Esc-schliessbares Modal (die Esc-Kaskade des Drawers schliesst zuerst das
// Overlay, dann den Drawer — wie TaskFormDialog), geöffnet ueber den
// `Teilen`-Knopf an Zeitstrahl-Bloecken und Heute-Zeilen ab der doppelten
// Mindestteillaenge. Zwei gekoppelte Minutenfelder (Teil 1 bleibt HEUTE mit
// seiner Startminute, Teil 2 wandert per Datums- und Startzeit-Select auf
// einen der naechsten sieben Tage), Voreinstellung halbiert aufs 15er-Ra-
// ster (300 -> 150/150). LIVE-Vorschau des proportionalen Teil-Loots aus
// der PURE-Mathe splitRewardsFor ueber den MODIFIER-BEWUSSTEN Basis-Ertrag
// (previewWeightRewards — genau der Satz, der beim Abschluss faele); die
// Footer-Zeile weist den Abschluss-Bonus des letzten Teils aus, gelesen
// AUSSCHLIESSLICH aus config.jamParameters.timeblocks.splitFinishBonus.
// Farben und Ruhezonen streng nach DESIGN_SYSTEM.md; calm ist vollstaendig
// statisch (kein Hover-Gimmick, keine Bewegung), balanced/vivid faden mit
// 0,25 s. Ganzzahl-Disziplin ueberall. // @req REQ-GJ-98, REQ-GJ-99, REQ-GJ-94

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Scissors, X } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskItem } from '../../engine/ventureTypes.ts';
import type { TaskRewardPreview } from '../../engine/venture/tasks.ts';
import { timeblocks } from '../../config/jamParameters.ts';
import { effectiveEstimateMin, splitRewardsFor } from '../../engine/venture/schedule.ts';
import { addDaysIso } from './plannerDates.ts';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** HH:MM-Label einer Tagesminute (ganzzahlig, null-gepolstert). // @req REQ-GJ-98 */
function fmtClock(totalMinute: number): string {
  const safe = Math.max(0, Math.floor(totalMinute)); // ganzzahlig // @req REQ-GJ-98
  const hour = Math.floor(safe / 60);
  const minute = safe % 60;
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
}

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' });
const DAY_MONTH_FORMATTER = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });

/** Kompaktes Datums-Label "Mi 23.12." (UTC-stabil). // @req REQ-GJ-98 */
function dayChoiceLabel(iso: string): string {
  const moment = new Date(`${iso}T00:00:00Z`); // @req REQ-GJ-98
  return `${WEEKDAY_FORMATTER.format(moment)} ${DAY_MONTH_FORMATTER.format(moment)}`; // @req REQ-GJ-98
}

/** Eine Datums-Option des zweiten Teils. // @req REQ-GJ-98 */
interface SecondDayChoice {
  iso: string; // @req REQ-GJ-98
  label: string; // @req REQ-GJ-98
}

/** Die naechsten sieben Tage ab MORGEN (UTC-Anker, ganzzahlig). // @req REQ-GJ-98 */
function buildSecondDayChoices(todayIso: string): SecondDayChoice[] {
  const choices: SecondDayChoice[] = []; // @req REQ-GJ-98
  for (let offset = 1; offset <= 7; offset += 1) {
    const iso = addDaysIso(todayIso, offset); // @req REQ-GJ-98
    choices.push({ iso, label: dayChoiceLabel(iso) }); // @req REQ-GJ-98
  }
  return choices; // @req REQ-GJ-98
}

/** Startzeit-Optionen des zweiten Teils: 06:00..21:30 im Slot-Raster. // @req REQ-GJ-98 */
const SECOND_TIME_OPTIONS: readonly number[] = (() => {
  const gran = Math.max(1, Math.floor(timeblocks.slotGranularityMin)); // @req REQ-GJ-98
  const start = Math.floor(timeblocks.dayStartMinute); // 06:00 // @req REQ-GJ-98
  const end = Math.floor(timeblocks.dayEndMinute); // 22:00 // @req REQ-GJ-98
  const options: number[] = []; // @req REQ-GJ-98
  for (let minute = start; minute <= end - gran; minute += gran) options.push(minute); // @req REQ-GJ-98
  return options; // @req REQ-GJ-98
})();

/** Freifeld-Parser beider Teile: nur Ziffernfolgen zaehlen (ganzzahlig). // @req REQ-GJ-98 */
function parsePartMinutes(raw: string): number {
  const trimmed = raw.trim(); // @req REQ-GJ-98
  return /^\d+$/.test(trimmed) ? Number.parseInt(trimmed, 10) : Number.NaN; // @req REQ-GJ-98
}

export interface SplitDialogProps {
  open: boolean;
  task: TaskItem;
  gate: SenseGate;
  /**
   * Basis-Ertrag des Tasks (Modifier-bewusst, wie er beim Abschluss faele)
   * — die Vorschau-Logik des Erstell-Dialogs, hier als fertiger Satz.
   * // @req REQ-GJ-99
   */
  baseRewards: TaskRewardPreview; // @req REQ-GJ-99
  /** Heutiger ISO-dayKey (Anker der Sieben-Tage-Auswahl). // @req REQ-GJ-98 */
  todayIso: string; // @req REQ-GJ-98
  onCancel: () => void;
  onConfirm: (firstMinutes: number, secondDateKey: string, secondStartMinute: number) => void;
}

function SplitDialogPanel(props: Omit<SplitDialogProps, 'open'>) {
  const { task, gate, baseRewards, todayIso, onCancel, onConfirm } = props;
  const instant = gate.transitionMs === 0;
  const warm = gate.floatStyle !== 'static';
  const panelRef = useRef<HTMLDivElement | null>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const part1Ref = useRef<HTMLInputElement | null>(null);
  const titleId = useId();

  // Gesamt-Schaetzung und Split-Bounds rein aus der Konfiguration.
  const totalMin = Math.max(1, Math.floor(effectiveEstimateMin(task))); // ganzzahlig // @req REQ-GJ-94
  const minPart = Math.floor(timeblocks.splitMinPartMin); // 15 // @req REQ-GJ-98
  const grid = Math.max(1, minPart); // 15er-Raster folgt splitMinPartMin // @req REQ-GJ-98
  const lowerBound = minPart; // @req REQ-GJ-98
  const upperBound = totalMin - minPart; // @req REQ-GJ-98
  // Voreinstellung: Haelfte, CEILING aufs 15er-Raster (300 -> 150/150). // @req REQ-GJ-98
  const defaultPart1 = Math.min(
    Math.max(lowerBound, Math.ceil(totalMin / 2 / grid) * grid),
    Math.max(lowerBound, upperBound),
  );

  const [raw1, setRaw1] = useState<string>(() => String(defaultPart1));
  const [raw2, setRaw2] = useState<string>(() => String(totalMin - defaultPart1));
  const dayChoices = buildSecondDayChoices(todayIso); // @req REQ-GJ-98
  const [secondIso, setSecondIso] = useState<string>(dayChoices[0]?.iso ?? todayIso); // default MORGEN // @req REQ-GJ-98
  const [secondMinute, setSecondMinute] = useState<number>(() => Math.floor(timeblocks.defaultStartMinute)); // 09:00 // @req REQ-GJ-98

  // Fokus-Falle: Teil 1 zuerst, Tab bleibt im Dialog, Fokus-Restore beim
  // Schliessen. Esc bleibt bewusst BEIM Drawer (Kaskade: Overlay zuerst).
  // // @req REQ-GJ-98
  useEffect(() => {
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    part1Ref.current?.focus();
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

  // Gegenseitig gekoppelte Felder: eine gueltige Eingabe spiegelt sofort den
  // Rest ins jeweils andere Feld; ungueltige Eingaben blockieren nur den
  // Submit und stoeren die Kohaerez nicht (Vorschau bleibt stets stimmig).
  // // @req REQ-GJ-98
  const parsed1 = parsePartMinutes(raw1); // @req REQ-GJ-98
  const parsed2 = parsePartMinutes(raw2); // @req REQ-GJ-98
  const ok1 = Number.isInteger(parsed1) && parsed1 >= lowerBound && parsed1 <= upperBound; // @req REQ-GJ-98
  const ok2 = Number.isInteger(parsed2) && parsed2 >= lowerBound && parsed2 <= upperBound; // @req REQ-GJ-98
  const eff1 = ok1 ? parsed1 : defaultPart1; // @req REQ-GJ-98
  const eff2 = totalMin - eff1; // Rest gehoert Teil 2 // @req REQ-GJ-98
  const ready = ok1 && ok2 && parsed1 + parsed2 === totalMin; // Summe == Gesamt erzwungen // @req REQ-GJ-98

  const handleChange1 = (value: string): void => {
    setRaw1(value); // @req REQ-GJ-98
    const parsed = parsePartMinutes(value); // @req REQ-GJ-98
    if (Number.isInteger(parsed) && parsed >= lowerBound && parsed <= upperBound) {
      setRaw2(String(totalMin - parsed)); // @req REQ-GJ-98 — Kopplung
    }
  };

  const handleChange2 = (value: string): void => {
    setRaw2(value); // @req REQ-GJ-98
    const parsed = parsePartMinutes(value); // @req REQ-GJ-98
    if (Number.isInteger(parsed) && parsed >= lowerBound && parsed <= upperBound) {
      setRaw1(String(totalMin - parsed)); // @req REQ-GJ-98 — Kopplung
    }
  };

  // LIVE-Vorschau: floor-proportionale Teil-Ertraege je Kanal aus der PURE-
  // Mathe; die Summe beider Spalten trifft die Basis EXAKT (kein Drift).
  // // @req REQ-GJ-99
  const shareParts = splitRewardsFor([eff1, eff2], Math.floor(baseRewards.parts)); // @req REQ-GJ-99
  const shareCells = splitRewardsFor([eff1, eff2], Math.floor(baseRewards.cells)); // @req REQ-GJ-99
  const shareXp = splitRewardsFor([eff1, eff2], Math.floor(baseRewards.xp)); // @req REQ-GJ-99

  const bonusStardust = Math.floor(timeblocks.splitFinishBonus.stardust); // @req REQ-GJ-99
  const bonusXp = Math.floor(timeblocks.splitFinishBonus.xp); // @req REQ-GJ-99

  const start1 = task.startMinute ?? timeblocks.defaultStartMinute; // @req REQ-GJ-98
  const secondChoice = dayChoices.find((choice) => choice.iso === secondIso) ?? dayChoices[0];

  const handleSubmit = (): void => {
    if (!ready) return;
    onConfirm(eff1, secondIso, secondMinute); // @req REQ-GJ-98 — Engine klampft sanft
  };

  const inputClass = cn(
    'w-full rounded-md border bg-[#0B0F17]/60 px-2.5 py-1.5 text-sm text-[#F1F5F9] outline-none placeholder:text-[#64748B] focus:border-[#38BDF8]',
    'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
  );
  const selectClass = cn(
    'w-full cursor-pointer appearance-none rounded border border-[rgba(148,163,184,0.12)] bg-[#0B0F17]/60 px-2 py-1.5 text-xs text-[#F1F5F9] outline-none hover:text-[#F1F5F9] focus:border-[#38BDF8]',
    'focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
    instant ? 'transition-none' : 'transition-colors duration-[250ms]',
  );
  const columnSurface = 'rounded-md border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 p-2';
  const metricLabel = 'text-[10px] uppercase tracking-wide text-[#94A3B8]';
  const metricValue = cn('text-xs tabular-nums', warm ? 'text-[#F59E0B]' : 'text-[#F1F5F9]');
  const legendClass = 'mb-1 block text-[11px] font-medium text-[#94A3B8]';

  return (
    <motion.div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="split-dialog"
      initial={instant ? false : { opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      onClick={(event) => event.stopPropagation()}
      className="relative z-10 flex max-h-full w-full max-w-[400px] flex-col overflow-hidden rounded-xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234] shadow-2xl"
    >
      <header className="flex shrink-0 items-center justify-between border-b border-[rgba(148,163,184,0.12)] px-4 py-3">
        <h3 id={titleId} className="flex min-w-0 items-center gap-1.5 truncate text-sm font-medium text-[#F1F5F9]">
          <Scissors size={14} aria-hidden="true" className="shrink-0 text-[#38BDF8]" />
          <span className="truncate">{task.title}</span>
          <span className="shrink-0 rounded border border-[rgba(148,163,184,0.12)] px-1 text-[10px] tabular-nums text-[#94A3B8]">
            {totalMin} Min. {/* ganzzahlig // @req REQ-GJ-98 */}
          </span>
        </h3>
        <button
          type="button"
          data-testid="split-close"
          aria-label="Abbrechen"
          title="Abbrechen"
          onClick={onCancel}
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
          <div className="grid grid-cols-2 gap-2">
            <fieldset className="border-0 p-0">
              <legend className={legendClass}>Teil 1 · bleibt heute</legend>
              <input
                ref={part1Ref}
                data-testid="split-part1-input"
                type="number"
                inputMode="numeric"
                min={lowerBound}
                max={upperBound}
                step={1}
                value={raw1}
                aria-invalid={!ok1}
                aria-label="Teil 1 Dauer in Minuten"
                onChange={(e) => handleChange1(e.target.value)}
                className={cn(inputClass, !ok1 && 'border-[rgba(167,139,250,0.55)]')}
              />
              <p className="mt-1 text-[10px] tabular-nums text-[#94A3B8]">
                Start {fmtClock(start1)} Uhr · {lowerBound}–{upperBound} Min.
              </p>
            </fieldset>
            <fieldset className="border-0 p-0">
              <legend className={legendClass}>Teil 2 · Rest</legend>
              <input
                data-testid="split-part2-input"
                type="number"
                inputMode="numeric"
                min={lowerBound}
                max={upperBound}
                step={1}
                value={raw2}
                aria-invalid={!ok2}
                aria-label="Teil 2 Dauer in Minuten"
                onChange={(e) => handleChange2(e.target.value)}
                className={cn(inputClass, !ok2 && 'border-[rgba(167,139,250,0.55)]')}
              />
              <p className="mt-1 text-[10px] tabular-nums text-[#94A3B8]">
                Rest von {totalMin} Min. · Summe fest
              </p>
            </fieldset>
          </div>
          {!ready && (
            <p aria-live="polite" className="text-[11px] text-[#A78BFA]">
              Beide Teile brauchen ganze {lowerBound}–{upperBound} Minuten, zusammen exakt {totalMin} Min.
            </p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <fieldset className="border-0 p-0">
              <legend className={legendClass}>Teil 2 · Datum</legend>
              <select
                data-testid="split-date2-select"
                aria-label="Datum des zweiten Teils"
                value={secondIso}
                onChange={(e) => setSecondIso(e.target.value)}
                className={selectClass}
              >
                {dayChoices.map((choice) => (
                  <option key={choice.iso} value={choice.iso} className="bg-[#1A2234]">
                    {choice.label}
                  </option>
                ))}
              </select>
            </fieldset>
            <fieldset className="border-0 p-0">
              <legend className={legendClass}>Teil 2 · Start</legend>
              <select
                data-testid="split-time2-select"
                aria-label="Startzeit des zweiten Teils"
                value={secondMinute}
                onChange={(e) => {
                  const picked = Number.parseInt(e.target.value, 10); // ganzzahlig // @req REQ-GJ-98
                  if (Number.isFinite(picked)) setSecondMinute(picked); // @req REQ-GJ-98
                }}
                className={selectClass}
              >
                {SECOND_TIME_OPTIONS.map((option) => (
                  <option key={option} value={option} className="bg-[#1A2234]">
                    {fmtClock(option)}
                  </option>
                ))}
              </select>
            </fieldset>
          </div>

          <div>
            <p className={legendClass}>Ertrags-Vorschau</p>
            <div className="grid grid-cols-2 gap-2">
              <div className={columnSurface}>
                <p className="mb-1 truncate text-[11px] text-[#F1F5F9]">
                  Heute · {fmtClock(start1)} · {eff1} Min.
                </p>
                <dl className="space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className={metricLabel}>Bauteile</dt>
                    <dd data-testid="split-preview-parts-1" className={metricValue}>{shareParts[0]}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className={metricLabel}>Zellen</dt>
                    <dd data-testid="split-preview-cells-1" className={metricValue}>{shareCells[0]}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className={metricLabel}>XP</dt>
                    <dd data-testid="split-preview-xp-1" className={metricValue}>{shareXp[0]}</dd>
                  </div>
                </dl>
              </div>
              <div className={columnSurface}>
                <p className="mb-1 truncate text-[11px] text-[#F1F5F9]">
                  {secondChoice?.label ?? 'Folgetag'} · {fmtClock(secondMinute)} · {eff2} Min.
                </p>
                <dl className="space-y-0.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className={metricLabel}>Bauteile</dt>
                    <dd data-testid="split-preview-parts-2" className={metricValue}>{shareParts[1]}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className={metricLabel}>Zellen</dt>
                    <dd data-testid="split-preview-cells-2" className={metricValue}>{shareCells[1]}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className={metricLabel}>XP</dt>
                    <dd data-testid="split-preview-xp-2" className={metricValue}>{shareXp[1]}</dd>
                  </div>
                </dl>
              </div>
            </div>
            <p
              data-testid="split-bonus-note"
              className="mt-2 text-[11px] leading-snug text-[#94A3B8]"
            >
              Abschluss-Bonus am letzten Teil:{' '}
              <span className="tabular-nums text-[#F59E0B]">+{bonusStardust} Sternenstaub</span>,{' '}
              <span className="tabular-nums text-[#F59E0B]">+{bonusXp} XP</span>
            </p>
          </div>
        </div>
      </div>

      <footer className="flex shrink-0 justify-end gap-2 border-t border-[rgba(148,163,184,0.12)] px-4 py-3">
        <button
          type="button"
          data-testid="split-cancel"
          onClick={onCancel}
          className={cn(
            'flex h-8 items-center rounded-md border border-[rgba(148,163,184,0.12)] px-3 text-xs text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          Abbrechen
        </button>
        <button
          type="button"
          data-testid="split-confirm"
          onClick={handleSubmit}
          disabled={!ready}
          aria-disabled={!ready}
          title={ready ? 'Quest teilen' : 'Erst gültige Aufteilung wählen'}
          className={cn(
            'flex h-8 items-center gap-1.5 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] px-3 text-xs font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]',
            instant ? 'transition-none' : 'transition-colors duration-200',
            !ready && 'cursor-not-allowed opacity-40',
          )}
        >
          <Scissors size={13} aria-hidden="true" />
          Teilen bestätigen
        </button>
      </footer>
    </motion.div>
  );
}

export function SplitDialog(props: SplitDialogProps) {
  const { open, gate } = props;
  const instant = gate.transitionMs === 0;
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="split-backdrop"
          data-testid="split-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: instant ? 0 : 0.25 }}
          onClick={props.onCancel}
          className="fixed inset-0 z-10 flex items-center justify-center bg-[#0B0F17]/60 p-4 backdrop-blur-[2px]"
        >
          <SplitDialogPanel {...props} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
