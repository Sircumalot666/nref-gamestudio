// BottomDock — fixe 56-px-Leiste mit fuenf Hauptwegen: „Cockpit“, „Stationen“,
// „Expeditionen“, „Schmiede“ und „Forschung & Regal“ sind ALLE aktiv (die
// Schmiede lebt seit Phase 3 W1/W2, Forschung & Regal seit W4/W5 — das
// ehemalige Reservat ist ersetzt). Waehrend eine Fundkiste auf der Lande-
// plattform wartet, traegt der Expeditionen-Tab einen kleinen Bernstein-
// Punkt (role=status „Fundkiste bereit“).
// // @req REQ-GJ-59, REQ-GJ-64, REQ-GJ-65, REQ-GJ-71, REQ-GJ-72, REQ-GJ-74, REQ-GJ-75

import { BookOpen, Hammer, ListChecks, Rocket, Wrench, type LucideIcon } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';

export interface BottomDockProps {
  tasksActive: boolean;
  onOpenTasks: () => void;
  /**
   * Zentrale Aktivierungs-Naht (Phase 6 UI-1): JEDER Dock-Klick wird zuerst
   * an JamRoot gemeldet, das Ansicht (Cockpit/Werkstatt) und Drawer orchestriert.
   * Ohne Naht greift der klassische Direkt-Oeffner.
   * // @req REQ-GJ-108
   */
  onEntryActivate?: (id: DockId) => void;
  /** @req REQ-GJ-64 — Stationen aktiv ab Phase 2 W2. */
  stationsActive: boolean;
  onOpenStations: () => void;
  /** @req REQ-GJ-65 — Expeditionen aktiv ab Phase 2 W3. */
  expeditionsActive: boolean;
  onOpenExpeditions: () => void;
  /** @req REQ-GJ-71, REQ-GJ-72 — Schmiede-Drawer live ab Phase 3 W1/W2. */
  forgeActive: boolean;
  onOpenForge: () => void;
  /** @req REQ-GJ-74, REQ-GJ-75 — Forschung & Regal live ab Phase 3 W4/W5. */
  researchActive: boolean;
  onOpenResearch: () => void;
  /** @req REQ-GJ-65 — Wartende Fundkiste: Bernstein-Punkt am Tab. */
  crateReady: boolean;
  gate: SenseGate;
}

export type DockId = 'tasks' | 'stations' | 'expeditions' | 'forge' | 'research';

interface DockEntry {
  id: DockId;
  label: string;
  icon: LucideIcon;
  testid: string;
}

const DOCK_ENTRIES: readonly DockEntry[] = [
  { id: 'tasks', label: 'Cockpit', icon: ListChecks, testid: 'venture-dock-tasks' }, // @req REQ-GJ-108 — Umbenennung, Testid bleibt
  { id: 'stations', label: 'Stationen', icon: Wrench, testid: 'venture-dock-stations' }, // @req REQ-GJ-64
  { id: 'expeditions', label: 'Expeditionen', icon: Rocket, testid: 'venture-dock-expeditions' }, // @req REQ-GJ-65
  { id: 'forge', label: 'Schmiede', icon: Hammer, testid: 'venture-dock-forge' }, // @req REQ-GJ-71
  { id: 'research', label: 'Forschung & Regal', icon: BookOpen, testid: 'venture-dock-research' }, // @req REQ-GJ-74
];

export function BottomDock(props: BottomDockProps) {
  const hover = props.gate.transitionMs === 0 ? 'transition-none' : 'transition-colors duration-200';

  const isActive = (id: DockId): boolean =>
    id === 'tasks'
      ? props.tasksActive
      : id === 'stations'
        ? props.stationsActive
        : id === 'expeditions'
          ? props.expeditionsActive
          : id === 'forge'
            ? props.forgeActive
            : props.researchActive;

  const openHandler = (id: DockId): (() => void) =>
    id === 'tasks'
      ? props.onOpenTasks
      : id === 'stations'
        ? props.onOpenStations
        : id === 'expeditions'
          ? props.onOpenExpeditions
          : id === 'forge'
            ? props.onOpenForge
            : props.onOpenResearch;

  return (
    <nav
      data-testid="venture-dock"
      aria-label="Hauptnavigation"
      className="relative z-20 grid h-[56px] shrink-0 grid-cols-5 border-t border-[rgba(148,163,184,0.12)] bg-[#121826]/80 backdrop-blur-md"
    >
      {DOCK_ENTRIES.map((entry) => {
        const Icon = entry.icon;
        const active = isActive(entry.id);
        return (
          <button
            key={entry.id}
            type="button"
            data-testid={entry.testid}
            onClick={() => {
              if (props.onEntryActivate) props.onEntryActivate(entry.id);
              else openHandler(entry.id)();
            }}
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
      })}
    </nav>
  );
}
