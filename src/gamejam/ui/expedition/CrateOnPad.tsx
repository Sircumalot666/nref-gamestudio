// CrateOnPad — die wartende Fundkiste auf der Landeplattform (UI-B W3/W4):
// ein sanft schimmerndes, klares LICHT-/PLATZHALTER-MOTIV — CSS/SVG in
// Design-Farben gezeichnet (duenn umrandet, dezenter Glow), KEINE Canvas-
// Figur — sitzt sichtbar NEBEN der zurueckgekehrten Drohne. Hover UND
// Tastaturfokus zeigen warmen Saum plus Label-Chip „Fundkiste öffnen"
// (gleiche Interaktions-Sprache wie die diegetischen Hotspots); Klick
// startet die Zeremonie — openCrate bucht ATOMAR, das Ergebnis-Overlay
// lebt in CrateCeremony. Der „Zur Kiste"-Weg aus dem Drawer pulst einmal
// einen stillen Ring am Pad. // @req REQ-GJ-65, REQ-GJ-66

import { useCallback } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { CrateLoot } from '../../engine/venture/expeditions.ts';
import { useVentureSnapshot } from '../../state/useVentureSnapshot.ts';
import type { CrateBoxFractions } from '../workshop/layoutConstants.ts';

export interface CrateOnPadProps {
  gate: SenseGate;
  /** „Zur Kiste"-Sequenz: jede Erhoehung spielt EINEN stillen Ring am Pad. */
  pulseKey: number;
  /** Ergebnis der atomaren OEffnung an JamRoot (Zeremonie + Cue + FX). */
  onOpened: (loot: CrateLoot) => void;
  /** Gebremste Kisten-Box in Tafel-Anteilen (WorkshopScene rechnet den
   *  Viewport-Clamp; hier bleibt reine Abbildung). // @req REQ-GJ-66 */
  box: CrateBoxFractions;
}

export function CrateOnPad({ gate, pulseKey, onOpened, box }: CrateOnPadProps) {
  const { actions } = useVentureSnapshot();
  const instant = gate.transitionMs === 0;
  const fade = instant ? 'transition-none' : 'transition-opacity duration-200';

  const handleOpen = useCallback((): void => {
    const out = actions.openCrate(); // @req REQ-GJ-66 — atomar: Loot + Pad-Freigabe + Evidenz
    if (out.opened && out.loot !== null) onOpened(out.loot);
  }, [actions, onOpened]);

  return (
    <div
      data-testid="crate-on-pad"
      className="group pointer-events-none absolute"
      style={{
        left: `${(box.left * 100).toFixed(3)}%`,
        top: `${(box.top * 100).toFixed(3)}%`,
        width: `${(box.width * 100).toFixed(3)}%`,
        height: `${(box.height * 100).toFixed(3)}%`,
      }}
    >
      <style>{`@keyframes wk-crate-shimmer { 0%, 100% { opacity: 0.3; } 50% { opacity: 0.55; } }`}</style>

      {/* „Zur Kiste"-Puls: EIN stiller Ring pro Sequenz-Kante (calm: sofort weg). */}
      {pulseKey > 0 && (
        <motion.span
          key={pulseKey}
          data-testid="crate-pulse"
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2 rounded-xl border border-[rgba(245,158,11,0.7)]"
          initial={{ opacity: instant ? 0 : 0.85, scale: instant ? 1 : 0.7 }}
          animate={{ opacity: 0, scale: 1.25 }}
          transition={{ duration: instant ? 0.01 : 1.1, ease: 'easeOut' }}
        />
      )}

      {/* Warmer Saum bei Hover/Fokus (gleiche Sprache wie die Hotspots). */}
      <div
        data-testid="crate-glow"
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -inset-2 rounded-xl opacity-0',
          'group-hover:opacity-100 group-focus-within:opacity-100',
          fade,
        )}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(245,158,11,0.2) 0%, rgba(245,158,11,0.12) 45%, rgba(245,158,11,0) 72%)',
          boxShadow: 'inset 0 0 0 1px rgba(245,158,11,0.35)',
        }}
      />

      {/* Kisten-Motiv: duenn umrandetes Licht-Platzhalter-SVG (keine Canvas-Figur). */}
      <svg
        data-testid="crate-motif"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <radialGradient id="wk-crate-glow" cx="50%" cy="55%" r="55%">
            <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.5" />
            <stop offset="70%" stopColor="#F59E0B" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse
          cx="50"
          cy="58"
          rx="46"
          ry="36"
          fill="url(#wk-crate-glow)"
          style={
            gate.motion ? { animation: 'wk-crate-shimmer 3.2s ease-in-out infinite' } : undefined
          }
        />
        {/* Deckel */}
        <path
          d="M12 48 Q50 22 88 48"
          fill="rgba(26,34,52,0.9)"
          stroke="rgba(245,158,11,0.65)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {/* Rumpf */}
        <rect
          x="14"
          y="48"
          width="72"
          height="40"
          rx="5"
          fill="rgba(26,34,52,0.88)"
          stroke="rgba(245,158,11,0.65)"
          strokeWidth="2.5"
        />
        {/* Schliess-Blatt */}
        <rect
          x="44"
          y="44"
          width="12"
          height="11"
          rx="2"
          fill="#0B0F17"
          stroke="rgba(245,158,11,0.8)"
          strokeWidth="2"
        />
        {/* Planken-Linien */}
        <path
          d="M36 50 V86 M64 50 V86"
          stroke="rgba(245,158,11,0.28)"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />
      </svg>

      {/* Label-Chip (Hover + Tastaturfokus). */}
      <span
        data-testid="crate-label"
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-full border border-[rgba(148,163,184,0.24)] bg-[#1A2234]/85 px-2.5 py-1 text-[11px] text-[#F1F5F9] opacity-0 backdrop-blur-md',
          'group-hover:opacity-100 group-focus-within:opacity-100',
          fade,
        )}
      >
        Fundkiste öffnen
      </span>

      <button
        type="button"
        data-testid="crate-open-button"
        aria-label="Fundkiste öffnen"
        onClick={handleOpen}
        className="pointer-events-auto absolute inset-0 cursor-pointer bg-transparent focus-visible:[outline:2px_solid_#38BDF8] focus-visible:-outline-offset-2"
      />
    </div>
  );
}
