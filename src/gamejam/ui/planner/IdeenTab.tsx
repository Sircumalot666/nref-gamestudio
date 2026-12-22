// IdeenTab — der Funken-Speicher (Phase 4B, W3/W4-Darstellung): OBEN die
// einzeilige Schnell-Erfassung (nur Titel, Enter parkt, null Pflichtfelder,
// Esc bricht ohne Verlust ab), darunter die Segment-Filter ueber die vier
// frei reversiblen Lebensphasen und die Funken-Karten mit 1-Klick-Aktionen
// (Zerlegen / Zum Leitstern / Zur Aufgabe / Verabschieden + Phasenwechsel).
// Der Park-Bonus der ersten Park-Aktion je Kalendertag erscheint als stille
// XP-Zeile mit warmem Okafor-Spruch — in calm bewusst vollkommen statisch.
// // @req REQ-GJ-89, REQ-GJ-90

import { useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';
import {
  Archive,
  ClipboardList,
  Lightbulb,
  Plus,
  RotateCcw,
  Scissors,
  Star,
  Wind,
} from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import { selectSparks } from '../../state/useVentureSnapshot.ts';
import type { SparkStatus, VentureState } from '../../engine/ventureTypes.ts';
import type { CaptureSparkOutcome } from '../../engine/venture/sparkBank.ts';

const STATUS_ORDER: ReadonlyArray<Exclude<SparkStatus, 'verabschiedet'>> = ['funke', 'reifung', 'aktiv'];

const FILTERS: ReadonlyArray<{ id: 'all' | SparkStatus; label: string }> = [
  { id: 'all', label: 'Alle' },
  { id: 'funke', label: 'Funke' },
  { id: 'reifung', label: 'Reifung' },
  { id: 'aktiv', label: 'Aktiv' },
  { id: 'verabschiedet', label: 'Verabschiedet' },
];

const STATUS_TAG: Record<SparkStatus, string> = {
  funke: 'border-[rgba(167,139,250,0.35)] text-[#A78BFA]',
  reifung: 'border-[rgba(56,189,248,0.35)] text-[#38BDF8]',
  aktiv: 'border-[rgba(245,158,11,0.4)] text-[#F59E0B]',
  verabschiedet: 'border-[rgba(148,163,184,0.25)] text-[#94A3B8]',
};

const ICON_BTN =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]';

export interface IdeenTabProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  /** Ref-Brücke: der Kopfzeilen-Schnellknopf fokussiert dieses Feld, wenn der Ideen-Tab schon offen ist. */
  inputRef: RefObject<HTMLInputElement | null>;
  onBreakdownSpark: (sparkId: string) => void;
  onMakeGoal: (sparkId: string) => void;
  /**
   * Optionaler Ruhezustand der eigenen Schnell-Erfassung (Cockpit-Leiste,
   * REQ-GJ-118): dort hält GENAU EIN Feld über der Fläche das Einzellinien-
   * Gebot; Drawer/Normalkontext bleibt unverändert (Default an).
   */
  inlineCapture?: boolean;
}

export function IdeenTab({ state, actions, gate, inputRef, onBreakdownSpark, onMakeGoal, inlineCapture = true }: IdeenTabProps) {
  const instant = gate.transitionMs === 0;
  const warm = gate.floatStyle !== 'static';
  const [filter, setFilter] = useState<'all' | SparkStatus>('all');
  const [draft, setDraft] = useState('');
  const [parkNote, setParkNote] = useState<CaptureSparkOutcome | null>(null);

  const sparks = selectSparks(state, filter === 'all' ? undefined : filter); // @req REQ-GJ-89

  const capture = () => {
    const title = draft.trim();
    if (title.length === 0) return;
    const outcome = actions.captureSpark(title); // @req REQ-GJ-89, REQ-GJ-90
    if (outcome.accepted) {
      setDraft('');
      setParkNote(outcome);
    }
  };

  const onInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      capture();
    }
    // Esc: Bruch OHNE Verlust — der getippte Text bleibt im Feld stehen.
    if (event.key === 'Escape') {
      event.currentTarget.blur();
    }
  };

  const advanceStatus = (current: SparkStatus, sparkId: string) => {
    // Frei reversibler Phasenwechsel durch den lebendigen Zyklus;
    // verabschiedete Funken kehren per Wiederbelebung zurück.
    if (current === 'verabschiedet') {
      actions.setSparkStatus(sparkId, 'funke'); // @req REQ-GJ-89
      return;
    }
    const idx = STATUS_ORDER.indexOf(current as Exclude<SparkStatus, 'verabschiedet'>);
    const next = STATUS_ORDER[(idx + 1) % STATUS_ORDER.length];
    actions.setSparkStatus(sparkId, next); // @req REQ-GJ-89
  };

  return (
    <div className="flex flex-col gap-3 pb-2">
      {/* Einzeilige Schnell-Erfassung (im Cockpit-Ruhezustand ausgeliefert
          an das EINZELNE Leisten-Feld darueber). // @req REQ-GJ-118 */}
      {inlineCapture && (
      <div className="flex items-center gap-1.5">
        <input
          ref={inputRef}
          data-testid="spark-input"
          type="text"
          value={draft}
          maxLength={120}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onInputKeyDown}
          placeholder="Idee parken..."
          aria-label="Idee parken"
          className="min-w-0 flex-1 rounded-md border border-[rgba(148,163,184,0.18)] bg-[#0B0F17]/60 px-2.5 py-2 text-sm text-[#F1F5F9] outline-none placeholder:text-[#64748B] focus:border-[#38BDF8]"
        />
        <button
          type="button"
          data-testid="spark-submit"
          aria-label="Funken parken"
          title="Funken parken"
          onClick={capture}
          className={cn(
            'flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.2)]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          <Plus size={15} aria-hidden="true" />
        </button>
      </div>
      )}

      {parkNote !== null && parkNote.accepted && (
        <p role="status" data-testid="spark-park-note" className="text-[11px] leading-snug text-[#94A3B8]">
          {parkNote.bonusPaid && (
            <span className={cn('mr-1.5 font-medium', warm ? 'text-[#F59E0B]' : 'text-[#38BDF8]')}>
              +{parkNote.bonusXp} XP
            </span>
          )}
          {parkNote.saying ?? 'Geparkt.'}
        </p>
      )}

      {/* Phasen-Filter */}
      <div
        role="group"
        aria-label="Funken-Phasen"
        className="flex items-center gap-0.5 rounded-md border border-[rgba(148,163,184,0.12)] p-0.5"
      >
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              data-testid={`spark-filter-${f.id}`}
              aria-pressed={active}
              onClick={() => setFilter(f.id)}
              className={cn(
                'flex-1 whitespace-nowrap rounded px-1.5 py-1 text-[11px]',
                instant ? 'transition-none' : 'transition-colors duration-200',
                active
                  ? 'bg-[rgba(56,189,248,0.12)] text-[#F1F5F9] shadow-[inset_0_-2px_0_0_#38BDF8]'
                  : 'text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              )}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Funken-Karten */}
      {sparks.length === 0 ? (
        <p className="rounded-md border border-dashed border-[rgba(148,163,184,0.2)] px-3 py-6 text-center text-sm text-[#94A3B8]">
          {filter === 'all' ? 'Noch keine Funken — parke deinen ersten Gedanken oben.' : 'Hier ist diese Phase gerade leer.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sparks.map((spark) => (
            <li
              key={spark.id}
              data-testid="spark-card"
              data-spark-id={spark.id}
              className="rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/80 px-3 py-2 backdrop-blur-sm"
            >
              <div className="flex items-start gap-2">
                <Lightbulb size={13} className="mt-0.5 shrink-0 text-[#A78BFA]" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug text-[#F1F5F9]">{spark.title}</p>
                  <span className={cn('mt-1 inline-block rounded-full border px-1.5 py-0.5 text-[10px]', STATUS_TAG[spark.status])}>
                    {spark.status}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    data-testid={`breakdown-open-spark-${spark.id}`}
                    aria-label="In kleine Schritte zerlegen"
                    title="In kleine Schritte zerlegen"
                    onClick={() => onBreakdownSpark(spark.id)}
                    className={ICON_BTN}
                  >
                    <Scissors size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="spark-action-leitstern"
                    aria-label="Als Leitstern setzen"
                    title="Als Leitstern setzen"
                    onClick={() => onMakeGoal(spark.id)}
                    className={ICON_BTN}
                  >
                    <Star size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="spark-action-aufgabe"
                    aria-label="Zur Aufgabe machen"
                    title="Zur Aufgabe machen"
                    onClick={() => actions.sparkToTask(spark.id)} /* @req REQ-GJ-89 */
                    className={ICON_BTN}
                  >
                    <ClipboardList size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    data-testid="spark-action-status"
                    aria-label="Lebensphase wechseln"
                    title="Lebensphase wechseln"
                    onClick={() => advanceStatus(spark.status, spark.id)}
                    className={ICON_BTN}
                  >
                    {spark.status === 'verabschiedet' ? (
                      <RotateCcw size={13} aria-hidden="true" />
                    ) : (
                      <Wind size={13} aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    data-testid="spark-action-verabschieden"
                    aria-label={spark.status === 'verabschiedet' ? 'Wieder aufnehmen' : 'Verabschieden'}
                    title={
                      spark.status === 'verabschiedet'
                        ? 'Wieder aufnehmen'
                        : 'Verabschieden — ein sauberer Abschluss, kein Verlust'
                    }
                    onClick={() =>
                      actions.setSparkStatus(spark.id, spark.status === 'verabschiedet' ? 'funke' : 'verabschiedet')
                    } /* @req REQ-GJ-89 */
                    className={ICON_BTN}
                  >
                    {spark.status === 'verabschiedet' ? (
                      <RotateCcw size={13} aria-hidden="true" />
                    ) : (
                      <Archive size={13} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
