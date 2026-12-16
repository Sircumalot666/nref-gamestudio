// C4 · Expedition/Vitrine: Losfliegen mit DAUERHAFT sichtbarer Chance im
// Klartext, Rueckkehr-Status, Fund wartet ewig. Seit Iteration 3 traegt die
// Liste Identitaeten (Name + Herkunftszeile, REQ-GJ-32) statt Stufen-Worten,
// und die letzte Ankunft bleibt als ruhige Zeile memoriert (REQ-GJ-33) —
// kein Defizitzaehler, kein Mangel-Wort, Fund und Leerlauf gleichwertig.
// Details/Glimmen zeigt die Canvas-Vitrine. // @req REQ-GJ-25 REQ-GJ-32

import { Timer } from 'lucide-react';
import type { ExpeditionFlight } from '../../engine/simTypes.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { expedition } from '../../config/jamParameters.ts';
import { Btn, Fold, oddsPhrase } from './shell.tsx';
import { cn } from '../cn.ts';

function minutesLeft(untilMs: number, now: number): number {
  return Math.max(1, Math.ceil((untilMs - now) / 60000));
}

export function ExpeditionPanel({
  active,
  gallery,
  canLaunch,
  cost,
  gate,
  lastArrival,
  groundFinds,
  onPickFind,
  open,
  onToggle,
  onLaunch,
  onClaim,
  nowMs,
}: {
  active: ExpeditionFlight | null;
  gallery: {
    id: string;
    outcome: 'find' | 'empty';
    rewardParts: number;
    claimed: boolean;
    relic?: { name: string; originLine: string } | null;
  }[];
  canLaunch: boolean;
  cost: number;
  gate: SenseGate;
  /** @req REQ-GJ-33 — zuletzt gelebte Ankunft (Satz), statisch nach dem Event. */
  lastArrival: { recordId: string; greeting: string } | null;
  /** @req REQ-GJ-36 — offene Bodenfinde (K3): gleiche Action wie der Canvas-Tap. */
  groundFinds: { id: string }[];
  onPickFind: (findId: string) => void;
  open: boolean;
  onToggle: () => void;
  onLaunch: () => void;
  onClaim: (galleryId: string) => void;
  nowMs: number;
}) {
  const odds = oddsPhrase(expedition.relicChanceBase);
  const finds = gallery.filter((g) => !g.claimed && g.rewardParts > 0);
  const relics = gallery.filter((g) => g.outcome === 'find').length;
  const waiting = finds.length;

  return (
    <Fold
      title="Expedition"
      open={open}
      onToggle={onToggle}
      badge={
        <span className="ml-auto text-[11px] tabular-nums text-[#94A3B8]">
          {waiting > 0 ? `${waiting} Fund${waiting === 1 ? '' : 'e'} warten` : `${relics} in der Vitrine`}
        </span>
      }
    >
      {active ? (
        <div className="flex items-center gap-2.5">
          <Timer size={16} aria-hidden className={cn('shrink-0 text-[#38BDF8]', gate.motion && 'gw-breath')} />
          <div className="min-w-0 flex-1">
            <div className="text-sm text-[#F1F5F9]">
              Unterwegs — Rückkehr in ca. {minutesLeft(active.plannedReturnMs, nowMs)} min
            </div>
            <div className="mt-0.5 text-[11px] text-[#94A3B8]">
              Chance stand fest beim Start: {odds.exact}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm text-[#F1F5F9]">Drohne startklar.</span>
            <span className="text-xs tabular-nums text-[#94A3B8]">Einsatz: {cost} Bauteile</span>
          </div>
          <Btn variant="primary" className="w-full" disabled={!canLaunch} onClick={onLaunch}>
            Losfliegen
          </Btn>
          <p className="text-[11px] leading-relaxed text-[#94A3B8]">
            {odds.main} <span className="tabular-nums">({odds.exact})</span> · Fund wartet, egal wie lange du weg bist.
          </p>
        </div>
      )}

      {waiting > 0 && (
        <ul className="mt-2 space-y-1.5 border-t border-[rgba(148,163,184,0.12)] pt-2">
          {finds.slice(0, 2).map((g) => (
            <li key={g.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                {/* @req REQ-GJ-32 — Identitaet statt Stufe: Name tragend,
                    Herkunft als ruhige Caption; Legacy-Eintraege ohne
                    gemuentze Identitaet bleiben freundlich namenlos. */}
                <span className="block truncate text-xs text-[#F1F5F9]">
                  {g.relic?.name ?? 'Stilles Fundstück'}
                </span>
                <span className="block truncate text-[11px] text-[#94A3B8]">
                  {g.relic?.originLine ?? 'aus einem früheren Flug'} · +{g.rewardParts} Bauteile
                </span>
              </span>
              <Btn size="sm" variant="warm" onClick={() => onClaim(g.id)} aria-label="Fund abholen">
                Abholen
              </Btn>
            </li>
          ))}
        </ul>
      )}
      {groundFinds.length > 0 && (
        /* @req REQ-GJ-36 — Liegender Fund: dasselbe Aufheben wie in der Szene,
            nur als ruhige Zeile; entfaellt still, wenn nichts liegt. */
        <div className="mt-2 border-t border-[rgba(148,163,184,0.12)] pt-2">
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Liegender Fund
          </div>
          <ul className="space-y-1.5">
            {groundFinds.map((f) => (
              <li key={f.id} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-xs text-[#CBD5E1]">
                  Etwas liegt am Boden der Station.
                </span>
                <Btn size="sm" variant="ghost" onClick={() => onPickFind(f.id)} aria-label="Fund einsammeln">
                  Einsammeln
                </Btn>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p
        className="mt-2 border-t border-[rgba(148,163,184,0.12)] pt-2 text-[11px] leading-relaxed text-[#94A3B8]"
        title="Die Vitrine in der Szene zeigt jedes Relikt mit seiner Geschichte — Fund und Leerlauf gleichwertig."
      >
        {lastArrival ? (
          <>
            Zuletzt angekommen: <span className="text-[#CBD5E1]">{lastArrival.greeting}</span>
          </>
        ) : (
          'Die Vitrine nimmt jede Rückkehr still auf.'
        )}
      </p>
    </Fold>
  );
}
