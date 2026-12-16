// ProjectChooser — Spot „Werkbank": VIER Projektrechtzeilen (keine Karten-
// Grid-Reihe), je Name, 1-Zeilen-Image, Pip-Dots placed/total; aktives
// Projekt durch Akzentlinie markiert (aria-current, kein Badge).
// // @req REQ-GJ-48

import { Armchair, Hammer, RadioTower, Telescope, Zap } from 'lucide-react';
import type { AusbauProjectId } from '../../../engine/simTypes.ts';
import type { SenseGate } from '../../../engine/render/senseGate.ts';
import { OverlayShell } from './OverlayShell.tsx';
import { fmtUnits } from '../WorkshopHud.tsx';
import { ProgressPips } from './Pips.tsx';

const PROJEKT_META: Record<AusbauProjectId, { icon: typeof Zap; image: string }> = {
  generator: { icon: Zap, image: 'Bernstein-Dauerlicht und Strom für die Plattform' },
  cozyCorner: { icon: Armchair, image: 'Kanne, Leselicht und ein Platz für Okafor' },
  radioBench: { icon: RadioTower, image: 'Funkreichweite für ferne Ziele' },
  starProjector: { icon: Telescope, image: 'Spielt deine Sterne ins Dachfenster' },
};

export interface ProjectChooserProps {
  open: boolean;
  onClose: () => void;
  gate: SenseGate;
  projects: AusbauViewProjects;
  walletParts: number;
  onChoose: (id: AusbauProjectId) => void;
  onPlacePart: (id: AusbauProjectId) => void;
}

/** Struktur-Spiegel der Engine-Sicht (verhindert Import-Zyklen in Views). */
interface AusbauViewProjects extends ReadonlyArray<{
  id: AusbauProjectId;
  placed: number;
  total: number;
  fertig: boolean;
  active: boolean;
}> {}

export function ProjectChooser({
  open,
  onClose,
  gate,
  projects,
  walletParts,
  onChoose,
  onPlacePart,
}: ProjectChooserProps) {
  return (
    <OverlayShell open={open} onClose={onClose} gate={gate} title="Werkbank — Ausbau wählen">
      <ul className="flex flex-col divide-y divide-[rgba(148,163,184,0.10)]">
        {projects.map((p) => {
          const meta = PROJEKT_META[p.id];
          const Icon = meta.icon;
          const placeable = !p.fertig && p.active && walletParts > 0;
          const placeTitle = p.fertig
            ? 'Dieses Projekt ist fertig'
            : !p.active
              ? 'Erst als aktives Projekt wählen'
              : walletParts < 1
                ? 'Es braucht ein Bauteil im Lager'
                : 'Ein Bauteil einsetzen';
          return (
            <li
              key={p.id}
              aria-current={p.active || undefined}
              className={`-mx-2 flex items-start gap-3 rounded-xl px-2 py-3 ${
                p.active ? 'border-l-2 border-[#38BDF8] bg-[#38BDF8]/[0.06]' : 'border-l-2 border-transparent'
              }`}
            >
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[rgba(148,163,184,0.2)] bg-white/[0.03]"
              >
                <Icon size={15} style={{ color: p.fertig ? '#F59E0B' : '#94A3B8' }} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-tight text-[#F1F5F9]">{PROJEKT_NAMEN[p.id]}</p>
                <p className="mt-0.5 text-xs leading-snug text-[#94A3B8]">{meta.image}</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <ProgressPips placed={p.placed} total={p.total} label={`${PROJEKT_NAMEN[p.id]} Fortschritt`} />
                  <span className="text-[11px] text-[#94A3B8]">
                    {p.fertig ? 'fertiggestellt' : p.active ? 'im Bau' : 'ruht'}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-stretch gap-1.5 pt-0.5">
                {p.active ? (
                  <span className="px-1 py-1 text-[11px] font-medium text-[#38BDF8]" aria-hidden="true">
                    aktiv
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onChoose(p.id)}
                    className="rounded-lg border border-[rgba(148,163,184,0.2)] px-2 py-1.5 text-[11px] text-[#CBD5E1] transition-colors duration-200 hover:border-[#38BDF8]/60 hover:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
                    aria-label={`${PROJEKT_NAMEN[p.id]} als aktives Projekt wählen`}
                  >
                    Wählen
                  </button>
                )}
                {!p.fertig && (
                  <button
                    type="button"
                    disabled={!placeable}
                    title={placeTitle}
                    aria-label={`Bauteil in ${PROJEKT_NAMEN[p.id]} einsetzen`}
                    onClick={() => onPlacePart(p.id)}
                    className="flex items-center justify-center gap-1 rounded-lg border border-[#F59E0B]/40 bg-[#241B10]/80 px-2 py-1.5 text-[11px] text-[#F59E0B] transition-colors duration-200 hover:border-[#F59E0B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] disabled:pointer-events-none disabled:opacity-35"
                  >
                    <Hammer size={12} aria-hidden />
                    Einsetzen
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-[#94A3B8]">
        Im Lager: {fmtUnits(walletParts)} {walletParts === 1 ? 'Bauteil' : 'Bauteile'}
      </p>
    </OverlayShell>
  );
}

/** Kanonische Projektnamen — geteilt mit HUD/Stage (EIN Woertschatz). */
export const PROJEKT_NAMEN: Record<AusbauProjectId, string> = {
  generator: 'Notstrom-Generator',
  cozyCorner: 'Leseecke',
  radioBench: 'Funktisch',
  starProjector: 'Sternenprojektor',
};
