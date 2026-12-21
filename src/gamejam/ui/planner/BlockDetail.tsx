// BlockDetail — Klapp-Detail JE Zeitstrahl-Blocks: ein kleiner Chevron-Knopf
// in der Blockecke öffnet das Panel der Checklisten-Unterpunkte (lokal,
// standardmässig zu). Jeder Unterpunkt ist eine Checkbox-Optik-Zeile; der
// Klick bucht sofort und unwiderruflich über die Engine (bewusstes Kein-
// Undo, identisch zur Checkliste im Planer) — Erträge (+10/+5) verbucht
// ausschliesslich engine-seitig, hier fliesst keine Belohnungslogik. Das
// Panel hängt absolut UNTER seinem Block und verändert weder die Block-
// geometrie noch die Rail-Breite. Reiz-Steuerung: calm (transitionMs = 0)
// bleibt vollständig statisch, balanced/vivid nutzen weiche 250-ms-
// Uebergaenge. Keine Emojis, ganzzahlige Indizes. // @req REQ-GJ-62, REQ-GJ-97

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronRight } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskItem } from '../../engine/ventureTypes.ts';

/** Weiche Haus-Easing-Kurve (identisch zur Rail-Familie). */
const SOFT_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export interface BlockDetailProps {
  task: TaskItem;
  /** Reiz-Gatter der Umgebung; ohne Prop gilt das balanced-Profil. */
  gate?: SenseGate;
  /** Klick auf Unterpunkt idx: Buchung erfolgt store-seitig (kein Undo). */
  onToggle: (taskId: string, idx: number) => void;
}

/**
 * Chevron + Unterpunkte-Panel eines Blocks. Rendert NULL ohne Unterpunkte
 * (kein toter Knopf); sonst zuerst den Chevron-Knopf (inline, passt sich
 * in die Blockecken-Reihe ein) und darüber hinaus das absolut gesetzte
 * Panel — Aufrufer braucht einen positionierten Vorfahren (der absolute
 * Block der Rail liefert das).
 * // @req REQ-GJ-62, REQ-GJ-97
 */
export function BlockDetail({ task, gate, onToggle }: BlockDetailProps) {
  const [open, setOpen] = useState(false); // standardmaessig zu
  const instant = (gate?.transitionMs ?? 250) === 0; // calm: alles statisch
  const items = task.checklist;
  if (items.length === 0) return null;
  const panelId = `blk-details-panel-${task.id}`;
  const motionTransition = instant
    ? { duration: 0 }
    : { duration: 0.25, ease: SOFT_EASE };

  return (
    <>
      <button
        type="button"
        data-testid={`blk-details-${task.id}`}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${task.title}: Unterpunkte zeigen`}
        title="Unterpunkte"
        onClick={() => setOpen((value) => !value)}
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
          open && 'text-[#38BDF8]',
          instant ? 'transition-none' : 'transition-colors duration-[250ms]',
        )}
      >
        <motion.span
          aria-hidden="true"
          animate={{ rotate: open ? 90 : 0 }}
          transition={motionTransition}
          className="inline-flex"
        >
          <ChevronRight size={10} />
        </motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key={panelId}
            data-testid={panelId}
            role="group"
            aria-label={`${task.title}: Unterpunkte`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={motionTransition}
            className="absolute left-1 right-1 top-full z-40 mt-1 max-h-44 overflow-y-auto rounded-md border border-[rgba(148,163,184,0.12)] bg-[#1A2234] p-1 shadow-lg shadow-black/40"
          >
            <ul className="space-y-0.5">
              {items.map((item, idx) => (
                <li key={item.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={item.done}
                    data-testid={`subchk-${task.id}-${idx}`}
                    onClick={() => onToggle(task.id, idx)}
                    className={cn(
                      'flex w-full items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-[rgba(148,163,184,0.06)]',
                      'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                      instant ? 'transition-none' : 'transition-colors duration-[250ms]',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border',
                        item.done
                          ? 'border-[#38BDF8] bg-[#38BDF8] text-[#0B0F17]'
                          : 'border-[rgba(148,163,184,0.45)] bg-transparent',
                      )}
                    >
                      {item.done ? <Check size={9} strokeWidth={3} /> : null}
                    </span>
                    <span
                      className={cn(
                        'min-w-0 break-words text-[11px] leading-4',
                        item.done ? 'text-[#94A3B8] line-through' : 'text-[#F1F5F9]',
                      )}
                    >
                      {item.label}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
