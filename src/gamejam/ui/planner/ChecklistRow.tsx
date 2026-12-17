// ChecklistRow — ein Checklisten-Unterpunkt einer Aufgabe: runde Checkbox
// (Lucide Check bei erledigt), Text durchgestrichen und gedimmt nach dem
// Abhaken. Der Klick bucht sofort und unwiderruflich ueber die Engine
// (bewusstes Kein-Undo, REQ-GJ-62); das UI zeigt KEIN Undo. Rueckmeldung:
// FloatDelta am Ort der Checkbox (calm: stille Wert-Zeile, balanced: +N
// steigt auf, vivid: zusaetzlich Funkenpuls ueber JamRoot) und Audio-Cue
// (warmer Doppelklick) ausschliesslich ueber das zentrale JamAudio-Mute-Gate
// (calm-Profil bleibt still, Mute blockt jeden Cue). // @req REQ-GJ-62

import { useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskBooking } from '../../engine/venture/tasks.ts';
import type { ChecklistItem } from '../../engine/ventureTypes.ts';
import { FloatDelta, type FloatDeltaEvent } from './FloatDelta.tsx';
import { rewardText } from './rewardText.ts';

export interface ChecklistRowProps {
  taskId: string;
  item: ChecklistItem;
  gate: SenseGate;
  /** Klick bucht sofort; Rueckgabe ist die echte Buchung (0/0/0 = No-Op). */
  onCheck: (taskId: string, itemId: string) => TaskBooking;
  /** Audio-Cue + Funkenpuls (vivid) nach echter Buchung. */
  onBooked: () => void;
  /** false = stille Leseansicht (Vorrat): kein Klick, keine Buchung. */
  interactive: boolean;
}

export function ChecklistRow({ taskId, item, gate, onCheck, onBooked, interactive }: ChecklistRowProps) {
  const [float, setFloat] = useState<FloatDeltaEvent | null>(null);
  const seqRef = useRef(0);

  const handleClick = () => {
    if (!interactive || item.done) return;
    const booking = onCheck(taskId, item.id);
    if (booking.parts <= 0 && booking.xp <= 0) return;
    seqRef.current += 1;
    setFloat({
      id: seqRef.current,
      text:
        gate.floatStyle === 'static'
          ? rewardText(booking.parts, 0, booking.xp)
          : `+${booking.parts}`,
    });
    onBooked();
  };

  return (
    <li
      data-testid="planner-check-item"
      data-label={item.label}
      className="relative flex items-start gap-2 py-0.5"
    >
      <button
        type="button"
        data-testid="planner-check-box"
        aria-label={item.label}
        aria-pressed={item.done}
        disabled={!interactive || item.done}
        onClick={handleClick}
        className={cn(
          'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
          item.done
            ? 'border-[#38BDF8] bg-[#38BDF8] text-[#0B0F17]'
            : 'border-[rgba(148,163,184,0.45)] text-[#94A3B8]',
          interactive && !item.done && 'hover:border-[#38BDF8] hover:text-[#38BDF8]',
          !interactive && 'opacity-70',
        )}
        style={{ transitionDuration: `${gate.transitionMs}ms` }}
      >
        {item.done ? <Check size={10} aria-hidden="true" /> : null}
      </button>
      <span
        className={cn(
          'min-w-0 break-words text-xs leading-5',
          item.done ? 'text-[#94A3B8] line-through' : 'text-[#F1F5F9]',
        )}
      >
        {item.label}
      </span>
      <FloatDelta event={float} gate={gate} className="left-0 -top-3" />
    </li>
  );
}
