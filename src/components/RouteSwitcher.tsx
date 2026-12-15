// @req REQ-ZIEL-01
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Waypoints, Plus, X, Archive, Route as RouteIcon } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';

export function RouteSwitcher() {
  const {
    buildMode, routeChips, activeGoalCompleted, profile,
    createRouteAction, switchRouteAction, archiveRouteAction,
  } = useSensory();
  const [expanded, setExpanded] = useState(profile.mode !== 'calm');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [steps, setSteps] = useState('');

  if (buildMode !== 'full') return null;
  const calm = profile.mode === 'calm';
  const active = routeChips.find((c) => c.isActive);

  return (
    <div
      className="mb-4 rounded-2xl border border-[rgba(148,163,184,0.10)] bg-[#121826]/55 px-4 py-3 backdrop-blur-md"
      data-testid="route-switcher"
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase transition-colors hover:text-[#F1F5F9]"
          data-testid="route-toggle"
        >
          <RouteIcon className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
          Sternen-Routen ({routeChips.length})
        </button>
        {!expanded && active && (
          <span className="truncate text-[12px] text-[#CBD5E1]">{active.name}</span>
        )}
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: calm ? 0 : 0.25 }}
          >
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {routeChips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => !chip.isActive && switchRouteAction(chip.id)}
                  data-testid={`route-chip-${chip.id}`}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12px] font-medium transition-colors',
                    chip.isActive
                      ? 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#7DD3FC]'
                      : chip.archived
                        ? 'border-[rgba(148,163,184,0.16)] text-[#94A3B8] italic hover:text-[#F1F5F9]'
                        : 'border-[rgba(148,163,184,0.2)] text-[#94A3B8] hover:text-[#F1F5F9]',
                  )}
                >
                  <Waypoints className="h-3 w-3" strokeWidth={2} />
                  {chip.name}{chip.archived ? ' (archiviert)' : ''}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setCreating(true)}
                data-testid="route-new"
                className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[rgba(56,189,248,0.4)] px-3 py-1.5 text-[12px] font-medium text-[#7DD3FC] transition-colors hover:bg-[rgba(56,189,248,0.08)]"
              >
                <Plus className="h-3 w-3" strokeWidth={2.25} />
                Neue Route
              </button>

              {activeGoalCompleted && (
                <button
                  type="button"
                  onClick={archiveRouteAction}
                  data-testid="route-archive"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(148,163,184,0.2)] px-3 py-1.5 text-[12px] text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
                >
                  <Archive className="h-3 w-3" strokeWidth={2} />
                  Archivieren
                </button>
              )}
            </div>

            {creating && (
              <form
                onSubmit={(e) => {
                    e.preventDefault();
                    if (!name.trim() || !steps.trim()) return;
                    createRouteAction(name, steps);
                    setName('');
                    setSteps('');
                    setCreating(false);
                  }}
                  className="mt-3 rounded-xl border border-[rgba(148,163,184,0.10)] bg-[#121826]/55 p-3 backdrop-blur-md"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Routenname"
                      data-testid="route-name-input"
                      className="min-w-[180px] flex-1 bg-transparent text-[13px] text-[#F1F5F9] placeholder:text-[#94A3B8] focus:outline-none"
                    />
                    <input
                      value={steps}
                      onChange={(e) => setSteps(e.target.value)}
                      placeholder="Etappenziele, kommasepariert"
                      data-testid="route-steps-input"
                      className="min-w-[220px] flex-[2] bg-transparent text-[13px] text-[#F1F5F9] placeholder:text-[#94A3B8] focus:outline-none"
                    />
                    <button
                      type="submit"
                      data-testid="route-submit"
                      className="rounded-full bg-[#38BDF8] px-3 py-1.5 text-[11px] font-semibold text-[#0B0F17]"
                    >
                      Anlegen
                    </button>
                    <button
                      type="button"
                      onClick={() => setCreating(false)}
                      className="grid h-7 w-7 place-items-center rounded-full border border-[rgba(148,163,184,0.2)] text-[#94A3B8] hover:text-[#F1F5F9]"
                      aria-label="Abbrechen"
                    >
                      <X className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                  </div>
                </form>
              )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
