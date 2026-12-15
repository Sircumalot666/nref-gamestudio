// Randnahes Diet-HUD nach dem Sprach-Reboot: EIN Bauteile-Konto (eine
// Waehrung statt zwei), Wachstumsstufe, offene Formeln im Titel-Attribut.
// Transparenz bleibt Feature. // @req NJ-OPENTRANS

import { Boxes, Flame } from 'lucide-react';
import { fmtNum } from './format.ts';
import type { JamSnapshot } from '../engine/simTypes.ts';

const PARTS_FORMULA =
  'Bauteile: Stern-Ernte der Drohnen, Abschlüsse, Blitz-Taten und Expeditionen füllen das Konto. Module, Starts und Schmiede nehmen daraus. Offen sichtbar, nichts versteckt.';
const STAGE_FORMULA =
  'Jede Stufe: Sternrate ×1,5 plus bleibende Weltverwandlung. Kosten steigen (5/15/40). Nie Reset, nie Verlust.';

export function HudFrame({ snap }: { snap: JamSnapshot }) {
  return (
    <>
      <div
        className="pointer-events-auto absolute left-4 top-4 flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#121826]/60 px-3.5 py-2 backdrop-blur-sm"
        title={PARTS_FORMULA}
      >
        <Boxes size={16} className="shrink-0 text-[#38BDF8]" aria-hidden />
        <div className="leading-tight">
          <div className="text-sm font-semibold tabular-nums text-[#F1F5F9]">{fmtNum(snap.parts)}</div>
          <div className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
            Bauteile · ca. {fmtNum(snap.photonRatePerMin)}/min
          </div>
        </div>
      </div>

      <div className="absolute right-4 top-4 flex items-start gap-2">
        <div
          className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/10 bg-[#121826]/60 px-3 py-2 backdrop-blur-sm"
          title={STAGE_FORMULA}
        >
          <Flame size={15} className="shrink-0 text-[#A78BFA]" aria-hidden />
          <div className="leading-tight">
            <div className="text-sm font-semibold text-[#F1F5F9]">{snap.stageName}</div>
            <div className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Stufe {snap.stage}</div>
          </div>
        </div>
        {!snap.storageOk && (
          <div
            className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-xl border border-[#F59E0B]/30 bg-[#121826]/60 text-[10px] font-bold text-[#F59E0B] backdrop-blur-sm"
            title="Diese Sitzung wird nicht gespeichert (privater Modus oder blockierter Speicher)."
          >
            !
          </div>
        )}
      </div>
    </>
  );
}
