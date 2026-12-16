// HotspotLayer — UNSICHTBARE Aktivzonen ueber den Buehnen-Motiven plus die
// zwei lebendigen Gegenstaende (Werkstueck, Okafor-Gedanke). Bewusst knopflos
// im Bild: nur Fokusring bei Tastaturnutzung, sonst schweigt die Ebene.
// Geometrie teil die EINE Cover-Herleitung aus layoutConstants (REQ-GJ-52).
// // @req REQ-GJ-48, REQ-GJ-49, REQ-GJ-50, REQ-GJ-51

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import {
  HOTSPOTS,
  coverLayout,
  plateRectToScreen,
  type CoverLayout,
  type HotspotId,
} from './layoutConstants.ts';

/** Deutschsprachige, werkatmuechtige Okafor-Gedaanken (mind. 6 Varianten). */
const OKAFOR_THOUGHTS = [
  'Sie brummt schoen, die Maschine.',
  'Langsam arbeitet am besten.',
  'Ich halt dir die Stellung.',
  'Feines Stueck Holz heute.',
  'Pause gehoert auch zum Werk.',
  'Der Ofen mag dich.',
] as const;

const THOUGHT_VISIBLE_MS = 4000;

export interface HotspotLayerProps {
  gate: SenseGate;
  /** Landeplattform erst nach fertigem Generator aktivierbar. @req REQ-GJ-48 */
  platformUnlocked: boolean;
  /** Gluehendes Werkstueck liegt bereit? (Snapshot-Polling, kein Eigентimer.) */
  loosePiecePresent: boolean;
  /** Sesseleck geschmueckt? (Kanne + Leselicht sichtbar.) @req REQ-GJ-48 */
  cozyDone: boolean;
  /** Fundkiste wartet auf der Plattform. @req REQ-GJ-50 */
  cratePending: boolean;
  onSpot: (id: HotspotId) => void;
  /** Werkstueck eingesammelt (Engine-Transition passiert im Aufrufer). */
  onCollectPiece: () => void;
}

/** Sanfte Fokusraffinesee — der EINZIGE sichtbare Zustand dieser Ebene. */
const SPOT_FOCUS =
  'focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-1 focus-visible:outline-[#38BDF8]/50 rounded-lg';

export function HotspotLayer({
  gate,
  platformUnlocked,
  loosePiecePresent,
  cratePending,
  onSpot,
  onCollectPiece,
}: HotspotLayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [lay, setLay] = useState<CoverLayout | null>(null);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return undefined;
    const fit = () => setLay(coverLayout(el.clientWidth, el.clientHeight));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // --- Okafor-Gedanke: Rotation ohne Sofortwiederholung (Component-State). ---
  const [thoughtIdx, setThoughtIdx] = useState<number | null>(null);
  const lastThought = useRef<number>(-1);
  const hideTimer = useRef<number>(0);

  const speakOkafor = useCallback(() => {
    let next = Math.floor(Math.random() * OKAFOR_THOUGHTS.length);
    if (next === lastThought.current) next = (next + 1) % OKAFOR_THOUGHTS.length;
    lastThought.current = next;
    setThoughtIdx(next);
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setThoughtIdx(null), THOUGHT_VISIBLE_MS);
  }, []);

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  // --- Werkstueck: Einschamm-Geste mit Reizstaffel (kein eigener Timer). -----
  const [piecePuff, setPiecePuff] = useState(0);
  const collectPiece = useCallback(() => {
    if (!loosePiecePresent) return;
    onCollectPiece();
    if (gate.particles >= 2 && gate.motion) {
      // vivid: Funkenimpuls — der SZENE-eigene ParticlePool antwortet.
      window.dispatchEvent(
        new CustomEvent('workshop:sparkburst', { detail: { hx: 'werkbank' } }),
      );
      setPiecePuff((n) => n + 1);
    } else if (gate.motion) {
      setPiecePuff((n) => n + 1); // balanced: sanfter Glow-Puff
    }
    // calm: reiner Statuswechsel, keine Bewegung.
  }, [loosePiecePresent, onCollectPiece, gate.particles, gate.motion]);

  const spotStyle = useMemo(() => {
    if (!lay) return undefined;
    return (id: HotspotId) => {
      const hs = HOTSPOTS[id];
      const r = plateRectToScreen(lay, {
        x: hs.cx - hs.rw,
        y: hs.cy - hs.rh,
        w: hs.rw * 2,
        h: hs.rh * 2,
      });
      return { left: r.x, top: r.y, width: r.w, height: r.h };
    };
  }, [lay]);

  const bubblePos = useMemo(() => {
    if (!lay) return null;
    const hs = HOTSPOTS.okafor;
    const r = plateRectToScreen(lay, { x: hs.cx - hs.rw, y: hs.cy - hs.rh, w: hs.rw * 2, h: hs.rh * 2 });
    return { x: r.x + r.w / 2, yAbove: r.y - 10 };
  }, [lay]);

  const motionShort = gate.motion ? 0.25 : 0;

  return (
    <div ref={hostRef} className="pointer-events-none absolute inset-0 z-[5]" data-hotspot-plane="">
      {lay && spotStyle && (
        <>
          {(Object.keys(HOTSPOTS) as HotspotId[]).map((id) => {
            const disabled = id === 'landeplattform' && !platformUnlocked;
            return (
              <button
                key={id}
                type="button"
                disabled={disabled}
                aria-disabled={disabled || undefined}
                aria-label={
                  id === 'landeplattform' && cratePending
                    ? 'Fundkiste auf der Plattform öffnen' // @req REQ-GJ-50 — Zustand statt Ort verraten
                    : SPOT_LABELS_DE[id]
                }
                data-hotspot={id}
                className={`pointer-events-auto absolute ${SPOT_FOCUS}`}
                style={spotStyle(id)}
                onClick={() => {
                  if (id === 'okafor') speakOkafor();
                  onSpot(id);
                }}
              />
            );
          })}
        </>
      )}

      {/* Gluehendes Werkstueck auf der Werkbank —.pollt den Snapshot, kein Timer. */}
      <AnimatePresence>
        {lay && loosePiecePresent && (
          <motion.button
            key="loose-piece"
            type="button"
            aria-label="Glühendes Werkstück aufsammeln"
            data-workpiece=""
            className={`pointer-events-auto absolute ${SPOT_FOCUS}`}
            style={(() => {
              const hs = HOTSPOTS.werkbank;
              const r = plateRectToScreen(lay, { x: hs.cx - 0.012, y: hs.cy + 0.01, w: 0.024, h: 0.024 });
              return { left: r.x, top: r.y, width: r.w, height: r.h };
            })()}
            initial={gate.motion ? { opacity: 0, scale: 0.6 } : false}
            animate={{ opacity: 1, scale: 1 }}
            exit={gate.motion ? { opacity: 0, scale: 0.7, transition: { duration: motionShort } } : { opacity: 0 }}
            onClick={collectPiece}
          >
            <span
              className="block h-full w-full rounded-full"
              style={{
                background: 'radial-gradient(circle, rgba(245,158,11,0.95) 0%, rgba(245,158,11,0.35) 55%, rgba(245,158,11,0) 75%)',
                boxShadow: '0 0 14px rgba(245,158,11,0.55)',
                animation: gate.particles >= 2 && gate.motion ? 'wk-piece-pulse 1.4s ease-in-out infinite' : undefined,
              }}
            />
          </motion.button>
        )}
      </AnimatePresence>

      {/* balanced/vivid: kurzer Glow-Nachhall nach dem Einsammeln. */}
      <AnimatePresence>
        {piecePuff > 0 && gate.motion && lay && (
          <motion.span
            key={`puff-${piecePuff}`}
            className="pointer-events-none absolute rounded-full"
            style={(() => {
              const hs = HOTSPOTS.werkbank;
              const r = plateRectToScreen(lay, { x: hs.cx - 0.03, y: hs.cy - 0.01, w: 0.06, h: 0.06 });
              return { left: r.x, top: r.y, width: r.w, height: r.h };
            })()}
            initial={{ opacity: 0.55, scale: 0.5 }}
            animate={{ opacity: 0, scale: 1.6 }}
            transition={{ duration: gate.particles >= 2 ? 0.5 : 0.3, ease: 'easeOut' }}
            onAnimationComplete={() => setPiecePuff(0)}
          />
        )}
      </AnimatePresence>

      {/* Okafor-Glas-Sprechblase — warm, knapp, automatisch verwehrend. */}
      <AnimatePresence>
        {bubblePos && thoughtIdx !== null && (
          <motion.div
            key={`thought-${thoughtIdx}`}
            role="status"
            className="pointer-events-none absolute z-10 max-w-[220px] rounded-xl border border-[rgba(148,163,184,0.16)] bg-[#1A2234]/85 px-3 py-2 text-[13px] leading-snug text-[#F1F5F9] shadow-lg backdrop-blur-md"
            style={{ left: bubblePos.x, top: bubblePos.yAbove, translateX: '-50%', translateY: '-100%' }}
            initial={gate.motion ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={gate.motion ? { opacity: 0, transition: { duration: motionShort } } : { opacity: 0 }}
          >
            {OKAFOR_THOUGHTS[thoughtIdx]}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Deutsche Aktivzonennamen — Screenreader-Truth, kein Deko-Text. */
const SPOT_LABELS_DE: Record<HotspotId, string> = {
  werkbank: 'Werkbank — Ausbau wählen',
  okafor: 'Okafor ansprechen',
  sessleck: 'Sesseleck',
  regal: 'Reliktregal',
  landeplattform: 'Landeplattform',
  dachfenster: 'Dachfenster',
};
