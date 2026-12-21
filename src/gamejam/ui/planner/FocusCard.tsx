// FocusCard — «Nur 1 Ding jetzt»: kompakte Karte der aktuellen Auswahl
// (Titel / Timer / Fertig). Timer-Presets kommen ausschliesslich aus
// cadence.focusTimersMin; der Countdown läuft ganzzahlig mm:ss und endet
// straffrei — der Ablauf-Chime erklingt nur in balanced/vivid (das zentrale
// JamAudio-Gate stuft calm ohnehin stumm). Abbruch kostet exakt nichts.
// // @req REQ-GJ-82

import { useEffect, useRef, useState } from 'react';
import { Crosshair } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { TaskItem } from '../../engine/ventureTypes.ts';

export interface FocusSessionView {
  active: boolean; // @req REQ-GJ-82
  durationMs: number | null; // @req REQ-GJ-82
  startedAtMs: number | null; // @req REQ-GJ-82
}

export interface FocusCardProps {
  task: TaskItem;
  session: FocusSessionView;
  presets: readonly number[]; // Angebots-Stufen aus der Konfiguration // @req REQ-GJ-82
  onStart: (minutes: number) => void; // @req REQ-GJ-82
  onStop: () => void; // Uhr still stellen (Spotlight bleibt) // @req REQ-GJ-82
  onFinish: () => void; // Fertig/Abbruch: Spotlight verlassen, straffrei // @req REQ-GJ-82
  onExpire: () => void; // Ablauf-Chime (nur balanced/vivid hörbar) // @req REQ-GJ-82
  gate: SenseGate;
}

/** Ganzzahlige Restanzeigege mm:ss (Deckel nach oben, nie 59.9-Resten). */
function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000)); // @req REQ-GJ-82
  const minutes = Math.floor(totalSeconds / 60); // @req REQ-GJ-82
  const seconds = totalSeconds % 60; // @req REQ-GJ-82
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function FocusCard({ task, session, presets, onStart, onStop, onFinish, onExpire, gate }: FocusCardProps) {
  const instant = gate.transitionMs === 0;
  const running = session.active && session.startedAtMs !== null && session.durationMs !== null;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const chimedRef = useRef(false);

  // Lokaler Herzschlag NUR während laufender Uhr (250 ms Takt, aufräumbar).
  useEffect(() => {
    if (!running) return undefined;
    const heartbeat = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(heartbeat);
  }, [running]);

  // Ablauf: EIN Chime, Uhr still gestellt, Spotlight bleibt bewusst bestehen.
  useEffect(() => {
    if (!running || session.startedAtMs === null || session.durationMs === null) return;
    const remaining = session.durationMs - (nowMs - session.startedAtMs);
    if (remaining > 0) return;
    if (!chimedRef.current) {
      chimedRef.current = true; // @req REQ-GJ-82 — genau EIN Ablauf-Klang
      onExpire();
      onStop();
    }
  }, [running, nowMs, session.startedAtMs, session.durationMs, onExpire, onStop]);

  // Neue Uhr: Chime-Marke zurücksetzen (idempotent je Sitzung).
  useEffect(() => {
    if (running) chimedRef.current = false;
  }, [running, session.startedAtMs]);

  const remainingMs =
    running && session.startedAtMs !== null && session.durationMs !== null
      ? Math.max(0, session.durationMs - (nowMs - session.startedAtMs))
      : null;
  const progressPct =
    remainingMs !== null && session.durationMs !== null && session.durationMs > 0
      ? Math.round(((session.durationMs - remainingMs) / session.durationMs) * 100)
      : 0;

  return (
    <article
      data-testid="focus-card"
      className="relative mb-2 rounded-lg border border-[rgba(148,163,184,0.2)] bg-[#121826]/85 px-3 py-2.5 backdrop-blur-sm"
    >
      <div className="flex items-center gap-2">
        <Crosshair size={13} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
        <h4 className="min-w-0 flex-1 truncate text-sm font-medium text-[#F1F5F9]">{task.title}</h4>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="text-xl font-semibold tabular-nums text-[#F1F5F9]">
          {remainingMs !== null ? formatRemaining(remainingMs) : '--:--'}
        </span>
        <span className="ml-auto flex items-center gap-1.5">
          {presets.map((minutes) => (
            <button
              key={minutes}
              type="button"
              data-testid={`focus-timer-${minutes}`}
              aria-label={`${minutes} Minuten Fokus`}
              disabled={running}
              onClick={() => onStart(minutes)} // @req REQ-GJ-82
              className={cn(
                'flex h-6 items-center rounded-md border border-[rgba(148,163,184,0.12)] px-2 text-[11px] tabular-nums text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                instant ? 'transition-none' : 'transition-colors duration-200',
                running && 'cursor-not-allowed opacity-40',
              )}
            >
              {minutes}'
            </button>
          ))}
          <button
            type="button"
            data-testid="focus-abort"
            aria-label="Fokus abbrechen — ohne Strafe"
            onClick={onFinish} // straffrei // @req REQ-GJ-82
            className={cn(
              'flex h-6 items-center rounded-md border border-[rgba(148,163,184,0.12)] px-2 text-[11px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              instant ? 'transition-none' : 'transition-colors duration-200',
            )}
          >
            Abbrechen
          </button>
          <button
            type="button"
            data-testid="focus-done"
            aria-label="Fokus fertig"
            onClick={onFinish} // @req REQ-GJ-82
            className={cn(
              'flex h-6 items-center rounded-md border border-[rgba(56,189,248,0.45)] px-2 text-[11px] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.14)]',
              instant ? 'transition-none' : 'transition-colors duration-200',
            )}
          >
            Fertig
          </button>
        </span>
      </div>
      <div className="mt-2 h-0.5 overflow-hidden rounded-full bg-[rgba(148,163,184,0.15)]">
        <div
          className={cn(
            'h-full rounded-full bg-[#38BDF8]', // Cyan = Fortschritt // @req REQ-GJ-82
            instant ? 'transition-none' : 'transition-all duration-[250ms] ease-linear',
          )}
          style={{ width: `${progressPct}%` }}
        />
      </div>
    </article>
  );
}
