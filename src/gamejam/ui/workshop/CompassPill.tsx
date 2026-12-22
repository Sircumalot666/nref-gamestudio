// CompassPill — Phase 7 W6 (REQ-GJ-120): einsilbige Orientierungs-Pill am
// oberen Buehnenrand. Sie berechnet NICHTS selbst: der Deskriptor kommt als
// Prop aus JamRoot (EINE computeNextWorkshopStep-Quelle, keine kopierte
// Leiter). kind 'action' => Label + Klick auf die Ziel-Aktion; kind 'run-
// ning' => Klartext "läuft noch ~X Min." + Klick = kurzer MissionBar-Ring
// (nur balanced/vivid; calm bleibt vollends statisch). altReadyCount wird
// passiv als Chip gezeigt, oberhalb clarity.altReadyCounterCap ohne Zahl.
// Der "? Spielprinzip"-Knopf oeffnet das PrincipleModal. // @req REQ-GJ-120

import { useCallback, useEffect, useState } from 'react';
import { Compass, HelpCircle } from 'lucide-react';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { NextStepDescriptor, NextStepTargetKind } from '../../engine/venture/nextStep.ts';
import { clarity } from '../../config/jamParameters.ts';
import { PrincipleModal } from './PrincipleModal.tsx';

export interface CompassPillProps {
  gate: SenseGate;
  desc: NextStepDescriptor;
  /** Ziel-Aktion fuer kind 'action' (Mapping lebt im Besitzer JamRoot). */
  onNavigate: (targetKind: NextStepTargetKind) => void;
}

/** Ganzzahlige Restminuten aus dem Deskriptor-Label (nur Praesentation). */
function runningMinutesOf(label: string): number | null {
  const hit = /(\d+)\s*min/i.exec(label); // @req REQ-GJ-120 — Parse, keine Neu-Berechnung
  if (hit === null) return null;
  const value = Number.parseInt(hit[1], 10);
  return Number.isFinite(value) ? value : null;
}

export function CompassPill({ gate, desc, onNavigate }: CompassPillProps) {
  const [principleOpen, setPrincipleOpen] = useState(false);
  const [ringOn, setRingOn] = useState(false);

  // Kurz-Ring als visueller Hinweis Richtung Missions-Leiste — NUR in
  // balanced/vivid (gate.motion); calm sieht keinen Impuls, statisch.
  // // @req REQ-GJ-120
  useEffect(() => {
    if (!ringOn) return undefined;
    const timer = window.setTimeout(() => setRingOn(false), 900);
    return () => window.clearTimeout(timer);
  }, [ringOn]);

  const missionHint = useCallback(() => {
    if (!gate.motion) return; // @req REQ-GJ-120 — calm: statisch, kein Ring
    window.dispatchEvent(new CustomEvent('ws:mission-hint'));
    setRingOn(true);
  }, [gate.motion]);

  const primary = useCallback(() => {
    if (desc.kind === 'action' && desc.targetKind !== undefined) {
      onNavigate(desc.targetKind); // @req REQ-GJ-120 — Ziel-Aktion
      return;
    }
    missionHint(); // @req REQ-GJ-120 — running: ruhiger Hinweis
  }, [desc.kind, desc.targetKind, missionHint, onNavigate]);

  const minutes = desc.kind === 'running' ? runningMinutesOf(desc.label) : null;
  const headline =
    desc.kind === 'running'
      ? minutes !== null
        ? `läuft noch ~${minutes} Min.` // @req REQ-GJ-120 — Ganzzahl
        : desc.label
      : desc.label;

  const altText =
    desc.altReadyCount > clarity.altReadyCounterCap
      ? 'mehrere bereit' // @req REQ-GJ-120 — keine Zahl jenseits des Caps
      : `+${desc.altReadyCount} weitere bereit`;

  return (
    <div
      data-testid="ws-compass"
      aria-live="polite"
      className="pointer-events-none absolute left-1/2 top-2 z-20 flex -translate-x-1/2 items-center gap-2"
    >
      <button
        type="button"
        onClick={primary}
        className="pointer-events-auto relative flex h-8 items-center gap-1.5 rounded-full border border-[rgba(148,163,184,0.18)] bg-[#121826]/85 px-3 text-xs text-[#F1F5F9] backdrop-blur-sm transition-colors duration-200 hover:border-[rgba(56,189,248,0.45)]"
      >
        {ringOn && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#38BDF8]"
            style={{ animation: 'ck-ring 0.9s ease-out forwards' }} // @req REQ-GJ-120
          />
        )}
        <Compass size={13} aria-hidden="true" className="shrink-0 text-[#38BDF8]" />
        <span className="whitespace-nowrap">{headline}</span>
      </button>
      {desc.altReadyCount > 0 && (
        <span
          data-testid="ws-alt-ready"
          className="whitespace-nowrap rounded-full border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 px-2 py-1 text-[11px] text-[#94A3B8]"
        >
          {altText}
        </span>
      )}
      <button
        type="button"
        data-testid="ws-principle-btn"
        onClick={() => setPrincipleOpen(true)}
        aria-label="Spielprinzip anzeigen"
        className="pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[rgba(148,163,184,0.18)] bg-[#121826]/85 text-[#94A3B8] backdrop-blur-sm transition-colors duration-200 hover:border-[rgba(56,189,248,0.45)] hover:text-[#F1F5F9]"
      >
        <HelpCircle size={14} aria-hidden="true" />
      </button>
      <style>{`@keyframes ck-ring { from { transform: scale(1); opacity: 0.9; } to { transform: scale(1.35); opacity: 0; } }`}</style>
      <PrincipleModal
        open={principleOpen}
        instant={!gate.motion}
        onClose={() => setPrincipleOpen(false)}
      />
    </div>
  );
}
