// @req REQ-REI-01
// @req REQ-REI-02
// @req REQ-BEL-02
// @req REQ-BEL-05
// @req REQ-NOT-01
//
// HUD-Ressourcenleiste der Game-Shell (Sprint 8, nur full-Modus):
// Energie-Guthaben, passive Rate /min, Audio-Toggle (Standard AUS; calm stumm),
// Reiz-Regler, Energie-Matrix-Zugang (Transparenz) und Notfall-Schalter.

import { Volume2, VolumeX, Zap, Brain, Shield, Activity, Orbit } from 'lucide-react';
import { useSensory } from '../../context/SensoryContext.tsx';
import { cn } from '../../lib/utils.ts';
import { SensoryRegler } from '../SensoryRegler.tsx';
import { BuildModeIndicator } from '../BuildModeIndicator.tsx';

function fmt(n: number, digits = 2): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: digits });
}

export function GameHudBar() {
  const {
    points,
    profile,
    getBaseYieldSnapshot,
    audioEnabled,
    setAudioEnabledAction,
    openTransparency,
    emergencyMode,
    enterEmergencyMode,
  } = useSensory();

  const view = getBaseYieldSnapshot();
  const calm = profile.mode === 'calm';

  return (
    <header
      className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(148,163,184,0.12)] bg-[#121826]/45 px-5 py-3 backdrop-blur-sm"
      data-testid="game-hud-bar"
    >
      {/* Schiffsnamen */}
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-xl border border-[rgba(56,189,248,0.24)] bg-[rgba(56,189,248,0.08)]">
          <Orbit className="h-5 w-5 text-[#38BDF8]" strokeWidth={1.75} />
        </span>
        <p className="text-[13px] font-semibold tracking-[0.22em] text-[#F1F5F9] uppercase">
          Astral Command
        </p>
        <BuildModeIndicator />
      </div>

      {/* Ressourcen & Steuerung */}
      <div className="flex flex-wrap items-center gap-2.5">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(245,158,11,0.24)] bg-[rgba(245,158,11,0.07)] px-3 py-1.5 text-[12px] font-medium tabular-nums text-[#FCD34D]"
          data-testid="points-badge"
          title="Fokus-Energie an Bord"
        >
          <Zap className="h-3.5 w-3.5 text-[#F59E0B]" strokeWidth={1.9} />
          {fmt(points)}
        </span>

        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(56,189,248,0.28)] bg-[rgba(56,189,248,0.07)] px-3 py-1.5 text-[12px] font-medium tabular-nums text-[#7DD3FC]"
          data-testid="hud-yield-rate"
          title="Passive Energie-Rate der Basis (pro Minute)"
        >
          <Activity className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={1.9} />
          +{fmt(view.ratePerMinute)}/min
        </span>

        {/* @req REQ-REI-02 — Audio-Toggle: Standard AUS, calm strukturell stumm. */}
        <button
          type="button"
          onClick={() => setAudioEnabledAction(!audioEnabled)}
          aria-pressed={audioEnabled}
          data-testid="audio-toggle"
          title={
            calm
              ? 'Audio-Signale (im calm-Modus immer stumm)'
              : audioEnabled
                ? 'Audio-Signale ausschalten'
                : 'Audio-Signale aktivieren'
          }
          className={cn(
            'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors',
            audioEnabled && !calm
              ? 'border-[rgba(56,189,248,0.4)] bg-[rgba(56,189,248,0.12)] text-[#7DD3FC]'
              : 'border-[rgba(148,163,184,0.18)] bg-[#121826]/70 text-[#94A3B8] hover:text-[#F1F5F9]',
          )}
        >
          {audioEnabled && !calm ? (
            <Volume2 className="h-3.5 w-3.5" strokeWidth={1.9} />
          ) : (
            <VolumeX className="h-3.5 w-3.5" strokeWidth={1.9} />
          )}
          {audioEnabled && !calm ? 'Audio an' : 'Audio aus'}
        </button>

        <SensoryRegler />

        {/* @req REQ-BEL-02 — Transparenz ueber die Energie-Matrix bleibt erreichbar. */}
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

        {/* @req REQ-NOT-01 — Notfall-Schalter, ruhiges Violett, kein Alarm-Rot. */}
        <button
          type="button"
          onClick={() => enterEmergencyMode()}
          aria-pressed={emergencyMode}
          data-testid="emergency-switch"
          title="Notfall-Modus aktivieren (ruhiger Einstieg)"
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
