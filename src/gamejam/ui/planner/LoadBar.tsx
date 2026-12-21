// LoadBar — Kopfzeile der Tageslast im Heute-Fokus: Last/Ziel als ganze
// Zahl, duenner Fortschritts-Balken (Cyan bleibt ausschliesslich Fortschritt),
// Tagesmodus-Chip und — NUR an Leichten/Ruhe-Tagen — die Puffer-Zellen-
// Anzeige mit Einloese-Knopf (Engine bewacht Modus und Bestand selbst;
// ein friedsames Disable reicht als Rueckkanal). // @req REQ-GJ-80, REQ-GJ-85

import { BatteryCharging } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { DayMode } from '../../engine/ventureTypes.ts';

const MODE_LABELS: Record<DayMode, string> = {
  normal: 'Normal', // @req REQ-GJ-79
  leicht: 'Leicht', // @req REQ-GJ-79
  ruhe: 'Ruhe', // @req REQ-GJ-79
  eigen: 'Eigen', // @req REQ-GJ-79
};

export interface LoadBarProps {
  load: number; // ganzzahlige Tageslast // @req REQ-GJ-80
  limit: number; // ganzzahlige Tagesgrenze // @req REQ-GJ-79
  mode: DayMode; // effektiver Tagesmodus // @req REQ-GJ-79
  charges: number; // Puffer-Ladungen 0..Cap // @req REQ-GJ-85
  cap: number; // Puffer-Cap (Konfiguration) // @req REQ-GJ-85
  redeemAllowed: boolean; // NUR leicht/ruhe // @req REQ-GJ-85
  onRedeem: () => void; // @req REQ-GJ-85
  gate: SenseGate;
}

export function LoadBar({ load, limit, mode, charges, cap, redeemAllowed, onRedeem, gate }: LoadBarProps) {
  const instant = gate.transitionMs === 0;
  const ratio = limit > 0 ? Math.min(1, Math.max(0, load / limit)) : 0; // @req REQ-GJ-80
  const pct = Math.round(ratio * 100); // ganzzahlige Anzeige // @req REQ-GJ-80
  return (
    <section aria-label="Tageslast" className="mb-3">
      <div className="flex items-center gap-2">
        <span
          data-testid="load-label"
          className="text-sm font-semibold tabular-nums text-[#F1F5F9]"
        >
          {Math.floor(load)} / {Math.floor(limit)}
        </span>
        <span
          data-testid="day-mode-chip"
          className="rounded border border-[rgba(148,163,184,0.12)] px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-[#94A3B8]"
        >
          {MODE_LABELS[mode]}
        </span>
        {redeemAllowed && (
          <span className="ml-auto flex items-center gap-1.5">
            <span
              data-testid="buffer-cell-badge"
              title="Puffer-Zellen"
              className="flex items-center gap-1 rounded border border-[rgba(148,163,184,0.12)] px-1.5 py-0.5 text-[10px] tabular-nums text-[#94A3B8]"
            >
              <BatteryCharging size={10} aria-hidden="true" />
              {Math.floor(charges)}/{Math.floor(cap)}
            </span>
            <button
              type="button"
              data-testid="buffer-redeem-btn"
              aria-label="Puffer-Zelle einlösen"
              title="Puffer-Zelle einlösen"
              aria-disabled={charges <= 0}
              disabled={charges <= 0}
              onClick={onRedeem}
              className={cn(
                'flex h-6 items-center rounded-md border border-[rgba(148,163,184,0.12)] px-2 text-[11px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                instant ? 'transition-none' : 'transition-colors duration-200',
                charges <= 0 && 'cursor-not-allowed opacity-40',
              )}
            >
              Einlösen
            </button>
          </span>
        )}
      </div>
      <div
        data-testid="day-load-bar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={Math.floor(limit)}
        aria-valuenow={Math.floor(load)}
        className="mt-1.5 h-1 overflow-hidden rounded-full bg-[rgba(148,163,184,0.15)]"
      >
        <div
          className={cn(
            'h-full rounded-full bg-[#38BDF8]', // Cyan = Fortschritt // @req REQ-GJ-80
            instant ? 'transition-none' : 'transition-all duration-[250ms]',
          )}
          style={{ width: `${pct}%` }}
        />
      </div>
    </section>
  );
}
