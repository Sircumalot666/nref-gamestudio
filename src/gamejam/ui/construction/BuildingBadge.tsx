// BuildingBadge — ruhiges Baustellen-Zeichen (Phase 5B, UIB-3): eine kleine,
// STATISCHE Marke fuer Karten, deren Gegenstand im Ueber-Nacht-Slot reift
// (Stationen ab Stufe 2, Forschung ab Werkstatt-Rang 2). Bewusst ohne Coun-
//tdown, ohne Puls, ohne Salienz-Animierung: Der Bauposten ist gut verstan-
// denes Warten, kein Alarm — das Badge sieht in calm, balanced und vivid
// IDENTISCH aus (Hammer-Glyph, fester Text, keine Transition).
// // @req REQ-GJ-107, REQ-GJ-105

import { Hammer } from 'lucide-react';

/**
 * Friedliche Bauanzeige mit stabiler testid `building-badge-<refId>`
 * (refId = Stations-Key bzw. String(nodeId)), damit E2E sie ruhig findet.
 * // @req REQ-GJ-107
 */
export function BuildingBadge({ refId }: { refId: string }) {
  return (
    <span
      data-testid={`building-badge-${refId}`}
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[rgba(148,163,184,0.18)] bg-[rgba(56,189,248,0.05)] px-2 py-0.5 text-[10px] leading-none text-[#94A3B8]"
    >
      <Hammer size={10} className="text-[#38BDF8]" aria-hidden="true" />
      Im Bau — bereit morgen
    </span>
  ); // @req REQ-GJ-107
}
