// WorkshopStage — Buehnen-Verdrahtung auf der Snapshot-Schicht: reine Szene
// mit den diegetischen Hotspots und Okafor-Sprache (Phase 2 W1), die
// Expeditions-Zeitstempel-Domain (Drohnen-Flug, Kiste, Rampen-Saum,
// Phase 2 W3), das Dachfenster-Signal (W5) und den fx-Zaehler der
// Kisten-Oeffnungen (W4, vivid-Funken via ParticlePool) — ueber die
// Dock-Drawer-Infrastruktur im UI-Ticket verdrahtet (JamRoot).
// // @req REQ-GJ-41..46, REQ-GJ-63, REQ-GJ-65, REQ-GJ-66, REQ-GJ-67

import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { StationId, WerkstattPhase } from '../../engine/ventureTypes.ts';
import type { CrateLoot } from '../../engine/venture/expeditions.ts';
import { WorkshopScene, type ConstellationStar, type WorkshopFx } from './WorkshopScene.tsx';
import type { OkaforThoughtContext } from './OkaforThought.tsx';

/** Szenenstand fuer die Buehne (Werte kommen aus useVentureSnapshot). */
export interface WorkshopSceneSnapshot {
  phase: WerkstattPhase;
  /** Expeditions-Zeitstempel-Domain (Drohne, Kiste, Saum). // @req REQ-GJ-65 */
  expedition: {
    status: 'idle' | 'away' | 'crateReady';
    launchedAtMs: number | null;
    etaMs: number | null;
  };
  stars: ReadonlyArray<ConstellationStar>;
  constellationOn: boolean;
  ovenAlive: boolean;
  /**
   * Werkstatt-Aktivnaht (Phase 5B): WAHR, solange ein Mission-Run laeuft —
   * Okafor bleibt arbeitend an seiner Station, der Generator-Drehantrieb
   * dreht sichtbar schneller (nur balanced/vivid; calm bleibt statisch).
   * // @req REQ-GJ-107
   */
  missionActive: boolean; // @req REQ-GJ-107
  /** Gedanken-Kontext Okafors (warm/away/crate). // @req REQ-GJ-63 */
  okaforCtx: OkaforThoughtContext;
}

interface WorkshopStageProps {
  snapshot: WorkshopSceneSnapshot;
  gate: SenseGate;
  /** FX-Zaehler der Sitzung (Kisten-Oeffnungen -> vivid-Funken am Pad). */
  fx: WorkshopFx;
  /** „Zur Kiste"-Puls-Sequenz aus dem Expeditionen-Drawer. // @req REQ-GJ-66 */
  cratePulseKey: number;
  /** Klick-Routing Werkbank/Generator in den Stationen-Drawer. // @req REQ-GJ-63 */
  onOpenStations: (station: StationId) => void;
  /** Landeplattform-Hotspot oeffnet den Expeditionen-Drawer. // @req REQ-GJ-65 */
  onOpenExpeditions: () => void;
  /** Kiste geoeffnet: Zeremonie + Cue + FX in JamRoot. // @req REQ-GJ-66 */
  onCrateOpened: (loot: CrateLoot) => void;
  /** Signal-Abholung: dezenter Cue (JamAudio-Zentrum in JamRoot). // @req REQ-GJ-67 */
  onSignalCollected: () => void;
}

export function WorkshopStage(props: WorkshopStageProps) {
  const { snapshot, gate, fx, cratePulseKey, onOpenStations, onOpenExpeditions, onCrateOpened, onSignalCollected } = props;
  return (
    <div className="absolute inset-0">
      <WorkshopScene
        gate={gate}
        phase={snapshot.phase}
        expedition={snapshot.expedition}
        fx={fx}
        stars={snapshot.stars}
        constellationOn={snapshot.constellationOn}
        ovenAlive={snapshot.ovenAlive}
        missionActive={snapshot.missionActive}
        cratePulseKey={cratePulseKey}
        okaforCtx={snapshot.okaforCtx}
        onOpenStations={onOpenStations}
        onOpenExpeditions={onOpenExpeditions}
        onCrateOpened={onCrateOpened}
        onSignalCollected={onSignalCollected}
      />
    </div>
  );
}
