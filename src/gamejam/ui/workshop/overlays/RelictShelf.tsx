// RelictShelf — Spot „Regal": SECHS Slots; freigeschaltete Relikte antippbar
// -> Detailkarte (Name, Herkunftsort der Fundkiste, 1 Nutzungsgedanke);
// leere Slots stilisiert-leer mit Haarriss-Glanz (nicht grau-lahm).
// // @req REQ-GJ-50

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Compass, Gem, Layers, Map, Sprout, Watch } from 'lucide-react';
import type { ReliktId } from '../../../engine/simTypes.ts';
import type { SenseGate } from '../../../engine/render/senseGate.ts';
import { OverlayShell } from './OverlayShell.tsx';
import { RELIKT_KARTEN } from './relictCopy.ts';

const ICON_NACH_RELICT: Record<ReliktId, typeof Compass> = {
  kompass: Compass,
  prisma: Gem,
  terrarium: Sprout,
  sternkarte: Map,
  uhrwerk: Watch,
  plaid: Layers,
};

const REIHENFOLGE: ReliktId[] = ['kompass', 'prisma', 'terrarium', 'sternkarte', 'uhrwerk', 'plaid'];

export interface RelictShelfProps {
  open: boolean;
  onClose: () => void;
  gate: SenseGate;
  owned: ReadonlyArray<ReliktId>;
  restCount: number;
}

export function RelictShelf({ open, onClose, gate, owned, restCount }: RelictShelfProps) {
  const [chosen, setChosen] = useState<ReliktId | null>(null);

  return (
    <OverlayShell open={open} onClose={onClose} gate={gate} title="Regal — Geborgenes">
      <div className="grid grid-cols-3 gap-2.5" aria-label="Reliktplätze">
        {REIHENFOLGE.map((rid) => {
          const besitzt = owned.includes(rid);
          const Icon = ICON_NACH_RELICT[rid];
          if (!besitzt) {
            return (
              <div
                key={rid}
                aria-label="Freier Reliktplatz"
                title="Freier Reliktplatz"
                data-shelf-empty=""
                className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-xl border border-dashed border-[rgba(148,163,184,0.28)]"
              >
                {/* Haarriss-Glanz: diagonaler Lichtstreif ueber dem Leerraum. */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(115deg, transparent 30%, rgba(241,245,249,0.07) 46%, rgba(241,245,249,0.02) 54%, transparent 70%)',
                  }}
                />
              </div>
            );
          }
          const aktiv = chosen === rid;
          return (
            <button
              key={rid}
              type="button"
              aria-pressed={aktiv}
              aria-label={`${RELIKTKARTE_NAME_SAFE(rid)} anzeigen`}
              title={RELIKTKARTE_NAME_SAFE(rid)}
              onClick={() => setChosen(aktiv ? null : rid)}
              className={`group relative flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-xl border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] ${
                aktiv
                  ? 'border-[#F59E0B]/60 bg-[#241B10]/70'
                  : 'border-[rgba(148,163,184,0.16)] bg-white/[0.03] hover:border-[rgba(245,158,11,0.4)]'
              }`}
            >
              <Icon size={18} strokeWidth={1.5} style={{ color: '#F59E0B' }} aria-hidden />
              <span className="max-w-full truncate px-1 text-[10px] text-[#CBD5E1] group-hover:text-[#F1F5F9]">
                {RELIKTKARTE_NAME_SAFE(rid)}
              </span>
            </button>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {chosen && (
          <motion.div
            key={`detail-${chosen}`}
            initial={gate.motion ? { opacity: 0, y: 6 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={gate.motion ? { opacity: 0, transition: { duration: 0.2 } } : { opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="mt-3 rounded-xl border border-[rgba(148,163,184,0.14)] bg-white/[0.04] p-3"
            data-relic-detail=""
          >
            <p className="text-sm font-semibold text-[#F1F5F9]">{RELIKTKARTE_NAME_SAFE(chosen)}</p>
            <p className="mt-1 text-xs text-[#94A3B8]">{RELIKTKARTE_URSPRUNG_SAFE(chosen)}</p>
            <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{RELIKTKARTE_GEDANKE_SAFE(chosen)}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="mt-3 text-xs text-[#94A3B8]">
        {owned.length} von 6 Plätzen belebt
        {restCount > 0 ? ` · noch ${restCount} unerforscht` : ' · der Restpool ist erschöpft'}
      </p>
    </OverlayShell>
  );
}

const RELIKTKARTE_NAME_SAFE = (id: ReliktId) => RELIKT_KARTEN[id]?.name ?? id;
const RELIKTKARTE_URSPRUNG_SAFE = (id: ReliktId) => RELIKT_KARTEN[id]?.origin ?? '';
const RELIKTKARTE_GEDANKE_SAFE = (id: ReliktId) => RELIKT_KARTEN[id]?.thought ?? '';
