// StationCard — eine der vier Ausbau-Karten des Stationen-Drawers (Phase 2
// W2): Stationsname + Lucide-Icon, Stufe X von 10 in Worten mit duenner
// Fortschrittslinie, aktueller und naechster Effekt als Klartext aus den
// jamParameters-Wirkungen (bei Stufe 10: „Hoechststufe erreicht"), ganzzahlige
// Bauteil-Kosten via selectStationCost (costWithLightDay — bei aktivem
// Leichtem Tag halbiert, gekennzeichnet durch einen Bernstein-Chip) und der
// Upgrade-Knopf (still deaktiviert, wenn die Bauteile nicht reichen; kein
// rotes Drama, keine Strafe). Der Hotspot-Fokus markiert die Karte 1,2 s mit
// einer Akzentlinie. // @req REQ-GJ-64

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowUp, Hammer, RadioTower, Telescope, Zap, type LucideIcon } from 'lucide-react';
import { BuildingBadge } from '../construction/BuildingBadge.tsx'; // @req REQ-GJ-107
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { StationId } from '../../engine/ventureTypes.ts';
import { generatorPartsPerMin, stationLevel, stations as stationParams } from '../../config/jamParameters.ts';

const STATION_META: Record<StationId, { name: string; icon: LucideIcon }> = {
  generator: { name: 'Generator', icon: Zap },
  droneDock: { name: 'Drohnen-Dock', icon: RadioTower },
  workbench: { name: 'Werkbank', icon: Hammer },
  starProjector: { name: 'Sternenprojektor', icon: Telescope },
};

/** Aktive Modul-Slots der Werkbank je Stufe (Schwellen aus jamParameters). */
export function moduleSlotsForLevel(level: number): number {
  let slots = 0;
  for (const [threshold, count] of Object.entries(stationParams.workbench.moduleSlotsByLevel)) {
    if (level >= Number(threshold)) slots = count;
  }
  return slots;
}

/** Aktueller Effekt einer Station als Klartext (Werte aus jamParameters). */
export function stationEffectText(station: StationId, level: number): string {
  switch (station) {
    case 'generator': {
      const perMin = generatorPartsPerMin(level);
      return perMin <= 0
        ? 'Produziert noch keine Bauteile'
        : `Produziert ${perMin} Bauteile pro Minute`;
    }
    case 'droneDock': {
      const pct = Math.min(
        50,
        level * stationParams.droneDock.flightTimeReductionPerLevelPct,
      );
      return level <= 0 ? 'Expeditionen fliegen Basiszeit' : `Expeditionsdauer -${pct} %`;
    }
    case 'workbench': {
      const slots = moduleSlotsForLevel(level);
      // P8: Numeruskongruenz — genau EIN Slot bekommt Singular.
      return slots <= 0
        ? 'Noch keine aktiven Modul-Slots'
        : slots === 1
          ? '1 aktiver Modul-Slot'
          : `${slots} aktive Modul-Slots`; // @req REQ-GJ-58
    }
    case 'starProjector': {
      if (level <= 0) return 'Noch keine Boni';
      const rarePct = level * stationParams.starProjector.rareChancePerLevelPct;
      const signalPct = Math.min(
        60,
        level * stationParams.starProjector.signalIntervalReductionPerLevelPct,
      );
      return `+${rarePct} % seltene Funde, Signal-Intervall -${signalPct} %`;
    }
  }
}

export interface StationCardProps {
  station: StationId;
  level: number;
  /** Kosten der NAECHSTEN Stufe via costWithLightDay (0 auf Maximalstufe). */
  cost: number;
  parts: number;
  lighterDay: boolean;
  /** Diese Station reift gerade im Ueber-Nacht-Slot (ruhiges Badge, gesperrter Knopf). // @req REQ-GJ-107 */
  building: boolean;
  gate: SenseGate;
  /** Hotspot-Fokus: 1,2 s Akzentlinie links. */
  accent: boolean;
  cardRef: (el: HTMLElement | null) => void;
  onUpgrade: () => void;
  /** Floating-Feedback-Slot (Generator-Stufe-1-Moment). */
  children?: ReactNode;
}

export function StationCard(props: StationCardProps) {
  const { station, level, cost, parts, lighterDay, building, gate, accent, cardRef, onUpgrade, children } = props;
  const instant = gate.transitionMs === 0;
  const meta = STATION_META[station];
  const Icon = meta.icon;
  const maxed = level >= stationLevel.max;
  // Im-Bau-Sperre (Phase 5B): solange der Bauposten ruht, bleibt der Ausbau-
  // knopf friedlich außen vor — ohne Drama, ohne Countdown. // @req REQ-GJ-107
  const canUpgrade = !maxed && parts >= cost && !building; // @req REQ-GJ-107

  return (
    <article
      ref={cardRef}
      data-testid={`station-card-${station}`}
      data-accent={accent ? 'true' : 'false'}
      className="relative rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/80 p-3 pl-3.5 backdrop-blur-sm"
    >
      {accent && (
        <span
          data-testid={`station-accent-${station}`}
          aria-hidden="true"
          className="absolute bottom-2 left-0 top-2 w-0.5 rounded-full bg-[#38BDF8]"
        />
      )}
      <div className="flex items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#38BDF8]">
          <Icon size={14} aria-hidden="true" />
        </span>
        <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-[#F1F5F9]">{meta.name}</h3>
        <span className="shrink-0 whitespace-nowrap text-[11px] tabular-nums text-[#94A3B8]">
          Stufe {level} von {stationLevel.max}
        </span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-[rgba(148,163,184,0.15)]">
        <span
          className={cn(
            'block h-full rounded-full bg-[#38BDF8]',
            instant ? 'transition-none' : 'transition-all duration-[250ms]',
          )}
          style={{ width: `${Math.round((level / stationLevel.max) * 100)}%` }}
        />
      </div>
      <p data-testid={`station-effect-${station}`} className="mt-2 text-xs text-[#F1F5F9]">
        {stationEffectText(station, level)}
      </p>
      <p data-testid={`station-next-${station}`} className="mt-1 text-[11px] text-[#94A3B8]">
        {maxed ? 'Hoechststufe erreicht' : `Naechste Stufe: ${stationEffectText(station, level + 1)}`}
      </p>
      {/* Bau-Badge (UIB-3): ruhige Marke direkt ueber der Fusszeile — Ursache
          (Posten reift) und Wirkung (friedlich gesperrter Knopf) nebeneinan-
          der, statisch in allen Reiz-Stufen. // @req REQ-GJ-107, REQ-GJ-105 */}
      {building && (
        <div className="mt-2">
          <BuildingBadge refId={station} />
        </div>
      )}
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-[rgba(148,163,184,0.1)] pt-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {!maxed && (
            <span
              data-testid={`station-cost-${station}`}
              className="whitespace-nowrap text-xs tabular-nums text-[#F1F5F9]"
            >
              {cost} Bauteile
            </span>
          )}
          {lighterDay && !maxed && (
            <span
              data-testid={`station-lighterday-${station}`}
              className="whitespace-nowrap rounded-full border border-[rgba(245,158,11,0.45)] bg-[rgba(245,158,11,0.12)] px-2 py-0.5 text-[10px] text-[#F59E0B]"
            >
              Leichter Tag: Kosten halbiert
            </span>
          )}
        </div>
        <motion.button
          type="button"
          data-testid={`station-upgrade-${station}`}
          disabled={!canUpgrade}
          title={building ? 'Im Bau' : undefined} // @req REQ-GJ-107
          onClick={onUpgrade}
          whileTap={instant || !canUpgrade ? undefined : { scale: 0.97 }}
          transition={{ duration: 0.15 }}
          className={cn(
            'flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-3 text-xs font-medium',
            instant ? 'transition-none' : 'transition-colors duration-200',
            canUpgrade
              ? 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]'
              : 'cursor-not-allowed border-[rgba(148,163,184,0.12)] text-[#94A3B8] opacity-40',
          )}
        >
          <ArrowUp size={13} aria-hidden="true" />
          Ausbauen
        </motion.button>
      </div>
      {children}
    </article>
  );
}
