// BottomDock — fixe 56-px-Leiste mit fuenf Hauptwegen: „Aufgaben" ist in
// Phase 1 aktiv und oeffnet den Drawer; Stationen/Expeditionen (Phase 2)
// und Schmiede/Forschung & Regal (Phase 3) bleiben ehrlich deaktiviert —
// Kurz-Hinweis im title, reduzierte Deckkraft, kein Klick-Handler.
// // @req REQ-GJ-59

import { BookOpen, Hammer, ListChecks, Rocket, Wrench, type LucideIcon } from 'lucide-react';
import { cn } from '../cn.ts';

export interface BottomDockProps {
  tasksActive: boolean;
  onOpenTasks: () => void;
  /** calm: keine CSS-Uebergangszeiten am Chrom (Sensory-Disziplin). */
  instant: boolean;
}

interface DockEntry {
  id: string;
  label: string;
  icon: LucideIcon;
  phase: 1 | 2 | 3;
  testid: string;
}

const DOCK_ENTRIES: readonly DockEntry[] = [
  { id: 'tasks', label: 'Aufgaben', icon: ListChecks, phase: 1, testid: 'venture-dock-tasks' },
  { id: 'stations', label: 'Stationen', icon: Wrench, phase: 2, testid: 'venture-dock-stations' },
  { id: 'expeditions', label: 'Expeditionen', icon: Rocket, phase: 2, testid: 'venture-dock-expeditions' },
  { id: 'forge', label: 'Schmiede', icon: Hammer, phase: 3, testid: 'venture-dock-forge' },
  { id: 'research', label: 'Forschung & Regal', icon: BookOpen, phase: 3, testid: 'venture-dock-research' },
];

export function BottomDock({ tasksActive, onOpenTasks, instant }: BottomDockProps) {
  const hover = instant ? 'transition-none' : 'transition-colors duration-200';

  return (
    <nav
      data-testid="venture-dock"
      aria-label="Hauptnavigation"
      className="relative z-20 grid h-[56px] shrink-0 grid-cols-5 border-t border-[rgba(148,163,184,0.12)] bg-[#121826]/80 backdrop-blur-md"
    >
      {DOCK_ENTRIES.map((entry) => {
        const Icon = entry.icon;
        if (entry.phase === 1) {
          return (
            <button
              key={entry.id}
              type="button"
              data-testid={entry.testid}
              onClick={onOpenTasks}
              aria-expanded={tasksActive}
              className={cn(
                'flex h-full w-full flex-col items-center justify-center gap-1 px-1 text-[#F1F5F9]',
                hover,
                'hover:bg-[rgba(148,163,184,0.06)]',
              )}
            >
              <Icon
                size={16}
                className={tasksActive ? 'text-[#38BDF8]' : 'text-[#94A3B8]'}
                aria-hidden="true"
              />
              <span className="max-w-full truncate text-[11px] leading-none">{entry.label}</span>
            </button>
          );
        }
        const hint = entry.phase === 2 ? 'Folgt in Phase 2' : 'Folgt in Phase 3';
        return (
          <button
            key={entry.id}
            type="button"
            data-testid={entry.testid}
            aria-disabled="true"
            tabIndex={-1}
            title={hint}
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
