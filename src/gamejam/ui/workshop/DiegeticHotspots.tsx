// DiegeticHotspots — vier unsichtbare Klick-Zonen der Buehne (Phase 2 W1),
// platziert ueber die normierten Tafelkoordinaten aus layoutConstants (DIEGE-
// TIC_HOTSPOTS) in derselben Buehnen-Geometrie wie alle Ebenen. Hover UND
// Tastaturfokus zeigen einen warmen Lichtsaum (Bernstein, 12-18 % Deckkraft,
// 1px Rand) plus klares Glas-Label-Chip; der Fokus-Ring bleibt sichtbar
// (Outline #38BDF8). Klick-Routing: Werkbank -> SCHMIEDE-Drawer (Phase 3,
// Bruecke via fensterweitem Event 'jam:hotspot-forge' — die Hotspot-Schicht
// haengt tief in der Szenenkomposition, der Drawer-Zustand oben in JamRoot;
// kein Platzhalter mehr), Generator -> Stationen-Drawer mit Fokus-Karte
// (REQ-GJ-64), Okafor -> Werkstatt-Gedanke, Landeplattform -> Expeditionen-
// Drawer (REQ-GJ-65).
// // @req REQ-GJ-63

import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { StationId } from '../../engine/ventureTypes.ts';
import { DIEGETIC_HOTSPOTS } from './layoutConstants.ts';

/** Fensterevent, das den echten Schmiede-Drawer anfragt (JamRoot hoert mit). */
export const HOTSPOT_FORGE_EVENT = 'jam:hotspot-forge';

type HotspotId = 'werkbank' | 'generator' | 'okafor' | 'landeplattform';

interface HotspotEntry {
  id: HotspotId;
  label: string;
  rect: { x: number; y: number; w: number; h: number };
}

/** Reihenfolge = z-Reihenfolge: Okafor zuletzt (gewinnt die Ueberlappungen). */
const HOTSPOTS: readonly HotspotEntry[] = [
  { id: 'werkbank', label: 'Werkbank', rect: DIEGETIC_HOTSPOTS.werkbank },
  { id: 'generator', label: 'Generator', rect: DIEGETIC_HOTSPOTS.generator },
  { id: 'landeplattform', label: 'Landeplattform', rect: DIEGETIC_HOTSPOTS.landeplattform },
  { id: 'okafor', label: 'Okafor ansprechen', rect: DIEGETIC_HOTSPOTS.okafor },
];

export interface DiegeticHotspotsProps {
  gate: SenseGate;
  /** Werkbank/Generator oeffnen den Stationen-Drawer mit Fokus-Karte. */
  onOpenStations: (station: StationId) => void;
  onOkaforAsk: () => void;
  onLandingPad: () => void;
}

export function DiegeticHotspots({ gate, onOpenStations, onOkaforAsk, onLandingPad }: DiegeticHotspotsProps) {
  const instant = gate.transitionMs === 0;
  const fade = instant ? 'transition-none' : 'transition-opacity duration-200';

  return (
    <div className="pointer-events-none absolute inset-0">
      {HOTSPOTS.map((hotspot) => {
        const { id, label, rect } = hotspot;
        const onClick =
          id === 'werkbank'
            ? () => {
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent(HOTSPOT_FORGE_EVENT)); // @req REQ-GJ-63
                }
              }
            : id === 'generator'
              ? () => onOpenStations('generator')
              : id === 'okafor'
                ? onOkaforAsk
                : onLandingPad;
        return (
          <div
            key={id}
            className="group pointer-events-none absolute"
            style={{
              left: `${rect.x * 100}%`,
              top: `${rect.y * 100}%`,
              width: `${rect.w * 100}%`,
              height: `${rect.h * 100}%`,
            }}
          >
            <div
              data-testid={`hotspot-glow-${id}`}
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -inset-1 rounded-2xl opacity-0',
                'group-hover:opacity-100 group-focus-within:opacity-100',
                fade,
              )}
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(245,158,11,0.18) 0%, rgba(245,158,11,0.12) 45%, rgba(245,158,11,0) 72%)',
                boxShadow: 'inset 0 0 0 1px rgba(245,158,11,0.35)',
              }}
            />
            <span
              data-testid={`hotspot-label-${id}`}
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-full border border-[rgba(148,163,184,0.24)] bg-[#1A2234]/85 px-2.5 py-1 text-[11px] text-[#F1F5F9] opacity-0 backdrop-blur-md',
                'group-hover:opacity-100 group-focus-within:opacity-100',
                fade,
              )}
            >
              {label}
            </span>
            <button
              type="button"
              data-testid={`hotspot-${id}`}
              aria-label={label}
              onClick={onClick}
              className="pointer-events-auto absolute inset-0 cursor-pointer bg-transparent focus-visible:[outline:2px_solid_#38BDF8] focus-visible:-outline-offset-2"
            />
          </div>
        );
      })}
    </div>
  );
}
