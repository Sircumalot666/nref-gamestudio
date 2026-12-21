// SoftenRow — die ruhige Überladungs-Zeile des Heute-Fokus: violetter Hinweis
// (NIEMALS Rot, keine Strafe), Knopf «Sanft entlasten» schiebt den JÜNGSTEN
// grossen Brocken auf den nächsten freien Wochentag (Mo-Fr, Ziel-Last bleibt
// unter der jeweiligen Tagesgrenze); scheitert das, öffnet still die Zerlege-
// Werkbank desselben Brocken (Kalibrierungs-Weg 2 zahlt die Engine selbst).
// Danach EINMALIG ein warmer Okafor-Spruch — höchstens einer je Kalendertag,
// dedupliziert über einen localStorage-Anker nach bestehendem Muster.
// // @req REQ-GJ-80, REQ-GJ-84, REQ-GJ-91

import { useState } from 'react';
import { CloudRainWind } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { computeDayLoad, dayLimit, taskLoadPoints } from '../../engine/venture/cadence.ts';
import { dayLoad as dlParams } from '../../config/jamParameters.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import { addDaysIso } from './plannerDates.ts';

const SAYINGS: readonly string[] = [
  'Manchmal ist Wegstellen die fleißigste Handlung des Tages.',
  'Der Brocken bleibt, wo er ist — nur eben dort, wo ihm Luft gehört.',
  'Ein Tag, der weniger trägt, trägt länger.',
  'Guter Bau braucht Puffer. Du hast gerade einen gegossen.',
];

const STORAGE_PREFIX = 'nref.gamejam.soften.okafor.'; // @req REQ-GJ-84 — Tag-Anker

function hasShownToday(todayIso: string): boolean {
  try {
    return window.localStorage.getItem(STORAGE_PREFIX + todayIso) !== null;
  } catch {
    return true; // ohne Speicher still schweigen (kein Fehler-Theater)
  }
}

function markShownToday(todayIso: string): void {
  try {
    window.localStorage.setItem(STORAGE_PREFIX + todayIso, '1');
  } catch {
    /* still */
  }
}

/** Nächster freier Wochentag (Mo-Fr), auf den der Brocken passt — clientseitig. */
function findFreeWeekday(state: VentureState, fromIso: string, loadPoints: number): string | null {
  for (let offset = 1; offset <= dlParams.relaxHorizonDays; offset += 1) { // @req REQ-GJ-84
    const iso = addDaysIso(fromIso, offset); // @req REQ-GJ-84
    const weekday = new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = Sonntag
    if (weekday === 0 || weekday === 6) continue; // Wochenende bleibt frei
    const prospective = computeDayLoad(state, iso) + loadPoints; // @req REQ-GJ-80
    const limit = dayLimit(state.dayConfigs[iso], state.lighterDay); // @req REQ-GJ-79
    if (prospective < limit) return iso; // streng unter der Grenze // @req REQ-GJ-84
  }
  return null;
}

export interface SoftenRowProps {
  state: VentureState;
  todayIso: string;
  overloaded: boolean; // @req REQ-GJ-80
  actions: VentureStoreActions;
  /** Fallback: Zerlege-Werkbank desselben Brockens öffnen. // @req REQ-GJ-91 */
  onBreakdown: (taskId: string) => void;
  gate: SenseGate;
}

export function SoftenRow({ state, todayIso, overloaded, actions, onBreakdown, gate }: SoftenRowProps) {
  const instant = gate.transitionMs === 0;
  const [saying, setSaying] = useState<string | null>(() =>
    overloaded && hasShownToday(todayIso) ? seedSaying(todayIso) : null,
  );

  if (!overloaded) return null; // verschwindet still, wenn die Last passt

  const soften = () => {
    const victims = state.tasks
      .filter(
        (t) =>
          t.status !== 'done' &&
          t.scheduledDate === todayIso &&
          t.weight === 'big' &&
          !(t.chainLink !== null && t.chainLink !== undefined && t.chainLink.resting),
      )
      .sort((a, b) => b.createdAtMs - a.createdAtMs); // JÜNGSTER Brocken zuerst
    const victim = victims[0];
    if (victim === undefined) return;
    const target = findFreeWeekday(state, todayIso, taskLoadPoints(victim.weight));
    if (target !== null) {
      const outcome = actions.assignToDay(victim.id, target); // @req REQ-GJ-84
      if (outcome.accepted && !hasShownToday(todayIso)) {
        markShownToday(todayIso); // EINMAL je Kalendertag // @req REQ-GJ-84
        setSaying(seedSaying(todayIso));
      }
    } else {
      onBreakdown(victim.id); // kein freier Wochentag — zerlegen // @req REQ-GJ-91
    }
  };

  return (
    <div className="mb-2 border-b border-[rgba(167,139,250,0.25)] pb-2">
      <div className="flex items-center gap-2">
        <CloudRainWind size={13} className="shrink-0 text-[#A78BFA]" aria-hidden="true" />
        <p className="min-w-0 flex-1 truncate text-[11px] text-[#A78BFA]">Der Tag ist übervoll.</p>
        <button
          type="button"
          data-testid="soften-brake-btn"
          onClick={soften}
          className={cn(
            'flex h-6 shrink-0 items-center rounded-md border border-[rgba(167,139,250,0.45)] px-2 text-[11px] text-[#A78BFA] hover:bg-[rgba(167,139,250,0.14)]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          Sanft entlasten
        </button>
      </div>
      {saying !== null && (
        <p role="status" className="mt-1.5 text-[11px] italic leading-snug text-[#A78BFA]">
          {saying}
          <span className="ml-1 not-italic text-[rgba(167,139,250,0.6)]">— Okafor</span>
        </p>
      )}
    </div>
  );
}

/** Deterministische Spruch-Auswahl je Tag (Rotation ohne Zufalls-Kanal). */
function seedSaying(dayIso: string): string {
  let acc = 0;
  for (let i = 0; i < dayIso.length; i += 1) acc = (acc * 31 + dayIso.charCodeAt(i)) >>> 0;
  return SAYINGS[acc % SAYINGS.length] ?? SAYINGS[0] ?? '';
}
