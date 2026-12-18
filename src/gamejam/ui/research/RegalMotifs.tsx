// RegalMotifs — die bildliche Ebene des Relikt-Regals (Phase 3, W5): FUNdene
// Relikte tragen nuchterne Lucide-Icons in Bernstein; UNENTDECKTE Plaetze
// zeigen eine ruhige HANDGESETZTE SVG-Silhouette (konturierte Linienzeich-
// nung, Slate-Toene, keine Canvas-Primitive, null Emojis) plus Fundort-Hin-
// weis. Die Silhouetten sind reine Dekoration (aria-hidden); Sinn traegt
// immer der Text daneben. // @req REQ-GJ-75

import type { ReactElement } from 'react';
import {
  Clock,
  Compass,
  Gem,
  Layers,
  Map,
  Sprout,
  type LucideIcon,
} from 'lucide-react';
import type { RelicId } from '../../engine/ventureTypes.ts';

/** Nuchternes Lucide-Icon je gefundenem Regal-Relikt (keine Emojis). // @req REQ-GJ-75 */
export const REGAL_FOUND_ICONS: Record<Exclude<RelicId, 'ehrenRelikt'>, LucideIcon> = {
  kupferKompass: Compass,
  bernsteinPrisma: Gem,
  pflanzenterrarium: Sprout,
  sternenkarte: Map,
  uhrwerk: Clock,
  plaid: Layers,
};

/**
 * Handgesetzte Silhouettenlinien je Relikt (viewBox 48 x 48, Stroke-Linie,
 * runde Enden): Kompassnadel, Prismenbruch, Gewaechs unter Glas, gefaltete
 * Sternkarte, Uhrwerk-Zifferblatt, gelegter Plaid-Saum. // @req REQ-GJ-75
 */
const SILHOUETTE_PATHS: Record<Exclude<RelicId, 'ehrenRelikt'>, ReactElement> = {
  kupferKompass: (
    <>
      <circle cx="24" cy="24" r="17" />
      <polygon points="24,10 30,24 24,38 18,24" />
      <circle cx="24" cy="24" r="1.6" />
    </>
  ),
  bernsteinPrisma: (
    <>
      <polygon points="24,8 41,38 7,38" />
      <path d="M24 8 L24 38" />
      <path d="M24 38 L15 44" />
      <path d="M24 38 L33 44" />
    </>
  ),
  pflanzenterrarium: (
    <>
      <path d="M10 34 A14 14 0 0 1 38 34" />
      <path d="M7 34 H41" />
      <path d="M7 39 H41" />
      <path d="M24 32 V22" />
      <path d="M24 26 C20 26 18 22 18 20 C22 20 24 22 24 26" />
      <path d="M24 24 C28 24 30 20 30 18 C26 18 24 20 24 24" />
    </>
  ),
  sternenkarte: (
    <>
      <polygon points="8,12 20,8 28,12 40,8 40,36 28,40 20,36 8,40" />
      <path d="M20 8 V36" />
      <path d="M28 12 V40" />
      <path d="M14 20 L16 18 M15 27 L17 25 M33 18 L35 16 M32 30 L34 28" />
    </>
  ),
  uhrwerk: (
    <>
      <circle cx="24" cy="26" r="15" />
      <path d="M24 15 V11 M24 5 H27" />
      <path d="M24 26 L24 17" />
      <path d="M24 26 L31 30" />
      <path d="M13 26 H15 M33 26 H35 M24 37 V35" />
    </>
  ),
  plaid: (
    <>
      <rect x="9" y="10" width="30" height="26" rx="4" transform="rotate(-3 24 23)" />
      <path d="M11 19 L38 16" />
      <path d="M12 28 L39 25" />
      <path d="M13 38 V41 M19 38 V41 M25 38 V41 M31 38 V41 M36 37 V40" />
    </>
  ),
};

export interface RegalMotifProps {
  relicId: Exclude<RelicId, 'ehrenRelikt'>; // @req REQ-GJ-75
  discovered: boolean; // @req REQ-GJ-75
}

/**
 * Motiv-Flaeche eines Regalplatzes: gefunden = Bernstein-Icon, unentdeckt =
 * stille SVG-Silhouette in gedämpften Slate-Toenen (dieselbe Geometrie je
 * Relikt, damit das Regal ruhig rhythmisiert). // @req REQ-GJ-75
 */
export function RegalMotif({ relicId, discovered }: RegalMotifProps) {
  if (discovered) {
    const Icon = REGAL_FOUND_ICONS[relicId];
    return (
      <div
        className="flex h-16 w-full items-center justify-center rounded-md bg-[rgba(245,158,11,0.06)]"
        aria-hidden="true"
      >
        <Icon size={26} className="text-[#F59E0B]" />
      </div>
    );
  }
  return (
    <div
      className="flex h-16 w-full items-center justify-center rounded-md border border-dashed border-[rgba(148,163,184,0.22)] bg-[rgba(148,163,184,0.04)]"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 48 48"
        className="h-11 w-11"
        fill="none"
        stroke="rgba(148,163,184,0.55)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {SILHOUETTE_PATHS[relicId]}
      </svg>
    </div>
  );
}
