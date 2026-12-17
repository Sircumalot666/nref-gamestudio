// SectorCard — eine der vier Sektoren-Karten des Expeditionen-Drawers
// (UI-B W3): Sektorname + Lucide-Icon, Flugdauer in Menschenworten,
// Energiezellen-Kosten (Lucide-Zelle + Ganzzahl via costWithLightDay — bei
// aktivem Leichtem Tag halbiert und gekennzeichnet), ALLGEMEINE Beute-
// Beschreibung aus der oeffentlichen Sektortabelle (NUR das konkrete
// Kisten-Ergebnis ist Spoiler-verboten) und die Dock-Stufen-Anforderung.
// GESPERRT-Karten tragen ruhige Klartext-Chips ("Benötigt Drohnen-Dock
// Stufe 2", "Nicht genug Energiezellen") plus die freundlichen Engine-
// Ablehnungstexte; der Start-Knopf ist nur bei freier Bahn aktiv — keine
// Strafe, kein Drama. // @req REQ-GJ-65

import { motion } from 'framer-motion';
import { Orbit, Snowflake, Telescope, Waypoints, Zap, type LucideIcon } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { SectorId } from '../../engine/ventureTypes.ts';
import type { SectorConfig } from '../../config/jamParameters.ts';
import { costWithLightDay } from '../../engine/venture/chapters.ts';
import type { ExpeditionDenial } from '../../engine/venture/expeditions.ts';
import { formatFlightDuration, sectorLootText } from './expeditionTexts.ts';

const SECTOR_ICONS: Record<SectorId, LucideIcon> = {
  s1: Orbit,
  s2: Snowflake,
  s3: Waypoints,
  s4: Telescope,
};

export interface SectorCardProps {
  sector: SectorConfig;
  lighterDay: boolean;
  gate: SenseGate;
  /** Typisierte Engine-Ablehnungen fuer diesen Sektor (leer = freie Bahn). */
  denials: readonly ExpeditionDenial[];
  onStart: () => void;
}

export function SectorCard(props: SectorCardProps) {
  const { sector, lighterDay, gate, denials, onStart } = props;
  const instant = gate.transitionMs === 0;
  const Icon = SECTOR_ICONS[sector.id];
  const cost = costWithLightDay(sector.cells, lighterDay); // @req REQ-GJ-65
  const dockDenied = denials.some((d) => d.kind === 'dockLevel'); // @req REQ-GJ-65
  const cellsDenied = denials.some((d) => d.kind === 'cells'); // @req REQ-GJ-65
  const blocked = denials.length > 0; // @req REQ-GJ-65
  // Nur die Sperren der Karte selbst zeigen Klartext (Flug-/Pad-Sperren
  // erklaert die Status-Karte oben im Drawer).
  const cardDenials = denials.filter((d) => d.kind === 'dockLevel' || d.kind === 'cells');

  return (
    <article
      data-testid={`sector-card-${sector.id}`}
      data-locked={blocked ? 'true' : 'false'}
      className="relative rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/80 p-3 backdrop-blur-sm"
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border',
            blocked
              ? 'border-[rgba(148,163,184,0.12)] text-[#94A3B8]'
              : 'border-[rgba(56,189,248,0.3)] text-[#38BDF8]',
          )}
        >
          <Icon size={14} aria-hidden="true" />
        </span>
        <h3 className="min-w-0 flex-1 truncate text-sm font-medium text-[#F1F5F9]">{sector.name}</h3>
      </div>

      <p data-testid={`sector-duration-${sector.id}`} className="mt-2 text-xs text-[#F1F5F9]">
        Flugzeit: {formatFlightDuration(sector.durationSec)}
      </p>
      <p data-testid={`sector-loot-${sector.id}`} className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
        {sectorLootText(sector)}
      </p>
      <p
        data-testid={`sector-dock-${sector.id}`}
        className="mt-1 text-[11px] tabular-nums text-[#94A3B8]"
      >
        {sector.dockLevel <= 0
          ? 'Drohnen-Dock: ohne Vorbedingung'
          : `Benötigt Drohnen-Dock Stufe ${sector.dockLevel}`}
      </p>

      {(dockDenied || cellsDenied) && (
        <div className="mt-2 flex min-w-0 flex-wrap gap-1.5">
          {dockDenied && (
            <span
              data-testid={`sector-chip-dock-${sector.id}`}
              className="whitespace-nowrap rounded-full border border-[rgba(148,163,184,0.24)] px-2 py-0.5 text-[10px] text-[#94A3B8]"
            >
              Benötigt Drohnen-Dock Stufe {sector.dockLevel}
            </span>
          )}
          {cellsDenied && (
            <span
              data-testid={`sector-chip-cells-${sector.id}`}
              className="whitespace-nowrap rounded-full border border-[rgba(148,163,184,0.24)] px-2 py-0.5 text-[10px] text-[#94A3B8]"
            >
              Nicht genug Energiezellen
            </span>
          )}
        </div>
      )}

      {/* Freundliche Engine-Ablehnungstexte der Sperren (Daten, keine Prosa im UI-Code). */}
      {cardDenials.length > 0 && (
        <ul className="mt-2 space-y-1">
          {cardDenials.map((denial) => (
            <li key={denial.kind} className="text-[11px] leading-relaxed text-[#94A3B8]">
              {denial.text}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-[rgba(148,163,184,0.1)] pt-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span
            data-testid={`sector-cost-${sector.id}`}
            className="flex items-center gap-1 whitespace-nowrap text-xs tabular-nums text-[#F1F5F9]"
          >
            <Zap size={13} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
            {cost} {cost === 1 ? 'Energiezelle' : 'Energiezellen'}
          </span>
          {lighterDay && (
            <span
              data-testid={`sector-lighterday-${sector.id}`}
              className="whitespace-nowrap rounded-full border border-[rgba(245,158,11,0.45)] bg-[rgba(245,158,11,0.12)] px-2 py-0.5 text-[10px] text-[#F59E0B]"
            >
              Leichter Tag: Kosten halbiert
            </span>
          )}
        </div>
        <motion.button
          type="button"
          data-testid={`sector-start-${sector.id}`}
          disabled={blocked}
          title={blocked ? denials.map((d) => d.text).join(' ') : undefined}
          onClick={onStart}
          whileTap={instant || blocked ? undefined : { scale: 0.97 }}
          transition={{ duration: 0.15 }}
          className={cn(
            'flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-3 text-xs font-medium',
            instant ? 'transition-none' : 'transition-colors duration-200',
            !blocked
              ? 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]'
              : 'cursor-not-allowed border-[rgba(148,163,184,0.12)] text-[#94A3B8] opacity-40',
          )}
        >
          Starten
        </motion.button>
      </div>
    </article>
  );
}
