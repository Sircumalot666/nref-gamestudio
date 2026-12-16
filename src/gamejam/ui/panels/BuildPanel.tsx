// C3 · Ausbau-Panel: Modulkatalog mit Bauteile-Preis, sichtbare Bauphasen
// (Geruest, Bau, angedockt), Knopf sagt klar „Bauen“. Seit Iteration 3
// bestaetigt ein kurzer Bernsteinkanton am Panelrand jeden erfolgreichen
// Kauf (1 s, nur balanced/vivid; calm raemt statisch). // @req REQ-GJ-23 REQ-GJ-33

import { useEffect, useRef, useState } from 'react';
import { Blocks } from 'lucide-react';
import type { ModuleId, StationModule } from '../../engine/simTypes.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { dockCelebration, modules } from '../../config/jamParameters.ts';
import { fmtNum } from '../format.ts';
import { Btn, Fold } from './shell.tsx';
import { cn } from '../cn.ts';

const STATE_LABEL: Record<StationModule['state'], string> = {
  docking: 'Bestellt',
  building: 'Im Bau',
  docked: 'Angedockt',
};

export interface BuildRow {
  id: ModuleId;
  label: string;
  price: number;
  dockedCount: number;
  buildingCount: number;
  orderedCount: number;
  affordable: boolean;
}

export function BuildPanel({
  rows,
  parts,
  gate,
  successPulse,
  open,
  onToggle,
  onBuild,
}: {
  rows: BuildRow[];
  parts: number;
  gate: SenseGate;
  /** Monoton steigender Zaehler — jeder Inkrement ist ein erfolgreicher Kauf. */
  successPulse: number;
  open: boolean;
  onToggle: () => void;
  onBuild: (id: ModuleId) => void;
}) {
  const anyBuilding = rows.some((r) => r.buildingCount > 0 || r.orderedCount > 0);
  // @req REQ-GJ-33 — Andock-Feier im Panel: genau dockCelebration.impulseMs
  // lang; vivid/balanced animierter Kanton, calm statischer Bestaetigungs-
  // rahmen (gleiche Dauer, null Bewegung). Kein Modal, keine Partikel.
  const [edgeLit, setEdgeLit] = useState(false);
  const prevPulse = useRef(successPulse);
  useEffect(() => {
    if (successPulse === prevPulse.current) return undefined;
    prevPulse.current = successPulse;
    setEdgeLit(true);
    const t = window.setTimeout(() => setEdgeLit(false), dockCelebration.impulseMs);
    return () => window.clearTimeout(t);
  }, [successPulse]);
  const edgeClass = edgeLit ? (gate.salience ? 'gw-build-edge' : 'gw-build-static') : '';
  return (
    <div
      className={cn(edgeClass)}
      style={edgeLit && gate.salience ? { animationDuration: `${dockCelebration.impulseMs}ms` } : undefined}
      aria-hidden={!edgeLit}
    >
      <Fold
        title="Ausbau"
        open={open}
        onToggle={onToggle}
        badge={
          <span className="ml-auto flex items-center gap-1.5 text-[11px] tabular-nums text-[#94A3B8]">
            {anyBuilding && <Blocks size={13} aria-hidden className="text-[#38BDF8]" />}
            {fmtNum(Math.floor(parts))} Bauteile
          </span>
        }
      >
      <ul className="max-h-[300px] divide-y divide-[rgba(148,163,184,0.12)] overflow-y-auto pr-0.5">
        {rows.map((row) => {
          const busy = row.buildingCount > 0 || row.orderedCount > 0;
          return (
            <li key={row.id} className="flex items-center gap-2 py-2 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-[#F1F5F9]">{row.label}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#94A3B8]">
                  <span className="tabular-nums">{Math.round(row.price)} Bauteile</span>
                  {row.dockedCount > 0 && <span className="text-[#38BDF8]">×{row.dockedCount} angedockt</span>}
                  {busy && <span className="text-[#F59E0B]">{STATE_LABEL[row.buildingCount > 0 ? 'building' : 'docking']}</span>}
                </div>
              </div>
              <Btn
                size="sm"
                variant={row.affordable ? 'primary' : 'ghost'}
                disabled={!row.affordable}
                aria-label={`${row.label} bauen — kostet ${Math.round(row.price)} Bauteile`}
                onClick={() => onBuild(row.id)}
              >
                Bauen
              </Btn>
            </li>
          );
        })}
      </ul>
      <p
        className="mt-2 text-[11px] leading-relaxed text-[#94A3B8]"
        title={`Preis = Grundpreis × 0,9 je gebautem Exemplar, mit Boden. Bauphase: ${modules.buildPhaseTicks} Takte — Geruest, Bau, Andocken. Gebaut bleibt für immer.`}
      >
        Jedes Modul bleibt. Je öfter gebaut, desto billiger.
      </p>
      </Fold>
    </div>
  );
}
