// @req REQ-REI-01
// @req REQ-NOT-01
import { Orbit, Shield } from 'lucide-react';
import { SensoryRegler } from './SensoryRegler.tsx';
import { BuildModeIndicator } from './BuildModeIndicator.tsx';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';

export function TopBar({ className }: { className?: string }) {
  const { emergencyMode, enterEmergencyMode } = useSensory();

  return (
    <header
      className={cn(
        'flex items-center justify-between gap-4 border-b border-[rgba(148,163,184,0.12)] px-6 py-4 backdrop-blur-sm',
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl border border-[rgba(56,189,248,0.24)] bg-[rgba(56,189,248,0.08)]">
          <Orbit className="h-5 w-5 text-[#38BDF8]" strokeWidth={1.75} />
        </span>
        <div className="leading-tight">
          <p className="text-[13px] font-semibold tracking-[0.22em] text-[#F1F5F9] uppercase">
            NREF Observatorium
          </p>
          <p className="text-[11px] tracking-wide text-[#94A3B8]">
            Calm Observatory / Tactical Atelier
          </p>
        </div>
      </div>

      <SensoryRegler />

      <div className="flex items-center gap-3">
        <BuildModeIndicator />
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
