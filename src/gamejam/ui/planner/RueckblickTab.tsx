// RueckblickTab — MERGED Rueckblick (Staffel B): oben der Perioden-Schal­
// ter (Heute / Diese Woche / Gesamt) und die GESAMTE positive Zaehlerdeck
// — die 4A-Abschluesse (Aufgaben, Unterpunkte, Brocken, Takt-Tage, Entlas-
// tungen, Kisten, Module, Rang) und die 4B-Zaehler (Etappen, Leitsterne,
// geparkte Funken, Ketten) aus EINER Pipeline (selectRecapForPeriod), al-
// les ganzzahlig, null Defizit-Zaehler. Dazu das warme Okafor-Fazit —
// strikt wertschaetzend, auch bei leeren Tagen (NREF) — und der ruhige
// Einstieg in die Wochen-Rueckblick-Karte. DARUNTER bleibt die 4B-Struk-
// tur unangetastet: die Durchzogen-Chronik (append-only Ehren-Eintraege
// der vollendeten Leitsterne). // @req REQ-GJ-93, REQ-GJ-86

import { useState } from 'react';
import {
  Activity,
  Award,
  Box,
  CalendarCheck,
  CloudRainWind,
  Cog,
  Lightbulb,
  Link2,
  ListChecks,
  ListTodo,
  Medal,
  Mountain,
  Package,
  Star,
  Sword,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { selectRecapForPeriod } from '../../state/useVentureSnapshot.ts';
import type { RecapPeriod, VentureState } from '../../engine/ventureTypes.ts';

type Period = Extract<RecapPeriod, 'today' | 'week' | 'all'>; // @req REQ-GJ-86

const PERIODS: ReadonlyArray<{ id: Period; label: string }> = [
  { id: 'today', label: 'Heute' }, // @req REQ-GJ-86
  { id: 'week', label: 'Diese Woche' }, // @req REQ-GJ-86
  { id: 'all', label: 'Gesamt' }, // @req REQ-GJ-86
];

const ZERO_SAYINGS: readonly string[] = [
  'Auch ein stiller Tag gehört zur Arbeit — nichts verfällt hier.',
  'Leere Seiten sind erlaubt. Der Weg bleibt offen.',
  'Nichts geschafft ist nichts verloren. Es wartet geduldig.',
];

const FEW_SAYINGS: readonly string[] = [
  'Da läuft etwas. Klein und trotzdem echt.',
  'Schritte zählen — jeder einzelne davon.',
  'Solides Tempo. Bleib ruhig dran.',
];

const MANY_SAYINGS: readonly string[] = [
  'Ordentlich viel geschafft — sieht stark aus.',
  'Kräftiger Schnitt. Das trägt dich weit.',
  'Viel bewegt. Der Kopf darf das feiern.',
];

function okaforVerdict(sum: number, periodIndex: number): string {
  const pool = sum <= 0 ? ZERO_SAYINGS : sum <= 3 ? FEW_SAYINGS : MANY_SAYINGS; // @req REQ-GJ-93 — wertschaetzend, null Vorwurf
  return pool[(sum + periodIndex) % pool.length] ?? pool[0] ?? '';
}

export interface RueckblickTabProps {
  state: VentureState;
  gate: SenseGate;
  /** Ruft die ruhige Wochen-Rueckblick-Karte (Drawer-Overlay). // @req REQ-GJ-86 */
  onOpenWeeklyReview: () => void;
}

export function RueckblickTab({ state, gate, onOpenWeeklyReview }: RueckblickTabProps) {
  const instant = gate.transitionMs === 0;
  const warm = gate.floatStyle !== 'static';
  const [period, setPeriod] = useState<Period>('all');

  const periodIndex = PERIODS.findIndex((p) => p.id === period);
  const stats = selectRecapForPeriod(state, period, Date.now()); // @req REQ-GJ-86 — EINE Pipeline, alle Zaehler

  const cards: ReadonlyArray<{
    key: string;
    value: number;
    caption: string;
    icon: LucideIcon;
    hue: string;
  }> = [
    { key: 'aufgaben', value: stats.tasksCompleted, caption: 'Aufgaben', icon: ListChecks, hue: '#38BDF8' }, // @req REQ-GJ-86
    { key: 'unterpunkte', value: stats.checklistDone, caption: 'Unterpunkte', icon: ListTodo, hue: '#38BDF8' }, // @req REQ-GJ-86
    { key: 'brocken', value: stats.brockenCompleted, caption: 'Brocken', icon: Mountain, hue: '#38BDF8' }, // @req REQ-GJ-86
    { key: 'takt', value: stats.taktDays, caption: 'Takt-Tage', icon: Activity, hue: '#38BDF8' }, // @req REQ-GJ-83, REQ-GJ-86
    { key: 'entlastungen', value: stats.calibrations, caption: 'Entlastungen', icon: CloudRainWind, hue: '#A78BFA' }, // @req REQ-GJ-84, REQ-GJ-86
    { key: 'kisten', value: stats.cratesCollected, caption: 'Kisten', icon: Box, hue: '#38BDF8' }, // @req REQ-GJ-86
    { key: 'module', value: stats.modulesForged, caption: 'Module', icon: Cog, hue: '#38BDF8' }, // @req REQ-GJ-86
    { key: 'rang', value: stats.currentRank, caption: 'Rang', icon: Award, hue: '#38BDF8' }, // @req REQ-GJ-86
    { key: 'stages', value: stats.stagesCompleted, caption: 'Etappen', icon: Package, hue: '#38BDF8' }, // @req REQ-GJ-93
    { key: 'goals', value: stats.goalsImmortalized, caption: 'Leitsterne', icon: Star, hue: warm ? '#F59E0B' : '#94A3B8' }, // @req REQ-GJ-93
    { key: 'sparks', value: stats.sparksParked, caption: 'Funken', icon: Lightbulb, hue: '#A78BFA' }, // @req REQ-GJ-93
    { key: 'chains', value: stats.chainsCompleted, caption: 'Ketten', icon: Link2, hue: '#38BDF8' }, // @req REQ-GJ-93
    // Aether-Chronik (Stufe 3): TCG-Erfolgskarten als Kumulativa. // @req REQ-TCG-22
    { key: 'tcg-packs', value: stats.tcgPacksOpened, caption: 'Packs', icon: Package, hue: '#F59E0B' }, // @req REQ-TCG-22
    { key: 'tcg-collection', value: stats.tcgCollectionUnique, caption: `Sammlung/${stats.tcgCollectionTotal}`, icon: Star, hue: '#F59E0B' }, // @req REQ-TCG-22
    { key: 'tcg-bosses', value: stats.tcgBossesDefeated, caption: 'Bosse', icon: Sword, hue: '#F59E0B' }, // @req REQ-TCG-22
    { key: 'tcg-seals', value: stats.tcgSealsWon, caption: 'Siegel', icon: Medal, hue: '#A78BFA' }, // @req REQ-TCG-22
  ];

  const chronicle = [...state.grandGoalChronicle].sort((a, b) => a.completedAtMs - b.completedAtMs); // @req REQ-GJ-93
  const verdict = okaforVerdict(
    stats.tasksCompleted + stats.checklistDone + stats.brockenCompleted + stats.stagesCompleted + stats.chainsCompleted,
    periodIndex,
  );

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

      {/* Positive Zaehlerdeck — flach, ohne Karton-in-Karton, ganzzahlig */}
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

      {/* Warmes Fazit — strikt wertschaetzend, nie vorwurfsvoll // @req REQ-GJ-93 */}
      <figure className="border-t border-[rgba(148,163,184,0.12)] pt-2">
        <blockquote className="text-[11px] italic leading-snug text-[#94A3B8]">{verdict}</blockquote>
        <figcaption className="mt-1 text-right text-[10px] not-italic text-[rgba(148,163,184,0.6)]">— Okafor</figcaption>
      </figure>

      {/* Wochen-Rueckblick: ruhige Karte mit KW-Fortschritt (Esc schliesst) // @req REQ-GJ-86 */}
      <button
        type="button"
        data-testid="weekly-review-open"
        onClick={onOpenWeeklyReview}
        className={cn(
          'flex h-9 shrink-0 items-center justify-center gap-2 self-stretch rounded-md border border-[rgba(148,163,184,0.12)] px-3 text-xs text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
          instant ? 'transition-none' : 'transition-colors duration-200',
        )}
      >
        <CalendarCheck size={14} aria-hidden="true" />
        Wochenrückblick öffnen
      </button>

      {/* Durchgezogen-Chronik (append-only, 4B unveraendert) */}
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
                  {new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(entry.completedAtMs)}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
