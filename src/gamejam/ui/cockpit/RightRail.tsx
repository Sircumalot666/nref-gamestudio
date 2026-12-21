// RightRail — rechte Cockpit-Saeule (Phase 6 UI-2): der prominente
// '+ Neue Quest'-Weg, das 1-Zeilen-'Funke parken'-Feld (Enter parkt
// SOFORT ueber die existierende Spark-Action, Feld leert sich, kleine
// Bestaetigung gemaess SensoryContext) und das eingebundene Quest-Brett
// mit seinen unveraenderten Props (Drag-Payloads wie gehabt). Keine
// Emojis, keine ungestylten Buttons, calm bleibt vollkommen statisch.
// // @req REQ-GJ-111

import { useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';
import { QuestBoard } from '../planner/QuestBoard.tsx';

export interface RightRailProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  /** Heutiger Kalendertag (ISO-dayKey) fuer die Brett-Abholung. // @req REQ-GJ-96 */
  dayKey: string;
  /** Oeffnet den Neuaufgaben-Dialog (Montage folgt in W6..W9). // @req REQ-GJ-111 */
  onOpenNewTask: () => void;
}

export function RightRail(props: RightRailProps) {
  const { state, actions, gate, dayKey, onOpenNewTask } = props;
  const instant = gate.transitionMs === 0; // calm: statisch // @req REQ-GJ-111
  const press = instant ? 'transition-none' : 'transition-all duration-[250ms]';

  const [sparkDraft, setSparkDraft] = useState('');
  const [parkedNotice, setParkedNotice] = useState(false);

  const parkSpark = (): void => {
    const title = sparkDraft.trim();
    if (title.length === 0) return; // leere Zeile bleibt friedlich ungeparkt
    actions.captureSpark(title); // @req REQ-GJ-89 — existierende Spark-Action
    setSparkDraft('');
    setParkedNotice(true);
    if (!instant) {
      window.setTimeout(() => setParkedNotice(false), 1600); // kurz, dezent
    }
  };

  const handleSparkKeys = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      parkSpark();
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <button
        type="button"
        data-testid="cockpit-new-quest"
        onClick={onOpenNewTask} // @req REQ-GJ-111 — Dialog-State haelt CockpitView
        className={cn(
          'flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.14)] px-3 text-[12px] font-semibold text-[#38BDF8] hover:bg-[rgba(56,189,248,0.22)]',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
          press,
        )}
      >
        <Plus size={14} aria-hidden="true" />
        Neue Quest
      </button>

      <div className="relative">
        <input
          type="text"
          value={sparkDraft}
          data-testid="cockpit-spark-input"
          aria-label="Funke parken"
          placeholder="Funke parken ..."
          onChange={(event) => setSparkDraft(event.target.value)}
          onKeyDown={handleSparkKeys}
          onBlur={() => setParkedNotice(false)}
          maxLength={160}
          className={cn(
            'h-8 w-full rounded-md border border-[rgba(148,163,184,0.2)] bg-[#121826] px-2.5 text-[12px] text-[#F1F5F9] placeholder:text-[rgba(148,163,184,0.5)] focus:border-[rgba(56,189,248,0.5)] focus:outline-none',
            instant ? 'transition-none' : 'transition-colors duration-[250ms]',
          )}
        />
        {parkedNotice && (
          <span
            data-testid="cockpit-spark-confirmation"
            className={cn(
              'pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-[rgba(167,139,250,0.35)] bg-[#1A2234] px-1.5 py-0.5 text-[10px] text-[#A78BFA]',
              instant ? '' : 'animate-none opacity-90',
            )}
          >
            <Sparkles size={10} aria-hidden="true" className="mr-1 inline align-[-1px]" />
            geparkt
          </span>
        )}
      </div>

      <QuestBoard state={state} actions={actions} gate={gate} dayKey={dayKey} />
    </div>
  );
}
