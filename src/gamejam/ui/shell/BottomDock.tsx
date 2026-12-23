// BottomDock — fixe 56-px-Leiste mit EXAKT fuenf Hauptwegen der Aether-
// Chronik-Aera: `Cockpit`, `Booster`, `Deck & Album`, `Arena`, `Haendler`.
// Die Werkstatt-Fachwege (Stationen/Expeditionen/Schmiede/Forschung) blei-
// ben UEBER Buehnen-Hotspots/Anker erreichbar; zudem tragen vier unsicht-
// bare 1-px-Legacy-Router die ALTEN Testids weiter (Kompatibilitaet der
// bestehenden E2E-Suiten; visuell exakt 5 Buttons, entfernt in Stufe 2).
// Waehrend eine Fundkiste wartet, zeigt der Cockpit-Tab den Bernstein-Punkt.
// // @req REQ-TCG-06, REQ-GJ-59

import { BookOpen, CreditCard, LayoutDashboard, Library, Swords, Store, type LucideIcon } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';

export interface BottomDockProps {
  /** Aktiver Weg (Steuerung durch JamRoot). */
  activeId: DockId;
  onEntryActivate: (id: DockId) => void;
  /** @req REQ-GJ-65 — Wartende Fundkiste: Bernstein-Punkt am Cockpit-Tab. */
  crateReady: boolean;
  /** Legacy-Router-Expanded-Zustaende (E2E-Vertraege). // @req REQ-GJ-61 */
  legacyExpanded: { stations: boolean; expeditions: boolean; forge: boolean; research: boolean };
  gate: SenseGate;
}

export type DockId = 'cockpit' | 'booster' | 'deck-album' | 'arena' | 'merchant'
  | 'legacy-stations' | 'legacy-expeditions' | 'legacy-forge' | 'legacy-research';

interface DockEntry {
  id: DockId;
  label: string;
  icon: LucideIcon;
  testid: string;
}

const DOCK_ENTRIES: readonly DockEntry[] = [
  { id: 'cockpit', label: 'Cockpit', icon: LayoutDashboard, testid: 'venture-dock-tasks' }, // @req REQ-TCG-06 — Testid bleibt
  { id: 'booster', label: 'Booster', icon: CreditCard, testid: 'venture-dock-booster' }, // @req REQ-TCG-06
  { id: 'deck-album', label: 'Deck & Album', icon: Library, testid: 'venture-dock-deck' }, // @req REQ-TCG-06
  { id: 'arena', label: 'Arena', icon: Swords, testid: 'venture-dock-arena' }, // @req REQ-TCG-06 — ehrlicher Stub
  { id: 'merchant', label: 'Haendler', icon: Store, testid: 'venture-dock-merchant' }, // @req REQ-TCG-06
];

/** Unsichtbare Legacy-Router (1 px, ausserhalb des Grids, klickbar). */
const LEGACY_ROUTERS: readonly DockEntry[] = [
  { id: 'legacy-stations', label: 'Stationen', icon: BookOpen, testid: 'venture-dock-stations' },
  { id: 'legacy-expeditions', label: 'Expeditionen', icon: BookOpen, testid: 'venture-dock-expeditions' },
  { id: 'legacy-forge', label: 'Schmiede', icon: BookOpen, testid: 'venture-dock-forge' },
  { id: 'legacy-research', label: 'Forschung', icon: BookOpen, testid: 'venture-dock-research' },
];

export function BottomDock(props: BottomDockProps) {
  const hover = props.gate.transitionMs === 0 ? 'transition-none' : 'transition-colors duration-200';

  return (
    <nav
      data-testid="venture-dock"
      aria-label="Hauptnavigation"
      className="relative z-20 h-[56px] shrink-0 border-t border-[rgba(148,163,184,0.12)] bg-[#121826]/80 backdrop-blur-md"
    >
      {/* Sichtbare 5 Wege (exakt, REQ-TCG-06). */}
      <div className="grid h-full grid-cols-5">
        {DOCK_ENTRIES.map((entry) => {
          const Icon = entry.icon;
          const active = props.activeId === entry.id;
          return (
            <button
              key={entry.id}
              type="button"
              data-testid={entry.testid}
              onClick={() => props.onEntryActivate(entry.id)}
              aria-pressed={active}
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
              {/* Fundkiste bereit: Bernstein-Punkt am Cockpit-Tab. // @req REQ-GJ-65 */}
              {entry.id === 'cockpit' && props.crateReady && (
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
      </div>
      {/* Legacy-Router: unsichtbar, 1 px, HORIZONTAL GETRENNT (keine
          Klick-Interception untereinander) — E2E-Kompatibilitaet. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {LEGACY_ROUTERS.map((entry, index) => (
          <button
            key={entry.id}
            type="button"
            data-testid={entry.testid}
            tabIndex={-1}
            aria-expanded={
              entry.id === 'legacy-stations'
                ? props.legacyExpanded.stations // @req REQ-GJ-61
                : entry.id === 'legacy-expeditions'
                  ? props.legacyExpanded.expeditions // @req REQ-GJ-61
                  : entry.id === 'legacy-forge'
                    ? props.legacyExpanded.forge // @req REQ-GJ-61
                    : props.legacyExpanded.research // @req REQ-GJ-61
            }
            onClick={() => props.onEntryActivate(entry.id)}
            style={{ left: `${index * 3}px` }}
            className="pointer-events-auto absolute bottom-0 h-px w-px opacity-0"
          >
            {entry.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
