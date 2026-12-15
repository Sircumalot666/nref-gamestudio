// JamRoot — Vollflaechen-Buehne: Canvas-Simulation (Hot Path) + diaetetische
// Overlay-Flaechen (Cold Path). Bekommt `sense` ausschliesslich als Prop vom
// Host (SensoryContext-Bridge in App.tsx). // @req NJ-ISOLATION

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { JamEngine } from './engine/JamEngine.ts';
import { useJamSnapshot } from './state/useJamSnapshot.ts';
import { HudFrame } from './ui/HudFrame.tsx';
import { SenseBadge } from './ui/SenseBadge.tsx';
import { UpgradeNodes } from './ui/UpgradeNodes.tsx';
import { TaskChips } from './ui/TaskChips.tsx';
import { FocusComposer } from './ui/FocusComposer.tsx';
import { Veils } from './ui/Veils.tsx';
import type { Sense, UpgradeKind } from './engine/simTypes.ts';

export interface JamRootProps {
  sense: Sense;
  onSenseChange: (s: Sense) => void;
}

export function JamRoot({ sense, onSenseChange }: JamRootProps) {
  const engine = useMemo(() => new JamEngine(), []);
  const snap = useJamSnapshot(engine);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // AC-V3: Betriebssystem-Reduzierungs-Wunsch erzwingt calm-Darstellung.
  const effectiveSense: Sense = reducedMotion ? 'calm' : sense;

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

  // Lifecycle: Canvas, Groesse, Sichtbarkeit, Gesten-Unlocks, Shortcuts.
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return undefined;

    engine.attach(canvas);
    engine.start();

    const ro = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect();
      engine.setSize(rect.width, rect.height, window.devicePixelRatio || 1);
    });
    ro.observe(container);

    const onVisibility = () => engine.setHidden(document.hidden);
    const onPageHide = () => engine.flushSave();
    const onKey = (e: KeyboardEvent) => {
      engine.unlockAudio();
      if (e.key === '?') engine.toggleDebug();
    };
    const onPointer = () => engine.unlockAudio();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer, { once: true });

    return () => {
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPointer);
      engine.destroy();
    };
  }, [engine]);

  // Onboarding Beat 3: Composer von selbst einladen.
  useEffect(() => {
    if (snap.beat === 3) setComposerOpen(true);
  }, [snap.beat]);

  // Tastatur: Space = Fokus-Toggle, Enter = Abhaken (nur ausserhalb Eingaben).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const tag = el instanceof HTMLElement ? el.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (e.code === 'Space' && selectedId) {
        e.preventDefault();
        if (snap.focus?.taskId === selectedId) engine.stopFocus();
        else engine.startFocus(selectedId);
      } else if (e.key === 'Enter' && selectedId) {
        engine.completeTask(selectedId);
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [engine, selectedId, snap.focus?.taskId]);

  const handleCanvasPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    engine.unlockAudio();
    const rect = e.currentTarget.getBoundingClientRect();
    const world = engine.screenToWorld(e.clientX, e.clientY, { left: rect.left, top: rect.top });
    engine.tapAt(world.x, world.y);
  };

  const handleSubmitTask = (label: string) => {
    const id = engine.addTask(label);
    if (id) setSelectedId(id);
  };

  const handleComplete = (id: string) => {
    engine.completeTask(id);
    if (selectedId === id) setSelectedId(null);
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

  return (
    <div
      ref={containerRef}
      className="gw-root fixed inset-0 select-none overflow-hidden bg-[#0B0F17] text-[#F1F5F9]"
    >
      <style>{`
        @keyframes gwPulseCyan { 0%, 100% { box-shadow: 0 0 0 0 rgba(56, 189, 248, 0); } 45% { box-shadow: 0 0 0 5px rgba(56, 189, 248, 0.22); } }
        @keyframes gwPulseAmber { 0%, 100% { box-shadow: 0 0 0 0 rgba(245, 158, 11, 0); } 45% { box-shadow: 0 0 0 5px rgba(245, 158, 11, 0.22); } }
        .gw-afford { animation: gwPulseCyan 2.4s ease-in-out infinite; }
        .gw-afford-amber { animation: gwPulseAmber 2.4s ease-in-out infinite; }
      `}</style>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full cursor-pointer"
        onPointerDown={handleCanvasPointerDown}
      />

      <HudFrame snap={snap} />

      <div className="absolute right-4 top-16">
        <SenseBadge
          sense={sense}
          muted={snap.muted}
          onSense={onSenseChange}
          onMuted={(m) => engine.setMuted(m)}
        />
      </div>

      <UpgradeNodes snap={snap} onBuy={handleBuy} onIgnite={handleIgnite} onHover={(k) => engine.setHover(k)} />

      <TaskChips
        open={snap.tasksOpen}
        recent={snap.tasksRecentlyDone}
        focusId={snap.focus?.taskId ?? null}
        onSelect={setSelectedId}
        onToggleFocus={handleToggleFocus}
        onComplete={handleComplete}
        onDelete={handleDelete}
      />

      <FocusComposer
        open={composerOpen}
        setOpen={setComposerOpen}
        onSubmit={handleSubmitTask}
        placeholderSeed={snap.tasksOpen.length + snap.stage}
      />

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
