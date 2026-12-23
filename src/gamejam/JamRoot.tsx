// JamRoot — Shell-Komposition des Neubaus (Phase 1 UI-Shell + Phase 2 W1/W2
// + UI-B W3..W7): vertikales Geruest TopBar (52 px) -> freie Buehne (flex-1,
// HAUPTTEIL) -> BottomDock (56 px); die Buehne behaelt damit mindestens 75 %
// der Viewport-Hoehe. Die SenseBadge-Einzeloberflaeche entfaellt: Reiz-Modus
// und der EINE zentrale Audio-Mute-Toggle leben in der Top-Bar (genau EINE
// Flaeche je Funktion). `sense` kommt als Prop vom Host (SensoryContext-
// Bridge in App.tsx) und wird in den State gespiegelt; Mute und Leichter Tag
// haengen an echter Persistenz (state.muted/lighterDay). Die Planer-Flae-
// chen leben seit UI-5 als Cockpit-Reiter (REQ-GJ-110c); der Stationen-
// Drawer (REQ-GJ-64) und der Expeditionen-Drawer (REQ-GJ-65) haengen am
// selben Snapshot — Buchungen spiegeln sofort in der Top-Bar; die Buehnen-Hotspots (REQ-GJ-63) routen in
// die Drawer, die Kisten-Zeremonie (REQ-GJ-66) und das Offline-Modal
// (REQ-GJ-68) sitzen am Fundort bzw. ueber allem, das Kapitel-Fenster in der
// Top-Bar lebt live (REQ-GJ-69). // @req REQ-GJ-56, REQ-GJ-57, REQ-GJ-59,
// REQ-GJ-63..69

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { PackageCheck } from 'lucide-react'; // @req REQ-GJ-107 — Abhol-Anker
import { senseGate, type SenseGate } from './engine/render/senseGate.ts';
import { JamAudio } from './engine/audio/JamAudio.ts';
import { cn } from './ui/cn.ts';
import type { ChapterProgressData } from './engine/venture/chapters.ts';
import type { CrateLoot } from './engine/venture/expeditions.ts';
import { dayIsoOf } from './engine/venture/tasks.ts';
import type { Sense, StationId } from './engine/ventureTypes.ts';
import {
  selectChapterActive,
  selectChapterProgress,
  selectCrateReady, // @req REQ-GJ-120 — Rampen-Bereitschaft (Bestands-Selektor)
  selectGeneratorRatePerMin,
  selectGoalChip,
  selectLighterDay,
  selectMuted,
  selectRankProgress,
  selectResourceBundle,
  selectStationCost, // @req REQ-GJ-120 — Affordable-Upgrade-Pruefung (Bestands-Selektor)
  selectStations,
  hasClaimableConstruction, // @req REQ-GJ-107 — Morgen-Abhol-Anker
  useForeignWriteConflict,
  useVentureSnapshot,
} from './state/useVentureSnapshot.ts';
import { WorkshopStage, type WorkshopSceneSnapshot } from './ui/workshop/WorkshopStage.tsx';
import type { WorkshopFx } from './ui/workshop/WorkshopScene.tsx';
import { TopBar } from './ui/shell/TopBar.tsx';
import { BottomDock, type DockId } from './ui/shell/BottomDock.tsx';
import CockpitView, {
  type CockpitInitialTab,
  type CockpitViewName,
} from './ui/cockpit/CockpitView.tsx';
import { ForeignTabNote } from './ui/shell/ForeignTabNote.tsx';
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
import { DayEntrance } from './ui/planner/DayEntrance.tsx';
import { MissionBar, MISSION_RUN_ACCEPTED_EVENT } from './ui/stage/MissionBar.tsx'; // @req REQ-GJ-107
import { MissionPayoffFx } from './ui/stage/MissionPayoffFx.tsx'; // @req REQ-GJ-107
import {
  computeNextWorkshopStep,
  type NextStepTargetKind,
} from './engine/venture/nextStep.ts'; // @req REQ-GJ-120
import { clarity, tcg as tcgParams } from './config/jamParameters.ts'; // @req REQ-GJ-120, REQ-TCG-15
import { CompassPill } from './ui/workshop/CompassPill.tsx'; // @req REQ-GJ-120
import { StationAnchors } from './ui/workshop/StationAnchors.tsx'; // @req REQ-GJ-120
import type { WorkshopAnchorId } from './ui/workshop/layoutConstants.ts'; // @req REQ-GJ-120
import { BoosterView } from './ui/tcg/BoosterView.tsx'; // @req REQ-TCG-07
import { MerchantView } from './ui/tcg/MerchantView.tsx'; // @req REQ-TCG-05
import { AlbumView } from './ui/tcg/AlbumView.tsx'; // @req REQ-TCG-08
import { DeckBuilderView } from './ui/tcg/DeckBuilderView.tsx'; // @req REQ-TCG-15
import { ArenaView } from './ui/tcg/ArenaView.tsx'; // @req REQ-TCG-14
import {
  selectTcgCollectionProgress,
  selectTcgMerchantOffers,
  selectTcgSealRing,
  type TcgPackOutcome,
  type TcgSimpleOutcome,
} from './state/useVentureSnapshot.ts'; // @req REQ-TCG-04
import type { TcgPackKind, TcgPackOpening } from './engine/tcg/tcgTypes.ts'; // @req REQ-TCG-03
import type { MerchantBuyVerdict, CraftVerdict } from './engine/tcg/merchant.ts'; // @req REQ-TCG-05
import { canClaimBounty } from './engine/tcg/endgame.ts'; // @req REQ-TCG-21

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
    'stations' | 'expeditions' | 'forge' | 'research' | null
  >(null);
  // Tages-Einstieg (REQ-GJ-100): Zielreiter fuer den EINMALIGEN Konsum im
  // Cockpit (Kalender-Einstieg -> Reiter Woche); nach der Quittung ver-
  // braucht, damit Spaeter-Oeffnungen nicht springen. // @req REQ-GJ-100
  const [plannerJumpTab, setPlannerJumpTab] = useState<CockpitInitialTab | null>(null); // @req REQ-GJ-100
  // Phase 6 UI-1: Hauptansicht des Shells — Cockpit-Overview oder Werkstatt. // @req REQ-GJ-108
  const [activeView, setActiveView] = useState<CockpitViewName>('cockpit'); // @req REQ-GJ-108
  // Aether-Chronik (Stufe 1): aktiver Spiel-Reiter hinter dem 'game'-View. // @req REQ-TCG-06
  const [gameTab, setGameTab] = useState<'booster' | 'deck-album' | 'arena' | 'merchant'>('booster'); // @req REQ-TCG-06
  // Stufe 2: Segment im Deck-&-Album-Reiter. // @req REQ-TCG-15
  const [deckSegment, setDeckSegment] = useState<'album' | 'builder'>('album'); // @req REQ-TCG-15
  const [stationsFocus, setStationsFocus] = useState<StationId | null>(null);
  // UI-B W3/W4: „Zur Kiste"-Puls-Sequenz + geöffnete Zeremonie (Loot ist
  // reines Transaktions-Ergebnis, nicht im Store). // @req REQ-GJ-65, REQ-GJ-66
  const [cratePulse, setCratePulse] = useState(0);
  const [ceremony, setCeremony] = useState<CrateLoot | null>(null);
  const [crateOpens, setCrateOpens] = useState(0);
  const { state, actions } = useVentureSnapshot();
  // P11: Multi-Tab-Waechter (dezentes Flag, kein Blind-Rehydrate). // @req REQ-GJ-56
  const foreignConflict = useForeignWriteConflict();
  // POLITUR F2: stabile Prop-Identitaeten fuer die Arena (React.memo-Grenze)
  // — vorher allokierte jeder Shell-Render neue Arrays/Objekte und machte
  // jedes Memo zunichte. // @req REQ-TCG-14
  const arenaDefeatedBosses = useMemo(
    () => state.tcg.bossVictories.map((key) => key.replace(/^boss:/, '')), // @req REQ-TCG-13
    [state.tcg.bossVictories],
  ); // @req REQ-TCG-14
  const arenaDeckCards = useMemo(() => {
    if (state.tcg.activeDeckId !== null) {
      return state.tcg.savedDecks.find((deck) => deck.id === state.tcg.activeDeckId)?.cards
        ?? (tcgParams.starterDeck as readonly string[]); // @req REQ-TCG-15
    }
    return tcgParams.starterDeck as readonly string[]; // @req REQ-TCG-15
  }, [state.tcg.activeDeckId, state.tcg.savedDecks]); // @req REQ-TCG-14
  const arenaBountyAvailable = useMemo(
    () => canClaimBounty(state.tcg, dayIsoOf(Date.now())), // @req REQ-TCG-21
    [state.tcg.bountyDays, state.simClockIso], // @req REQ-TCG-14 — dayKey-Korn
  );

  const muted = selectMuted(state);
  const resources = selectResourceBundle(state);
  const rankProgress = selectRankProgress(state);
  const ratePerMin = selectGeneratorRatePerMin(state);
  const lighterDay = selectLighterDay(state);
  const stations = selectStations(state);
  const chapterActive = selectChapterActive(state);
  const chapterData: ChapterProgressData | null = chapterActive === null ? null : selectChapterProgress(state);
  // Missions-Run (Phase 5B): der aktive Lauf steuert die Minimierungs-Leiste
  // und die Werkstatt-Aktivnaht (Okafor + Drehantrieb). // @req REQ-GJ-107
  const activeRun = state.activeRun ?? null; // @req REQ-GJ-107
  const activeRunTitle =
    activeRun === null
      ? ''
      : (state.tasks.find((task) => task.id === activeRun.taskId)?.title ?? 'Mission'); // @req REQ-GJ-107
  // Tages-Einstieg (REQ-GJ-100): GENAU DANN sichtbar, wenn (a) der Planer
  // geschlossen ist, (b) HEUTE (aktueller dayKey) KEIN Task mit schedu-
  // ledDate=heute existiert und (c) das Tages-Briefing heute noch nicht
  // bestaetigt wurde. Gleiche dayIsoOf-Domaene wie scheduledDate — der
  // neue Tag resettet natuerlich per Vergleich.
  const todayIso = dayIsoOf(Date.now()); // @req REQ-GJ-79 — gleiche Domaene wie scheduledDate
  const todaysBlocksExist = state.tasks.some((t) => t.scheduledDate === todayIso); // @req REQ-GJ-100
  const briefingConfirmed = (state.dayEntranceDismissedISO ?? null) === todayIso; // @req REQ-GJ-100
  // POLITUR F3: der Tages-Einstieg wohnt ausschliesslich im COCKPIT — im
  // Spiel (Booster/Arena/...) plopte er sonst mitten in Bosskaempfe und
  // verdeckte Spielfeld/Hand (Blind-Playtest Befund F3). Die Queue ist
  // implizit: zurueck im Cockpit erscheint er, bis er bestaetigt ist.
  // // @req REQ-GJ-100, REQ-TCG-14
  const showDayEntrance = activeView === 'cockpit' && drawer === null && !todaysBlocksExist && !briefingConfirmed; // @req REQ-GJ-100, REQ-TCG-14
  const audio = useMemo(() => new JamAudio(), []);

  // Betriebssystem-Reduzierungs-Wunsch erzwingt calm-Darstellung.
  const effectiveSense: Sense = reducedMotion ? 'calm' : sense;
  // POLITUR F2: das Gate-Objekt wird memorisiert — vorher erzeugte jeder
  // Shell-Render ein neues SenseGate und entkraeftete damit saemtliche
  // memo-Grenzen der Spiel-Ansichten. // @req REQ-TCG-14
  const gate: SenseGate = useMemo(() => senseGate(effectiveSense), [effectiveSense]); // @req REQ-TCG-14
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
      // Aktivnaht (Phase 5B): die Szene erfährt den Lauf direkt. // @req REQ-GJ-107
      missionActive: activeRun !== null, // @req REQ-GJ-107
      okaforCtx: {
        warm,
        expeditionAway: state.expedition.status === 'away',
        crateReady: state.expedition.status === 'crateReady',
      },
    }),
    [warm, state.expedition, activeRun], // @req REQ-GJ-107 — Aktivnaht im Memo-Vertrag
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
  // Cockpit-Heimkehr (Phase 6 UI-5): der frühere Aufgaben-Drawer-Weg ist
  // seitdem die Übersicht selbst — Drawer ruhig stellen, Overview zeigen.
  // // @req REQ-GJ-108, REQ-GJ-110c
  const openTasks = useCallback(() => {
    setDrawer(null);
    if (activeView !== 'cockpit') setActiveView('cockpit');
  }, [activeView]);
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

  // Dock-Orchestrierung (Stufe 1): Cockpit heimt in die Overview; die vier
  // Spiel-Wegs schalten die Aether-Chronik-Oberflaeche; die LEGACY-Wegs
  // (unsichtbare Router) eroeffnen weiterhin die Werkstatt-Drawer.
  // // @req REQ-TCG-06, REQ-GJ-108
  const activateDockEntry = useCallback(
    (entry: DockId): void => {
      if (entry === 'cockpit') {
        openTasks(); // @req REQ-GJ-108, REQ-TCG-06 — Heimkehr in die Overview
        return;
      }
      if (entry === 'legacy-stations') {
        setActiveView('workshop'); // @req REQ-TCG-06 — Legacy-Kompatibilitaet
        openStations(null);
        return;
      }
      if (entry === 'legacy-expeditions') {
        setActiveView('workshop'); // @req REQ-TCG-06
        openExpeditions();
        return;
      }
      if (entry === 'legacy-forge') {
        setActiveView('workshop'); // @req REQ-TCG-06
        openForge();
        return;
      }
      if (entry === 'legacy-research') {
        setActiveView('workshop'); // @req REQ-TCG-06
        openResearch();
        return;
      }
      setDrawer(null); // @req REQ-TCG-06 — Spiel-Ansicht schliesst Drawer
      setActiveView('game'); // @req REQ-TCG-06
      if (entry === 'booster') setGameTab('booster');
      else if (entry === 'deck-album') setGameTab('deck-album');
      else if (entry === 'arena') setGameTab('arena');
      else setGameTab('merchant');
    },
    [openTasks, openStations, openExpeditions, openForge, openResearch],
  );

  // Tages-Einstieg (REQ-GJ-100): BEIDE Wege quittieren das Tages-Briefing
  // (idempotent je dayKey, straffrei) — der primaere reicht den Zielreiter
  // AN DAS COCKPIT weiter (Reiter Woche/Flugplan), ein eigener Drawer-Weg
  // besteht seit UI-5 nicht mehr. // @req REQ-GJ-100, REQ-GJ-110c
  const openCalendarFromEntrance = useCallback(() => {
    actions.confirmDayEntrance(dayIsoOf(Date.now())); // @req REQ-GJ-100 — Briefing gehoert
    setPlannerJumpTab('woche'); // @req REQ-GJ-100 — direkt zum Flugplan
  }, [actions]);
  const deferDayEntrance = useCallback(() => {
    actions.confirmDayEntrance(dayIsoOf(Date.now())); // @req REQ-GJ-100 — ruhig vertagt
  }, [actions]);

  // Spring-Anker verbraucht der Cockpit-Einstieg SELBST (Quittungskanal
  // onInitialTabConsumed) — kein separater Raeum-Effekt mehr.
  // // @req REQ-GJ-100, REQ-GJ-110c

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

  // Payoff-Cue (Phase 5B): EIN kurzer positiver Glink beim missionCompleted —
  // ausschliesslich balanced/vivid; calm bleibt strukturell still. Mute
  // blockt ueber das zentrale Gate. // @req REQ-GJ-107
  const celebrateMissionPaid = useCallback((): void => {
    if (effectiveSense !== 'calm') {
      audio.cue('spark.chime'); // @req REQ-GJ-107 — dezent, kein Fanfarenpomp
    }
  }, [audio, effectiveSense]);

  // Offline-Abholung (REQ-GJ-68): warmer Doppelklick (calm still).
  const celebrateOffline = useCallback((): void => {
    audio.cue('werk.collect');
  }, [audio]);

  // Aether-Chronik (Stufe 1): TCG-Cue-Disposition ueber DASSELBENE zentrale
  // JamAudio-Gate — calm bleibt strukturell stumm, Mute blockt sowieso.
  // // @req REQ-TCG-07
  const tcgCue = useCallback(
    (cue: 'tear' | 'flip' | 'shine' | 'wild' | 'coin' | 'hit' | 'win' | 'loss'): void => {
      if (effectiveSense === 'calm') return; // @req REQ-TCG-07 — Ruhig bleibt still
      const map: Record<typeof cue, Parameters<JamAudio['cue']>[0]> = {
        tear: 'tcg.tear',
        flip: 'tcg.flip',
        shine: 'tcg.shine',
        wild: 'tcg.wild',
        coin: 'tcg.coin',
        hit: 'tcg.hit',
        win: 'tcg.win',
        loss: 'tcg.loss',
      };
      audio.cue(map[cue]);
    },
    [audio, effectiveSense],
  );

  // Pack-Kauf-Naht: synchrones Outcome an das Ritual. // @req REQ-TCG-03
  const handleBuyTcgPack = useCallback(
    (kind: TcgPackKind, faction: 'bastion' | 'kaskade' | 'schwarm' | null, opts?: { intro?: boolean }): { accepted: boolean; refusal: string | null; opening: TcgPackOpening | null } => {
      const outcome: TcgPackOutcome = actions.buyTcgPack(kind, faction, opts); // @req REQ-TCG-03
      return { accepted: outcome.accepted, refusal: outcome.refusal, opening: outcome.opening }; // @req REQ-TCG-07, REQ-TCG-01
    },
    [actions],
  );
  const handleBuyMerchantOffer = useCallback(
    (cardId: string): MerchantBuyVerdict => {
      const verdict = actions.buyTcgMerchantOffer(cardId); // @req REQ-TCG-05
      if (verdict.accepted) tcgCue('coin'); // @req REQ-TCG-05
      return verdict; // @req REQ-TCG-05
    },
    [actions, tcgCue],
  );
  const handleCraftTcgCard = useCallback(
    (cardId: string): CraftVerdict => actions.craftTcgCard(cardId), // @req REQ-TCG-05
    [actions],
  );
  const handleRedeemWildcard = useCallback(
    (cardId: string): TcgSimpleOutcome => {
      const outcome = actions.redeemTcgWildcard(cardId); // @req REQ-TCG-03
      if (outcome.accepted) tcgCue('wild'); // @req REQ-TCG-03
      return outcome; // @req REQ-TCG-03
    },
    [actions, tcgCue],
  );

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

  // Phase 7 W6 — Werkstatt-Kompass (REQ-GJ-120): EIN Deskriptor, EINE
  // computeNextWorkshopStep-Quelle; der clarity-Takt (1 s) frischt nur die
  // Zeit-Ableitung auf (Restminuten, Reifekanten), der Store-Notify deckt
  // alle Buchungs-Kanten. POLITUR F2: der Tick laeuft NUR auf der Werkstatt-
  // Buehne — im Spiel/Cockpit re-renderte der Sekundentakt die ganze Shell
  // (und mit ihr hunderte SVG-Karten) ohne jeden Nutzen und drueckte
  // Headless-Renderer in langen Sessions in Abstuerze.
  // // @req REQ-GJ-120, REQ-TCG-14
  const [compassTick, setCompassTick] = useState(0); // @req REQ-GJ-120
  useEffect(() => {
    if (activeView !== 'workshop') return; // @req REQ-TCG-14 — Tick-Gate
    const timer = window.setInterval(
      () => setCompassTick((n) => n + 1),
      clarity.compassRefreshMs, // @req REQ-GJ-120 — Takt allein aus jamParameters
    );
    return () => window.clearInterval(timer);
  }, [activeView]); // @req REQ-GJ-120, REQ-TCG-14
  const compassDesc = useMemo(
    () => computeNextWorkshopStep(state, Date.now()),
    [state, compassTick], // @req REQ-GJ-120
  );

  // Ziel-Aktionen des Kompasses (REQ-GJ-120): Mapping Deskriptor -> echte
  // Naehstellen; 'mission-bar' behandelt die Pill selbst (Ring-Hinweis).
  // // @req REQ-GJ-120
  const handleCompassNavigate = useCallback(
    (targetKind: NextStepTargetKind): void => {
      if (targetKind === 'stations-claim') {
        actions.claimFinishedConstruction(); // @req REQ-GJ-120 — idempotente Abnahme
        return;
      }
      if (targetKind === 'crate' || targetKind === 'expeditions') {
        openExpeditions(); // @req REQ-GJ-120
        return;
      }
      if (targetKind === 'forge') {
        openForge(); // @req REQ-GJ-120
        return;
      }
      if (targetKind === 'upgrade-or-research') {
        openStations(null); // @req REQ-GJ-120 — Ausbau/Forschung im Stationen-Drawer
        return;
      }
      // cockpit-quest: ruhiger Fallback — View-Wechsel mit Ziel-Reiter.
      setPlannerJumpTab('tag'); // @req REQ-GJ-120
      setActiveView('cockpit'); // @req REQ-GJ-120
    },
    [actions, openExpeditions, openForge, openStations],
  ); // @req REQ-GJ-120

  // Anker-Bereitschaften (REQ-GJ-120): reine Konsumption vorhandener Selek-
  // toren bzw. DES Kompass-Deskriptors — keine zweite Berechnungspfad-Kopie.
  const claimableConstruction = hasClaimableConstruction(state); // @req REQ-GJ-120
  const affordableUpgradeOf = useCallback(
    (stationId: StationId): boolean => {
      const cost = selectStationCost(state, stationId); // @req REQ-GJ-120
      return cost > 0 && resources.parts >= cost; // @req REQ-GJ-120
    },
    [state, resources.parts],
  ); // @req REQ-GJ-120
  const anchorLevels = useMemo<Record<WorkshopAnchorId, number>>(
    () => ({
      generator: stations.generator.level,
      workbench: stations.workbench.level,
      ramp: stations.droneDock.level,
      projector: stations.starProjector.level,
    }), // @req REQ-GJ-120 — Rampe = Drohnen-Dock-Level
    [stations],
  ); // @req REQ-GJ-120
  const anchorReady = useMemo<Record<WorkshopAnchorId, boolean>>(
    () => ({
      generator: claimableConstruction || affordableUpgradeOf('generator'), // @req REQ-GJ-120
      workbench: claimableConstruction || affordableUpgradeOf('workbench'), // @req REQ-GJ-120
      ramp: selectCrateReady(state), // @req REQ-GJ-120
      projector:
        compassDesc.targetKind === 'upgrade-or-research' &&
        compassDesc.label === 'Forschung offen', // @req REQ-GJ-120 — nur nextStep konsumieren
    }),
    [claimableConstruction, affordableUpgradeOf, state, compassDesc],
  ); // @req REQ-GJ-120
  const pulseAnchor = useMemo<WorkshopAnchorId | null>(() => {
    if (compassDesc.targetKind === 'stations-claim') return 'generator'; // @req REQ-GJ-120
    if (compassDesc.targetKind === 'crate') return 'ramp'; // @req REQ-GJ-120
    if (compassDesc.targetKind === 'forge') return 'workbench'; // @req REQ-GJ-120
    if (compassDesc.targetKind === 'upgrade-or-research') {
      return compassDesc.label === 'Forschung offen' ? 'projector' : 'generator'; // @req REQ-GJ-120
    }
    return null; // @req REQ-GJ-120 — mission-bar/expeditions/cockpit-quest: kein Anker
  }, [compassDesc]); // @req REQ-GJ-120
  const handleAnchorSelect = useCallback(
    (id: WorkshopAnchorId): void => {
      if (id === 'generator' || id === 'workbench') openStations(null); // @req REQ-GJ-120
      else if (id === 'ramp') openExpeditions(); // @req REQ-GJ-120
      else openResearch(); // @req REQ-GJ-120 — Projektor => Forschung
    },
    [openStations, openExpeditions, openResearch],
  ); // @req REQ-GJ-120

  // Werkbank-Hotspot-Bridge (Phase 3): die tiefsitzende Hotspot-Schicht
  // fragt den Schmiede-Drawer fensterweit an — JamRoot hoert zu und oeffnet
  // den echten Drawer (kein Platzhalter mehr). // @req REQ-GJ-63
  useEffect(() => {
    const onRequestForge = (): void => openForge();
    window.addEventListener(HOTSPOT_FORGE_EVENT, onRequestForge);
    return () => window.removeEventListener(HOTSPOT_FORGE_EVENT, onRequestForge);
  }, [openForge]);

  // Minimierungs-Naht (Phase 5B): ein ERFOLGREICH angenommener Run-Start
  // klingt warm nach — der fruehere Planer-Drawer-Close ist seit UI-5 Teil
  // der Cockpit-Startbruecke; hier bleibt der leise Audio-Impuls (ausschlie-
  // sslich balanced/vivid; calm bleibt still, das zentrale Gate stuft ohnehin
  // auf 0). // @req REQ-GJ-107
  useEffect(() => {
    const onRunAccepted = (): void => {
      if (effectiveSense !== 'calm') {
        audio.cue('werk.collect'); // @req REQ-GJ-107 — EIN leiser Impuls, kein Fanfarenpomp
      }
    };
    window.addEventListener(MISSION_RUN_ACCEPTED_EVENT, onRunAccepted);
    return () => window.removeEventListener(MISSION_RUN_ACCEPTED_EVENT, onRunAccepted);
  }, [effectiveSense, audio]);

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
        activeView={activeView}
        onViewChange={setActiveView}
        marks={state.tcg.marks}
        dust={state.tcg.dust}
        sealRing={selectTcgSealRing(state)}
        collection={selectTcgCollectionProgress(state)}
        economyVisible={activeView !== 'game'}
      />
      <main data-testid="venture-stage" className="relative min-h-0 w-full flex-1">
        {activeView === 'workshop' ? (
          <>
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
        {/* Missions-Leiste (Phase 5B): schwimmt am unteren Buehnenrand, wenn
            ein Run laeuft, und zaehlt bewusst NICHT als Buehnen-Blocker —
            die Buehne bleibt >= 75 % frei (kein Scrim, keine Panel-Boxen).
            // @req REQ-GJ-107 */}
        {activeRun !== null && (
          <MissionBar
            run={activeRun}
            title={activeRunTitle}
            actions={actions}
            gate={gate}
            clockIso={state.simClockIso ?? null}
          />
        )}
        {/* Morgen-Abhol-Anker (UIB-3): sobald ein Ueber-Nacht-Posten gereift
            ist, wartet ER unten rechts auf der Buehne — ein einziger ruhiger
            Knopf (36 px, Glasflaeche, Cyanrahmen), kein Scrim, kein Popup, kein
            Countdown. Bei laufendem Run rueckt er ueber die Missions-Leiste,
            sonst an den Bodenrand. Doppel-Klick ist harmlos: die Engine ist
            idempotent. // @req REQ-GJ-107, REQ-GJ-105, REQ-GJ-106 */}
        {hasClaimableConstruction(state) && (
          <button
            type="button"
            data-testid="construction-claim"
            onClick={() => {
              actions.claimFinishedConstruction(); // @req REQ-GJ-107 — Engine feiert den Moment selbst
            }}
            className={cn(
              'absolute right-3 z-20 flex h-9 items-center gap-1.5 rounded-lg border border-[rgba(56,189,248,0.45)] bg-[#121826]/85 px-3 text-xs font-medium text-[#38BDF8] backdrop-blur-sm',
              instant ? 'transition-none' : 'transition-colors duration-200 hover:bg-[rgba(56,189,248,0.12)]',
              activeRun !== null ? 'bottom-[72px]' : 'bottom-2', // @req REQ-GJ-107 — ueber der Missions-Leiste
            )}
          >
            <PackageCheck size={14} aria-hidden="true" />
            Ausbau fertig — Abnehmen
          </button>
        )}
        {/* Payoff-Ebene (Phase 5B): konsumiert die Buehnen-Events GENAU EINMAL
            (Subscribe + 500-ms-Netz, Splice-Semantik) und spielt Impuls,
            Ganzzahl-Floats und Okafor-Satz ruhig aus — unabhaengig davon, ob
            die Missions-Leiste gerade sichtbar ist. // @req REQ-GJ-107 */}
        <MissionPayoffFx gate={gate} onMissionPaid={celebrateMissionPaid} />
        {/* Phase 7 W6 — Werkstatt-Kompass (REQ-GJ-120): einsilbige Pill am
            oberen Buehnenrand plus vier duenne Stations-Anker-Chips; beide
            sind absolute Overlays mit Pointer-Events nur auf den eigenen
            Flaechen — die Buehne bleibt >= 75 % frei (kein Scrim, keine
            Panel-Boxen). // @req REQ-GJ-120 */}
        <CompassPill gate={gate} desc={compassDesc} onNavigate={handleCompassNavigate} />{' '}
        <StationAnchors
          gate={gate}
          levels={anchorLevels}
          ready={anchorReady}
          pulseId={pulseAnchor}
          onSelect={handleAnchorSelect}
        />{' '}
          </>
        ) : activeView === 'game' ? (
          <div data-testid="tcg-surface" className="absolute inset-0 overflow-y-auto">
            {/* Sheen-Keyframes der Foil-Karten (EINMAL pro Shell). POLITUR F2:
                die Endlos-Animation laeuft nur noch WAEHREND des Hovers —
                Dutzende perpetuum mobiles auf einer Battle-Flaeche drueckten
                Headless-Renderer in langen Sessions in Abstuerze.
                // @req REQ-TCG-07, REQ-TCG-14 */}
            <style>{'@keyframes sheenMove{0%{transform:translateX(-130%)}100%{transform:translateX(230%)}}@media (prefers-reduced-motion: no-preference){.tcg-foil-host:hover .tcg-foil-band{animation:sheenMove 2.8s ease-in-out infinite}}'}</style>
            {gameTab === 'booster' && (
              <BoosterView
                tcgState={state.tcg}
                gate={gate}
                onBuyPack={handleBuyTcgPack}
                onSound={tcgCue}
                onClosing={() => undefined}
              />
            )}
            {gameTab === 'deck-album' && (
              <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-4 pt-3">
                <div className="flex items-center gap-1 self-start rounded-md border border-[rgba(148,163,184,0.12)] p-0.5" role="group" aria-label="Deck-Albm-Segment">
                  <button
                    type="button"
                    data-testid="tcg-segment-album"
                    aria-pressed={deckSegment === 'album'}
                    onClick={() => setDeckSegment('album')}
                    className={cn(
                      'rounded px-2.5 py-1 text-[11px]',
                      instant ? 'transition-none' : 'transition-colors duration-200',
                      deckSegment === 'album' ? 'bg-[rgba(56,189,248,0.15)] text-[#38BDF8]' : 'text-[#94A3B8]',
                    )}
                  >
                    Album
                  </button>
                  <button
                    type="button"
                    data-testid="tcg-segment-builder"
                    aria-pressed={deckSegment === 'builder'}
                    onClick={() => setDeckSegment('builder')}
                    className={cn(
                      'rounded px-2.5 py-1 text-[11px]',
                      instant ? 'transition-none' : 'transition-colors duration-200',
                      deckSegment === 'builder' ? 'bg-[rgba(56,189,248,0.15)] text-[#38BDF8]' : 'text-[#94A3B8]',
                    )}
                  >
                    Deckbau
                  </button>
                </div>
                {deckSegment === 'album' ? (
                  <AlbumView
                    tcgState={state.tcg}
                    gate={gate}
                    uniqueOwned={selectTcgCollectionProgress(state).unique}
                    totalCount={selectTcgCollectionProgress(state).total}
                    includeWave2={state.tcg.bossVictories.includes('boss:boss5')} // @req REQ-TCG-18
                    prismFrames={state.tcg.prismFrames} // @req REQ-TCG-19
                    onRedeemWildcard={handleRedeemWildcard}
                    onClaimMilestones={() => actions.claimTcgMilestones()} // @req REQ-TCG-20
                    onSetCosmetics={(cosmetics) => actions.setTcgCosmetics(cosmetics)} // @req REQ-TCG-20
                  />
                ) : (
                  <DeckBuilderView
                    tcgState={state.tcg}
                    gate={gate}
                    includeWave2={state.tcg.bossVictories.includes('boss:boss5')} // @req REQ-TCG-18
                    onSaveDeck={(name, cards) => {
                      const outcome = actions.saveTcgDeck(name, cards); // @req REQ-TCG-09
                      return { accepted: outcome.accepted, refusal: outcome.refusal }; // @req REQ-TCG-15
                    }}
                    onActivateDeck={(deckId) => actions.activateTcgDeck(deckId)} // @req REQ-TCG-09
                    onDeleteDeck={(deckId) => actions.deleteTcgDeck(deckId)} // @req REQ-TCG-09
                  />
                )}
              </div>
            )}
            {gameTab === 'arena' && (
              <ArenaView
                activeDeckCards={arenaDeckCards} // @req REQ-TCG-15, REQ-TCG-14
                defeatedBosses={arenaDefeatedBosses} // @req REQ-TCG-13, REQ-TCG-14
                sealsUnlocked={state.tcg.bossVictories.includes('boss:boss5')} // @req REQ-TCG-19 — parallele Endspiel-Freischaltung
                bountyAvailable={arenaBountyAvailable} // @req REQ-TCG-21, REQ-TCG-14
                gate={gate}
                onStartBattle={() => actions.drawBattleNonce()} // @req REQ-TCG-10
                onClaimVictory={(bossId) => actions.claimBossVictory(bossId)} // @req REQ-TCG-13
                onClaimSeal={(sealId, cards) => actions.claimSealVictory(sealId, cards)} // @req REQ-TCG-19
                onSound={tcgCue}
                onGoDeckbuilder={() => { setGameTab('deck-album'); setDeckSegment('builder'); }} // @req REQ-TCG-14
              />
            )}
            {gameTab === 'arena' && (
              <section data-testid="tcg-arena-stub" className="mx-auto flex h-full max-w-xl flex-col items-center justify-center gap-2 px-4 text-center">
                <p className="text-sm font-semibold text-[#F1F5F9]">Arena</p>
                <p className="text-[11px] text-[#94A3B8]">Deckbau und Bosse folgen in Stufe 2.</p>
              </section>
            )}
            {gameTab === 'merchant' && (
              <MerchantView
                tcgState={state.tcg}
                offers={selectTcgMerchantOffers(state, Date.now())}
                gate={gate}
                onBuyOffer={handleBuyMerchantOffer}
                onCraft={handleCraftTcgCard}
              />
            )}
          </div>
        ) : (
          <CockpitView
            gate={gate}
            onViewChange={setActiveView}
            onOpenDrawer={(kind) =>
              activateDockEntry(
                kind === 'tasks'
                  ? 'cockpit' // @req REQ-TCG-06 — Adapter auf die neue Dock-Domaene
                  : kind === 'stations'
                    ? 'legacy-stations'
                    : kind === 'expeditions'
                      ? 'legacy-expeditions'
                      : kind === 'forge'
                        ? 'legacy-forge'
                        : 'legacy-research',
              )
            }
            initialTab={plannerJumpTab ?? undefined} /* @req REQ-GJ-100, REQ-GJ-110c — Kalender-Einstieg landet im Cockpit-Reiter Woche */
            onInitialTabConsumed={() => setPlannerJumpTab(null)} /* @req REQ-GJ-110c — Anker verbraucht */
            onCelebrate={celebrate}
          />
        )}
      </main>
      <BottomDock
        activeId={
          activeView === 'cockpit' && drawer === null
            ? 'cockpit' // @req REQ-GJ-110c — Cockpit-Heimat
            : activeView === 'game'
              ? gameTab === 'deck-album'
                ? 'deck-album' // @req REQ-TCG-06
                : gameTab // @req REQ-TCG-06 — booster/arena/merchant deckungsgleich
              : ('legacy-stations' as DockId) // @req REQ-TCG-06 — Werkstatt-Kontext: kein Dock-Highlight
        }
        onEntryActivate={activateDockEntry}
        crateReady={state.expedition.status === 'crateReady'}
        legacyExpanded={{
          stations: drawer === 'stations', // @req REQ-GJ-61
          expeditions: drawer === 'expeditions', // @req REQ-GJ-61
          forge: drawer === 'forge', // @req REQ-GJ-61
          research: drawer === 'research', // @req REQ-GJ-61
        }}
        gate={gate}
      />
      {/* Cockpit-Vorschau (Stufe 1): dezente Marken/Booster-Chip-Zeile, klickbar
          in die Chronik; absolute Position, kein Layoutbruch im Cockpit.
          // @req REQ-TCG-08 */}
      {activeView === 'cockpit' && (
        <button
          type="button"
          data-testid="cockpit-tcg-preview"
          onClick={() => activateDockEntry('booster')}
          className={cn(
            'absolute bottom-2 left-3 z-10 flex items-center gap-2 rounded-full border border-[rgba(148,163,184,0.2)] bg-[#121826]/85 px-3 py-1 text-[10px] tabular-nums text-[#94A3B8] backdrop-blur-sm',
            instant ? 'transition-none' : 'transition-colors duration-200 hover:border-[rgba(56,189,248,0.5)] hover:text-[#F1F5F9]',
          )}
        >
          <span className="font-medium text-[#F59E0B]">Marken {Math.floor(state.tcg.marks)}</span>
          <span>Packs {Math.floor(state.tcg.packsOpened)}</span>
          <span>
            {Math.floor(selectTcgCollectionProgress(state).unique)}/{Math.floor(selectTcgCollectionProgress(state).total)}
          </span>
        </button>
      )}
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
      {/* Tages-Einstieg (REQ-GJ-100): ruhiger Kalender-Tueroeffner —
          bewusst NICHT modal-blockierend (Kompatibilitaetsklausel: Point-
          er-Events nur auf der Karte, kein Scrim), damit die Buehnen-
          Messung unbehindert bleibt; Esc und "Spaeter" schliessen immer. */}
      {showDayEntrance && (
        <DayEntrance
          gate={gate}
          dateIso={todayIso}
          onOpenCalendar={openCalendarFromEntrance}
          onDismiss={deferDayEntrance}
        />
      )}
      {/* P11: Multi-Tab-Notiz unten links — nur bei gesetztem Waechter-Flag. // @req REQ-GJ-56 */}
      {foreignConflict && <ForeignTabNote key="foreign-tab-note" gate={gate} />}
      {/* Rang-/Kapitel-Banner (REQ-GJ-77): dezentes Overlay ueber der Buehne,
          ESC-schliessbar, dismissed Keys poppen nie erneut. */}
      <KapitelBanner gate={gate} />
    </div>
  );
}
