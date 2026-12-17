// SkylightSignal — das Dachfenster-Signal (UI-B W5): periodisch zieht ein
// anklickbarer Licht-Streifen durchs Glas — reines Opt-in, Ignorieren hat
// null Nachteil, kein Zaehler, kein Hinweis-Druck. Der Streifen lebt
// INNERHALB der Pane-Clip-Geometrie aus layoutConstants (SKYLIGHT_PANES +
// plateRectToScreen — die Pane-Mathe bleibt unangetastet): ein weicher
// CSS-Gradient-Streifen zieht in ~6 s quer ueber die Scheiben (GPU-
// transform via Framer), mit sanftem Pulsieren der Helligkeit. calm: STARK
// gedaempft (Opacity <= 0.28, langsamer, kein Glow, kein Puls — ruhig),
// balanced/vivid klar sichtbar (Opacity ~0.85, sanfter Glow). Klick
// waehrend des Transit-Fensters: atomare collectSignal-Buchung plus
// Floating-Feedback am Dachfenster plus dezenter Audio-Cue (JamAudio-
// Zentrum in JamRoot; Mute-Gate; calm still). Verpasst: Der Streifen
// verschwindet still — die Engine plant frisch (Tick-Pfad), NACHTEILFREI.
// Tab unsichtbar: kein Rendering (Engine-Sichtbarkeitsregel existiert).
// // @req REQ-GJ-67

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { FloatDeltaEvent } from '../planner/FloatDelta.tsx';
import { FloatDelta } from '../planner/FloatDelta.tsx';
import { selectSignalWindow, useVentureSnapshot } from '../../state/useVentureSnapshot.ts';
import { SKYLIGHT_PANES, plateRectToScreen, type CoverLayout } from './layoutConstants.ts';

/** calm-Transit-Faktor: derselbe Weg, ruhiger begangen (langsamer). // @req REQ-GJ-67 */
const CALM_TRANSIT_FACTOR = 2; // @req REQ-GJ-67
/** calm-Maximal-Deckkraft des Streifens (stark gedaempft, kein Glow). // @req REQ-GJ-67 */
const CALM_OPACITY = 0.22; // @req REQ-GJ-67
/** balanced/vivid-Deckkraft des Streifens (klar sichtbar, sanfter Glow). // @req REQ-GJ-67 */
const LIVELY_OPACITY = 0.85; // @req REQ-GJ-67

export interface SkylightSignalProps {
  lay: CoverLayout | null;
  gate: SenseGate;
  /** Dezenter Audio-Cue nach erfolgreicher Abholung (JamRoot, Mute-Gate). */
  onCollected?: () => void;
}

export function SkylightSignal({ lay, gate, onCollected }: SkylightSignalProps) {
  const { state, actions } = useVentureSnapshot();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [floatEvent, setFloatEvent] = useState<FloatDeltaEvent | null>(null);
  const floatSeq = useRef(0);
  const glowId = useId();
  const bandId = useId();

  const win = selectSignalWindow(state, nowMs);

  // Fenster-Ende-Uhr: EIN Timeout bis zum Ablauf (kein Polling-Marathon) —
  // danach blendet die Ableitung den Streifen still aus; die Engine plant
  // im naechsten Tick frisch (verpasst = verpasst, null Nachteil).
  useEffect(() => {
    if (!win.active || win.startedAtMs === null) return undefined;
    const remaining = Math.max(0, win.startedAtMs + win.windowMs - Date.now());
    const timer = window.setTimeout(() => setNowMs(Date.now()), remaining + 50);
    return () => window.clearTimeout(timer);
  }, [win.active, win.startedAtMs, win.windowMs]);

  const handleCollect = useCallback((): void => {
    const out = actions.collectSignal(); // @req REQ-GJ-67 — atomar; nicht faellig = No-Op
    if (!out.collected) return;
    floatSeq.current += 1;
    setFloatEvent({
      id: floatSeq.current,
      text:
        out.stardust > 0
          ? `+${out.parts} Bauteile · +${out.stardust} Sternenstaub`
          : `+${out.parts} Bauteile`,
    });
    onCollected?.();
  }, [actions, onCollected]);

  if (lay === null) return null;
  const calm = !gate.motion;
  const active = win.active && win.startedAtMs !== null;
  const screens = SKYLIGHT_PANES.map((pane) => plateRectToScreen(lay, pane));
  const minX = Math.min(...screens.map((s) => s.x));
  const maxX = Math.max(...screens.map((s) => s.x + s.w));
  const minY = Math.min(...screens.map((s) => s.y));
  const maxY = Math.max(...screens.map((s) => s.y + s.h));
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const bandW = spanX * 0.55;
  const startX = minX - bandW;
  const endX = maxX + bandW;
  const transitMs = (calm ? win.windowMs * CALM_TRANSIT_FACTOR : win.windowMs) + 400;
  const elapsedMs = active
    ? Math.min(transitMs, Math.max(0, nowMs - (win.startedAtMs ?? nowMs)))
    : 0;
  const opacity = calm ? CALM_OPACITY : LIVELY_OPACITY;

  return (
    <>
      {/* Bewegung quer ueber die Scheiben (~6 s, GPU-transform, negativer
          Delay haelt den Strip im Takt des laufenden Fensters). Rendert nur
          waehrend des aktiven Fensters — verpasst verschwindet der Streifen
          still (Engine plant frisch), Floating und Cue bleiben aber sichtbar. */}
      {active && (
        <svg
          data-testid="skylight-signal-strip"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          viewBox={`0 0 ${lay.drawW.toFixed(2)} ${lay.drawH.toFixed(2)}`}
          style={{ width: lay.drawW, height: lay.drawH, opacity }}
        >
          <defs>
            <clipPath id={`clip-${glowId}`}>
              {screens.map((s, i) => (
                <rect
                  key={SKYLIGHT_PANES[i].id}
                  x={s.x}
                  y={s.y}
                  width={s.w}
                  height={s.h}
                  rx={2}
                />
              ))}
            </clipPath>
            <linearGradient id={`grad-${bandId}`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#38BDF8" stopOpacity="0" />
              <stop offset="0.3" stopColor="#7DD3FC" stopOpacity="0.55" />
              <stop offset="0.5" stopColor="#F1F5F9" stopOpacity="0.75" />
              <stop offset="0.7" stopColor="#7DD3FC" stopOpacity="0.55" />
              <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`grad-${glowId}`} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="#38BDF8" stopOpacity="0" />
              <stop offset="0.5" stopColor="#38BDF8" stopOpacity="0.4" />
              <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g clipPath={`url(#clip-${glowId})`}>
            <motion.g
              initial={{ x: 0 }}
              animate={{ x: endX - startX }}
              transition={{
                duration: transitMs / 1000,
                delay: -(elapsedMs / 1000),
                ease: 'linear',
              }}
            >
              {/* Sanfter Glow-Begleiter (calm: aus — kein Glow, kein Puls). */}
              <rect
                x={startX - bandW * 0.6}
                y={minY - spanY * 0.25}
                width={bandW * 2.2}
                height={spanY * 1.5}
                fill={`url(#grad-${glowId})`}
                opacity={calm ? 0 : 0.5}
              />
              {/* Der klare Licht-Streifen; balanced/vivid pulsiert sanft. */}
              <motion.rect
                x={startX}
                y={minY}
                width={bandW}
                height={spanY}
                rx={2}
                fill={`url(#grad-${bandId})`}
                animate={calm ? undefined : { opacity: [0.7, 1, 0.7] }}
                transition={
                  calm ? undefined : { duration: 2, repeat: Infinity, ease: 'easeInOut' }
                }
              />
            </motion.g>
          </g>
        </svg>
      )}

      {/* Klick-Flaeche ueber dem Scheibenverbund (nur waehrend des Fensters). */}
      {active && (
        <button
          type="button"
          data-testid="skylight-signal"
          aria-label="Dachfenster-Signal abholen"
          onClick={handleCollect}
          className="pointer-events-auto absolute cursor-pointer bg-transparent focus-visible:[outline:2px_solid_#38BDF8] focus-visible:-outline-offset-2"
          style={{ left: minX, top: minY, width: spanX, height: spanY }}
        />
      )}

      {/* Floating-Feedback am Dachfenster (unterhalb der Scheiben) —
          ueberlebt das Fensterende bewusst (Buchung ist bereits passiert). */}
      {floatEvent !== null && (
        <span className="pointer-events-none absolute" style={{ left: minX, top: maxY + 4 }}>
          <FloatDelta event={floatEvent} gate={gate} testid="signal-float" />
        </span>
      )}
    </>
  );
}
