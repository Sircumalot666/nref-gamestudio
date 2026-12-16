// CrateReveal — ruhige Enthuellung der Fundkiste: Deckel-Lift (transform,
// 500ms in balanced/vivid, instant in calm), dann Ergebnis: Bauteile fliesst
// animiert ins laufende Projekt (Pip fuellt sich) ODER Relikt-Karte mit
// Name + Herkunft + einem warmen Satz, symbolisch ins Regal wandernd.
// Kein Konfetti-Zirkus; vivid darf EINEN Funkenstoss ueber den Szene-Pool.
// // @req REQ-GJ-50

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Coins, Gem } from 'lucide-react';
import type { CrateResult, ReliktId } from '../../../engine/simTypes.ts';
import type { SenseGate } from '../../../engine/render/senseGate.ts';
import { OverlayShell } from './OverlayShell.tsx';
import { RELIKT_KARTEN } from './relictCopy.ts';

export interface CrateRevealProps {
  open: boolean;
  onClose: () => void;
  gate: SenseGate;
  result: CrateResult | null;
  /** Name des aktiven Projekts (Empfaenger der Bonusteile) oder null. */
  activeProjectName: string | null;
}

export function CrateReveal({ open, onClose, gate, result, activeProjectName }: CrateRevealProps) {
  // Zwei Akte: Deckel-Lift, dann Enthuellung (calm springt direkt).
  const [lidUp, setLidUp] = useState(false);
  const firedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setLidUp(false);
      firedRef.current = false;
      return undefined;
    }
    if (gate.motion) {
      const t = window.setTimeout(() => setLidUp(true), 60);
      return () => window.clearTimeout(t);
    }
    setLidUp(true);
    return undefined;
  }, [open, gate.motion]);

  // vivid: EIN Funkenstoss ueber den bestehenden Szene-Kanal (kein Zirkus).
  useEffect(() => {
    if (!open || !gate.motion || gate.particles < 2 || firedRef.current) return undefined;
    firedRef.current = true;
    const t = window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('workshop:sparkburst', { detail: { hx: 'werkbank' } }));
    }, 620);
    return () => window.clearTimeout(t);
  }, [open, gate.motion, gate.particles]);

  const shown = lidUp && result !== null;
  const motionLong = gate.motion ? 0.5 : 0;

  return (
    <OverlayShell open={open} onClose={onClose} gate={gate} title="Fundkiste — Enthüllung">
      {/* Akt I: Deckel hebt sich (transform-only, ruhig). */}
      <div className="relative mx-auto mb-4 h-16 w-28" aria-hidden="true">
        <div className="absolute inset-x-0 bottom-0 h-9 rounded-md border border-[#F59E0B]/50 bg-[#241B10]/80" />
        <motion.div
          className="absolute inset-x-0 top-0 h-5 origin-bottom rounded-md border border-[#F59E0B]/60 bg-[#2A2013]"
          animate={gate.motion ? { rotateX: lidUp ? -68 : 0, y: lidUp ? -14 : 0 } : { rotateX: -68, y: -14 }}
          transition={{ duration: motionLong, ease: 'easeInOut' }}
          style={{ transformPerspective: 300 }}
        />
        <div
          className="absolute inset-x-3 bottom-2 h-1 rounded-full"
          style={{ background: 'rgba(245,158,11,0.35)', opacity: lidUp ? 0.9 : 0.4, transition: 'opacity 400ms' }}
        />
      </div>

      {/* Akt II: der Fund, benannt. */}
      <AnimatePresence mode="wait">
        {shown && result?.kind === 'parts' && (
          <motion.div
            key="parts"
            initial={gate.motion ? { opacity: 0, y: 8 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: gate.motion ? 0.3 : 0 }}
            className="text-center"
          >
            <Coins size={26} aria-hidden className="mx-auto" style={{ color: '#F59E0B' }} />
            <p className="mt-2 text-lg font-semibold text-[#F1F5F9]">
              {result.amount} {result.amount === 1 ? 'Bauteil' : 'Bauteile'}
            </p>
            <p className="mt-1 text-sm text-[#94A3B8]">
              {activeProjectName ? `fließen in ${activeProjectName}` : 'warten im Lager'}
            </p>
            {/* Symbolischer Fluss Richtung Werkbank: drei sanfte Punkte. */}
            {gate.motion && (
              <div className="mt-3 flex justify-center gap-2" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: '#F59E0B' }}
                    initial={{ opacity: 0.2, x: -10 }}
                    animate={{ opacity: [0.2, 0.9, 0.2], x: 12 }}
                    transition={{ duration: 1.1, delay: i * 0.16, repeat: 1, ease: 'easeInOut' }}
                  />
                ))}
              </div>
            )}
          </motion.div>
        )}
        {shown && result?.kind === 'relic' && (
          <motion.div
            key="relic"
            initial={gate.motion ? { opacity: 0, y: 8 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: gate.motion ? 0.3 : 0 }}
            className="rounded-xl border border-[rgba(245,158,11,0.25)] bg-[#241B10]/50 p-3.5"
          >
            <div className="flex items-center gap-2.5">
              <Gem size={20} aria-hidden style={{ color: '#F59E0B' }} />
              <p className="text-base font-semibold text-[#F1F5F9]">{RELIKTKARTE_NAME(result.relicId)}</p>
            </div>
            <p className="mt-1.5 text-xs text-[#94A3B8]">{RELIKTKARTE_ORIGIN(result.relicId)}</p>
            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{RELIKTKARTE_GEDANKE(result.relicId)}</p>
            {/* Symbolische Regal-Wanderung: ein weicher Gleiter. */}
            <motion.p
              className="mt-2 text-[11px] text-[#F59E0B]/80"
              initial={gate.motion ? { x: -6, opacity: 0.4 } : false}
              animate={gate.motion ? { x: 6, opacity: 1 } : { opacity: 1 }}
              transition={{ duration: 1.2, ease: 'easeInOut' }}
            >
              wandert nun ins Regal
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-4 text-center">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-[rgba(148,163,184,0.2)] px-4 py-2 text-sm text-[#CBD5E1] transition-colors duration-200 hover:border-[#38BDF8]/60 hover:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
        >
          Schließen
        </button>
      </div>
    </OverlayShell>
  );
}

// Kleine lokale Helfer (Kartenkopf stammt aus relictCopy — Zugriff kompakt).
const RELIKTKARTE_NAME = (id: ReliktId) => RELIKT_KARTEN[id].name;
const RELIKTKARTE_ORIGIN = (id: ReliktId) => RELIKT_KARTEN[id].origin;
const RELIKTKARTE_GEDANKE = (id: ReliktId) => RELIKT_KARTEN[id].thought;
