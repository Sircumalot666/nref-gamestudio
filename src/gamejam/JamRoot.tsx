// JamRoot — Shell-Komposition des Neubaus (Phase 1 UI-Shell + Phase 2 W1/W2
// + UI-B W3..W7): vertikales Geruest TopBar (52 px) -> freie Buehne (flex-1,
// HAUPTTEIL) -> BottomDock (56 px); die Buehne behaelt damit mindestens 75 %
// der Viewport-Hoehe. Die SenseBadge-Einzeloberflaeche entfaellt: Reiz-Modus
// und der EINE zentrale Audio-Mute-Toggle leben in der Top-Bar (genau EINE
// Flaeche je Funktion). `sense` kommt als Prop vom Host (SensoryContext-
// Bridge in App.tsx) und wird in den State gespiegelt; Mute und Leichter Tag
// haengen an echter Persistenz (state.muted/lighterDay). Der Aufgaben-Drawer
// (Planer, REQ-GJ-60..62), der Stationen-Drawer (REQ-GJ-64) und der
// Expeditionen-Drawer (REQ-GJ-65) haengen am selben Snapshot — Buchungen
// spiegeln sofort in der Top-Bar; die Buehnen-Hotspots (REQ-GJ-63) routen in
// die Drawer, die Kisten-Zeremonie (REQ-GJ-66) und das Offline-Modal
// (REQ-GJ-68) sitzen am Fundort bzw. ueber allem, das Kapitel-Fenster in der
// Top-Bar lebt live (REQ-GJ-69). // @req REQ-GJ-56, REQ-GJ-57, REQ-GJ-59,
// REQ-GJ-63..69

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { senseGate, type SenseGate } from './engine/render/senseGate.ts';
import { JamAudio } from './engine/audio/JamAudio.ts';
import type { ChapterProgressData } from './engine/venture/chapters.ts';
import type { CrateLoot } from './engine/venture/expeditions.ts';
import type { Sense, StationId } from './engine/ventureTypes.ts';
import {
  selectChapterActive,
  selectChapterProgress,
  selectGeneratorRatePerMin,
  selectGoalChip,
  selectLighterDay,
  selectMuted,
  selectRankProgress,
  selectResourceBundle,
  selectStations,
  useForeignWriteConflict,
  useVentureSnapshot,
} from './state/useVentureSnapshot.ts';
import { WorkshopStage, type WorkshopSceneSnapshot } from './ui/workshop/WorkshopStage.tsx';
import type { WorkshopFx } from './ui/workshop/WorkshopScene.tsx';
import { TopBar } from './ui/shell/TopBar.tsx';
import { BottomDock } from './ui/shell/BottomDock.tsx';
import { ForeignTabNote } from './ui/shell/ForeignTabNote.tsx';
import { PlannerDrawer } from './ui/planner/PlannerDrawer.tsx';
import { StationenDrawer } from './ui/stations/StationenDrawer.tsx';
import { ExpeditionenDrawer } from './ui/expedition/ExpeditionenDrawer.tsx';
import { SchmiedeDrawer } from './ui/forge/SchmiedeDrawer.tsx';
import type { ForgeAttemptResult } from './engine/venture/forge.ts';
import type { ResearchPurchaseOutcome } from './engine/venture/research.ts';
import { ForschungDrawer } from './ui/research/ForschungDrawer.tsx';
import { KapitelBanner } from './ui/research/KapitelBanner.tsx';
import { HOTSPOT_FORGE_EVENT } from './ui/workshop/DiegeticHotspots.tsx';
import { CrateCeremony } from './ui/expedition/CrateCeremony.tsx';
import { OfflineModal } from './ui/offline/OfflineModal.tsx';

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
  const [drawer, setDrawer] = useState<
    'tasks' | 'stations' | 'expeditions' | 'forge' | 'research' | null
  >(null);
  const [stationsFocus, setStationsFocus] = useState<StationId | null>(null);
  // UI-B W3/W4: „Zur Kiste"-Puls-Sequenz + geöffnete Zeremonie (Loot ist
  // reines Transaktions-Ergebnis, nicht im Store). // @req REQ-GJ-65, REQ-GJ-66
  const [cratePulse, setCratePulse] = useState(0);
  const [ceremony, setCeremony] = useState<CrateLoot | null>(null);
  const [crateOpens, setCrateOpens] = useState(0);
  const { state, actions } = useVentureSnapshot();
  // P11: Multi-Tab-Waechter (dezentes Flag, kein Blind-Rehydrate). // @req REQ-GJ-56
  const foreignConflict = useForeignWriteConflict();

  const muted = selectMuted(state);
  const resources = selectResourceBundle(state);
  const rankProgress = selectRankProgress(state);
  const ratePerMin = selectGeneratorRatePerMin(state);
  const lighterDay = selectLighterDay(state);
  const stations = selectStations(state);
  const chapterActive = selectChapterActive(state);
  const chapterData: ChapterProgressData | null = chapterActive === null ? null : selectChapterProgress(state);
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

  // Warmbild-Wahrheit: Generator >= 1 (Kapitel 1), sonst kalter Notstrom.
  const warm = stations.generator.level >= 1;
  const snap = useMemo<WorkshopSceneSnapshot>(
    () => ({
      phase: warm ? 'warmHome' : 'coldEmergency',
      expedition: {
        status: state.expedition.status,
        launchedAtMs: state.expedition.launchedAtMs,
        etaMs: state.expedition.etaMs,
      },
      stars: [],
      constellationOn: false,
      ovenAlive: warm,
      okaforCtx: {
        warm,
        expeditionAway: state.expedition.status === 'away',
        crateReady: state.expedition.status === 'crateReady',
      },
    }),
    [warm, state.expedition],
  );

  // FX-Zaehler der Sitzung: Kisten-OEffnungen loesen in vivid den EINEN
  // dezenten Funkenstoss am Pad aus (bestehender ParticlePool-Pfad in der
  // Szene). // @req REQ-GJ-66
  const fx = useMemo<WorkshopFx>(
    () => ({ completions: 0, breakthrough: 0, crateOpens }),
    [crateOpens],
  );

  // Drawer-Routing (REQ-GJ-63/64/65): Hotspots Werkbank/Generator oeffnen
  // den Stationen-Drawer MIT Fokus-Karte; Landeplattform und Dock-Tab
  // oeffnen den Expeditionen-Drawer (echte OEffnung — die Interims-Bruecke
  // aus W1 ist ersetzt). // @req REQ-GJ-63, REQ-GJ-65
  const openTasks = useCallback(() => {
    setDrawer('tasks');
  }, []);
  const openStations = useCallback((station: StationId | null) => {
    setStationsFocus(station);
    setDrawer('stations');
  }, []);
  const openExpeditions = useCallback(() => {
    setDrawer('expeditions');
  }, []);
  const closeDrawer = useCallback(() => {
    setDrawer(null);
  }, []);
  const openForge = useCallback(() => {
    setDrawer('forge');
  }, []);
  const openResearch = useCallback(() => {
    setDrawer('research');
  }, []);

  // Forschungs-Momente (Phase 3, W4): warmer Zweiklang beim Abschluss plus
  // vivid-Glutimpuls Richtung Szene; blockierte Versuche bleiben tonal sanft
  // (kein Alarm, null Strafe). // @req REQ-GJ-74
  const celebrateResearchSuccess = useCallback(
    (_outcome: ResearchPurchaseOutcome): void => {
      audio.cue('research.glimmer');
      if (effectiveSense === 'vivid') {
        window.dispatchEvent(new CustomEvent('workshop:sparkburst', { detail: { hx: 'forschung' } }));
      }
    },
    [audio, effectiveSense],
  );
  const celebrateResearchRejected = useCallback((): void => {
    audio.cue('tap.thud');
  }, [audio]);

  // Schmiede-Momente (Phase 3): warmer Dreiklang beim Gelingen plus vivid-
  // Funkenpuls an der Werkbank; Fehlrezept bleibt tonal sanft (kein Alarm);
  // Ausruesten bestaetigt weich. // @req REQ-GJ-71, REQ-GJ-72
  const celebrateForgeSuccess = useCallback(
    (_outcome: ForgeAttemptResult): void => {
      audio.cue('forge.triad');
      if (effectiveSense === 'vivid') {
        window.dispatchEvent(new CustomEvent('workshop:sparkburst', { detail: { hx: 'werkbank' } }));
      }
    },
    [audio, effectiveSense],
  );
  const celebrateForgeRejected = useCallback((): void => {
    audio.cue('tap.thud');
  }, [audio]);
  const celebrateEquip = useCallback((): void => {
    audio.cue('werk.collect');
  }, [audio]);

  // REP-1 AUTO-CLOSE (Nutzerbug „Kiste liess sich nicht oeffnen“): Steigt
  // crateReady auf false->true WAEHREND der Expeditionen-Drawer offen ist,
  // schliesst der Drawer sich von selbst — der ganzflaechige Scrim lag sonst
  // ueber der gelandeten Kiste und fraass deren Klick. Sanftheit liefert der
  // bestehende Exit der DrawerShell (calm: 0 ms ohne Glamour; balanced/vivid:
  // 0,25-s-Fade). Remount-Sicherheit: die Ref-Baseline kennt den Wert beim
  // ERSTEN Lauf nicht (null) — eine beim Mount bereits wahre Kiste loest
  // NIEMALS einen Zwangs-Close aus, auch kein Loop. // @req REQ-GJ-65
  const crateReady = state.expedition.status === 'crateReady';
  const prevCrateReadyRef = useRef<boolean | null>(null);
  useEffect(() => {
    const prev = prevCrateReadyRef.current;
    prevCrateReadyRef.current = crateReady;
    if (prev === false && crateReady) {
      setDrawer((current) => (current === 'expeditions' ? null : current));
    }
  }, [crateReady]);

  // „Zur Kiste" (REQ-GJ-65/66): Drawer schliessen und EINEN stillen
  // Highlight-Puls am Pad ausloesen (kein Scroll — das Pad ist im Bild).
  const goToCrate = useCallback(() => {
    setDrawer(null);
    setCratePulse((n) => n + 1);
  }, []);

  // Kisten-OEffnung (REQ-GJ-66): Die Transaktion ist bereits atomar gebucht
  // (CrateOnPad -> openCrate); hier folgen Zeremonie, warmer Cue (JamAudio-
  // Zentrum, calm-Profil 0, Mute blockt) und der vivid-Funken-Zaehler.
  const handleCrateOpened = useCallback(
    (loot: CrateLoot): void => {
      setCeremony(loot);
      setCrateOpens((n) => n + 1);
      audio.cue('crate.bell');
    },
    [audio],
  );
  const closeCeremony = useCallback(() => setCeremony(null), []);

  // Abflug-Cue (REQ-GJ-65): sanftes Aufsteigen beim Expeditions-Start.
  const celebrateExpeditionLaunch = useCallback((): void => {
    audio.cue('drone.lift');
  }, [audio]);

  // Signal-Abholung (REQ-GJ-67): dezenter Glocken-Duo-Cue (calm still).
  const celebrateSignal = useCallback((): void => {
    audio.cue('spark.chime');
  }, [audio]);

  // Fokus-Ablauf (Staffel A-2): derselbe dezente Glocken-Duo-Cue — das zen-
  // trale JamAudio-Gate stuft calm ohnehin stumm, Mute blockt sowieso.
  // // @req REQ-GJ-82
  const celebrateFocusExpire = useCallback((): void => {
    audio.cue('spark.chime');
  }, [audio]);

  // Offline-Abholung (REQ-GJ-68): warmer Doppelklick (calm still).
  const celebrateOffline = useCallback((): void => {
    audio.cue('werk.collect');
  }, [audio]);

  // Generator-Stufe-1-Moment: warmer Akkord ueber das zentrale JamAudio-Gate
  // (calm-Profil 0, Mute blockt) plus Funkenpuls an den Generatorkessel in
  // vivid — das Floating-Feedback lebt in der StationenDrawer-Karte.
  // // @req REQ-GJ-64
  const celebrateGeneratorWarm = useCallback((): void => {
    audio.cue('forge.triad');
    if (effectiveSense === 'vivid') {
      window.dispatchEvent(new CustomEvent('workshop:sparkburst', { detail: { hx: 'generator' } }));
    }
  }, [audio, effectiveSense]);

  // Werkbank-Hotspot-Bridge (Phase 3): die tiefsitzende Hotspot-Schicht
  // fragt den Schmiede-Drawer fensterweit an — JamRoot hoert zu und oeffnet
  // den echten Drawer (kein Platzhalter mehr). // @req REQ-GJ-63
  useEffect(() => {
    const onRequestForge = (): void => openForge();
    window.addEventListener(HOTSPOT_FORGE_EVENT, onRequestForge);
    return () => window.removeEventListener(HOTSPOT_FORGE_EVENT, onRequestForge);
  }, [openForge]);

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
        chapterProgress={chapterData}
        goalChip={selectGoalChip(state)}
        lighterDay={lighterDay}
        onToggleLighterDay={actions.toggleLighterDay}
        sense={sense}
        onSenseChange={onSenseChange}
        muted={muted}
        onToggleMute={actions.toggleMute}
        instant={instant}
      />
      <main data-testid="venture-stage" className="relative min-h-0 w-full flex-1">
        <WorkshopStage
          snapshot={snap}
          gate={gate}
          fx={fx}
          cratePulseKey={cratePulse}
          onOpenStations={openStations}
          onOpenExpeditions={openExpeditions}
          onCrateOpened={handleCrateOpened}
          onSignalCollected={celebrateSignal}
        />
        {/* Kisten-Zeremonie AM FUNDORT (ueber der Szene, unter den Leisten):
            Erst ruhelose Enthuellung, dann Ergebnis-Klartext. // @req REQ-GJ-66 */}
        <AnimatePresence>
          {ceremony !== null && (
            <CrateCeremony key="crate-ceremony" loot={ceremony} gate={gate} onClose={closeCeremony} />
          )}
        </AnimatePresence>
      </main>
      <BottomDock
        tasksActive={drawer === 'tasks'}
        onOpenTasks={openTasks}
        stationsActive={drawer === 'stations'}
        onOpenStations={() => openStations(null)}
        expeditionsActive={drawer === 'expeditions'}
        onOpenExpeditions={openExpeditions}
        forgeActive={drawer === 'forge'}
        onOpenForge={openForge}
        researchActive={drawer === 'research'}
        onOpenResearch={openResearch}
        crateReady={state.expedition.status === 'crateReady'}
        gate={gate}
      />
      <PlannerDrawer
        open={drawer === 'tasks'}
        onClose={closeDrawer}
        gate={gate}
        onCelebrate={celebrate}
        onFocusExpire={celebrateFocusExpire}
      />
      <StationenDrawer
        open={drawer === 'stations'}
        onClose={closeDrawer}
        gate={gate}
        focusStation={stationsFocus}
        onGeneratorWarm={celebrateGeneratorWarm}
      />
      <ExpeditionenDrawer
        open={drawer === 'expeditions'}
        onClose={closeDrawer}
        gate={gate}
        onGoToCrate={goToCrate}
        onLaunch={celebrateExpeditionLaunch}
      />
      <SchmiedeDrawer
        open={drawer === 'forge'}
        onClose={closeDrawer}
        gate={gate}
        onForgeSuccess={celebrateForgeSuccess}
        onForgeRejected={celebrateForgeRejected}
        onEquipApplied={celebrateEquip}
      />
      <ForschungDrawer
        open={drawer === 'research'}
        onClose={closeDrawer}
        gate={gate}
        onResearchSuccess={celebrateResearchSuccess}
        onResearchRejected={celebrateResearchRejected}
      />
      {/* Offline-Modal (REQ-GJ-68): nur bei echtem Ertrag — blockiert
          bewusst bis zur Abholung (Esc/Backdrop loesen nicht). */}
      <OfflineModal gate={gate} onCollected={celebrateOffline} />
      {/* P11: Multi-Tab-Notiz unten links — nur bei gesetztem Waechter-Flag. // @req REQ-GJ-56 */}
      {foreignConflict && <ForeignTabNote key="foreign-tab-note" gate={gate} />}
      {/* Rang-/Kapitel-Banner (REQ-GJ-77): dezentes Overlay ueber der Buehne,
          ESC-schliessbar, dismissed Keys poppen nie erneut. */}
      <KapitelBanner gate={gate} />
    </div>
  );
}
