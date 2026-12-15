// @req REQ-REI-01
// @req REQ-NOT-01
// @req REQ-BEL-02
import { Orbit, Shield, Brain, Zap, ScrollText } from 'lucide-react';
import { SensoryRegler } from './SensoryRegler.tsx';
import { BuildModeIndicator } from './BuildModeIndicator.tsx';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';

export function TopBar({ className }: { className?: string }) {
  const { emergencyMode, enterEmergencyMode, points, openTransparency, buildMode, openChronicle } =
    useSensory();
  const full = buildMode === 'full';

  return (
    <header
      className={cn(
        'flex items-center justify-between gap-4 border-b border-[rgba(148,163,184,0.12)] px-6 py-4 backdrop-blur-sm',
        full && 'bg-[#121826]/45',
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl border border-[rgba(56,189,248,0.24)] bg-[rgba(56,189,248,0.08)]">
          <Orbit className="h-5 w-5 text-[#38BDF8]" strokeWidth={1.75} />
        </span>
        <div className="leading-tight">
          <p className="text-[13px] font-semibold tracking-[0.22em] text-[#F1F5F9] uppercase">
            {full ? 'Astral-Observatorium' : 'NREF Observatorium'}
          </p>
          {!full && (
            <p className="text-[11px] tracking-wide text-[#94A3B8]">
              Calm Observatory / Tactical Atelier
            </p>
          )}
        </div>
      </div>

      <SensoryRegler />

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={openTransparency}
          title="Energie-Matrix & Resonanz-Chancen anzeigen"
          data-testid="transparency-open"
          className="inline-flex items-center gap-2 rounded-full border border-[rgba(148,163,184,0.18)] bg-[#121826]/70 px-3 py-1.5 text-[12px] font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
        >
          <Brain className="h-3.5 w-3.5" strokeWidth={1.9} />
          Matrix
        </button>
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(245,158,11,0.24)] bg-[rgba(245,158,11,0.07)] px-3 py-1.5 text-[12px] font-medium tabular-nums text-[#FCD34D]"
          data-testid="points-badge"
          title="Fokus-Energie"
        >
          <Zap className="h-3.5 w-3.5 text-[#F59E0B]" strokeWidth={1.9} />
          {points.toLocaleString('de-DE', { maximumFractionDigits: 2 })}
        </span>
        <BuildModeIndicator />
        {buildMode === 'full' && (
          <button
            type="button"
            onClick={openChronicle}
            title="Observatoriums-Chronik & Spielstand-Sicherung"
            data-testid="chronicle-open"
            className="inline-flex items-center gap-2 rounded-full border border-[rgba(148,163,184,0.18)] bg-[#121826]/70 px-3 py-1.5 text-[12px] font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
          >
            <ScrollText className="h-3.5 w-3.5" strokeWidth={1.9} />
            Chronik
          </button>
        )}
        <button
          type="button"
          onClick={() => enterEmergencyMode()}
          aria-pressed={emergencyMode}
          title="Notfallmodus aktivieren"
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors',
            emergencyMode
              ? 'border-[rgba(167,139,250,0.5)] bg-[rgba(167,139,250,0.14)] text-[#C4B5FD]'
              : 'border-[rgba(148,163,184,0.18)] bg-[#121826]/70 text-[#94A3B8] hover:text-[#F1F5F9]',
          )}
        >
          <Shield className="h-3.5 w-3.5" strokeWidth={1.9} />
          Notfall
        </button>
      </div>
    </header>
  );
}
