// @req REQ-FOK-02
// @req REQ-REI-01
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Timer, ShieldCheck, Play, CircleStop, CircleCheck } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';

const PRESETS = [10, 25, 45];

function fmtClock(minutes: number): string {
  const sign = minutes < 0 ? '+' : '';
  const abs = Math.abs(minutes);
  const m = Math.floor(abs);
  const s = Math.round((abs - m) * 60);
  return `${sign}${m}:${s.toString().padStart(2, '0')}`;
}

export function FocusSessionControl() {
  const {
    buildMode,
    focusSession,
    lastSessionEvaluation,
    startTimedSession,
    toggleShield,
    concludeSession,
    profile,
  } = useSensory();

  const [chosen, setChosen] = useState(25);
  // Tick treibt nur das Neu-Rendern des Uhrstands (Wert selbst ungenutzt).
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!focusSession || focusSession.status !== 'running') return;
    const iv = window.setInterval(() => setTick((t) => t + 1), 1000);
    return () => window.clearInterval(iv);
  }, [focusSession]);

  const running = !!focusSession && focusSession.status === 'running';
  const elapsed = running
    ? (Date.now() - focusSession!.startedAt) / 60000
    : 0;
  const remaining = running ? focusSession!.estimatedMinutes - elapsed : 0;

  return (
    <div
      className="mt-6 w-full max-w-md rounded-2xl border border-[rgba(148,163,184,0.14)] bg-[#1A2234]/50 p-5"
      data-testid="session-control"
    >
      <p className="mb-4 flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
        <Timer className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
        {buildMode === 'full' ? 'Fokus-Mission' : 'Zeitfenster-Protokoll'}
      </p>

      {!running && (
        <>
          <div className="flex flex-wrap items-center gap-2" data-testid="session-presets">
            {PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setChosen(m)}
                aria-pressed={chosen === m}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-[12px] font-medium tabular-nums transition-colors',
                  chosen === m
                    ? 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#7DD3FC]'
                    : 'border-[rgba(148,163,184,0.18)] text-[#94A3B8] hover:text-[#F1F5F9]',
                )}
              >
                {m} Min
              </button>
            ))}
          </div>

          <p className="mt-4 text-[12px] text-[#94A3B8]">
            {buildMode === 'full'
              ? 'Aktiviert das Ablenkungsschild: Orbit-Signale und Funksprueche bleiben waehrend der Mission vom Deck.'
              : 'Ablenkungsschild (freiwillig, sitzungsweise): blendet Inbox und Aktivitaetsstrom aus.'}
          </p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => startTimedSession(chosen, true)}
              data-testid="session-start-shield"
              className="inline-flex items-center gap-2 rounded-full bg-[#38BDF8] px-4 py-2 text-[13px] font-semibold text-[#0B0F17] transition-transform active:scale-[0.98]"
            >
              <ShieldCheck className="h-4 w-4" strokeWidth={2.25} />
              Mit Schild starten
            </button>
            <button
              type="button"
              onClick={() => startTimedSession(chosen, false)}
              data-testid="session-start-noshield"
              className="inline-flex items-center gap-2 rounded-full border border-[rgba(148,163,184,0.2)] px-4 py-2 text-[13px] font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
            >
              <Play className="h-4 w-4" strokeWidth={2} />
              Ohne Schild
            </button>
          </div>
        </>
      )}

      {running && (
        <div className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <span
              className="font-mono text-2xl tabular-nums text-[#F1F5F9]"
              data-testid="session-clock"
            >
              {remaining >= 0 ? '-' : ''}
              {fmtClock(remaining)}
            </span>
            <span className="text-[11px] text-[#94A3B8]">
              Schaetzung {focusSession!.estimatedMinutes} Min · Ist {fmtClock(elapsed)}
            </span>
          </div>
          <button
            type="button"
            onClick={toggleShield}
            aria-pressed={focusSession!.shieldActive}
            data-testid="shield-toggle"
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors',
              focusSession!.shieldActive
                ? 'border-[rgba(56,189,248,0.4)] bg-[rgba(56,189,248,0.12)] text-[#7DD3FC]'
                : 'border-[rgba(148,163,184,0.2)] text-[#94A3B8] hover:text-[#F1F5F9]',
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} />
            Ablenkungsschild {focusSession!.shieldActive ? 'aktiv' : 'aus'}
          </button>
          <div>
            <button
              type="button"
              onClick={() => concludeSession()}
              data-testid="session-end"
              className="inline-flex items-center gap-2 rounded-full border border-[rgba(148,163,184,0.24)] px-4 py-2 text-[13px] font-medium text-[#F1F5F9] transition-colors hover:bg-[rgba(148,163,184,0.08)]"
            >
              <CircleStop className="h-4 w-4" strokeWidth={2} />
              Sitzung beenden
            </button>
          </div>
        </div>
      )}

      {!running && lastSessionEvaluation && (
        <motion.div
          initial={{ opacity: profile.transitionDuration ? 0 : 1 }}
          animate={{ opacity: 1 }}
          transition={{ duration: profile.transitionDuration || 0 }}
          className="mt-4 rounded-xl border border-[rgba(148,163,184,0.14)] bg-[#121826]/70 p-3 text-[12px] leading-relaxed text-[#94A3B8]"
          data-testid="session-evaluation"
        >
          <span className="mr-1 inline-flex items-center gap-1 text-[#7DD3FC]">
            <CircleCheck className="h-3.5 w-3.5" strokeWidth={2} />
            Sitzung beendet.
          </span>{' '}
          {lastSessionEvaluation.estimateAccurate ? (
            <span className="text-[#FCD34D]">
              Treffsichere Navigation — +{lastSessionEvaluation.bonusPoints} Energie.
            </span>
          ) : (
            <span>
              {lastSessionEvaluation.deltaMinutes > 0
                ? `Laenger geworden (${Math.round(lastSessionEvaluation.deltaMinutes)} Min) — ganz okay, kein Abzug.`
                : 'Kuerzer geworden — auch okay, kein Abzug.'}
            </span>
          )}
        </motion.div>
      )}
    </div>
  );
}
