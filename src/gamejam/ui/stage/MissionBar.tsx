// MissionBar — kompakte Missions-Leiste am unteren Buehnenrand (Phase 5B, W7):
// Laeuft ein Mission-Run, uebernimmt DIESE Leiste die Kontrolle, die zuvor der
// Planer-Drawer hielt: fest am unteren Buehnenrand, hoechstens 64 px hoch,
// halbtransparentes #121826 mit rgba(148,163,184,0.12)-Rand, KEIN Panel-in-
// Panel. Sie zaehlt bewusst NICHT als Buehnen-Blocker — die Buehne bleibt
// >= 75 % frei, die Leiste schwimmt nur ueber ihrem unteren Saum. Inhalt:
// Task-Titel, laufende Minuten GANZZAHLIG (aus activeRun.startedAtMs, 1-s-
// Interval; calm: statischer Wert ohne pulsierende Animation), `Fertig` und
// `Frueher stoppen & Rest verschieben` mit Mini-Inline-Dialog IN der Leiste
// (gearbeitete Minuten ganzzahlig 15..planned-15, Folgetag-Select der naechs-
// ten 7 Tage, Bestaetigen => cutMissionRun; Esc schliesst nur den Dialog,
// die Leiste bleibt). KEINE Alarm-Countdowns — die Zeit fliesst ruhig, sie
// jagt nicht. // @req REQ-GJ-107

import { useEffect, useMemo, useState } from 'react';
import { Check, Scissors } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import { pacing } from '../../config/jamParameters.ts';
import { dayIsoOf } from '../../engine/venture/tasks.ts';
import { resolveNowMs } from '../../engine/venture/tempo.ts';

/**
 * Fenster-Kanal der Minimierungs-Naht: Ein erfolgreich angenommener Run-
 * Start (angenommenes Outcome) stosst dieses fensterweite Ereignis an; JamRoot
 * hoert zu und schliesst den Planer-Drawer (bestehender Close-Mechanismus =
 * Minimierung). // @req REQ-GJ-107
 */
export const MISSION_RUN_ACCEPTED_EVENT = 'gamejam:mission-run-accepted'; // @req REQ-GJ-107

export interface MissionBarProps {
  /** Der laufende Run (Direktansicht des Snapshot-Felds activeRun). // @req REQ-GJ-107 */
  run: { taskId: string; startedAtMs: number; plannedMinutes: number }; // @req REQ-GJ-107
  /** Titel des Runs-Tasks (Lookup im Besitzer, hier nur Klartext). // @req REQ-GJ-107 */
  title: string; // @req REQ-GJ-107
  /** Eng gebundene Aktions-Subset-Naht (finish/cut) — kein Voll-Contract. // @req REQ-GJ-107 */
  actions: Pick<VentureStoreActions, 'completeMissionRun' | 'cutMissionRun'>; // @req REQ-GJ-107
  gate: SenseGate; // @req REQ-GJ-107
  /** simClockIso-Durchreiche: die Bridge-Uhr regiert auch die Laufanzeige. // @req REQ-GJ-107 */
  clockIso: string | null; // @req REQ-GJ-107
}

/** Eine Kalendertag-Laenge in Millisekunden (lokale Konstante, ganzzahlig). */
const DAY_MS = 24 * 60 * 60 * 1000; // Praesentation, kein Balance-Param

/** Kurzwochentag im deutschen Idiom der Oberflaeche. */
const WEEKDAY_FMT = new Intl.DateTimeFormat('de-DE', { weekday: 'short' }); // @req REQ-GJ-107
/** Tag.Monat-Anteil des Folgetag-Labels. */
const DAY_MONTH_FMT = new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit' }); // @req REQ-GJ-107

/**
 * Ganze vergangene Minuten des Runs (floor, Minimum 0): die Uhr-Bridge
 * gewinnt vor der echten Uhr — dieselbe Ordnung wie in der Engine, damit
 * Anzeige und Abrechnung nie auseinanderlaufen. // @req REQ-GJ-107
 */
function elapsedWholeMinutes(startedAtMs: number, clockIso: string | null): number {
  const nowMs = resolveNowMs({ simClockIso: clockIso }); // @req REQ-GJ-107, REQ-GJ-106
  return Math.max(0, Math.floor((nowMs - startedAtMs) / 60000)); // ganzzahlig // @req REQ-GJ-107
}

/** Ein Folgetag-Eintrag des Auswahl-Selects (ISO-Key + Klartext-Label). */
interface FollowDayOption {
  key: string; // @req REQ-GJ-107
  label: string; // @req REQ-GJ-107
}

/**
 * Die naechsten 7 Folgetage ab MORGEN, Bridge-konsistent gebildet (dieselbe
 * Uhr wie der Run selbst — ein simulierter Tag verschiebt die Optionen mit).
 * // @req REQ-GJ-107
 */
function followDayOptions(clockIso: string | null): FollowDayOption[] {
  const base = resolveNowMs({ simClockIso: clockIso }); // @req REQ-GJ-107, REQ-GJ-106
  const options: FollowDayOption[] = [];
  for (let offset = 1; offset <= 7; offset += 1) {
    const stamp = base + offset * DAY_MS; // ganzzahlig // @req REQ-GJ-107
    options.push({
      key: dayIsoOf(stamp), // @req REQ-GJ-107 — dieselbe dayKey-Domaene wie scheduledDate
      label: `${WEEKDAY_FMT.format(stamp)} ${DAY_MONTH_FMT.format(stamp)}`, // @req REQ-GJ-107
    });
  }
  return options;
}

export function MissionBar({ run, title, actions, gate, clockIso }: MissionBarProps) {
  const instant = gate.transitionMs === 0; // calm: alles statisch // @req REQ-GJ-107
  const live = gate.motion; // balanced/vivid: die Minuten ticken sichtbar // @req REQ-GJ-107

  // Laufende Minuten: ganzzahlig, 1-s-Interval NUR in balanced/vivid; calm
  // friert den Wert beim Mount ein (statisch, ohne pulsierende Animation).
  // // @req REQ-GJ-107
  const [elapsedMin, setElapsedMin] = useState(() => elapsedWholeMinutes(run.startedAtMs, clockIso)); // @req REQ-GJ-107
  useEffect(() => {
    if (!live) return undefined; // @req REQ-GJ-107 — calm: kein Ticker
    setElapsedMin(elapsedWholeMinutes(run.startedAtMs, clockIso)); // @req REQ-GJ-107
    const ticker = window.setInterval(() => {
      setElapsedMin(elapsedWholeMinutes(run.startedAtMs, clockIso)); // @req REQ-GJ-107
    }, 1000); // @req REQ-GJ-107 — EIN Sekundenrhythmus, kein Alarm
    return () => window.clearInterval(ticker); // @req REQ-GJ-107
  }, [live, run.startedAtMs, clockIso]);

  // Frueh-Cut-Fenster: 15..planned-15 aus dem Parameter quartiert; reicht
  // das Fenster nicht (kurze Planung), bleibt der Cut-Knopf friedlich weg.
  // // @req REQ-GJ-107, REQ-GJ-101
  const unitMin = Math.max(1, Math.floor(pacing.quarterHourUnitMin)); // @req REQ-GJ-107
  const maxWorked = Math.max(0, Math.floor(run.plannedMinutes) - unitMin); // @req REQ-GJ-107
  const cutAvailable = maxWorked >= unitMin; // @req REQ-GJ-107

  const [cutOpen, setCutOpen] = useState(false); // @req REQ-GJ-107
  const [rawMinutes, setRawMinutes] = useState(String(unitMin)); // @req REQ-GJ-107
  const followDays = useMemo(() => followDayOptions(clockIso), [clockIso]); // @req REQ-GJ-107
  const [chosenDayKey, setChosenDayKey] = useState<string>(() => ''); // @req REQ-GJ-107
  useEffect(() => {
    setChosenDayKey(followDays[0]?.key ?? ''); // @req REQ-GJ-107 — Default: der eigentliche Folgetag
  }, [followDays]);

  // Esc schliesst NUR den Mini-Dialog — die Leiste bleibt (Capture-Phase,
  // damit keine tiefere Esc-Behandlung dazwischenfunken kann). // @req REQ-GJ-107
  useEffect(() => {
    if (!cutOpen) return undefined; // @req REQ-GJ-107
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation(); // @req REQ-GJ-107
        setCutOpen(false); // @req REQ-GJ-107
      }
    };
    window.addEventListener('keydown', onKey, true); // @req REQ-GJ-107
    return () => window.removeEventListener('keydown', onKey, true); // @req REQ-GJ-107
  }, [cutOpen]);

  /** Ganzzahlig-clampfende Lesung des Eingabestrangs (friedlich, nie boese). */
  const clampWorked = (raw: string): number => {
    const parsed = Math.floor(Number.parseInt(raw, 10)); // ganzzahlig // @req REQ-GJ-107
    if (!Number.isFinite(parsed)) return unitMin; // @req REQ-GJ-107 — leer/Unsinnsanfang: sanftes Minimum
    return Math.min(maxWorked, Math.max(unitMin, parsed)); // @req REQ-GJ-107
  };

  const confirmCut = (): void => {
    const worked = clampWorked(rawMinutes); // @req REQ-GJ-107
    const targetKey = followDays.some((entry) => entry.key === chosenDayKey) // @req REQ-GJ-107
      ? chosenDayKey // @req REQ-GJ-107
      : (followDays[0]?.key ?? ''); // @req REQ-GJ-107 — defensive Fallback-Ordnung
    if (targetKey === '') return; // @req REQ-GJ-107 — ohne gueltigen Tag nichts buchen
    const outcome = actions.cutMissionRun(run.taskId, worked, targetKey); // @req REQ-GJ-107
    if (outcome.accepted) {
      setCutOpen(false); // @req REQ-GJ-107 — akzeptierter Cut raeumt den Dialog still weg
    } else {
      setRawMinutes(String(worked)); // @req REQ-GJ-107 — Verweigerung: Eingabe kanonisieren, Dialog bleibt
    }
  };

  const finishRun = (): void => {
    actions.completeMissionRun(run.taskId); // @req REQ-GJ-107 — Abrechnung ueber den Bestandspfad
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center px-3 pb-2">
      {/* Halbtransparente Glas-Leiste (KEIN Panel-in-Panel, Hoehe 56 px <= 64):
          sie ragt NICHT als Blocker in die Buehne — die Buehne bleibt >= 75 %. */}
      <div
        data-testid="mission-bar"
        className="pointer-events-auto relative flex h-14 max-w-full items-center gap-2 rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/85 px-3 shadow-[0_-8px_24px_rgba(2,6,17,0.45)] backdrop-blur-sm"
      >
        {/* Salienz-Dot: leises Pulsieren NUR in balanced/vivid; calm sieht
            keinen Dot und keine Bewegung. // @req REQ-GJ-107 */}
        {live && (
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-[#F59E0B]"
          /> /* @req REQ-GJ-107 */
        )}
        <span
          data-testid="mission-bar-title"
          title={title}
          className="max-w-[220px] truncate text-[12px] font-medium text-[#F1F5F9]"
        >
          {title} {/* @req REQ-GJ-107 */}
        </span>
        <span aria-hidden="true" className="h-4 w-px shrink-0 bg-[rgba(148,163,184,0.18)]" />
        <span
          data-testid="mission-minutes"
          title="Laufende Minuten"
          className={cn('shrink-0 text-[12px] tabular-nums text-[#94A3B8]', instant && 'font-normal')}
        >
          {elapsedMin} Min. {/* ganzzahlig // @req REQ-GJ-107 */}
        </span>
        <div className="ml-1 flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            data-testid="run-finish"
            aria-label="Mission abschließen"
            title="Mission abschließen"
            onClick={finishRun}
            className={cn(
              'flex h-7 shrink-0 items-center gap-1 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.14)] px-2 text-[11px] font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.22)]',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
              instant ? 'transition-none' : 'transition-colors duration-200',
            )}
          >
            <Check size={12} aria-hidden="true" />
            Fertig
          </button>
          {cutAvailable && (
            <button
              type="button"
              data-testid="run-cut"
              aria-label="Früher stoppen und Rest verschieben"
              title="Früher stoppen und Rest verschieben"
              aria-expanded={cutOpen}
              onClick={() => setCutOpen((open) => !open)}
              className={cn(
                'flex h-7 shrink-0 items-center gap-1 rounded-md border border-[rgba(148,163,184,0.12)] px-2 text-[11px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                instant ? 'transition-none' : 'transition-colors duration-200',
              )}
            >
              <Scissors size={12} aria-hidden="true" />
              Früher stoppen &amp; Rest verschieben
            </button>
          )}
        </div>

        {/* Mini-Inline-Dialog IN der Leiste: schwebt ueber dem unteren Rand,
            ohne die Leisten-Geometrie zu sprengen; Esc schliesst, die Leiste
            bleibt. KEINE Alarmelemente. // @req REQ-GJ-107 */}
        {cutOpen && (
          <form
            onSubmit={(event) => {
              event.preventDefault(); // @req REQ-GJ-107
              confirmCut(); // @req REQ-GJ-107
            }}
            className="absolute bottom-full right-0 mb-2 w-[280px] rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#1A2234] p-3 shadow-xl"
          >
            <label htmlFor="cut-minutes-field" className="block text-[10px] font-medium uppercase tracking-wide text-[#94A3B8]">
              Gearbeitete Minuten
            </label>
            <input
              id="cut-minutes-field"
              type="number"
              data-testid="cut-minutes-input"
              min={unitMin}
              max={maxWorked}
              step={1}
              inputMode="numeric"
              value={rawMinutes}
              onChange={(event) => setRawMinutes(event.target.value.replace(/[^0-9]/g, ''))}
              onBlur={() => setRawMinutes(String(clampWorked(rawMinutes)))}
              className={cn(
                'mt-1 h-8 w-full rounded-md border border-[rgba(148,163,184,0.12)] bg-[#0B0F17]/60 px-2 text-[12px] tabular-nums text-[#F1F5F9] outline-none focus:border-[#38BDF8]',
                'focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                instant ? 'transition-none' : 'transition-colors duration-200',
              )}
            />
            <label htmlFor="cut-day-field" className="mt-2 block text-[10px] font-medium uppercase tracking-wide text-[#94A3B8]">
              Rest auf Folgetag
            </label>
            <select
              id="cut-day-field"
              data-testid="cut-day-select"
              value={chosenDayKey}
              onChange={(event) => setChosenDayKey(event.target.value)}
              className={cn(
                'mt-1 h-8 w-full cursor-pointer rounded-md border border-[rgba(148,163,184,0.12)] bg-[#0B0F17]/60 px-2 text-[12px] text-[#F1F5F9] outline-none focus:border-[#38BDF8]',
                'focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                instant ? 'transition-none' : 'transition-colors duration-200',
              )}
            >
              {followDays.map((entry) => (
                <option key={entry.key} value={entry.key} className="bg-[#1A2234]">
                  {entry.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              data-testid="cut-confirm"
              aria-label="Früher stoppen bestätigen"
              className={cn(
                'mt-2 h-8 w-full rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.14)] text-[12px] font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.22)]',
                'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                instant ? 'transition-none' : 'transition-colors duration-200',
              )}
            >
              Bestätigen
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
