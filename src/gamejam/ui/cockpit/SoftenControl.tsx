// SoftenControl — Paritaet FIX-1b: der verwaiste SANFT-ENTLASTEN-Weg aus
// dem Planer-Drawer, heimgeholt in den Cockpit-Tag-Tab-Kopf. Der ruhige
// violette Knopf erscheint AUSSCHLIESSLICH bei geplanter Last > Tageslimit
// (dasselbe Kriterium wie SoftenRow, REQ-GJ-80) und betreibt 1:1 dieselbe
// Auswahl-Logik: juengster grosser Brocken des Tages (ruhende Kettenglieder
// ausgenommen) wandert auf den naechsten freien Wochentag (Mo-Fr, Ziel-Last
// streng unter der Grenze); scheitert das, oeffnet still die Zerlege-Werk-
// bank desselben Brocken ueber die bestehende Cockpit-Dialog-Naht. Die
// Actions (assignToDay / createChainFromTask) bleiben IDENTISCH — der Ka-
// librierungs-Pfad zahlt weiter engine-seitig im selben Commit (Weg 1/Weg 2,
// REQ-GJ-84). Kein Rot, keine Strafe, calm bleibt vollkommen statisch.
// // @req REQ-GJ-80, REQ-GJ-84, REQ-GJ-91, REQ-GJ-110a

import { useState } from 'react';
import { CloudRainWind } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { computeDayLoad, dayLimit, taskLoadPoints } from '../../engine/venture/cadence.ts';
import { dayLoad as dlParams } from '../../config/jamParameters.ts';
import { selectDayLoad, type VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';
import { addDaysIso } from '../planner/plannerDates.ts';

export interface SoftenControlProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  dayKey: string;
  /** Zerlege-Fallback: dieselbe Cockpit-Naht wie im Drawer-Zweig. // @req REQ-GJ-91 */
  onBreakdownRequest: (taskId: string) => void;
}

/** Naechster freier Wochentag (Mo-Fr), auf den der Brocken passt — 1:1 wie SoftenRow. */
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

export function SoftenControl({ state, actions, gate, dayKey, onBreakdownRequest }: SoftenControlProps) {
  const instant = gate.transitionMs === 0; // calm: alles statisch
  const overloaded = selectDayLoad(state, dayKey).overloaded; // @req REQ-GJ-80 — dasselbe Kriterium
  const [confirmed, setConfirmed] = useState<string | null>(null);

  if (!overloaded) return null; // verschwindet still, wenn die Last passt

  const soften = () => {
    const victims = state.tasks
      .filter(
        (t) =>
          t.status !== 'done' &&
          t.scheduledDate === dayKey &&
          t.weight === 'big' &&
          !(t.chainLink !== null && t.chainLink !== undefined && t.chainLink.resting),
      )
      .sort((a, b) => b.createdAtMs - a.createdAtMs); // JUENGSTER Brocken zuerst
    const victim = victims[0];
    if (victim === undefined) return; // still: kein geeigneter Brocken
    const target = findFreeWeekday(state, dayKey, taskLoadPoints(victim.weight));
    if (target !== null) {
      const outcome = actions.assignToDay(victim.id, target); // @req REQ-GJ-84 — identische Action
      if (outcome.accepted) {
        setConfirmed(`Entlastet — ${victim.title} auf freien Tag verschoben.`);
      }
    } else {
      onBreakdownRequest(victim.id); // kein freier Wochentag — zerlegen // @req REQ-GJ-91
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        data-testid="cockpit-soften-btn"
        aria-label="Tag sanft entlasten — juengsten grossen Brocken verschieben oder zerlegen"
        onClick={soften}
        className={cn(
          'flex h-6 shrink-0 items-center gap-1 rounded-md border border-[rgba(167,139,250,0.45)] px-2 text-[11px] text-[#A78BFA] hover:bg-[rgba(167,139,250,0.14)]',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#A78BFA]',
          instant ? 'transition-none' : 'transition-colors duration-200',
        )}
      >
        <CloudRainWind size={12} aria-hidden="true" />
        Sanft entlasten
      </button>
      {confirmed !== null && (
        <p role="status" className="max-w-[16rem] text-right text-[10px] leading-snug text-[#A78BFA]">
          {confirmed}
        </p>
      )}
    </div>
  );
}
