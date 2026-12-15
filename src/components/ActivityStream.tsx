// @req REQ-SOZ-01
import { useState } from 'react';
import { Radio, ChevronRight, Info } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';

export function ActivityStream() {
  const { activityFeed, activityDisclaimer, profile, focusSession } = useSensory();
  const [expanded, setExpanded] = useState(true);

  // @req REQ-SOZ-01 / REQ-FOK-02 — ausgebld. bei calm oder aktivem Schild.
  const shieldUp =
    !!focusSession && focusSession.status === 'running' && focusSession.shieldActive;
  const suppressed = profile.mode === 'calm' || shieldUp;

  if (suppressed) return null;

  return (
    <aside
      className="hidden w-72 shrink-0 lg:block"
      data-testid="activity-stream"
      aria-label="Asynchroner Aktivitätsstrom"
    >
      <div className="sticky top-6 rounded-3xl border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 p-5 backdrop-blur-sm">
        <div className="flex items-start justify-between gap-2">
          <p className="flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
            <Radio className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
            Nebenraum
          </p>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            data-testid="stream-collapse"
            className="grid h-6 w-6 place-items-center rounded-full border border-[rgba(148,163,184,0.2)] text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
          >
            <ChevronRight
              className={cn('h-3.5 w-3.5 transition-transform', expanded ? 'rotate-90' : '')}
              strokeWidth={2}
            />
          </button>
        </div>

        <p className="mt-2 flex items-start gap-1.5 text-[10px] leading-snug text-[#A78BFA]">
          <Info className="mt-0.5 h-3 w-3 shrink-0" strokeWidth={2} />
          {activityDisclaimer}
        </p>

        {expanded && (
          <ul className="mt-4 space-y-3" data-testid="activity-feed">
            {activityFeed.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-[rgba(148,163,184,0.10)] bg-[#1A2234]/50 p-3"
                data-testid="activity-feed-item"
              >
                <p className="text-[12px] leading-relaxed text-[#CBD5E1]">
                  <span className="font-medium text-[#F1F5F9]">{item.actor}</span>{' '}
                  {item.verb} <span className="italic">{item.topic}</span>.
                </p>
                <p className="mt-1 text-[10px] text-[#94A3B8]">vor {item.agoHours} Std</p>
              </li>
            ))}
          </ul>
        )}

        {expanded && (
          <p className="mt-4 text-[10px] leading-snug text-[#94A3B8]">
            Reine Praesenz ohne Erwartung: Niemand wartet auf Antwort, Bewertung oder Gegenleistung.
          </p>
        )}
      </div>
    </aside>
  );
}
