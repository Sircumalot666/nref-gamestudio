// BottomDock — fixe 56-px-Leiste mit fuenf Hauptwegen: „Aufgaben", „Stationen"
// und „Expeditionen" sind ab Phase 2 aktiv (Stationen W2, Expeditionen W3 —
// der Expeditionen-Drawer ist live), Schmiede und Forschung & Regal bleiben
// Phase-3-Reservat („Folgt in Phase 3", keine Attrappe). Waehrend eine
// Fundkiste auf der Landeplattform wartet, traegt der Expeditionen-Tab einen
// kleinen Bernstein-Punkt (role=status „Fundkiste bereit"). Deaktivierte
// Wege: Kurz-Hinweis im title, reduzierte Deckkraft, kein Klick-Handler.
// // @req REQ-GJ-59, REQ-GJ-64, REQ-GJ-65

import { BookOpen, Hammer, ListChecks, Rocket, Wrench, type LucideIcon } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';

export interface BottomDockProps {
  tasksActive: boolean;
  onOpenTasks: () => void;
  /** @req REQ-GJ-64 — Stationen aktiv ab Phase 2 W2. */
  stationsActive: boolean;
  onOpenStations: () => void;
  /** @req REQ-GJ-65 — Expeditionen aktiv ab Phase 2 W3. */
  expeditionsActive: boolean;
  onOpenExpeditions: () => void;
  /** @req REQ-GJ-65 — Wartende Fundkiste: Bernstein-Punkt am Tab. */
  crateReady: boolean;
  gate: SenseGate;
}

type DockEntry = {
  id: 'tasks' | 'stations' | 'expeditions' | 'forge' | 'research';
  label: string;
  icon: LucideIcon;
  testid: string;
  mode: 'open' | 'disabled';
  hint?: string;
};

const DOCK_ENTRIES: readonly DockEntry[] = [
  { id: 'tasks', label: 'Aufgaben', icon: ListChecks, testid: 'venture-dock-tasks', mode: 'open' },
  { id: 'stations', label: 'Stationen', icon: Wrench, testid: 'venture-dock-stations', mode: 'open' }, // @req REQ-GJ-64
  { id: 'expeditions', label: 'Expeditionen', icon: Rocket, testid: 'venture-dock-expeditions', mode: 'open' }, // @req REQ-GJ-65
  {
    id: 'forge',
    label: 'Schmiede',
    icon: Hammer,
    testid: 'venture-dock-forge',
    mode: 'disabled',
    hint: 'Folgt in Phase 3', // Phase-3-Reservat
  },
  {
    id: 'research',
    label: 'Forschung & Regal',
    icon: BookOpen,
    testid: 'venture-dock-research',
    mode: 'disabled',
    hint: 'Folgt in Phase 3', // Phase-3-Reservat
  },
];

export function BottomDock(props: BottomDockProps) {
  const hover = props.gate.transitionMs === 0 ? 'transition-none' : 'transition-colors duration-200';

  return (
    <nav
      data-testid="venture-dock"
      aria-label="Hauptnavigation"
      className="relative z-20 grid h-[56px] shrink-0 grid-cols-5 border-t border-[rgba(148,163,184,0.12)] bg-[#121826]/80 backdrop-blur-md"
    >
      {DOCK_ENTRIES.map((entry) => {
        const Icon = entry.icon;
        if (entry.mode === 'open') {
          const active =
            entry.id === 'tasks'
              ? props.tasksActive
              : entry.id === 'stations'
                ? props.stationsActive
                : props.expeditionsActive;
          const onClick =
            entry.id === 'tasks'
              ? props.onOpenTasks
              : entry.id === 'stations'
                ? props.onOpenStations
                : props.onOpenExpeditions;
          return (
            <button
              key={entry.id}
              type="button"
              data-testid={entry.testid}
              onClick={onClick}
              aria-expanded={active}
              className={cn(
                'relative flex h-full w-full flex-col items-center justify-center gap-1 px-1 text-[#F1F5F9]',
                hover,
                'hover:bg-[rgba(148,163,184,0.06)]',
              )}
            >
              <Icon
                size={16}
                className={active ? 'text-[#38BDF8]' : 'text-[#94A3B8]'}
                aria-hidden="true"
              />
              <span className="max-w-full truncate text-[11px] leading-none">{entry.label}</span>
              {/* Fundkiste bereit: 6-8 px Bernstein-Punkt am Expeditionen-Tab
                  (nur bei crateReady; ruhig, in calm ohne Glow). // @req REQ-GJ-65 */}
              {entry.id === 'expeditions' && props.crateReady && (
                <span
                  data-testid="venture-dock-crate-dot"
                  role="status"
                  aria-label="Fundkiste bereit"
                  className="absolute right-[18%] top-[10%] h-[7px] w-[7px] rounded-full bg-[#F59E0B]"
                  style={
                    props.gate.transitionMs === 0
                      ? undefined
                      : { boxShadow: '0 0 6px rgba(245,158,11,0.8)' }
                  }
                />
              )}
            </button>
          );
        }
        return (
          <button
            key={entry.id}
            type="button"
            data-testid={entry.testid}
            aria-disabled="true"
            tabIndex={-1}
            title={entry.hint}
            className={cn(
              'flex h-full w-full cursor-not-allowed flex-col items-center justify-center gap-1 px-1 opacity-40',
              hover,
            )}
          >
            <Icon size={16} className="text-[#94A3B8]" aria-hidden="true" />
            <span className="max-w-full truncate text-[11px] leading-none text-[#94A3B8]">
              {entry.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
