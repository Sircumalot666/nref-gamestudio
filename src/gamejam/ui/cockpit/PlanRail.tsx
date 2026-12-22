// PlanRail — linke Planungsleiste des permanenten Tisches (Phase 7, W4 /
// STRUKTURENTFERNUNG): fruehere RightRail-Rolle, nun im plan-rail-Container
// von oben nach unten: der prominente '+ Neue Quest'-Weg (Dialog-State
// bleibt bei CockpitView), das 1:1-Quest-Brett mit seinem unveraenderten
// Drag/Einplanen/Routine-Prop-Set, DARUNTER der Ideen-Parkplatz: GENAU EIN
// einzeiliges 'Idee parken...'-Feld (Enter parkt SOFORT ueber die beste-
// hende Spark-Action) ueber der 1:1-eingebundenen Ideen-Flaeche (Segment-
// Filter + 1-Klick Zerlegen/Zum Leitstern/Zur Aufgabe/Verabschieden; deren
// eigene Schnell-Erfassung ruht hier, damit das Feld EINMAL bleibt). Zer-
// legen und Leitstern-Anlege laufen als Intents nach CockpitView (Phase-6-
// Naht). Keine Emojis, keine ungestylten Buttons, calm vollkommen statisch.
// // @req REQ-GJ-111, REQ-GJ-118

import { useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';
import { QuestBoard } from '../planner/QuestBoard.tsx';
import { IdeenTab } from '../planner/IdeenTab.tsx';

export interface PlanRailProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  /** Heutiger Kalendertag (ISO-dayKey) fuer die Brett-Abholung. // @req REQ-GJ-96 */
  dayKey: string;
  /** Oeffnet den Neuaufgaben-Dialog (State haelt CockpitView). // @req REQ-GJ-111 */
  onOpenNewTask: () => void;
  /** Intent: Funke zerlegen (Dialog lebt in CockpitView). // @req REQ-GJ-91 */
  onBreakdownSpark: (sparkId: string) => void;
  /** Intent: Funke zum Leitstern heben (Pane lebt in CockpitView). // @req REQ-GJ-89 */
  onMakeGoal: (sparkId: string) => void;
}

export function PlanRail(props: PlanRailProps) {
  const { state, actions, gate, dayKey, onOpenNewTask, onBreakdownSpark, onMakeGoal } = props;
  const instant = gate.transitionMs === 0; // calm: statisch // @req REQ-GJ-111
  const press = instant ? 'transition-none' : 'transition-all duration-[250ms]';

  const [sparkDraft, setSparkDraft] = useState('');
  const [parkedNotice, setParkedNotice] = useState(false);
  // Ref-Bruecke der Ideen-Flaeche (Prop-Pflicht bleibt unveraendert); das
  // sichtbare Erfassungs-Feld der Leiste ist DAS obere Einzelfeld.
  const ideeInputBridge = useRef<HTMLInputElement | null>(null);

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

      {/* Quest-Brett 1:1 — Drag dual-channel, Einplanen, + Routine. // @req REQ-GJ-96 */}
      <QuestBoard state={state} actions={actions} gate={gate} dayKey={dayKey} />

      {/* Ideen-Parkplatz: GENAU EIN Erfassungs-Feld der ganzen Leiste. // @req REQ-GJ-89 */}
      <div className="relative mt-1">
        <input
          type="text"
          value={sparkDraft}
          data-testid="cockpit-spark-input"
          aria-label="Idee parken"
          placeholder="Idee parken..."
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
              instant ? '' : 'opacity-90',
            )}
          >
            <Sparkles size={10} aria-hidden="true" className="mr-1 inline align-[-1px]" />
            geparkt
          </span>
        )}
      </div>

      {/* Ideen-Flaeche 1:1 (eigene Schnell-Erfassung ruht hier). // @req REQ-GJ-89, REQ-GJ-90 */}
      <IdeenTab
        state={state}
        actions={actions}
        gate={gate}
        inputRef={ideeInputBridge as RefObject<HTMLInputElement | null>}
        inlineCapture={false}
        onBreakdownSpark={onBreakdownSpark}
        onMakeGoal={onMakeGoal}
      />
    </div>
  );
}
