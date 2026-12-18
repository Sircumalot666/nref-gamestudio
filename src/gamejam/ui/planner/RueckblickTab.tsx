// RueckblickTab — erweiterter Rueckblick (Phase 4B, W7-Darstellung): vier
// POSITIVE Zaehler (abgeschlossene Etappen, geparkte Funken, durchgezogene
// Ketten, verewigte Leitsterne) in den Zeitraeumen Heute / Diese Woche /
// Gesamt — null Defizit-Zaehler, null Vorwurf bei leeren Tagen (NREF).
// Darunter die Durchgezogen-Chronik: append-only Ehren-Einträge der
// vollendeten Leitsterne (Titel, Etappen, Abschlussdatum), chronologisch.
// // @req REQ-GJ-93

import { useMemo, useState } from 'react';
import { Link2, Lightbulb, Package, Star } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { selectRecapStats } from '../../state/useVentureSnapshot.ts';
import type { RecapRange } from '../../engine/venture/recap.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';

type Period = 'heute' | 'woche' | 'gesamt';

function startOfTodayMs(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
}

function startOfWeekMs(): number {
  const now = new Date();
  const dow = (now.getDay() + 6) % 7; // Montag = 0
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow).getTime();
}

function fmtDate(ms: number): string {
  return new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(ms);
}

const PERIODS: ReadonlyArray<{ id: Period; label: string }> = [
  { id: 'heute', label: 'Heute' },
  { id: 'woche', label: 'Diese Woche' },
  { id: 'gesamt', label: 'Gesamt' },
];

export interface RueckblickTabProps {
  state: VentureState;
  gate: SenseGate;
}

export function RueckblickTab({ state, gate }: RueckblickTabProps) {
  const instant = gate.transitionMs === 0;
  const warm = gate.floatStyle !== 'static';
  const [period, setPeriod] = useState<Period>('gesamt');

  const range: RecapRange | undefined = useMemo(() => {
    if (period === 'heute') return { fromMs: startOfTodayMs(), toMs: null }; // @req REQ-GJ-93
    if (period === 'woche') return { fromMs: startOfWeekMs(), toMs: null }; // @req REQ-GJ-93
    return undefined; // @req REQ-GJ-93 — Gesamt: offen
  }, [period]);

  const stats = selectRecapStats(state, range); // @req REQ-GJ-93

  const cards: ReadonlyArray<{
    key: string;
    value: number;
    caption: string;
    icon: typeof Star;
    hue: string;
  }> = [
    { key: 'stages', value: stats.stagesCompleted, caption: 'Etappen geschafft', icon: Package, hue: '#38BDF8' },
    { key: 'chains', value: stats.chainsCompleted, caption: 'Ketten durchgezogen', icon: Link2, hue: '#38BDF8' },
    { key: 'sparks', value: stats.sparksParked, caption: 'Funken geparkt', icon: Lightbulb, hue: '#A78BFA' },
    { key: 'goals', value: stats.goalsImmortalized, caption: 'Leitsterne verewigt', icon: Star, hue: warm ? '#F59E0B' : '#94A3B8' },
  ];

  const chronicle = [...state.grandGoalChronicle].sort((a, b) => a.completedAtMs - b.completedAtMs); // @req REQ-GJ-93

  return (
    <div className="flex flex-col gap-4 pb-2">
      <div
        role="group"
        aria-label="Zeitraum"
        className="flex items-center gap-0.5 self-start rounded-md border border-[rgba(148,163,184,0.12)] p-0.5"
      >
        {PERIODS.map((p) => {
          const active = period === p.id;
          return (
            <button
              key={p.id}
              type="button"
              data-testid={`recap-period-${p.id}`}
              aria-pressed={active}
              onClick={() => setPeriod(p.id)}
              className={cn(
                'whitespace-nowrap rounded px-2 py-1 text-[11px]',
                instant ? 'transition-none' : 'transition-colors duration-200',
                active
                  ? 'bg-[rgba(56,189,248,0.12)] text-[#F1F5F9] shadow-[inset_0_-2px_0_0_#38BDF8]'
                  : 'text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              )}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Positive Zaehlerkarten — flach, ohne Karton-in-Karton */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.key} data-testid={`recap-stat-${card.key}`} className="border-t border-[rgba(148,163,184,0.12)] pt-2">
              <dt className="flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                <Icon size={12} style={{ color: card.hue }} aria-hidden="true" />
                {card.caption}
              </dt>
              <dd className="mt-0.5 text-2xl font-semibold tabular-nums text-[#F1F5F9]">
                {Math.trunc(card.value).toString()}
              </dd>
            </div>
          );
        })}
      </dl>

      {/* Durchgezogen-Chronik (append-only) */}
      <section aria-label="Durchgezogen-Chronik">
        <h4 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">Durchgezogen-Chronik</h4>
        {chronicle.length === 0 ? (
          <p className="rounded-md border border-dashed border-[rgba(148,163,184,0.2)] px-3 py-5 text-center text-sm text-[#94A3B8]">
            Sobald ein Leitstern ganz durchzogen ist, erhält er hier seinen ehrenvollen Eintrag.
          </p>
        ) : (
          <ol className="flex flex-col gap-2">
            {chronicle.map((entry) => (
              <li
                key={entry.goalId}
                data-testid="chronik-entry"
                className="flex items-start gap-2 border-b border-[rgba(148,163,184,0.1)] pb-2 last:border-b-0"
              >
                <Star size={13} className={cn('mt-0.5 shrink-0', warm ? 'text-[#F59E0B]' : 'text-[#94A3B8]')} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#F1F5F9]">{entry.title}</p>
                  <p className="mt-0.5 truncate text-[11px] text-[#94A3B8]">{entry.stageTitles.join(' · ')}</p>
                </div>
                <time dateTime={new Date(entry.completedAtMs).toISOString()} className="shrink-0 text-[11px] tabular-nums text-[#94A3B8]">
                  {fmtDate(entry.completedAtMs)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
