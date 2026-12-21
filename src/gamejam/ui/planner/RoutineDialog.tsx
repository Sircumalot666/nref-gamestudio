// RoutineDialog — Anlege-Dialog eigener Quest-Brett-Zeilen (Phase 5A, W5 /
// REQ-GJ-96): Titel (Pflicht, max 80 Zeichen), Kategorie-Select der vier
// Aufgaben-Domänen, Dauer (Pflicht: Presets 15/30/60 + Freifeld ganzzahlig
// 15..480 mit stillem Validationshinweis) und optionaler Wiederholungs-
// Hinweis (max 60 Zeichen). Submit reicht ROH an die Snapshot-Schicht —
// die Motorseite normiert defensiv (trim, Domänen-Klammer, Ganzzahl,
// nicht-leerer Hinweis), sodass jede Zeile save-valid bleibt. Esc schliesst
// IMMER zuerst diesen Dialog: der Abhör-Haken sitzt auf der WINDOW-Kapture-
// ebene und erreicht damit die Kaskade VOR der DrawerShell-Falle (dokument-
// Ebene) — der Drawer bleibt offen, nur das Modal geht ruhig zu. Stil,
// Fokus-Falle, Fokus-Restore und Backdrop-Klick entsprechen dem etablier-
// ten Dialog-Idiom (TaskFormDialog). Sensory-Matrix: calm völlig statisch
// (kein Fade), balanced/vivid ein sanfter Opacity-Fade (0,25 s).
// // @req REQ-GJ-96

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskCategory } from '../../engine/ventureTypes.ts';

/** Dauer-Presets des Dialogs (ganzzahlige Minuten, Auswahl ohne Zwang). */
const DURATION_PRESETS: readonly number[] = [15, 30, 60]; // @req REQ-GJ-96

/** Unter-/Obergrenze des Freifelds in Minuten (ganzzahlig). */
const FREE_FIELD_MIN = 15; // @req REQ-GJ-96
const FREE_FIELD_MAX = 480; // @req REQ-GJ-96

/** Kategorie-Domäne des Dialogs (identisch zur Aufgaben-Domäne). */
const CATEGORIES: ReadonlyArray<TaskCategory> = ['Arbeit', 'Studium', 'Alltag', 'Projekt'];

/** Ergebnis eines gueltigen Submits (bereinigte Felder, Motoseite normiert). */
export interface RoutineSubmitInput {
  title: string; // @req REQ-GJ-96
  category: TaskCategory; // @req REQ-GJ-96
  durationMin: number; // ganzzahlig // @req REQ-GJ-96
  repeatHint: string; // @req REQ-GJ-96
}

export interface RoutineDialogProps {
  open: boolean;
  gate: SenseGate;
  onSubmit: (input: RoutineSubmitInput) => void;
  onClose: () => void;
}

/** Ganzzahlig und im Freifeld-Fenster? (Parse-fehler = invalide.) */
function isValidDuration(text: string): boolean {
  const parsed = Number.parseInt(text.trim(), 10); // ganzzahlig // @req REQ-GJ-96
  return (
    Number.isInteger(parsed) && // @req REQ-GJ-96
    parsed >= FREE_FIELD_MIN && // @req REQ-GJ-96
    parsed <= FREE_FIELD_MAX // @req REQ-GJ-96
  );
}

function RoutineDialogPanel(props: Omit<RoutineDialogProps, 'open'>) {
  const { gate, onSubmit, onClose } = props;
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Alltag');
  const [durationText, setDurationText] = useState(String(DURATION_PRESETS[0])); // ganzzahlig als Text
  const [repeatHint, setRepeatHint] = useState('');
  const panelRef = useRef<HTMLDivElement | null>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const titleRef = useRef<HTMLInputElement | null>(null);
  const titleId = useId();
  const instant = gate.transitionMs === 0;

  // Fokus-Falle (dokument-Ebene, analog TaskFormDialog): Tab kreist im
  // Dialog, Fokus-Restore beim Schliessen; Esc läuft separat auf WINDOW.
  useEffect(() => {
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    titleRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (panel === null) return;
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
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

  // ESC schliesst IMMER zuerst dieses Modal (WINDOW-Kapturebene: Ereignisse
  // erreichen das Fenster VOR dem Dokument — die DrawerShell-Falle sieht den
  // Druck nicht mehr und der Drawer bleibt unangetastet offen).
  // // @req REQ-GJ-96
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose(); // @req REQ-GJ-96 — nur das Modal, nie der Drawer
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const trimmedTitle = title.trim();
  const durationValid = isValidDuration(durationText); // ganzzahlig 15..480 // @req REQ-GJ-96
  const canSave = trimmedTitle.length > 0 && durationValid; // @req REQ-GJ-96
  const showDurationHint = durationText.trim().length > 0 && !durationValid; // still, kein Alarm

  const handleSubmit = (): void => {
    if (!canSave) return;
    const parsed = Number.parseInt(durationText.trim(), 10); // ganzzahlig garantiert valide // @req REQ-GJ-96
    onSubmit({
      title: trimmedTitle, // @req REQ-GJ-96
      category, // @req REQ-GJ-96
      durationMin: parsed, // @req REQ-GJ-96
      repeatHint: repeatHint.trim(), // @req REQ-GJ-96 — Leere normiert die Motorschicht
    });
  };

  const inputClass = cn(
    'w-full rounded-md border border-[rgba(148,163,184,0.18)] bg-[#0B0F17]/60 px-2.5 py-1.5 text-sm text-[#F1F5F9] outline-none placeholder:text-[#64748B] focus:border-[#38BDF8]',
  );

  return (
    <motion.div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="qb-dialog"
      initial={instant ? false : { opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.25, ease: 'easeOut' }} // balanced/vivid 0,25 — calm instant
      onClick={(event) => event.stopPropagation()} // Backdrop-Klick gehört dem Backdrop
      className="relative z-10 flex max-h-full w-full max-w-[380px] flex-col overflow-hidden rounded-xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234] shadow-2xl"
    >
      <header className="flex shrink-0 items-center justify-between border-b border-[rgba(148,163,184,0.12)] px-4 py-3">
        <h3 id={titleId} className="truncate text-sm font-medium text-[#F1F5F9]">
          Neue Routine
        </h3>
        <button
          type="button"
          data-testid="qb-dialog-close"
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
              data-testid="qb-title-input"
              type="text"
              value={title}
              maxLength={80}
              title="Maximal 80 Zeichen"
              onChange={(e) => setTitle(e.target.value)}
              placeholder="z. B. Pflanzen giessen"
              className={inputClass}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Kategorie</span>
            <select
              data-testid="qb-category-select"
              aria-label="Kategorie wählen"
              value={category}
              onChange={(e) => {
                const picked = CATEGORIES.find((candidate) => candidate === e.target.value);
                if (picked !== undefined) setCategory(picked);
              }}
              className={cn(inputClass, 'h-9 cursor-pointer appearance-none pr-6 text-xs')}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="bg-[#1A2234]">
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="border-0 p-0">
            <legend className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Dauer (Minuten)</legend>
            <div data-testid="qb-duration-presets" className="flex items-center gap-1">
              {DURATION_PRESETS.map((preset) => {
                const active = durationText.trim() === String(preset);
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    aria-label={`${preset} Minuten`}
                    onClick={() => setDurationText(String(preset))} // ganzzahlig // @req REQ-GJ-96
                    className={cn(
                      'flex h-7 items-center rounded-md border px-2 text-[11px] tabular-nums',
                      instant ? 'transition-none' : 'transition-colors duration-200',
                      active
                        ? 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8]'
                        : 'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                    )}
                  >
                    {preset} {/* ganzzahlig // @req REQ-GJ-96 */}
                  </button>
                );
              })}
              <input
                data-testid="qb-duration-input"
                type="text"
                inputMode="numeric"
                value={durationText}
                maxLength={4}
                aria-label="Dauer in Minuten"
                title={`Ganze Zahl zwischen ${FREE_FIELD_MIN} und ${FREE_FIELD_MAX}`}
                onChange={(e) => setDurationText(e.target.value.replace(/[^0-9]/g, ''))} // nur Ziffern, ganzzahlig
                className={cn(inputClass, 'h-7 ml-auto w-16 py-0 text-right text-xs tabular-nums')}
              />
            </div>
            {showDurationHint && (
              <p className="mt-1 text-[11px] leading-snug text-[#A78BFA]">
                Ganze Zahl zwischen {FREE_FIELD_MIN} und {FREE_FIELD_MAX}.
              </p>
            )}
          </fieldset>

          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Wiederholungs-Hinweis (optional)</span>
            <input
              data-testid="qb-repeat-input"
              type="text"
              value={repeatHint}
              maxLength={60}
              title="Maximal 60 Zeichen"
              onChange={(e) => setRepeatHint(e.target.value)}
              placeholder="z. B. Mo-Fr"
              className={inputClass}
            />
          </label>
        </div>
      </div>
      <footer className="flex shrink-0 justify-end gap-2 border-t border-[rgba(148,163,184,0.12)] px-4 py-3">
        <button
          type="button"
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
          data-testid="qb-submit"
          onClick={handleSubmit}
          disabled={!canSave}
          aria-disabled={!canSave}
          title={canSave ? 'Routine ans Brett heften' : 'Titel und gültige Dauer fehlen'}
          className={cn(
            'flex h-8 items-center rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] px-3 text-xs font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]',
            instant ? 'transition-none' : 'transition-colors duration-200',
            !canSave && 'cursor-not-allowed opacity-40',
          )}
        >
          Anlegen
        </button>
      </footer>
    </motion.div>
  );
}

export function RoutineDialog(props: RoutineDialogProps) {
  const { open, gate } = props;
  const instant = gate.transitionMs === 0;
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="routine-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: instant ? 0 : 0.25 }} // calm statisch, sonst sanfter Fade
          onClick={props.onClose}
          className="fixed inset-0 z-10 flex items-center justify-center bg-[#0B0F17]/60 p-4 backdrop-blur-[2px]"
        >
          <RoutineDialogPanel
            gate={props.gate}
            onSubmit={props.onSubmit}
            onClose={props.onClose}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
