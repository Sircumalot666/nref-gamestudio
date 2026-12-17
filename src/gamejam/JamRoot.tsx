// JamRoot — Shell-Komposition des Neubaus (Phase 1, UI-Shell-Deputat):
// vertikales Geruest TopBar (52 px) -> freie Buehne (flex-1, HAUPTTEIL) ->
// BottomDock (56 px); die Buehne behaelt damit mindestens 75 % der
// Viewport-Hoehe. Die SenseBadge-Einzeloberflaeche entfaellt: Reiz-Modus und
// der EINE zentrale Audio-Mute-Toggle leben jetzt in der Top-Bar (genau
// EINE Flaeche je Funktion). `sense` kommt als Prop vom Host
// (SensoryContext-Bridge in App.tsx) und wird in den State gespiegelt; Mute
// und Leichter Tag haengen an echter Persistenz (state.muted/lighterDay).
// Der Aufgaben-Drawer (Planer, REQ-GJ-60..62) haengt am selben Snapshot —
// Buchungen spiegeln sofort in der Top-Bar. // @req REQ-GJ-56, REQ-GJ-57, REQ-GJ-59

import { useCallback, useEffect, useMemo, useState } from 'react';
import { senseGate, type SenseGate } from './engine/render/senseGate.ts';
import { JamAudio } from './engine/audio/JamAudio.ts';
import { chapters as chapterConfigs } from './config/jamParameters.ts';
import type { Sense } from './engine/ventureTypes.ts';
import {
  selectChapterActive,
  selectGeneratorRatePerMin,
  selectLighterDay,
  selectMuted,
  selectRankProgress,
  selectResourceBundle,
  selectStations,
  useVentureSnapshot,
} from './state/useVentureSnapshot.ts';
import { WorkshopStage, type WorkshopSceneSnapshot } from './ui/workshop/WorkshopStage.tsx';
import { TopBar } from './ui/shell/TopBar.tsx';
import { BottomDock } from './ui/shell/BottomDock.tsx';
import { PlannerDrawer } from './ui/planner/PlannerDrawer.tsx';

/**
 * Reiz-Audio-Profil des zentralen Gain-Knotens (an senseGate gebundene
 * Matrix): calm bleibt strukturimmanent stumm (Gain 0), balanced -6 dB.
 * // @req REQ-GJ-53
 */
const SENSORY_AUDIO_GAIN: Record<Sense, number> = { calm: 0, balanced: 0.5, vivid: 1 }; // @req REQ-GJ-53

export interface JamRootProps {
  sense: Sense;
  onSenseChange: (s: Sense) => void;
}

export function JamRoot({ sense, onSenseChange }: JamRootProps) {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [drawer, setDrawer] = useState<'tasks' | null>(null);
  const { state, actions } = useVentureSnapshot();

  const muted = selectMuted(state);
  const resources = selectResourceBundle(state);
  const rankProgress = selectRankProgress(state);
  const ratePerMin = selectGeneratorRatePerMin(state);
  const lighterDay = selectLighterDay(state);
  const stations = selectStations(state);
  const chapterActive = selectChapterActive(state);
  const audio = useMemo(() => new JamAudio(), []);

  // Betriebssystem-Reduzierungs-Wunsch erzwingt calm-Darstellung.
  const effectiveSense: Sense = reducedMotion ? 'calm' : sense;
  const gate: SenseGate = senseGate(effectiveSense);
  const instant = gate.transitionMs === 0;

  // Buchungs-Feier (REQ-GJ-62): warmer Doppelklick je Unterpunkt bzw. warmer
  // 3-Ton-Abschlussakkord je Aufgabe — ausschliesslich ueber das zentrale
  // JamAudio-Gate (calm-Profil 0, Mute blockt jeden Cue). Der dezente
  // Funkenpuls laeuft NUR in vivid ueber den bestehenden ParticlePool-Pfad
  // (workshop:sparkburst) in die Szene. // @req REQ-GJ-62
  const celebrate = useCallback(
    (kind: 'sub' | 'complete'): void => {
      audio.cue(kind === 'sub' ? 'werk.collect' : 'forge.triad');
      if (effectiveSense === 'vivid') {
        window.dispatchEvent(new CustomEvent('workshop:sparkburst', { detail: { hx: 'werkbank' } }));
      }
    },
    [audio, effectiveSense],
  );

  // Kapitel-Kurzname aus der Konfiguration (Kapitel 1-5, null = alle erreicht).
  const chapterTitle =
    chapterActive === null
      ? null
      : (chapterConfigs.find((chapter) => chapter.id === chapterActive.chapter)?.title ?? null);

  // Warmbild-Wahrheit: Generator >= 1 (Kapitel 1), sonst kalter Notstrom.
  const warm = stations.generator.level >= 1;
  const snap = useMemo<WorkshopSceneSnapshot>(
    () => ({
      phase: warm ? 'warmHome' : 'coldEmergency',
      working: true,
      dronePresent: true,
      stars: [],
      constellationOn: false,
      ovenAlive: warm,
      expeditionLive: null,
    }),
    [warm],
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Reiz-Modus des Hosts in die Persistenz spiegeln (nur echte Aenderungen).
  useEffect(() => {
    actions.setSensory(sense);
  }, [actions, sense]);

  // Zentrales Audio-Gate: Profil-Gain und persistierten Mute zusammenschalten. // @req REQ-GJ-53
  useEffect(() => {
    audio.configure(SENSORY_AUDIO_GAIN[effectiveSense], muted);
  }, [audio, effectiveSense, muted]);

  // Audio-Kontext erst nach echter Nutzer-Geste oeffnen (Autoplay-Policy).
  useEffect(() => {
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, [audio]);

  useEffect(() => () => audio.dispose(), [audio]);

  return (
    <div className="fixed inset-0 flex select-none flex-col overflow-hidden bg-[#0B0F17] text-[#F1F5F9]">
      <TopBar
        parts={resources.parts}
        ratePerMin={ratePerMin}
        cells={resources.cells}
        stardust={resources.stardust}
        rank={rankProgress.rank}
        xp={rankProgress.xp}
        xpForNext={rankProgress.xpForNext}
        chapter={chapterActive?.chapter ?? null}
        chapterTitle={chapterTitle}
        lighterDay={lighterDay}
        onToggleLighterDay={actions.toggleLighterDay}
        sense={sense}
        onSenseChange={onSenseChange}
        muted={muted}
        onToggleMute={actions.toggleMute}
        instant={instant}
      />
      <main data-testid="venture-stage" className="relative min-h-0 w-full flex-1">
        <WorkshopStage snapshot={snap} gate={gate} />
      </main>
      <BottomDock
        tasksActive={drawer === 'tasks'}
        onOpenTasks={() => setDrawer('tasks')}
        instant={instant}
      />
      <PlannerDrawer
        open={drawer === 'tasks'}
        onClose={() => setDrawer(null)}
        gate={gate}
        onCelebrate={celebrate}
      />
    </div>
  );
}
