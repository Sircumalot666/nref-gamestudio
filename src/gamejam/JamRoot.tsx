// JamRoot — Vollflaechen-Buehne: Canvas-Simulation (Hot Path) + diaetetische
// Overlay-Flaechen (Cold Path). Bekommt `sense` ausschliesslich als Prop vom
// Host (SensoryContext-Bridge in App.tsx). Paket C haengt die sechs HUD-Panels
// randnah ein und koppelt Canvas-Auswahl ⇄ Panels ueber EINEN Signalweg.
// // @req NJ-ISOLATION

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { JamEngine } from './engine/JamEngine.ts';
import { useArrivalWire, useJamSnapshot } from './state/useJamSnapshot.ts';
import { HudFrame } from './ui/HudFrame.tsx';
import { SenseBadge } from './ui/SenseBadge.tsx';
import { UpgradeNodes } from './ui/UpgradeNodes.tsx';
import { TaskChips, type ChipPing } from './ui/TaskChips.tsx';
import { FocusComposer } from './ui/FocusComposer.tsx';
import { Veils } from './ui/Veils.tsx';
import { PanelStyles, useGate, useWide } from './ui/panels/shell.tsx';
import { OrdersPanel } from './ui/panels/OrdersPanel.tsx';
import { QuestPanel } from './ui/panels/QuestPanel.tsx';
import { BuildPanel, type BuildRow } from './ui/panels/BuildPanel.tsx';
import { ExpeditionPanel } from './ui/panels/ExpeditionPanel.tsx';
import { ForgePanel } from './ui/panels/ForgePanel.tsx';
import { CrewPanel } from './ui/panels/CrewPanel.tsx';
import { EaseSwitch } from './ui/panels/EaseSwitch.tsx';
import type { ModuleId, Sense, UpgradeKind } from './engine/simTypes.ts';
import { modules, world as worldParams, legacyStation } from './config/jamParameters.ts';
import { selectSkyPhase, selectWorldMemory } from './state/useJamSnapshot.ts';
import { WorkshopStage } from './ui/workshop/WorkshopStage.tsx';

/** Anhaltezeit des Abschluss-Pings — identisch zum Blitz-Panel (Paritaet). */
const PING_HOLD_MS = 1600;

/** Leiser Uhr-Ticker fuer ETA-Anzeigen (ruht in calm — Werte stehen still). */
function useTicker(enabled: boolean, ms = 1000): number {
  const [ts, setTs] = useState(Date.now);
  useEffect(() => {
    if (!enabled) return undefined;
    const iv = window.setInterval(() => setTs(Date.now()), ms);
    return () => window.clearInterval(iv);
  }, [enabled, ms]);
  return ts;
}

export interface JamRootProps {
  sense: Sense;
  onSenseChange: (s: Sense) => void;
}

export function JamRoot({ sense, onSenseChange }: JamRootProps) {
  const engine = useMemo(() => new JamEngine(), []);
  const snap = useJamSnapshot(engine);
  const lastArrival = useArrivalWire(engine, snap);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // @req REQ-GJ-30 — EIN Ping-State fuer ALLE echten Abschluesse: Chip-Klick
  // und Enter speisen dieselbe Quelle (Optik-Paritaet per Bauweise).
  const [taskPing, setTaskPing] = useState<Pick<ChipPing, 'totalEarned' | 'milestoneBonus' | 'key'> | null>(null);
  // @req REQ-GJ-33 — Kauf-Impuls-Zaehler: jeder erfolgreiche Modulkauf
  // inkrementiert; BuildPanel leitet daraus den 1-s-Bernsteinkanton ab.
  const [buildPulse, setBuildPulse] = useState(0);

  const wide = useWide(1024);
  const gate = useGate(reducedMotion ? 'calm' : sense);
  const nowMs = useTicker(gate.motion);

  // Einklappen: Breitbild startet offen, schmale Screens starten zugeklappt —
  // manuelle Wahl (override) besiegt jeweils den Startwert.
  const [overrides, setOverrides] = useState<Partial<Record<'quest' | 'build' | 'expedi' | 'forge', boolean>>>({});
  const isOpen = (key: 'quest' | 'build' | 'expedi' | 'forge'): boolean =>
    overrides[key] ?? wide;
  const flip = (key: 'quest' | 'build' | 'expedi' | 'forge') =>
    setOverrides((o) => ({ ...o, [key]: !isOpen(key) }));

  // AC-V3: Betriebssystem-Reduzierungs-Wunsch erzwingt calm-Darstellung.
  const effectiveSense: Sense = reducedMotion ? 'calm' : sense;

  // @req REQ-GJ-41 — Gate ENTSCHIEDET die Composition: geschlossen heisst,
  // der Vertikalschnitt ist die EINZIGE full-Modus-Flaeche (Alt geparkt).
  const legacyVisible = legacyStation.enabled;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    engine.setSenseExternal(effectiveSense);
  }, [engine, effectiveSense]);

  // Lifecycle: Canvas (nur Legacy), Groesse, Sichtbarkeit, Gesten-Unlocks.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    engine.start();

    const onVisibility = () => engine.setHidden(document.hidden);
    // Repair R1/P2 — Exit-Kanal: nur inhaltlich Veraendertes zurueckschreiben,
    // damit veraltete Zweit-Sitzungen die Platte nicht mit ihrem Klon tilgen.
    const onPageHide = () => engine.flushSaveIfDirty();
    const onKey = (e: KeyboardEvent) => {
      engine.unlockAudio();
      if (e.key === '?') engine.toggleDebug();
    };
    const onPointer = () => engine.unlockAudio();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer, { once: true });

    // @req REQ-GJ-41 — Werkstatt-Buehne: kein Stations-Canvas im Hot Path.
    let ro: ResizeObserver | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let onMove: ((e: PointerEvent) => void) | null = null;
    let onLeave: (() => void) | null = null;
    if (legacyVisible) {
      canvas = canvasRef.current;
      if (canvas) {
        engine.attach(canvas);
        ro = new ResizeObserver(() => {
          const rect = container.getBoundingClientRect();
          engine.setSize(rect.width, rect.height, window.devicePixelRatio || 1);
        });
        ro.observe(container);
        // K3: Zeiger-Sonde fuer Hover-Ringe (Bodenfinde) — Virtualkoords, still. @req REQ-GJ-36
        onMove = (e: PointerEvent) => {
          if (!canvas) return;
          const rect = canvas.getBoundingClientRect();
          const world = engine.screenToWorld(e.clientX, e.clientY, { left: rect.left, top: rect.top });
          engine.setPointerProbe(world.x, world.y);
        };
        onLeave = () => engine.setPointerProbe(null);
        canvas.addEventListener('pointermove', onMove);
        canvas.addEventListener('pointerleave', onLeave);
      }
    }

    return () => {
      if (ro) ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
      if (canvas && onMove && onLeave) {
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerleave', onLeave);
      }
      engine.destroy();
    };
  }, [engine]);

  // Ankommen, Beat 3: Composer von selbst einladen (nur Legacy-Komposition).
  useEffect(() => {
    if (!legacyVisible) return undefined;
    if (snap.beat === 3) setComposerOpen(true);
    return undefined;
  }, [snap.beat, legacyVisible]);

  // @req REQ-GJ-30 — Receipt treibt den Ping: Gesamtlohn inkl. Meilenstein-
  // Zuschlag, < 1 s im DOM (optimistisch, ereignisgetrieben aus dem Abschluss).
  useEffect(() => {
    if (!taskPing) return undefined;
    const t = window.setTimeout(() => setTaskPing(null), PING_HOLD_MS);
    return () => window.clearTimeout(t);
  }, [taskPing]);

  const handleComplete = (id: string) => {
    const receipt = engine.completeTask(id);
    if (receipt.ok && receipt.totalEarned > 0) {
      setTaskPing({
        totalEarned: receipt.totalEarned,
        milestoneBonus: receipt.milestoneBonus,
        key: Date.now(),
      });
    }
    if (selectedId === id) setSelectedId(null);
  };

  // Tastatur: Space = Fokus-Toggle, Enter = Abhaken (nur Legacy-Chips).
  useEffect(() => {
    if (!legacyVisible) return undefined;
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const tag = el instanceof HTMLElement ? el.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (e.code === 'Space' && selectedId) {
        e.preventDefault();
        if (snap.focus?.taskId === selectedId) engine.stopFocus();
        else engine.startFocus(selectedId);
      } else if (e.key === 'Enter' && selectedId) {
        handleComplete(selectedId); // derselbe Pfad wie der Chip-Klick — Paritaet
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine, selectedId, snap.focus?.taskId, handleComplete, legacyVisible]);

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    engine.unlockAudio();
    const rect = e.currentTarget.getBoundingClientRect();
    const world = engine.screenToWorld(e.clientX, e.clientY, { left: rect.left, top: rect.top });
    // Paket-B/C/K3-Naht: Schrott- UND Bodenfinde-Treffer bleiben in der Engine —
    // hier nur Weiterreichen; der Fund hebt sich ueber pickGroundFindById.
    if (engine.resolveCanvasTap(world.x, world.y) !== 'idle') return;
    engine.tapAt(world.x, world.y);
  };

  const handleSubmitTask = (label: string) => {
    const id = engine.addTask(label);
    if (id) setSelectedId(id);
  };

  const handleDelete = (id: string) => {
    engine.deleteTask(id);
    if (selectedId === id) setSelectedId(null);
  };

  const handleToggleFocus = (id: string) => {
    if (snap.focus?.taskId === id) engine.stopFocus();
    else engine.startFocus(id);
  };

  const handleBuy = (kind: UpgradeKind) => {
    engine.buy(kind);
  };

  const handleIgnite = () => {
    engine.ignite();
  };

  // --- Paket-C-Aktionen (nur bestehende Action-API) ---------------------------
  const handleBlitz = () => engine.completeCurrentBlitz();
  const handleDefine = (title: string, total: number) => engine.defineGoal(title, total);
  const handleNameStep = (title: string, target: number) => engine.nameStep(title, target);
  const handleRemap = (id: string, title: string, target: number) => engine.remapStep(id, title, target);
  const handleDropStep = (id: string) => engine.dropStep(id);
  const handleContribute = (id: string, amount: number) => engine.contributeToStep(id, amount);
  // @req REQ-GJ-33 — erfolgreicher Modulkauf impulsiert den Ausbau-Rahmen.
  const handleBuild = (id: ModuleId) => {
    const receipt = engine.purchaseModule(id);
    if (receipt.ok) setBuildPulse((n) => n + 1);
  };
  const handleLaunch = () => engine.launchExpedition();
  const handleClaim = (gid: string) => engine.claimExpeditionReward(gid);
  const handleForge = (tier: Parameters<JamEngine['forgeNewCoupon']>[0], title: string) =>
    engine.forgeNewCoupon(tier, title);
  const handleRedeem = (cid: string) => engine.redeemCouponById(cid);
  const handleLightDay = (next: boolean) => engine.setLightDay(next);
  // --- K3-Aktionen (nur bestehende Action-API) --------------------------------
  const handleAssignAnchor = (memberId: number, anchorId: string) => {
    engine.assignWorkAnchor(memberId, anchorId);
  };
  const handlePickFind = (findId: string) => {
    engine.pickGroundFindById(findId);
  };

  // Highlight-Kopplung (derselbe Kanal, beide Richtungen):
  const canvasPickTaskId = engine.selectedChunkTaskId;

  const buildRows: BuildRow[] = useMemo(() => {
    const ids = Object.keys(modules.catalog) as ModuleId[];
    return ids.map((id) => {
      const owned = snap.modulesInstalled.filter((m) => m.moduleId === id);
      const price = snap.modulePrices[id];
      return {
        id,
        label: modules.catalog[id].label,
        price,
        dockedCount: owned.filter((m) => m.state === 'docked').length,
        buildingCount: owned.filter((m) => m.state === 'building').length,
        orderedCount: owned.filter((m) => m.state === 'docking').length,
        affordable: snap.parts >= price,
      };
    });
  }, [snap.modulesInstalled, snap.modulePrices, snap.parts]);

  // --- K3: selektorgetriebene Welt-Zeilen (kein lokaler State, kein Timer) ----
  const worldSel = selectWorldMemory(snap);
  const sky = selectSkyPhase(snap);
  const eveningSide = sky === 'daemmerung' || sky === 'nacht';
  // @req REQ-GJ-39 — 'entzündet' nur im Abendband ohne offenes Fenster; sonst ruht der Kreis.
  const chainLine = eveningSide && !worldSel.chainPendingToday ? 'Abendkreis entzündet' : 'Der Kreis ruht.';
  // @req REQ-GJ-40 — Meteorabend-Gabe ansagen, sobald sie faellig und es spaet ist.
  const meteorLine =
    worldSel.meteorEveningDue && eveningSide
      ? 'Heute Abend tanzen Sterne — die Drohnen fliegen leichter.'
      : null;
  // @req REQ-GJ-38 — saturiert+gedaempft: die eine ruhige Zeile, sonst nichts.
  const saturated = worldSel.saturation >= worldParams.saturation.cap;

  return (
    <div
      ref={containerRef}
      className={`gw-root fixed inset-0 select-none overflow-hidden bg-[#0B0F17] text-[#F1F5F9] ${
        effectiveSense === 'calm' ? 'gw-calm' : ''
      } ${effectiveSense === 'vivid' ? 'gw-vivid' : ''}`}
    >
      <style>{`
        @keyframes gwPulseCyan { 0%, 100% { box-shadow: 0 0 0 0 rgba(56, 189, 248, 0); } 45% { box-shadow: 0 0 0 5px rgba(56, 189, 248, 0.22); } }
        @keyframes gwPulseAmber { 0%, 100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); } 45% { box-shadow: 0 0 0 5px rgba(245, 158, 11, 0.22); } }
        .gw-afford { animation: gwPulseCyan 2.4s ease-in-out infinite; }
        .gw-afford-amber { animation: gwPulseAmber 2.4s ease-in-out infinite; }
        .gw-calm .gw-afford, .gw-calm .gw-afford-amber { animation: none; }
      `}</style>
      <PanelStyles />
      {/* @req REQ-GJ-41..46 — DIE WERKSTATT: einzige full-Modus-Komposition
          bei geschlossenem Legacy-Gate (Szene + Fokus-HUD + Zeremonie). */}
      {!legacyVisible && <WorkshopStage engine={engine} snapshot={snap} gate={gate} />}
      {legacyVisible && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full cursor-pointer"
          onPointerDown={handleCanvasPointerDown}
        />
      )}

      {/* @req REQ-GJ-41 — ALT (geparkt hinter dem Gate): Stations-HUD-Zeilen. */}
      {legacyVisible && <HudFrame snap={snap} />}

      {/* K3: ruhige Welt-Zeilen — seicht, randnah, ohne Alarmfarben (ALT). */}
      {legacyVisible && (meteorLine || saturated) && (
        <div className="pointer-events-none absolute left-1/2 top-[4.25rem] z-10 flex -translate-x-1/2 flex-col items-center gap-1.5">
          {meteorLine && (
            <div className="rounded-full border border-white/10 bg-[#121826]/70 px-3.5 py-1.5 text-xs text-[#CBD5E1] backdrop-blur-sm gw-ease">
              {meteorLine}
            </div>
          )}
          {saturated && (
            <div className="rounded-full border border-white/10 bg-[#121826]/70 px-3.5 py-1.5 text-xs text-[#A78BFA] backdrop-blur-sm gw-ease">
              Die Station atmet ruhig.
            </div>
          )}
        </div>
      )}

      {/* Linke Randlage (ALT): Blitz + Hauptziel — rahmen die Szene. */}
      {legacyVisible && (
        <div className="pointer-events-none absolute left-4 top-[4.25rem] z-10 flex w-[min(88vw,300px)] flex-col gap-2">
        <OrdersPanel order={snap.currentOrder} gate={gate} onAct={handleBlitz} chainLine={chainLine} />
        <QuestPanel
          quest={snap.quest}
          className={wide ? undefined : 'max-h-[46vh] overflow-y-auto pr-0.5'}
          onDefine={handleDefine}
          onNameStep={handleNameStep}
          onRemap={handleRemap}
          onDrop={handleDropStep}
          onContribute={handleContribute}
        />
        </div>
      )}

      {/* Rechte Randlage (ALT): Leichter Tag + Ausbau + Fahrt + Schmiede. */}
      {legacyVisible && (
        <div className="pointer-events-none absolute right-4 top-[4.25rem] z-10 flex w-[min(88vw,320px)] flex-col items-stretch gap-2">
        <EaseSwitch active={snap.lightDayActive} onToggle={handleLightDay} />
        <BuildPanel
          rows={buildRows}
          parts={snap.parts}
          gate={gate}
          successPulse={buildPulse}
          open={isOpen('build')}
          onToggle={() => flip('build')}
          onBuild={handleBuild}
        />
        <ExpeditionPanel
          active={snap.expedition.active}
          gallery={snap.expedition.gallery}
          canLaunch={snap.expedition.canLaunch}
          cost={snap.expedition.effectiveLaunchCost}
          gate={gate}
          lastArrival={lastArrival}
          groundFinds={snap.world.groundFinds}
          onPickFind={handlePickFind}
          open={isOpen('expedi')}
          onToggle={() => flip('expedi')}
          onLaunch={handleLaunch}
          onClaim={handleClaim}
          nowMs={nowMs}
        />
        <ForgePanel
          coupons={snap.coupons}
          parts={snap.parts}
          gate={gate}
          open={isOpen('forge')}
          onToggle={() => flip('forge')}
          onForge={handleForge}
          onRedeem={handleRedeem}
        />
        <CrewPanel crew={snap.crew} gate={gate} onAssign={handleAssignAnchor} />
        </div>
      )}

      <div className="absolute bottom-4 right-4 z-10">
        <SenseBadge
          sense={sense}
          muted={snap.muted}
          onSense={onSenseChange}
          onMuted={(m) => engine.setMuted(m)}
        />
      </div>

      {/* Upgrade-Knoten (ALT, geparkt hinter dem Gate). */}
      {legacyVisible && (
        <UpgradeNodes snap={snap} onBuy={handleBuy} onIgnite={handleIgnite} onHover={(k) => engine.setHover(k)} />
      )}

      {/* Task-Chips (ALT, geparkt hinter dem Gate). */}
      {legacyVisible && (
        <TaskChips
          open={snap.tasksOpen}
          recent={snap.tasksRecentlyDone}
          focusId={snap.focus?.taskId ?? null}
          highlightId={canvasPickTaskId}
          smooth={gate.motion}
          completionPing={taskPing ? { ...taskPing, vivid: gate.particles === 2 } : null}
          onSelect={setSelectedId}
          onToggleFocus={handleToggleFocus}
          onComplete={handleComplete}
          onDelete={handleDelete}
          onHoverTask={(tid) => engine.highlightChunkForTask(tid)}
        />
      )}

      {/* Composer (ALT) — die Werkstatt bringt ihren eigenen mit. */}
      {legacyVisible && (
        <FocusComposer
          open={composerOpen}
          setOpen={setComposerOpen}
          onSubmit={handleSubmitTask}
          placeholderSeed={snap.tasksOpen.length + snap.stage}
        />
      )}

      <Veils
        welcome={snap.welcome}
        onDismiss={() => engine.dismissWelcome()}
        meditating={snap.meditating}
        onWake={() => {
          engine.wake();
          setComposerOpen(true);
        }}
      />

      <div aria-live="polite" className="sr-only">
        {snap.notice ?? ''}
      </div>
    </div>
  );
}
