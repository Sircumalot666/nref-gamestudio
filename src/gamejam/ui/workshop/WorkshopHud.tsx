// Werkstatt-HUD: Glas-minimal, Diorama-first — EINE Fokus-Karte, manuelle
// Aufgabenwahl, Leichter-Tag-Schalter. Bewusst OHNE Zaehler-Badges, Queues:
// Mittelstand in WORTEN + Icon + Pip-Dots (Titel/aria), Reise als Satz.
// // @req REQ-GJ-43..44, REQ-GJ-47..49, REQ-GJ-53

import { useState } from 'react';
import { BatteryCharging, Package, PackageOpen, Radar, Sparkles, Volume2, VolumeX, Wrench } from 'lucide-react';
import type { WerkstattView } from '../../engine/simTypes.ts';
import { Btn, GLASS_SURFACE } from '../panels/shell.tsx';
import { FocusComposer } from '../FocusComposer.tsx';
import { ProgressPips } from './overlays/Pips.tsx';

/**
 * Shippbare UI-Sprache der Werkstatt — EIN Ort, damit der W4-String-Audit
 * (null Schuld-/Versagens-Vokabeln, null Drucksprache) maschinell pruefbar
 * bleibt. // @req REQ-GJ-44
 */
export const WORKSHOP_COPY = {
  focusHeading: 'Gerade im Fokus',
  focusEmptyHeading: 'Raum für eine Sache',
  focusEmptyHint: 'Wähle etwas, das dich heute weiterbringt.',
  completeButton: 'Erledigt',
  easyDayTitle: 'Leichter Tag',
  easyDayInactive: 'Wenn heute vieles schwer wirkt: halbe Hürden, jederzeit umlegbar.',
  easyDayActive: 'Wirkt gerade — halbe Hürden für heute.',
  sceneQuiet: 'Die Werkstatt ruht.',
  partsWord: 'Bauteile',
  chargesWord: 'Ladungen',
  noProject: 'kein Projekt aktiv',
  pieceWaiting: 'Werkstück liegt bereit',
  crateWaiting: 'Fundkiste wartet auf der Plattform',
  droneAwayPrefix: 'Drohne unterwegs',
} as const;

/**
 * D-1 (Repair R1/P3) — DIE EINE defensive Formatstelle des Bauteile-Kontos in
 * der Werkstatt-UI: die Buchhaltung selbst ist strikt ganzzahlig (Settlement
 * in der Engine); diese Funktion formtet NUR verteidigend — Bruchteile aus
 * Alt-Saves werden auf ganze Einheiten abgerundet, nie aufscheindend angezeigt.
 */
export function fmtUnits(n: number): string {
  const finite = typeof n === 'number' && Number.isFinite(n) ? n : 0;
  return Math.max(0, Math.floor(finite)).toLocaleString('de-DE');
}

export interface HudResourceStrip {
  parts: number;
  cargoCharges: number;
  cargoCapacity: number;
  activeProject: { name: string; placed: number; total: number; fertig: boolean } | null;
  expeditionWord: string | null;
  loosePiecePresent: boolean;
  audioMuted: boolean;
}

interface WorkshopHudProps {
  ws: WerkstattView;
  openTasks: ReadonlyArray<{ id: string; label: string }>;
  res: HudResourceStrip;
  onToggleMute: () => void;
  onChoose: (id: string) => void;
  onComplete: () => void;
  onCreateActivate: (label: string) => void;
  onToggleEasyDay: () => void;
}

export function WorkshopHud({
  ws,
  openTasks,
  res,
  onToggleMute,
  onChoose,
  onComplete,
  onCreateActivate,
  onToggleEasyDay,
}: WorkshopHudProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const choices = openTasks.slice(0, 6);

  return (
    <>
      <div
        className={`pointer-events-auto absolute bottom-4 left-4 z-10 w-[min(92vw,380px)] rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#121826]/75 p-4 backdrop-blur-md ${GLASS_SURFACE}`}
      >
        {/* Mittelstands-Psalter: Worte + Icon + Pips, haarlinientrennt. */}
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[rgba(148,163,184,0.12)] pb-2.5 text-xs text-[#CBD5E1]">
          <span className="flex items-center gap-1.5" title={`${fmtUnits(res.parts)} ${WORKSHOP_COPY.partsWord} im Lager`}>
            <Package size={14} aria-hidden style={{ color: '#94A3B8' }} />
            <span>{fmtUnits(res.parts)}</span>
            <span className="text-[#94A3B8]">{WORKSHOP_COPY.partsWord}</span>
          </span>
          <span
            className="flex items-center gap-1.5"
            title={`${res.cargoCharges} von ${res.cargoCapacity} ${WORKSHOP_COPY.chargesWord}`}
          >
            <BatteryCharging size={14} aria-hidden style={{ color: '#F59E0B' }} />
            <span>
              {res.cargoCharges}<span className="text-[#94A3B8]">/{res.cargoCapacity}</span>
            </span>
            <span className="text-[#94A3B8]">{WORKSHOP_COPY.chargesWord}</span>
          </span>
          <span
            className="flex min-w-0 items-center gap-1.5"
            title={res.activeProject ? `Aktives Projekt: ${res.activeProject.name}` : WORKSHOP_COPY.noProject}
          >
            <Wrench size={14} aria-hidden style={{ color: '#38BDF8' }} />
            <span className="max-w-[9rem] truncate">
              {res.activeProject ? res.activeProject.name : WORKSHOP_COPY.noProject}
            </span>
            {res.activeProject && !res.activeProject.fertig && (
              <ProgressPips
                placed={res.activeProject.placed}
                total={res.activeProject.total}
                label={`${res.activeProject.name} Fortschritt`}
              />
            )}
          </span>
          {res.loosePiecePresent && (
            <span className="flex items-center gap-1.5 text-[#F59E0B]" title={WORKSHOP_COPY.pieceWaiting}>
              <Sparkles size={13} aria-hidden />
              <span className="text-[#94A3B8]">{WORKSHOP_COPY.pieceWaiting}</span>
            </span>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={res.audioMuted}
            aria-label={res.audioMuted ? 'Ton einschalten' : 'Ton ausschalten'}
            title={res.audioMuted ? 'Ton einschalten' : 'Ton ausschalten'}
            className="ml-auto rounded-lg p-1.5 text-[#94A3B8] transition-colors duration-200 hover:bg-white/5 hover:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
          >
            {res.audioMuted ? <VolumeX size={15} aria-hidden /> : <Volume2 size={15} aria-hidden />}
          </button>
        </div>

        {/* Reise-/Kisten-Murmeln: ein Satz, kein Badge. */}
        {res.expeditionWord && (
          <p className="mb-2.5 flex items-center gap-1.5 text-xs text-[#94A3B8]" role="status">
            {res.expeditionWord.startsWith(WORKSHOP_COPY.droneAwayPrefix) ? (
              <Radar size={13} aria-hidden style={{ color: '#38BDF8' }} />
            ) : (
              <PackageOpen size={13} aria-hidden style={{ color: '#F59E0B' }} />
            )}
            {res.expeditionWord}
          </p>
        )}

        {ws.activeTask ? (
          <div className="flex flex-col gap-3">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]">{WORKSHOP_COPY.focusHeading}</p>
            <p className="text-lg leading-snug text-[#F1F5F9]">{ws.activeTask.label}</p>
            <div>
              <Btn onClick={onComplete} variant="primary" size="sm">
                {WORKSHOP_COPY.completeButton}
              </Btn>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]">{WORKSHOP_COPY.focusEmptyHeading}</p>
            <p className="text-sm leading-relaxed text-[#CBD5E1]">{WORKSHOP_COPY.focusEmptyHint}</p>
            <div className="flex flex-col gap-1.5">
              {choices.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChoose(t.id)}
                  className="min-h-[44px] truncate rounded-xl border border-transparent px-2 text-left text-sm text-[#F1F5F9] transition-colors duration-200 hover:border-[rgba(148,163,184,0.2)] hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
                >
                  {t.label}
                </button>
              ))}
              {choices.length === 0 && (
                <p className="py-1 text-sm italic text-[#94A3B8]">{WORKSHOP_COPY.sceneQuiet}</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Leichter Tag — wuerdevolle Geste, null Schuldsprache (W4-Audit). */}
      <div
        className={`pointer-events-auto absolute bottom-4 right-[4.5rem] z-10 w-[min(92vw,300px)] rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#121826]/75 p-3.5 backdrop-blur-md ${GLASS_SURFACE}`}
      >
        <button
          type="button"
          onClick={onToggleEasyDay}
          aria-pressed={ws.easyDayPreferred}
          className="flex w-full items-center justify-between gap-3 rounded-xl px-1 py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
        >
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[#F1F5F9]">{WORKSHOP_COPY.easyDayTitle}</span>
            <span className="mt-0.5 block min-w-0 flex-1 text-xs leading-normal text-[#94A3B8]">
              {ws.easyDayPreferred ? WORKSHOP_COPY.easyDayActive : WORKSHOP_COPY.easyDayInactive}
            </span>
          </span>
          <span
            className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-200 ${
              ws.easyDayPreferred ? 'border-[#F59E0B]/50 bg-[#F59E0B]/25' : 'border-[rgba(148,163,184,0.25)] bg-white/5'
            }`}
          >
            <span
              className={`absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-[#F1F5F9] shadow transition-all duration-200 ${
                ws.easyDayPreferred ? 'left-[calc(100%-1.375rem)]' : 'left-0.5'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Der bewaehrte 2-Sekunden-Komponist: Anlegen waehlt SOFORT aktiv. */}
      <FocusComposer
        open={composerOpen}
        setOpen={setComposerOpen}
        onSubmit={onCreateActivate}
        placeholderSeed={openTasks.length}
      />
    </>
  );
}
