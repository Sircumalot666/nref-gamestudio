// TagTab — Tageskoerper der Kalenderflaeche (Phase 7, W5 / REQ-GJ-119):
// schlanker HOST des bewaehrten TimelineRails mit den identischen Block-
// funktionen (Starten/Teilen/Verschieben/Kaskade — alles bleibt Rail-
// interna, hier unangetastet). Die Kopf-Aktionen (Tag|Woche-Umschalter,
// Rest nachschieben, Sanft entlasten, Nur 1 Ding jetzt) und der Vorrats-
// Klappabschnitt leben SEIT W5 in CockpitView (cal-head / Kalenderende);
// dieser Host nimmt seine Pixeldichte rein ueber die pxPerMinute-Prop
// (gemessene Containerhoehe / Tagespanne, Fallback beim Host). Die feste
// Upscal-Klasse fuer die Rail-Typo-Tokens bleibt unveraendet wirksam.
// // @req REQ-GJ-119, REQ-GJ-110a, REQ-GJ-95, REQ-GJ-97, REQ-GJ-98

import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import type { TaskItem, VentureState } from '../../engine/ventureTypes.ts';
import { TimelineRail } from '../planner/TimelineRail.tsx';

/**
 * Container-Class-Upgrades fuer die festen Rail-Typo-Tokens (10/11 px ->
 * 12/13 px): wirkt NUR innerhalb dieses Tageskoerpers, die Rail-Interna
 * und deren Testids bleiben unberuehrt (E2E-Stabilitaet). // @req REQ-GJ-110a
 */
const TAG_UPSCALE_CLASSES =
  '[&_.text-\\[10px\\]]:text-[12px] [&_.text-\\[11px\\]]:text-[13px]';

export interface TagTabProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  /** Heutiger dayKey (von CockpitView gereicht). // @req REQ-GJ-106 */
  dayKey: string;
  /** Aktiver Block (Rampenlicht-Task) fuer den dezenten vivid-Glow. // @req REQ-GJ-95 */
  highlightTaskId: string | null;
  /**
   * Gemessene Praesentations-Dichte (Pixel je Minute) aus CockpitView:
   * Containerhoehe / Tagespanne, Fallback 1.2 vor der ersten Messung.
   * // @req REQ-GJ-119
   */
  pxPerMinute: number;
  /**
   * Start-Bruecke: feuert, nachdem die Rail einen Mission-Run ERFOLGREICH
   * angenommen hat — CockpitView wechselt daraus zur Werkstatt-Buehne.
   * // @req REQ-GJ-110a
   */
  onEnterWorkshop: () => void;
  /** Teilen-Bruecke in den Cockpit-eigenen Split-Dialog. // @req REQ-GJ-98 */
  onSplitRequest: (task: TaskItem) => void;
}

export function TagTab({
  state,
  actions,
  gate,
  dayKey,
  highlightTaskId,
  pxPerMinute,
  onEnterWorkshop,
  onSplitRequest,
}: TagTabProps) {
  return (
    <section aria-label="Tag" className="flex min-w-0 flex-col">
      <div className={cn(TAG_UPSCALE_CLASSES, 'min-h-0')}>
        <TimelineRail
          state={state}
          actions={actions}
          gate={gate}
          dayKey={dayKey}
          highlightTaskId={highlightTaskId}
          outerTestId="timeline-cockpit-tag"
          pxPerMinute={pxPerMinute} // @req REQ-GJ-119 — gemessene Dichte
          onRequestWorkshopStart={() => onEnterWorkshop()} // @req REQ-GJ-110a
          onSplitRequest={onSplitRequest} // @req REQ-GJ-98
        />
      </div>
    </section>
  );
}
