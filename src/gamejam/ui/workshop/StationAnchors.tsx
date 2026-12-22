// StationAnchors — Phase 7 W6 (REQ-GJ-120): vier duenne Chips am Buehnen-
// rand (Generator, Werkbank, Rampe, Projektor), positioniert ausschliess-
// lich ueber die Fraktionen aus layoutConstants.ANCHOR_POSITIONS. Jeder
// Chip nennt "Name · Stufe N" (ganzzahlig) und traegt einen GOLDENEN
// AKTIONSPUNKT, wenn die jeweilige Bereitschaft wahr ist (Daten als Props
// aus JamRoot — Selektoren/Deskriptor, keine zweite Logikkopie hier).
//
// SALIENZ-REGEL: NUR der Anker, der dem AKTUELLEN Kompass-Ziel entspricht,
// duerfte pulsieren (Rolle "Kompass-Ziel"); alle anderen Punkte stehen
// statisch. calm (gate.motion false): gar keine Bewegung — alles statisch.
// Klicks routen in die vertrauten Drawer (Mapping im Besitzer JamRoot).

import type { SenseGate } from '../../engine/render/senseGate.ts';
import { ANCHOR_POSITIONS, type WorkshopAnchorId } from './layoutConstants.ts';

const ANCHOR_ORDER: readonly WorkshopAnchorId[] = ['generator', 'workbench', 'ramp', 'projector'];

const ANCHOR_LABELS: Readonly<Record<WorkshopAnchorId, string>> = {
  generator: 'Generator',
  workbench: 'Werkbank',
  ramp: 'Rampe',
  projector: 'Projektor',
};

export interface StationAnchorsProps {
  gate: SenseGate;
  /** Aktuelle Stufe je Station (ganzzahlig). */
  levels: Readonly<Record<WorkshopAnchorId, number>>;
  /** Handlungsfaehigkeit je Anker (goldener Punkt). */
  ready: Readonly<Record<WorkshopAnchorId, boolean>>;
  /** Der EINE Kompass-Ziel-Anker (pulsiert) oder null. */
  pulseId: WorkshopAnchorId | null;
  /** Routing-Callback (Drawer-Mapping lebt im Besitzer). */
  onSelect: (id: WorkshopAnchorId) => void;
}

export function StationAnchors({ gate, levels, ready, pulseId, onSelect }: StationAnchorsProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {ANCHOR_ORDER.map((id) => {
        const pos = ANCHOR_POSITIONS[id];
        const pulsing = pulseId === id && gate.motion; // @req REQ-GJ-120 — Salienz-Regel
        const isReady = ready[id];
        return (
          <button
            key={id}
            type="button"
            data-testid={`anchor-${id}`}
            onClick={() => onSelect(id)}
            style={{ left: `${pos.left * 100}%`, top: `${pos.top * 100}%` }}
            className={`pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] backdrop-blur-sm transition-colors duration-200 hover:border-[rgba(56,189,248,0.45)] ${
              isReady
                ? 'border-[rgba(245,158,11,0.45)] bg-[#121826]/85 text-[#F1F5F9]'
                : 'border-[rgba(148,163,184,0.12)] bg-[#121826]/70 text-[#94A3B8]'
            }`}
          >
            <span
              aria-hidden="true"
              data-dot-active={isReady}
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                isReady
                  ? `bg-[#F59E0B]${pulsing ? ' animate-pulse' : ''}`
                  : 'border border-[rgba(148,163,184,0.35)]'
              }`}
            />
            <span>{ANCHOR_LABELS[id]}</span>
            <span className="text-[#94A3B8]">· Stufe {levels[id]}</span>
          </button>
        );
      })}
    </div>
  );
}
