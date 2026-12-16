// RoomDressing — PASSIVE Raumzustände (Iteration 6, Auftrag G): Regalplätze,
// Sesseleck-Schmuck, Fundkiste. Rein dekorativ (aria-hidden), keine Handler —
// Klicks gehören der Hotspot-Ebene. // @req REQ-GJ-48, REQ-GJ-50

import { useEffect, useRef, useState } from 'react';
import { Compass, Gem, Layers, Map, Sprout, Watch } from 'lucide-react';
import type { ReliktId } from '../../engine/simTypes.ts';
import {
  HOTSPOTS,
  coverLayout,
  plateRectToScreen,
  type CoverLayout,
} from './layoutConstants.ts';

const RELICT_ICONS: Record<ReliktId, typeof Compass> = {
  kompass: Compass,
  prisma: Gem,
  terrarium: Sprout,
  sternkarte: Map,
  uhrwerk: Watch,
  plaid: Layers,
};

const RELIKT_ORDER: ReliktId[] = ['kompass', 'prisma', 'terrarium', 'sternkarte', 'uhrwerk', 'plaid'];

export interface RoomDressingProps {
  /** Besetzte Reliktplätze (Reihenfolge = Ziehungsreihenfolge). */
  relics: ReadonlyArray<ReliktId>;
  /** Sesseleck geschmückt sobald cozyCorner fertig. */
  cozyDone: boolean;
  /** Fundkiste liegt an (SVG-Marke; PNG-Drohne zeichnet die Szene selbst). */
  cratePending: boolean;
  /** Reiz-Bewegungsfreiheit (false im calm-Modus: Marke atmet nicht). */
  gateMotion: boolean;
}

export function RoomDressing({ relics, cozyDone, cratePending, gateMotion }: RoomDressingProps) {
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

  return (
    <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-[4]">
      {lay && (
        <>
          {/* Reliktregal: sechs Steckplätze, Icon statt Bild (Rastergrafik tabu). */}
          {(() => {
            const hs = HOTSPOTS.regal;
            const r = plateRectToScreen(lay, { x: hs.cx - hs.rw, y: hs.cy - hs.rh, w: hs.rw * 2, h: hs.rh * 2 });
            const slotW = r.w / 6;
            return (
              <div className="absolute flex items-end justify-around" style={{ left: r.x, top: r.y, width: r.w, height: r.h }}>
                {RELIKT_ORDER.map((rid) => {
                  const owned = relics.includes(rid);
                  const Icon = RELICT_ICONS[rid];
                  return (
                    <span
                      key={rid}
                      className="flex items-center justify-center"
                      style={{ width: slotW, height: '100%' }}
                      data-relic-slot={rid}
                      data-filled={owned || undefined}
                    >
                      <Icon
                        size={Math.max(12, Math.min(22, slotW * 0.62))}
                        strokeWidth={1.5}
                        style={{
                          color: owned ? '#F59E0B' : '#334155',
                          opacity: owned ? 0.95 : 0.55,
                          filter: owned ? 'drop-shadow(0 0 5px rgba(245,158,11,0.35))' : undefined,
                        }}
                      />
                    </span>
                  );
                })}
              </div>
            );
          })()}

          {/* Sesseleck: Kanne + Leselicht als feine SVG-Strichzeichnung. */}
          {cozyDone &&
            (() => {
              const hs = HOTSPOTS.sessleck;
              const r = plateRectToScreen(lay, { x: hs.cx - hs.rw, y: hs.cy - hs.rh, w: hs.rw * 2, h: hs.rh * 2 });
              return (
                <svg
                  className="absolute"
                  style={{ left: r.x, top: r.y, width: r.w, height: r.h }}
                  viewBox="0 0 100 60"
                  preserveAspectRatio="xMidYMid meet"
                >
                  {/* Leselichtkegel */}
                  <path d="M78 6 L92 34 L64 34 Z" fill="rgba(245,158,11,0.14)" />
                  <line x1="78" y1="6" x2="78" y2="2" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
                  {/* Kanne mit Henkel, Dampf nur bewegtem Kontext vorbehalten */}
                  <path d="M22 44 q-8 -2 -8 -10 q0 -8 8 -8" fill="none" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
                  <rect x="24" y="24" width="26" height="22" rx="4" fill="none" stroke="#94A3B8" strokeWidth="2.5" />
                  <path d="M30 20 q2 -6 0 -10 M40 20 q2 -6 0 -10" stroke="rgba(148,163,184,0.7)" strokeWidth="1.6" fill="none" strokeLinecap="round" />
                </svg>
              );
            })()}

          {/* Fundkiste: schlichtes Kistensymbol auf der Plattform. */}
          {cratePending &&
            (() => {
              const hs = HOTSPOTS.landeplattform;
              const r = plateRectToScreen(lay, { x: hs.cx - 0.026, y: hs.cy - 0.036, w: 0.052, h: 0.042 });
              return (
                <svg
                  className="absolute"
                  style={{
                    left: r.x, top: r.y, width: r.w, height: r.h,
                    filter: 'drop-shadow(0 0 6px rgba(245,158,11,0.55))', // @req REQ-GJ-50 — Salienz ohne Alarm
                    animation: gateMotion ? 'rd-crate-breath 2.2s ease-in-out infinite' : undefined, // calm bleibt still
                  }}
                  viewBox="0 0 40 32"
                  data-crate-marker=""
                >
                  <style>{'@keyframes rd-crate-breath{0%,100%{opacity:.85}50%{opacity:1}}'}</style>
                  <rect x="3" y="10" width="34" height="19" rx="2" fill="rgba(245,158,11,0.22)" stroke="#F59E0B" strokeWidth="2.2" />
                  <line x1="3" y1="16" x2="37" y2="16" stroke="#F59E0B" strokeWidth="1.4" opacity="0.8" />
                  <line x1="12" y1="10" x2="12" y2="29" stroke="#F59E0B" strokeWidth="1.2" opacity="0.55" />
                  <line x1="28" y1="10" x2="28" y2="29" stroke="#F59E0B" strokeWidth="1.2" opacity="0.55" />
                </svg>
              );
            })()}
        </>
      )}
    </div>
  );
}
