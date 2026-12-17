// WorkshopStage — Buehnen-Verdrahtung auf der Snapshot-Schicht: reine Szene
// ohne Overlays, ohne HUD, ohne Interaktion. Die vollstaendige Verdrahtung
// (Top-Bar, Dock, Drawer) kehrt mit dem UI-Ticket (REQ-GJ-59..62) zurueck.
// // @req REQ-GJ-41..46

import { useMemo } from 'react';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { WerkstattPhase } from '../../engine/ventureTypes.ts';
import { WorkshopScene, type ConstellationStar, type WorkshopFx } from './WorkshopScene.tsx';

/** Szenenstand fuer die Buehne (Werte kommen aus useVentureSnapshot). */
export interface WorkshopSceneSnapshot {
  phase: WerkstattPhase;
  working: boolean;
  dronePresent: boolean;
  stars: ReadonlyArray<ConstellationStar>;
  constellationOn: boolean;
  ovenAlive: boolean;
  expeditionLive: { progress01: number; targetLabel: string } | null;
}

interface WorkshopStageProps {
  snapshot: WorkshopSceneSnapshot;
  gate: SenseGate;
}

export function WorkshopStage({ snapshot, gate }: WorkshopStageProps) {
  // Statischer Null-Impuls: Partikel-Bursts kommen mit dem UI-Ticket
  // (REQ-GJ-62) zurueck; der Pool-Pfad bleibt darueber ansprechbar.
  const fx = useMemo<WorkshopFx>(
    () => ({ completions: 0, breakthrough: 0, crateOpens: 0 }),
    [],
  );

  return (
    <div className="absolute inset-0">
      <WorkshopScene
        gate={gate}
        phase={snapshot.phase}
        working={snapshot.working}
        dronePresent={snapshot.dronePresent}
        fx={fx}
        stars={snapshot.stars}
        constellationOn={snapshot.constellationOn}
        ovenAlive={snapshot.ovenAlive}
        expeditionLive={snapshot.expeditionLive}
      />
    </div>
  );
}
