// WorkshopStage — Verdrahtung der Buehne mit der BESTECHENDEN Engine-API:
// setActiveTask / completeActiveTask / setWerkstattEasyDay / onWerkstattCompletion
// plus die Iteration-6-Rauminteraktion (UI-T2): vier Overlays an den Spots,
// echte Sternenkoordinaten im Dachfenster, Klang-Cues ueber das EINE Gate,
// Mute-Schalter im HUD. // @req REQ-GJ-41..46, REQ-GJ-47..54

import { useEffect, useMemo, useState } from 'react';
import type { JamEngine } from '../../engine/JamEngine.ts';
import type { AusbauProjectId, CrateResult, JamSnapshot } from '../../engine/simTypes.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { WorkshopScene, type WorkshopFx } from './WorkshopScene.tsx';
import { WorkshopHud, type HudResourceStrip } from './WorkshopHud.tsx';
import { HotspotLayer } from './HotspotLayer.tsx';
import { RoomDressing } from './RoomDressing.tsx';
import { ProjectChooser, PROJEKT_NAMEN } from './overlays/ProjectChooser.tsx';
import { ExpeditionChooser } from './overlays/ExpeditionChooser.tsx';
import { CrateReveal } from './overlays/CrateReveal.tsx';
import { RelictShelf } from './overlays/RelictShelf.tsx';
import { playCue } from './audio/cues.ts';
import { selectAudioPrefs, selectSkyStars } from '../../state/useJamSnapshot.ts';
import type { HotspotId } from './layoutConstants.ts';

type OverlayArt = 'project' | 'expedition' | 'crate' | 'shelf' | null;

interface WorkshopStageProps {
  engine: JamEngine;
  snapshot: JamSnapshot;
  gate: SenseGate;
}

export function WorkshopStage({ engine, snapshot, gate }: WorkshopStageProps) {
  const ws = snapshot.werkstatt;
  const ausbau = snapshot.ausbau;
  const [fx, setFx] = useState<WorkshopFx>({ completions: 0, breakthrough: 0, crateOpens: 0 });
  const [overlay, setOverlay] = useState<OverlayArt>(null);
  const [crateResult, setCrateResult] = useState<CrateResult | null>(null);

  // Synchrone Completion-Zustellung (REQ-GJ-45): Buehnen-Impuls.
  useEffect(
    () =>
      engine.onWerkstattCompletion(({ breakthrough }) => {
        setFx((f) => ({
          ...f,
          completions: f.completions + 1,
          breakthrough: f.breakthrough + (breakthrough ? 1 : 0),
        }));
      }),
    [engine],
  );

  // Enter = dieselbe Abschluss-Geste wie der Knopf (Paritaet, kein Zwang).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      const el = document.activeElement;
      const tag = el instanceof HTMLElement ? el.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (ws.activeTask) {
        e.preventDefault();
        engine.completeActiveTask();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine, ws.activeTask]);

  // --- ECHTE Sterne (B): Azimut/Hoehe aus dem Sternjournal, projektiert,
  // sobald der Sternenprojektor fertig ist. // @req REQ-GJ-48
  const skyStars = selectSkyStars(snapshot);
  const projectorDone = ausbau.projects.some((p) => p.id === 'starProjector' && p.fertig);
  const constellation = useMemo(
    () => (projectorDone ? skyStars : []),
    [projectorDone, skyStars],
  );
  const cozyDone = ausbau.projects.some((p) => p.id === 'cozyCorner' && p.fertig);
  const generatorDone = ausbau.projects.some((p) => p.id === 'generator' && p.fertig);

  // --- Reise-Faden (HUD-Wort + Saum an der Plattformmarke). @req REQ-GJ-49
  const exp = ausbau.expedition;
  const expTarget = exp.targetId ? exp.targets.find((t) => t.id === exp.targetId) : undefined;
  const expeditionLive = useMemo(() => {
    if (exp.status !== 'away' || !expTarget) return null;
    const total = expTarget.flightTimeMs || 1;
    const rest = exp.remainingMs ?? total;
    return { progress01: Math.min(1, Math.max(0, 1 - rest / total)), targetLabel: expTarget.label };
  }, [exp.status, exp.remainingMs, expTarget]);
  const expeditionWord =
    exp.status === 'away' && expTarget
      ? `Drohne unterwegs — ${expTarget.label}`
      : ausbau.cratePending
        ? 'Fundkiste wartet auf der Plattform'
        : null;

  const handleCreateActivate = (label: string) => {
    const id = engine.addTask(label);
    if (id) engine.setActiveTask(id);
  };

  // --- Spot-Routing: vier Overlays, Okafor/Dachfenster bleiben lokal. -------
  // Repair R1/P4 — die Plattform-Entscheidung kommt AUTHORITATIV aus der
  // Engine (openPlatformInteraction): Verbuchung + Clear + Routing in EINEM
  // Commit; kein Zweigen mehr an einem moeglicherweise veralteten Snapshot-Flag.
  const handleSpot = (id: HotspotId) => {
    if (id === 'werkbank') {
      setOverlay('project');
      return;
    }
    if (id === 'regal') {
      setOverlay('shelf');
      return;
    }
    if (id === 'landeplattform') {
      const verdict = engine.openPlatformInteraction();
      if (verdict.kind === 'crate') {
        setCrateResult(verdict.result);
        playCue(engine, 'kiste');
        setOverlay('crate');
      } else {
        setOverlay('expedition');
      }
    }
  };

  const handleCollectPiece = () => {
    if (engine.takeLoosePieceManually()) playCue(engine, 'werkstueck');
  };

  const handleChooseProject = (id: AusbauProjectId) => {
    engine.setAusbauActiveProject(id);
  };

  /** Einsetzen inkl. Fertig-Verklang: Abschluss erklingt GENAU beim Latch. */
  const handlePlacePart = (id: AusbauProjectId) => {
    const before = ausbau.projects.find((p) => p.id === id)?.fertig === true;
    const receipt = engine.placeUpgradePart(id);
    if (!receipt.ok) return;
    const after = engine.getSnapshot().ausbau.projects.find((p) => p.id === id);
    if (!before && after?.fertig) playCue(engine, 'ausbauAbschluss');
  };

  const handleLaunch = (targetId: string) => {
    const receipt = engine.launchDroneRun(targetId);
    if (receipt.ok) {
      playCue(engine, 'drohnenStart');
      setOverlay(null); // Abflug schliesst den Hangar — der Raum erzaehlt weiter.
    }
  };

  const handleCloseCrate = () => {
    setOverlay(null);
    setCrateResult(null);
  };

  // --- HUD-Mittelstand (E): Worte + Icon + Pips, Mute ueber DIESEM Gate. ----
  const activeProject = ausbau.projects.find((p) => p.active) ?? null;
  const res: HudResourceStrip = {
    parts: snapshot.parts,
    cargoCharges: ausbau.cargoCharges,
    cargoCapacity: ausbau.cargoCapacity,
    activeProject: activeProject
      ? {
          name: PROJEKT_NAMEN[activeProject.id],
          placed: activeProject.placed,
          total: activeProject.total,
          fertig: activeProject.fertig,
        }
      : null,
    expeditionWord,
    loosePiecePresent: ausbau.loosePiecePresent,
    audioMuted: selectAudioPrefs(snapshot).audioMuted,
  };

  return (
    <div className="absolute inset-0">
      <WorkshopScene
        gate={gate}
        phase={ws.phase}
        working={ws.activeTask !== null}
        // Drohne erst nach fertigem Generator sichtbar (Plattform-Freischaltung).
        dronePresent={ausbau.platformUnlocked}
        // Repair R1/V-1 — Kisten-Zaehler durchgereicht (Szene polllt Steig-Kante).
        fx={{ ...fx, crateOpens: ausbau.crateOpenedSeq }}
        stars={constellation}
        constellationOn={projectorDone}
        ovenAlive={generatorDone}
        expeditionLive={expeditionLive}
      />
      <RoomDressing
        relics={ausbau.relics}
        cozyDone={cozyDone}
        cratePending={ausbau.cratePending}
        gateMotion={gate.motion}
      />
      <HotspotLayer
        gate={gate}
        platformUnlocked={ausbau.platformUnlocked}
        loosePiecePresent={ausbau.loosePiecePresent}
        cozyDone={cozyDone}
        cratePending={ausbau.cratePending}
        onSpot={handleSpot}
        onCollectPiece={handleCollectPiece}
      />
      <WorkshopHud
        ws={ws}
        openTasks={snapshot.tasksOpen.filter((t) => t.id !== ws.activeTask?.id)}
        res={res}
        onToggleMute={() => engine.setAudioMuted(!res.audioMuted)}
        onChoose={(id) => engine.setActiveTask(id)}
        onComplete={() => engine.completeActiveTask()}
        onCreateActivate={handleCreateActivate}
        onToggleEasyDay={() => engine.setWerkstattEasyDay(!ws.easyDayPreferred)}
      />

      {/* Overlay-Familie (A): Glas, Fokus-Falle, Esc, Restore — im Shell. */}
      <ProjectChooser
        open={overlay === 'project'}
        onClose={() => setOverlay(null)}
        gate={gate}
        projects={ausbau.projects}
        walletParts={snapshot.parts}
        onChoose={handleChooseProject}
        onPlacePart={handlePlacePart}
      />
      <ExpeditionChooser
        open={overlay === 'expedition'}
        onClose={() => setOverlay(null)}
        gate={gate}
        targets={exp.targets}
        cargoCharges={ausbau.cargoCharges}
        cargoCapacity={ausbau.cargoCapacity}
        quotaPercent={ausbau.crateQuotaPercent}
        bonusSpan={ausbau.crateBonusSpan}
        status={exp.status}
        blockedReason={exp.blockedReason}
        onLaunch={handleLaunch}
      />
      <CrateReveal
        open={overlay === 'crate'}
        onClose={handleCloseCrate}
        gate={gate}
        result={crateResult}
        activeProjectName={
          activeProject ? PROJEKT_NAMEN[activeProject.id] : null
        }
      />
      <RelictShelf
        open={overlay === 'shelf'}
        onClose={() => setOverlay(null)}
        gate={gate}
        owned={ausbau.relics}
        restCount={ausbau.relicRestCount}
      />
    </div>
  );
}
