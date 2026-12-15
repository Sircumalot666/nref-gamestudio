// @req REQ-ERF-02
// @req REQ-REI-01
import { Timer, CornerDownLeft } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';

// docked=false (thesis): fixierte Leiste ueber der Inbox, 1:1 wie zuvor.
// docked=true (full): normale Zeile im unteren HUD-Dock (kein fixed).
export function OverdueStrip({ docked = false }: { docked?: boolean }) {
  const { overdueInbox, adoptInbox, focusMode, focusSession, profile } = useSensory();
  const shieldUp = !!focusSession && focusSession.status === 'running' && focusSession.shieldActive;

  const visible = overdueInbox.length > 0 && !focusMode && !shieldUp;
  if (!visible) return null;

  return (
    <div
      className={cn(
        docked
          ? 'relative z-10 mb-2'
          : 'pointer-events-none fixed inset-x-0 bottom-[132px] z-20 px-4',
      )}
      data-testid="overdue-strip"
    >
      <div
        className={cn(
          'pointer-events-auto mx-auto w-full rounded-2xl border border-[rgba(167,139,250,0.28)] p-3 backdrop-blur-md',
          docked ? 'bg-[#121826]/70' : 'max-w-2xl bg-[#121826]/92',
        )}
      >
        <p className="mb-2 flex items-center gap-2 px-1 text-[11px] tracking-[0.2em] text-[#C4B5FD] uppercase">
          <Timer className="h-3.5 w-3.5 text-[#A78BFA]" strokeWidth={2} />
          Sanft zurueck — Fristen verstrichen, alles gut
        </p>
        <ul className="space-y-1.5">
          {overdueInbox.map((entry) => (
            <li
              key={entry.id}
              className="flex items-center justify-between gap-3 rounded-xl bg-[rgba(167,139,250,0.07)] px-3 py-2"
              data-testid="overdue-item"
            >
              <span className="truncate text-[13px] text-[#DDD6FE]">{entry.text}</span>
              <button
                type="button"
                onClick={() => adoptInbox(entry.id)}
                data-testid="overdue-adopt"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[rgba(167,139,250,0.35)] bg-[rgba(167,139,250,0.12)] px-2.5 py-1 text-[11px] font-semibold text-[#C4B5FD] transition-transform active:scale-[0.97]"
              >
                <CornerDownLeft className="h-3 w-3" strokeWidth={2.25} />
                {profile.mode === 'calm' ? 'Übernehmen' : 'In den Fokus'}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
