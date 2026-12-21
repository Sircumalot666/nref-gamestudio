// OkaforActor — der lebendige Werkstatt-Bewohner (Phase 2 W1): zyklischer
// Zustandsautomat bench -> walk -> bench, getrieben von EINER animierbaren
// rAF-Uhr (requestAnimationFrame-Timestamps, kein Intervall-Monster). Die
// reine Frame-Berechnung ist eine seiteneffektfreie Funktion (Fake-Clock-
// testbar in __tests__/okaforActor.test.ts); die Komponente schreibt nur
// Pose-Wechsel in den React-Zustand und verschiebt/spiegelt den Rest direkt
// am DOM-Ref (kein State-Churn pro Frame). Gang: okafor-strolling-profile.png
// wandert von der Werkbank Richtung Raummitte und zurueck (ease-in-out,
// Korridorweite aus layoutConstants); die Laufrichtung ist NUR eine
// horizontale Spiegelung via scaleX(-1) bei Rechts-Lauf — das Profil-Sprite
// wird nie zweit-asset-gespiegelt. Pose-Wechsel blenden weich ueber
// (350 ms, balanced/vivid). calm: KEIN Loop, KEIN Pose-Wechsel, null
// Bewegung — Okafor bleibt an der Werkbank (Stillstand-Gesetz); die
// jamParameters-Startwerte werden im calm-Modus komplett ignoriert.
// // @req REQ-GJ-63

import { useEffect, useRef, useState } from 'react';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { okafor } from '../../config/jamParameters.ts';
import {
  clampToCorridor,
  OKAFOR,
  OKAFOR_WALK,
  PLATE_RATIO,
  WORKSHOP_ASSETS,
} from './layoutConstants.ts';

/** Pose des Zustandsautomaten. */
export type OkaforPose = 'bench' | 'walking';

/** Reine Zeitgeometrie des Zyklus (jamParameters + Tafel-Korridor). */
export interface OkaforTiming {
  benchMs: number;
  walkMs: number;
  workCx: number;
  spanCx: number;
}

/** Ein Frame des Animators: Pose, Tafelposition, Laufrichtung, Spiegelung. */
export interface OkaforFrame {
  pose: OkaforPose;
  cx: number;
  dir: -1 | 0 | 1;
  mirrored: boolean;
}

/** Standard-Timing aus Konfiguration + Layout (eine Quelle der Wahrheit). */
export function okaforTiming(): OkaforTiming {
  return {
    benchMs: okafor.benchMs,
    walkMs: okafor.walkMs,
    workCx: OKAFOR.workCx,
    spanCx: OKAFOR_WALK.spanCx,
  };
}

/** Ease-in-out auf [0,1] (weicher An- und Abstieg des Gangs). */
export function easeInOut01(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

/**
 * Reine Frame-Funktion: elapsedMs gegen den Zyklus benchMs + walkMs. Ohne
 * motion (calm/Reduziert-Wunsch) bleibt der Frame IMMER an der Werkbank,
 * egal wie weit die Uhr laeuft. Die Rueckgabe ist deterministisch: cx
 * pendelt monoton hinaus und zurueck, dir ist +1 im Hingang, -1 im Rueckgang
 * (Wendepunkt eindeutig -1), mirrored folgt rein aus der Laufrichtung.
 */
export function okaforFrame(elapsedMs: number, timing: OkaforTiming, motion: boolean): OkaforFrame {
  const benchFrame: OkaforFrame = { pose: 'bench', cx: timing.workCx, dir: 0, mirrored: false };
  if (!motion || timing.benchMs <= 0 || timing.walkMs <= 0) return benchFrame;
  const cycle = timing.benchMs + timing.walkMs;
  const e = (((Math.max(0, elapsedMs) % cycle) + cycle) % cycle);
  if (e < timing.benchMs) return benchFrame;
  const t = Math.min(1, (e - timing.benchMs) / timing.walkMs);
  if (t >= 1) return benchFrame;
  const p = t < 0.5 ? easeInOut01(t * 2) : easeInOut01((1 - t) * 2);
  const dir: 1 | -1 = t < 0.5 ? 1 : -1;
  return { pose: 'walking', cx: timing.workCx + timing.spanCx * p, dir, mirrored: dir === 1 };
}

/**
 * Dev-Testhaken (harmlos im Produkt, dokumentierter Testpfad): der
 * Query-Parameter `okaforForceWalk=1` startet den Zyklus im Hingang,
 * `&okaforWalkDir=back` im Rueckgang — der Playwright-Smoke prueft
 * Pose-Attribut und Spiegelung deterministisch, ohne 60 s Realzeit.
 * // @req REQ-GJ-63
 */
export function okaforWalkOffset(timing: OkaforTiming): number {
  const g = globalThis as { location?: { search?: string } };
  const search = g.location?.search;
  if (search === undefined || search === '') return 0;
  const params = new URLSearchParams(search);
  if (params.get('okaforForceWalk') !== '1') return 0;
  return params.get('okaforWalkDir') === 'back'
    ? timing.benchMs + timing.walkMs / 2
    : timing.benchMs;
}

/** TranslateX in Prozent der Actor-Boxbreite (CSS-% referenzieren die
 *  Elementbreite; die Tafelbreite steckt im PLATE_RATIO-Faktor). */
function frameTransform(frame: OkaforFrame, timing: OkaforTiming): string {
  const shiftPct = ((frame.cx - timing.workCx) * PLATE_RATIO * 100) / OKAFOR.heightFrac;
  return `translateX(${shiftPct.toFixed(3)}%) scaleX(${frame.mirrored ? -1 : 1})`;
}

export function OkaforActor({ gate, missionActive = false }: { gate: SenseGate; missionActive?: boolean }) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [pose, setPose] = useState<OkaforPose>('bench');
  const lastRef = useRef<OkaforFrame>({ pose: 'bench', cx: OKAFOR.workCx, dir: 0, mirrored: false });

  // EINE rAF-Uhr, nur solange Bewegung erlaubt UND keine Mission laeuft;
  // beim Abraum sauber abgebrochen. calm haelt den Initialzustand (Bank)
  // ohne Loop. Phase 5B: missionActive sperrt Okafor ARBEITEND an die
  // Station — derselbe Bench-Zustand, derselbe Sprite, derselbe weiche
  // 350-ms-Crossfade zurueck; calm erlebt denselben Wechsel rein statisch
  // (Positionswechsel ohne jede Bewegung). // @req REQ-GJ-63, REQ-GJ-107
  useEffect(() => {
    const root = rootRef.current;
    const timing = okaforTiming();
    const applyFrame = (frame: OkaforFrame): void => {
      // W4 (REQ-GJ-114): JEDER Frame — Bench-Lock wie Gang — wird strikt in
      // den freien Boden-Korridor geklemmt; niemals Bank-/Sockelgrafik.
      const grounded = clampToCorridor(frame.cx);
      const clamped: OkaforFrame = { ...frame, cx: grounded.cx };
      lastRef.current = clamped;
      if (root !== null) root.style.transform = frameTransform(clamped, timing);
      setPose((prev) => (prev === clamped.pose ? prev : clamped.pose));
    };
    const cycling = gate.motion && !missionActive; // @req REQ-GJ-107 — Mission sperrt den Zyklus
    if (!cycling) {
      applyFrame({ pose: 'bench', cx: timing.workCx, dir: 0, mirrored: false });
      return undefined;
    }
    const offset = okaforWalkOffset(timing);
    let raf = 0;
    let start: number | null = null;
    const loop = (ts: number): void => {
      if (start === null) start = ts;
      const frame = okaforFrame(ts - start + offset, timing, true);
      if (
        frame.pose !== lastRef.current.pose ||
        frame.mirrored !== lastRef.current.mirrored ||
        Math.abs(frame.cx - lastRef.current.cx) > 1e-6
      ) {
        applyFrame(frame);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [gate.motion, missionActive]);

  const crossMs = 350;
  const okaforHeight = `${OKAFOR.heightFrac * 100}%`;
  const okaforLeft = `${(OKAFOR.workCx - OKAFOR.heightFrac / 2) * 100}%`;
  const okaforBottom = `${(1 - OKAFOR.footY) * 100}%`;

  return (
    <div
      ref={rootRef}
      data-testid="okafor-actor"
      data-okafor-pose={pose}
      className="absolute"
      style={{
        left: okaforLeft,
        bottom: okaforBottom,
        height: okaforHeight,
        aspectRatio: '1 / 1',
      }}
    >
      <img
        src={WORKSHOP_ASSETS.okaforWorking}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-contain object-bottom"
        style={{
          opacity: pose === 'bench' ? 1 : 0,
          transitionProperty: 'opacity',
          transitionDuration: `${crossMs}ms`,
        }}
      />
      <img
        src={WORKSHOP_ASSETS.okaforStrolling}
        alt=""
        draggable={false}
        className="absolute inset-0 h-full w-full object-contain object-bottom"
        style={{
          opacity: pose === 'walking' ? 1 : 0,
          transitionProperty: 'opacity',
          transitionDuration: `${crossMs}ms`,
        }}
      />
    </div>
  );
}
