// DayEntrance — ruhiger Tages-Einstieg (Phase 5A, W5 / REQ-GJ-100): eine
// GLASS-Karte (#1A2234-Familie, 1-px-Slate-Rand) begruesst den Kalendertag
// mit Wochentag + Datum (de-DE, ganzzahlig) und dem einen Satz "Zeit, den
// Tag zu formen.". Zwei Wege: "Zum Kalender" (oeffnet den Planer direkt im
// Tab Woche — Flugplan/Zeitstrahl) und "Spaeter" (schliesst still). ESC
// schliesst IMMER. BEIDE Wege markieren das Tages-Briefing als gehoert
// (idempotent je dayKey, straffrei; der neue Tag vergleicht sich natuer-
// lich weg). KOMPATIBILITAETSKLAUSUL: bewusst NICHT modal — der Wrapper
// traegt pointer-events-none, NUR die Karte ist interaktiv, es gibt KEINEN
// Scrim: die Buehnen-Freiheits-Messung (>= 75 %) bleibt unbehindert und
// der Einstieg zaehlt nicht zur Buehne, solange er per Esc/"Spaeter"
// zuverlaessig schliessbar bleibt. Sensory-Matrix: calm voellig statisch
// (kein Fade, keine Partikel), balanced/vivid ein einziger sanfter
// Opacity-Fade (0,25 s) — Information, kein Feuerwerk. // @req REQ-GJ-100

import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { CalendarClock } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';

export interface DayEntranceProps {
  gate: SenseGate;
  /** Heutiger dayKey (Engine-Domaene, identisch zu scheduledDate). // @req REQ-GJ-100 */
  dateIso: string;
  /** Primaerer Weg: Briefing quittieren + Planer im Tab Woche oeffnen. // @req REQ-GJ-100 */
  onOpenCalendar: () => void;
  /** Sekundaerer Weg: still vertagen (Briefing gilt als gehoert). // @req REQ-GJ-100 */
  onDismiss: () => void;
}

/** Wochentag des dayKey (de-DE; lokal um 12 Uhr verankert — TZ-sicher). */
function weekdayLabelOf(dateIso: string): string {
  const anchor = new Date(`${dateIso}T12:00:00`);
  if (Number.isNaN(anchor.getTime())) return ''; // Missformat: still leer
  return new Intl.DateTimeFormat('de-DE', { weekday: 'long' }).format(anchor);
}

/** Datumszeile des dayKey (de-DE; Tag/Monat/Jahr ganzzahlig). */
function dateLineOf(dateIso: string): string {
  const anchor = new Date(`${dateIso}T12:00:00`);
  if (Number.isNaN(anchor.getTime())) return dateIso; // Missformat: rohes ISO
  return new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long', year: 'numeric' }).format(anchor);
}

export function DayEntrance({ gate, dateIso, onOpenCalendar, onDismiss }: DayEntranceProps) {
  const instant = gate.transitionMs === 0;

  // ESC schliesst IMMER (Kapturebene, analog KapitelBanner/DrawerShell):
  // preventDefault + stopPropagation halten die Kaskade ruhig.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onDismiss(); // @req REQ-GJ-100 — Esc = stiller Vertag
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [onDismiss]);

  return (
    // Wrapper OHNE Scrim und mit pointer-events-none: der Einstieg ist
    // Einladung, keine Barriere (siehe Kopfkommentar). // @req REQ-GJ-100
    <div
      data-testid="day-entrance-overlay"
      className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
    >
      <motion.section
        aria-label="Tages-Einstieg"
        className="pointer-events-auto mx-4 w-[min(420px,calc(100vw-2rem))] rounded-xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/95 p-5 shadow-2xl backdrop-blur-xl"
        initial={instant ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={instant ? { duration: 0 } : { duration: 0.25, ease: 'easeInOut' as const }} // @req REQ-GJ-100 — sanfter Fade nur balanced/vivid
      >
        <div className="flex items-center gap-2">
          <CalendarClock size={15} aria-hidden="true" className="shrink-0 text-[#94A3B8]" />
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">Tages-Einstieg</p>
        </div>
        <p data-testid="day-entrance-date" className="mt-2 text-base font-medium text-[#F1F5F9]">
          {`${weekdayLabelOf(dateIso)}, ${dateLineOf(dateIso)}`}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">Zeit, den Tag zu formen.</p>
        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            data-testid="day-entrance-later"
            onClick={onDismiss}
            className={cn(
              'rounded-md border border-[rgba(148,163,184,0.12)] px-3 py-1.5 text-xs text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              instant ? 'transition-none' : 'transition-colors duration-200',
            )}
          >
            Sp&auml;ter
          </button>
          <motion.button
            type="button"
            data-testid="day-entrance-calendar"
            autoFocus
            onClick={onOpenCalendar}
            whileTap={instant ? undefined : { scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className={cn(
              'flex items-center gap-2 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] px-3 py-1.5 text-xs font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]',
              instant ? 'transition-none' : 'transition-colors duration-200',
            )}
          >
            Zum Kalender
          </motion.button>
        </div>
      </motion.section>
    </div>
  );
}
