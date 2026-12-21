// DIE WERKSTATT — Buehnen-Szene (Asset-getreu, kein Canvas-Forms-Ersatz):
// Die 7 freigegebenen PNGs SIND die Wahrheit; Ebenen liegen als Images
// uebereinander, Crossfaeden folgen dem senseGate. // @req REQ-GJ-42..46
//
// Dachfenster (REQ-GJ-52): das Sternenfeld wird PER SCHEIBE geclipt —
// vier gemessene Glasscheiben (SKYLIGHT_PANES), je ein eigenes
// preserveAspectRatio="slice"-Bild. Keine gemeinsame Grossbox mehr, keine
// Zwickel, kein schwarzer Balken — die Geometrie IST die Motivtruth.
//
// Phase 2 W1 (REQ-GJ-63): Okafor lebt im zyklischen Animator (OkaforActor),
// vier diegetische Hotspots (Werkbank, Generator, Okafor, Landeplattform)
// tragen die Interaktion und Okafor antwortet mit kontextabhaengigen
// Werkstatt-Gedanken.
//
// Phase 2 W3/W5 (UI-B, REQ-GJ-65/66/67): Die Drohne ist zustandsgesteuert —
// idle (Bob) -> away (EINMALIGE Abflug-Animation ~1 s Richtung Dachfenster
// + Fade, GPU-transform only; calm: harter Wechsel) -> crateReady (Rueck-
// kehr-Landung ~1 s, danach sitzt sie BOBBEND neben der Kiste). Der Rest-
// zeit-Fortschrittssaum lebt an der Rampen-Marke (3-4 px, #38BDF8 -> #F59E0B
// Verlauf; calm: duenner statischer Strich). Die Fundkiste (CrateOnPad) und
// das Dachfenster-Signal (SkylightSignal) sind Kinder der Szene.

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { WerkstattPhase } from '../../engine/ventureTypes.ts';
import type { CrateLoot } from '../../engine/venture/expeditions.ts';
import { shouldWake } from './fxScheduler.ts';
import { ParticlePool } from '../../engine/render/layers/ParticlePool.ts';
import { crateViewportMarginPx, drone as droneParams } from '../../config/jamParameters.ts';
import { DiegeticHotspots } from './DiegeticHotspots.tsx';
import { OkaforActor } from './OkaforActor.tsx';
import { OkaforThought, type OkaforThoughtContext } from './OkaforThought.tsx';
import { CrateOnPad } from '../expedition/CrateOnPad.tsx';
import { SkylightSignal } from './SkylightSignal.tsx';
import { flightProgress01 } from '../expedition/expeditionTexts.ts';
import type { StationId } from '../../engine/ventureTypes.ts';
import {
  BENCH_LAMP,
  DOCK,
  GENERATOR_CORE,
  SKYLIGHT_PANES,
  WORKSHOP_ASSETS,
  CRATE,
  clampedCrateBox,
  coverLayout,
  plateRectToScreen,
  type CoverLayout,
  type CrateBoxFractions,
} from './layoutConstants.ts';

export interface WorkshopFx {
  /** Je echter Completion inkrementiert; der Durchbruch zaehlt separat. */
  completions: number;
  breakthrough: number;
  /**
   * Repair R1/V-1 — monotoner Sitzungs-Zaehler je Kisten-Oeffnung
   * (Zaehler-im-Snapshot-Bruecke; Konsum NUR bei vivid — calm bleibt still).
   */
  crateOpens: number;
}

/** Normalisierte Sternkoordinate fuer das Dachfenster (Azimut/Hoehe). */
export interface ConstellationStar {
  azDeg: number;
  alt01: number;
}

interface WorkshopSceneProps {
  gate: SenseGate;
  phase: WerkstattPhase;
  fx: WorkshopFx;
  /** Echte verdiente Sterne — NUR sichtbar, wenn der Projektor fertig ist. */
  stars?: ReadonlyArray<ConstellationStar>;
  constellationOn?: boolean;
  /** Generator fertig: der Heizkoerper atmet bernsteinfarben (calm: aus). @req REQ-GJ-53 */
  ovenAlive?: boolean;
  /**
   * Werkstatt-Aktivnaht (Phase 5B): WAHR, solange ein Mission-Run laeuft —
   * der Ofen-/Generator-Puls atmet sichtbar SCHNELLER (bestehende Perioden-
   * Parameter skaliert, nur balanced/vivid; calm bleibt vollends statisch).
   * // @req REQ-GJ-107
   */
  missionActive?: boolean; // @req REQ-GJ-107
  /** Expeditions-Zeitstempel-Domain (Drohnen-Flug, Kiste, Saum). // @req REQ-GJ-65 */
  expedition: {
    status: 'idle' | 'away' | 'crateReady';
    launchedAtMs: number | null;
    etaMs: number | null;
  };
  /** „Zur Kiste"-Puls-Sequenz (Drawer): jede Erhoehung pulst EINEN Ring. // @req REQ-GJ-66 */
  cratePulseKey: number;
  /** Kiste geoeffnet: Zeremonie + Cue + FX in JamRoot. // @req REQ-GJ-66 */
  onCrateOpened: (loot: CrateLoot) => void;
  /** Signal-Abholung: dezenter Cue (JamAudio-Zentrum in JamRoot). // @req REQ-GJ-67 */
  onSignalCollected: () => void;
  /** Kontext der Okafor-Gedanken (warm/away/crate). // @req REQ-GJ-63 */
  okaforCtx: OkaforThoughtContext;
  /** Klick-Routing Werkbank/Generator in den Stationen-Drawer. // @req REQ-GJ-63 */
  onOpenStations: (station: StationId) => void;
  /** Landeplattform-Hotspot oeffnet den Expeditionen-Drawer. // @req REQ-GJ-65 */
  onOpenExpeditions: () => void;
}

/** Abflug-/Landungsdauer der Drohne (~1 s, Startwert; calm: sofort). // @req REQ-GJ-65 */
const DRONE_TRANSIT_MS = 1000; // @req REQ-GJ-65
/** Abflug-Steigdistanz in Prozent der Drohnen-Box (Richtung Dachfenster). // @req REQ-GJ-65 */
const DRONE_DEPART_Y_PCT = -140; // @req REQ-GJ-65
const DRONE_DEPART_X_PCT = -70; // @req REQ-GJ-65

/** Ofen-Puls-Perioden in Sekunden (Praesentation, kein Balance-Param). */
const OVEN_PERIOD_BALANCED_S = 4; // Praesentation // @req REQ-GJ-53
const OVEN_PERIOD_VIVID_S = 2.4; // Praesentation // @req REQ-GJ-53
/**
 * Aktiv-Skalierung des Drehantriebs (Phase 5B): laeuft eine Mission, atmet
 * der Generator sichtbar schneller — dieselben Anim-Parameter, verkuerzte
 * Perioden; Praesentionsmass, KEIN Oekonomie-Regler. // @req REQ-GJ-107
 */
const MISSION_DRIVE_SCALE = 1.6; // Praesentation // @req REQ-GJ-107

/** Drohnen-Flugzustand der Buehne (UI-Ableitung der Expeditions-Domain). */
export type DroneFlight = 'parked' | 'departing' | 'gone' | 'landing' | 'seated';

/**
 * Anfangs-Zustand der Drohne: Frisch geladen mit laufendem Flug ist sie
 * schlicht weg (keine nachgeholte Abflug-Animation), mit wartender Kiste
 * sitzt sie ruhig daneben. Reine Funktion (Unit-testbar). // @req REQ-GJ-65
 */
export function initialDroneFlight(status: 'idle' | 'away' | 'crateReady'): DroneFlight {
  if (status === 'away') return 'gone'; // @req REQ-GJ-65
  if (status === 'crateReady') return 'seated'; // @req REQ-GJ-65
  return 'parked';
}

/** Decode-Cache: Remounts laden die grossen Tafeln nie doppelt (Performance). */
const imageCache = new Map<string, Promise<unknown>>();
function loadImage(src: string): Promise<unknown> {
  let p = imageCache.get(src);
  if (!p) {
    p = new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve();
      img.onerror = () => reject(new Error(`Bild unlesbar: ${src}`));
      img.src = src;
    });
    imageCache.set(src, p);
  }
  return p;
}

const POOL_CAP = 96;

/**
 * Dachfenster-Glas: vier Scheiben-Polygone in Screenpixeln, Sternenfeld
 * scheibenweise geclipt, optionales Konstellations-Overlay aus den
 * gespeicherten Sternen. Ohne Projektion bleibt das Glas leer — aber IMMER
 * motivgetreu (der ehemalige Balken ist geometrisch ausgeschlossen).
 * // @req REQ-GJ-52, REQ-GJ-48
 */
function SkylightGlass(props: {
  lay: CoverLayout;
  warmOpacity: number;
  crossMs: number;
  stars: ReadonlyArray<ConstellationStar>;
  constellationOn: boolean;
  twinkle: boolean;
}) {
  const { lay, warmOpacity, crossMs, stars, constellationOn, twinkle } = props;
  const clipId = useId();

  const screens = SKYLIGHT_PANES.map((p) => plateRectToScreen(lay, p));

  // Sterne gleichmaeszig auf die Scheiben verteilt (nach Flaeche gewichtet,
  // deterministisch: Index-Reihenfolge, kein RNG). Lokale UV mit 12% Innenrand.
  const dotRadius = (r: { w: number; h: number }) =>
    Math.max(1, Math.min(2.4, Math.min(r.w, r.h) * 0.1));

  const paneAreas = screens.map((s) => s.w * s.h);
  const areaSum = paneAreas.reduce((a, b) => a + b, 0) || 1;

  const dots: Array<{ cx: number; cy: number; r: number; delay: number; pane: number }> = [];
  if (constellationOn) {
    stars.forEach((st, i) => {
      // Flachenbasierte Pane-Wahl: kumulative Areale, Stern i wandert
      // deterministisch (i * 0.618 Golden-Ratio-Offset) in die Zielscheibe.
      const slot = (i * 0.618) % 1;
      let acc = 0;
      let pane = 0;
      for (let k = 0; k < paneAreas.length; k++) {
        acc += paneAreas[k] / areaSum;
        if (slot <= acc) {
          pane = k;
          break;
        }
      }
      const s = screens[pane];
      const inset = 0.12;
      const u = (((st.azDeg / 360) % 1) + 1) % 1;
      const v = 1 - Math.min(1, Math.max(0, st.alt01));
      dots.push({
        cx: s.x + s.w * (inset + u * (1 - 2 * inset)),
        cy: s.y + s.h * (inset + v * (1 - 2 * inset)),
        r: dotRadius(s),
        delay: (i % 5) * 0.4,
        pane,
      });
    });
  }

  return (
    <svg
      className="absolute inset-0"
      viewBox={`0 0 ${lay.drawW.toFixed(2)} ${lay.drawH.toFixed(2)}`}
      style={{
        width: lay.drawW,
        height: lay.drawH,
        opacity: warmOpacity,
        transitionProperty: 'opacity',
        transitionDuration: `${crossMs}ms`,
        // P10-Fix: Screen-Blending lasst Schwarz verschwinden — das Glas
        // transmittiert LICHT (Sterne), keine opaken Nacht-Flicken. // @req REQ-GJ-52
        mixBlendMode: 'screen',
      }}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          {screens.map((s, i) => (
            <rect key={SKYLIGHT_PANES[i].id} x={s.x} y={s.y} width={s.w} height={s.h} rx={2} />
          ))}
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {screens.map((s, i) => (
          <image
            key={SKYLIGHT_PANES[i].id}
            href={WORKSHOP_ASSETS.starfield}
            x={s.x}
            y={s.y}
            width={s.w}
            height={s.h}
            preserveAspectRatio="xMidYMid slice"
          />
        ))}
        {dots.map((d, i) => (
          <circle
            key={`${SKYLIGHT_PANES[d.pane].id}-dot-${i}`}
            cx={d.cx}
            cy={d.cy}
            r={d.r}
            fill="#E2E8F0"
            opacity={0.55}
            style={
              twinkle
                ? { animation: `wk-twinkle 2.6s ease-in-out ${d.delay}s infinite alternate` }
                : undefined
            }
          />
        ))}
      </g>
      {/* Haarlinien-Rahmen je Scheibe — pinnt das Glas sichtbar ins Motiv. */}
      {screens.map((s, i) => (
        <rect
          key={`${SKYLIGHT_PANES[i].id}-frame`}
          x={s.x}
          y={s.y}
          width={s.w}
          height={s.h}
          rx={2}
          fill="none"
          stroke="rgba(148,163,184,0.18)"
          strokeWidth={1}
        />
      ))}
    </svg>
  );
}

export function WorkshopScene({
  gate,
  phase,
  fx,
  stars = [],
  constellationOn = false,
  ovenAlive = false,
  missionActive = false,
  expedition,
  cratePulseKey,
  onCrateOpened,
  onSignalCollected,
  okaforCtx,
  onOpenStations,
  onOpenExpeditions,
}: WorkshopSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const poolRef = useRef<ParticlePool | null>(null);
  const rafRef = useRef(0);
  // Repair R2/V-2 — stabiler Griff zum aktuell installierten Ticker, damit
  // Burst-Pfade die selbstterminierende Schleife ausserhalb des Draw-Effects
  // wiederbeleben koennen (siehe Draw-Effect unten).
  const loopRef = useRef<(ts: number) => void>(() => {});

  // Sprechblasen-Zaehler der Buehne: jeder Klick auf Okafor erhoeht den
  // Sequenz-Zaehler; die Blase verwaltet Rotation und Auto-Ausblendung
  // selbst. // @req REQ-GJ-63
  const [thoughtSeq, setThoughtSeq] = useState(0);
  const askOkafor = useCallback(() => setThoughtSeq((s) => s + 1), []);

  // Drohnen-Flugzustand (UI-B W3): Zustandsmaschine auf der Expeditions-
  // Status-Kante — Abflug und Landung sind EINMALIGE ~1-s-Animationen,
  // calm wechselt hart. // @req REQ-GJ-65
  const [flight, setFlight] = useState<DroneFlight>(() => initialDroneFlight(expedition.status));
  const prevStatusRef = useRef(expedition.status);
  useEffect(() => {
    const prev = prevStatusRef.current;
    prevStatusRef.current = expedition.status;
    if (prev === expedition.status) return undefined;
    if (expedition.status === 'away') {
      // idle -> away: EINMALIGE Abflug-Animation (~1 s, GPU-transform only);
      // calm: sofortiger harter Wechsel ohne Bewegung. // @req REQ-GJ-65
      if (!gate.motion) {
        setFlight('gone');
        return undefined;
      }
      setFlight('departing');
      const timer = window.setTimeout(() => setFlight('gone'), DRONE_TRANSIT_MS);
      return () => window.clearTimeout(timer);
    }
    if (expedition.status === 'crateReady') {
      // Rueckkehr-Landung (~1 s): Drohne gleitet von oben aufs Pad; danach
      // sitzt sie ruhig BOBBEND neben der Kiste. calm: beide statisch.
      // // @req REQ-GJ-65
      if (!gate.motion) {
        setFlight('seated');
        return undefined;
      }
      setFlight('landing');
      const timer = window.setTimeout(() => setFlight('seated'), DRONE_TRANSIT_MS);
      return () => window.clearTimeout(timer);
    }
    setFlight('parked');
    return undefined;
  }, [expedition.status, gate.motion]);

  // Rampen-Saum-Uhr: nur waehrend eines laufenden Flugs tickt eine schlanke
  // 500-ms-Uhr fuer die Fuellung (verstrichene Zeit 0 -> 100 %). Der Store
  // notifiziert nicht je Sekunde — die Ableitung lebt hier. // @req REQ-GJ-65
  const [seamNowMs, setSeamNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (expedition.status !== 'away') return undefined;
    setSeamNowMs(Date.now());
    const timer = window.setInterval(() => setSeamNowMs(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [expedition.status]);
  const seamProgress01 = flightProgress01(expedition.launchedAtMs, expedition.etaMs, seamNowMs);

  // @req REQ-GJ-53 — Reanimation der FX-Zeichenschleife. Beide Burst-Pfade
  // (fx-Edges + workshop:sparkburst) beraten sich hier: Nur wenn kein Frame
  // haengt (Token frei), wird GENAU EIN neuer Frame bewaffnet; der laufende
  // Loop bleibt unberuehrt, seine Leerlauf-Selbstterminierung bleibt Gesetz.
  // "calm konsumiert nie" — Beratungsorte liegen allein hinter gate.particles >= 2.
  const wakeFx = useCallback((queued: number) => {
    if (!shouldWake(rafRef.current !== 0, queued)) return;
    rafRef.current = requestAnimationFrame((ts) => loopRef.current(ts));
  }, []);

  const [ready, setReady] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [lay, setLay] = useState<CoverLayout | null>(null);

  // Warmbild kuenftig ueber `generator >= 1` (Kapitel 1) statt altem
  // Phasen-Durchbruch — die alte Zeremonien-Phase entfaellt ersatzlos.
  const warm = phase !== 'coldEmergency';
  const crossMs = gate.transitionMs;

  // --- Preload (alle 6 Quellen) + Deckflaechen-Fitting ------------------------
  useEffect(() => {
    let alive = true;
    void Promise.all(Object.values(WORKSHOP_ASSETS).map(loadImage))
      .then(() => {
        if (alive) setReady(true);
      })
      .catch(() => {
        if (alive) setReady(true); // Szene bleibt trotzdem betretbar
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    const fit = () => {
      const cw = el.clientWidth;
      const ch = el.clientHeight;
      // EINZIGE Cover-Herleitung des Raums — Szene und Clips teilen
      // dieselbe Funktion (REQ-GJ-52: Deckflaeche und Oeffnung skalieren
      // ZWINGEND gemeinsam).
      const l = coverLayout(cw, ch);
      setLay(l);
      setBox({ w: Math.ceil(l.drawW), h: Math.ceil(l.drawH) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // --- Vivid-Partikelimpuls ueber den BESTEHENDEN Pool -----------------------
  const lastFx = useRef({ c: 0, b: 0, k: 0 });
  useEffect(() => {
    if (gate.particles < 2) {
      lastFx.current = { c: fx.completions, b: fx.breakthrough, k: fx.crateOpens };
      return;
    }
    if (!poolRef.current) poolRef.current = new ParticlePool(POOL_CAP);
    const pool = poolRef.current;
    const now = performance.now();
    // Repair R2/V-2 — frisch enqueuet Sprites zaehlen, um die Schleife ggf.
    // exakt einmal pro Enqueue-Kante zu wecken (Guard-Token: rafRef).
    let freshSpawns = 0;
    if (fx.completions > lastFx.current.c) {
      for (let i = 0; i < 18; i++) {
        pool.spawn('ember', BENCH_LAMP.cx * box.w, BENCH_LAMP.cy * box.h, now, {
          ttl: 720,
          speed: 90,
          size: 2.4,
          dirDeg: -90,
          spreadDeg: 55,
        });
      }
      lastFx.current.c = fx.completions;
      freshSpawns += 18;
    }
    if (fx.breakthrough > lastFx.current.b) {
      for (let i = 0; i < 30; i++) {
        pool.spawn('ember', GENERATOR_CORE.cx * box.w, GENERATOR_CORE.cy * box.h, now, {
          ttl: 950,
          speed: 120,
          size: 2.8,
          dirDeg: -90,
          spreadDeg: 70,
        });
      }
      window.setTimeout(() => {
        if (!poolRef.current) return;
        for (let i = 0; i < 22; i++) {
          poolRef.current.spawn('spark', DOCK.padCx * box.w, DOCK.hoverCy * box.h, performance.now(), {
            ttl: 800,
            speed: 80,
            size: 2.2,
            dirDeg: -90,
            spreadDeg: 40,
          });
        }
        // Verzoegerter Volley: bis hierhin darf die Schleife schon verhungert sein.
        wakeFx(22);
      }, 600);
      lastFx.current.b = fx.breakthrough;
      freshSpawns += 30;
    }
    // Repair R1/V-1 — Kisten-Burst: Steig-Kante des Sitzungs-Zaehlers loest
    // den Impuls an der LANDGPLATTFORM aus (gleiches Prinzip wie Completion).
    if (fx.crateOpens > lastFx.current.k) {
      for (let i = 0; i < 16; i++) {
        pool.spawn('ember', DOCK.padCx * box.w, DOCK.hoverCy * box.h, now, {
          ttl: 760,
          speed: 88,
          size: 2.3,
          dirDeg: -90,
          spreadDeg: 52,
        });
      }
      lastFx.current.k = fx.crateOpens;
      freshSpawns += 16;
    }
    if (freshSpawns > 0) wakeFx(freshSpawns);
  }, [fx, gate.particles, box]);

  // Eigener kleiner Draw-Loop nur solange vivide Funken leben.
  useEffect(() => {
    if (gate.particles < 2) return undefined;
    const canvas = fxCanvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(box.w * dpr));
    canvas.height = Math.max(1, Math.round(box.h * dpr));
    ctx.scale(dpr, dpr);
    let stopped = false;
    let last = performance.now();
    const loop = (ts: number) => {
      if (stopped) return;
      const dt = Math.min(0.05, (ts - last) / 1000);
      last = ts;
      const pool = poolRef.current;
      if (!pool) return;
      pool.update(ts, dt, gate.motion);
      ctx.clearRect(0, 0, box.w, box.h);
      pool.draw(ctx, ts, { accent: '#38BDF8', reward: '#F59E0B', textSecondary: '#94A3B8' });
      if (pool.particles.some((p) => p.alive) || pool.floats.some((f) => f.alive)) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        rafRef.current = 0;
      }
    };
    // Repair R2/V-2 — der lebende Ticker wird publik gemacht, damit wakeFx
    // nach natuerlicher Selbstterminierung denselben Schritt fortsetzen kann.
    loopRef.current = loop;
    if (rafRef.current === 0) rafRef.current = requestAnimationFrame(loop);
    return () => {
      stopped = true;
      if (rafRef.current !== 0) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, [gate.particles, gate.motion, box]);

  // Werkstueck-Funken (vivid): die Hotspot-Ebene funkt normierte Anker;
  // HIER — und nur hier — antwortet der szeneeigene ParticlePool. @req REQ-GJ-51
  useEffect(() => {
    if (gate.particles < 2) return undefined;
    const onBurst = (ev: Event) => {
      const detail = (ev as CustomEvent<{ hx?: string }>).detail;
      const anchor = detail?.hx === 'werkbank' ? BENCH_LAMP : GENERATOR_CORE;
      const pool = poolRef.current;
      if (!pool) return;
      const now = performance.now();
      for (let i = 0; i < 14; i++) {
        pool.spawn('ember', anchor.cx * box.w, anchor.cy * box.h, now, {
          ttl: 640,
          speed: 85,
          size: 2.2,
          dirDeg: -90,
          spreadDeg: 60,
        });
      }
      // @req REQ-GJ-53 — Funkenschlag reanimiert die Schleife bei Bedarf.
      wakeFx(14);
    };
    window.addEventListener('workshop:sparkburst', onBurst);
    return () => window.removeEventListener('workshop:sparkburst', onBurst);
  }, [gate.particles, box]);

  const pct = useCallback((v: number) => `${(v * 100).toFixed(3)}%`, []);

  const droneSize = pct(DOCK.sizeFrac);
  const droneBaseLeft = pct(DOCK.padCx - DOCK.sizeFrac / 2);
  const droneBaseTop = pct(DOCK.hoverCy - DOCK.sizeFrac / 2);

  // Bugfix „Kiste liess sich nicht oeffnen“ (REP-1): Bei schmalen Viewports
  // liegt die Cover-Tafel BREITER als die Buehne (negatives offX) — der
  // Kisten-Anker rutschte samt Klickzone aus dem Viewport. Die Box wird nun
  // horizontal geklemmt (mind. crateViewportMarginPx Luft je Seite, Schwell-
  // wert allein in jamParameters); Desktop-Layouts bleiben unveraendert.
  // // @req REQ-GJ-66
  const crateBox = useMemo<CrateBoxFractions>(() => {
    if (lay === null) {
      return { left: CRATE.cx - CRATE.w / 2, top: CRATE.bottomY - CRATE.h, width: CRATE.w, height: CRATE.h };
    }
    return clampedCrateBox({
      offX: lay.offX,
      drawW: lay.drawW,
      viewW: lay.drawW + 2 * lay.offX,
      marginPx: crateViewportMarginPx,
    });
  }, [lay]);

  const bloomCommon = 'pointer-events-none absolute rounded-full blur-2xl';

  const sceneLabel = warm
    ? expedition.status === 'away'
      ? 'Die Werkstatt in warmem Bernsteinlicht. Okafor an der Werkbank, die Drohne ist unterwegs.'
      : 'Die Werkstatt in warmem Bernsteinlicht. Okafor an der Werkbank, Sammeldrohne am Andockplatz.'
    : 'Die Werkstatt im kuehlen Notstromlicht. Okafor an der Werkbank.';

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[#0B0F17]"
      role="img"
      aria-label={sceneLabel}
    >
      <style>{`@keyframes wk-drone-bob { from { transform: translateY(${-droneParams.bobPx}px); } to { transform: translateY(${droneParams.bobPx}px); } }
@keyframes wk-twinkle { from { opacity: 0.35; } to { opacity: 0.95; } }
@keyframes wk-oven-bal { 0%, 100% { opacity: 0.34; } 50% { opacity: 0.58; } }
@keyframes wk-oven-vivid { 0%, 100% { opacity: 0.42; } 50% { opacity: 0.78; } }
@keyframes wk-sheen-a { 0% { transform: translateX(-120%) skewX(-14deg); } 100% { transform: translateX(560%) skewX(-14deg); } }
@keyframes wk-sheen-b { 0% { transform: translateX(560%) skewX(-14deg); } 100% { transform: translateX(-120%) skewX(-14deg); } }`}</style>
      <div
        className={`absolute transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
        style={
          box.w > 0
            ? {
                width: box.w,
                height: box.h,
                left: '50%',
                top: '50%',
                marginLeft: -box.w / 2,
                marginTop: -box.h / 2,
              }
            : undefined
        }
      >
        {/* Notstromtafel (Grundzustand) */}
        <img
          src={WORKSHOP_ASSETS.emergencyPlate}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full select-none"
          style={{
            opacity: warm ? 0 : 1,
            transitionProperty: 'opacity',
            transitionDuration: `${crossMs}ms`,
            transitionTimingFunction: 'ease-in-out',
          }}
        />
        {/* Bernsteintafel (deckungsgleicher Zwilling) darueber geblendet */}
        <img
          src={WORKSHOP_ASSETS.warmPlate}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full select-none"
          style={{
            opacity: warm ? 1 : 0,
            transitionProperty: 'opacity',
            transitionDuration: `${crossMs}ms`,
            transitionTimingFunction: 'ease-in-out',
          }}
        />

        {/* Dachfenster: scheibenweise geclippte Glasebene (siehe Header). */}
        {lay && (
          <SkylightGlass
            lay={lay}
            warmOpacity={warm ? 0.28 : 0.95}
            crossMs={crossMs}
            stars={stars}
            constellationOn={constellationOn}
            twinkle={gate.particles >= 2 && gate.motion}
          />
        )}

        {/* Erwachens-Bloom: Lampe + Generator (calm bekommt reine Opacity-Stufen) */}
        <div
          className={bloomCommon}
          style={{
            left: pct(BENCH_LAMP.cx - BENCH_LAMP.r),
            top: pct(BENCH_LAMP.cy - BENCH_LAMP.r),
            width: pct(BENCH_LAMP.r * 2),
            height: pct(BENCH_LAMP.r * 2),
            background: 'radial-gradient(circle, rgba(245,158,11,0.55) 0%, rgba(245,158,11,0) 70%)',
            opacity: warm ? 0.85 : 0,
            transitionProperty: 'opacity',
            transitionDuration: `${crossMs}ms`,
          }}
        />
        <div
          className={bloomCommon}
          style={{
            left: pct(GENERATOR_CORE.cx - GENERATOR_CORE.r),
            top: pct(GENERATOR_CORE.cy - GENERATOR_CORE.r),
            width: pct(GENERATOR_CORE.r * 2),
            height: pct(GENERATOR_CORE.r * 2),
            background: 'radial-gradient(circle, rgba(245,158,11,0.4) 0%, rgba(245,158,11,0) 72%)',
            opacity: warm ? 0.7 : 0,
            transitionProperty: 'opacity',
            transitionDuration: `${crossMs}ms`,
          }}
        />

        {/* Ofen-Puls: langsamer radialer Glow am Heizkoerper-Motiv — balanced
            Periode ~4s, vivid kraeftiger+schneller, calm AUS. Phase 5B: laeuft
            eine Mission, atmet der Drehantrieb SICHTBAR schneller (bestehende
            Periodenparameter verkuerzt skaliert, nur balanced/vivid; calm
            bleibt vollends statisch). // @req REQ-GJ-53, REQ-GJ-107 */}
        <div
          className={bloomCommon}
          style={{
            left: pct(GENERATOR_CORE.cx - GENERATOR_CORE.r * 1.15),
            top: pct(GENERATOR_CORE.cy - GENERATOR_CORE.r * 1.15),
            width: pct(GENERATOR_CORE.r * 2.3),
            height: pct(GENERATOR_CORE.r * 2.3),
            background: 'radial-gradient(circle, rgba(245,158,11,0.5) 0%, rgba(245,158,11,0) 70%)',
            opacity: ovenAlive && warm && gate.motion ? 0.45 : 0,
            animation:
              ovenAlive && warm && gate.motion
                ? gate.particles >= 2
                  ? `wk-oven-vivid ${(OVEN_PERIOD_VIVID_S / (missionActive ? MISSION_DRIVE_SCALE : 1)).toFixed(2)}s ease-in-out infinite`
                  : `wk-oven-bal ${(OVEN_PERIOD_BALANCED_S / (missionActive ? MISSION_DRIVE_SCALE : 1)).toFixed(2)}s ease-in-out infinite`
                : undefined,
          }}
        />

        {/* LICHTREFLEXE (nur vivid, nur warm): zwei wandernde weiche Streifen
            ueber der Warmplatte, maskiert auf die Tafel, GPU-transform only. */}
        {gate.particles >= 2 && gate.motion && warm && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <span
              className="absolute top-[-10%] h-[120%] w-[16%]"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(241,245,249,0.055), transparent)',
                animation: 'wk-sheen-a 9s ease-in-out infinite',
              }}
            />
            <span
              className="absolute top-[-10%] h-[120%] w-[10%]"
              style={{
                background: 'linear-gradient(90deg, transparent, rgba(241,245,249,0.04), transparent)',
                animation: 'wk-sheen-b 13s ease-in-out infinite',
              }}
            />
          </div>
        )}

        {/* Okafor: zyklischer Zustandsautomat bench -> walk -> bench; Pose-
            Wechsel blenden weich ueber (0,35 s), calm bleibt an der Bank.
            // @req REQ-GJ-63 */}
        <OkaforActor gate={gate} />

        {/* Sammeldrohne, zustandsgesteuert (UI-B W3): idle bobbt sie am
            Andockplatz; beim Start steigt sie EINMALIG ~1 s Richtung Dach-
            fenster und blendet aus (GPU-transform only; calm: harter
            Wechsel); bei der Rueckkehr gleitet sie aufs Pad und sitzt
            danach ruhig BOBBEND neben der Fundkiste. // @req REQ-GJ-65 */}
        {flight !== 'gone' && (
          <div
            data-testid="drone-flight"
            data-drone-flight={flight}
            className="absolute"
            style={{
              left: droneBaseLeft,
              top: droneBaseTop,
              width: droneSize,
              height: droneSize,
            }}
          >
            {flight === 'departing' ? (
              <motion.img
                src={WORKSHOP_ASSETS.drone}
                alt=""
                draggable={false}
                className="h-full w-full object-contain"
                initial={{ opacity: 1, x: 0, y: 0 }}
                animate={{ opacity: 0, x: `${DRONE_DEPART_X_PCT}%`, y: `${DRONE_DEPART_Y_PCT}%` }}
                transition={{ duration: DRONE_TRANSIT_MS / 1000, ease: 'easeIn' }}
              />
            ) : flight === 'landing' ? (
              <motion.img
                src={WORKSHOP_ASSETS.drone}
                alt=""
                draggable={false}
                className="h-full w-full object-contain"
                initial={{ opacity: 0, y: `${DRONE_DEPART_Y_PCT}%` }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: DRONE_TRANSIT_MS / 1000, ease: 'easeOut' }}
              />
            ) : (
              <img
                src={WORKSHOP_ASSETS.drone}
                alt=""
                draggable={false}
                className="h-full w-full object-contain"
                style={{
                  animation: gate.motion
                    ? `wk-drone-bob ${droneParams.bobMs}ms ease-in-out infinite alternate`
                    : undefined,
                }}
              />
            )}
          </div>
        )}

        {/* Restzeit-Fortschrittssaum an der rechten Rampen-Kante (nur
            waehrend away): 3-4 px hohe Leiste, Fuellung = verstrichene Zeit
            (0 -> 100 %), #38BDF8 -> #F59E0B Verlauf; calm zeigt dieselbe
            Information als duennen statischen Strich ohne Farbverlauf.
            Kein Zahlenbadge — die Laenge spricht. // @req REQ-GJ-65 */}
        {expedition.status === 'away' && (
          <div
            data-testid="ramp-seam"
            aria-hidden="true"
            className="absolute"
            style={{
              left: pct(DOCK.padCx - 0.07),
              top: pct(DOCK.padCy + 0.028),
              width: pct(0.14),
              height: gate.motion ? 4 : 2,
              borderRadius: 2,
              background: 'rgba(148,163,184,0.18)',
            }}
          >
            <div
              data-testid="ramp-seam-fill"
              style={{
                width: `${Math.round(Math.min(1, Math.max(0, seamProgress01)) * 100)}%`,
                height: '100%',
                borderRadius: 2,
                background: gate.motion
                  ? 'linear-gradient(90deg, #38BDF8, #F59E0B)'
                  : '#38BDF8',
                opacity: 0.8,
                transition: gate.motion ? 'width 500ms linear' : 'none',
              }}
            />
          </div>
        )}

        {/* Vivid-Partikelebene (einzige Partikelquelle: der bestaendige Pool) */}
        <canvas
          ref={fxCanvasRef}
          data-wk-fx="particle-pool"
          className="pointer-events-none absolute inset-0"
          style={{ width: box.w, height: box.h }}
        />

        {/* Diegetische Hotspots + Sprechblasen: die einzige Interaktions-
            Schicht ueber der Buehne (unsichtbare Buttons, warmer Lichtsaum
            bei Hover/Fokus). // @req REQ-GJ-63 */}
        <DiegeticHotspots
          gate={gate}
          onOpenStations={onOpenStations}
          onOkaforAsk={askOkafor}
          onLandingPad={onOpenExpeditions}
        />
        <OkaforThought seq={thoughtSeq} ctx={okaforCtx} gate={gate} />

        {/* Dachfenster-Signal (UI-B W5): klickbarer Licht-Streifen waehrend
            des Transit-Fensters — rendert sich selbst null, wenn keins
            laeuft. // @req REQ-GJ-67 */}
        <SkylightSignal lay={lay} gate={gate} onCollected={onSignalCollected} />

        {/* Wartende Fundkiste auf dem Pad (NEBEN der Drohne) — erst NACH der
            Hotspot-Schicht, damit ihr Klick gewinnt. // @req REQ-GJ-65, REQ-GJ-66 */}
        {expedition.status === 'crateReady' && (
          <CrateOnPad gate={gate} pulseKey={cratePulseKey} onOpened={onCrateOpened} box={crateBox} />
        )}
      </div>
    </div>
  );
}
