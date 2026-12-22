// ExpeditionenDrawer — der Expeditions-Launcher (UI-B W3): DrawerShell mit
// einer Status-Karte (laufender Flug: Sektorname, ganzzahlige Restzeit
// sekundlich fallend via Math.floor, duenner Fortschrittsbalken, „Die
// Drohne ist unterwegs" — waehrend crateReady: „Eine Fundkiste wartet auf
// der Landeplattform" mit Primär-Knopf „Zur Kiste", der den Drawer
// schliesst und EINEN Highlight-Puls am Pad ausloest) und den vier
// Sektoren-Karten aus der oeffentlichen Tabelle. Start nur bei freier
// Bahn; Ablehnungen kommen typisiert aus der Engine (getStartDenials,
// freundliche Klartexte). KEIN Refund-UI, KEIN Abbruch-Knopf — der Flug
// ist eine reine Zeitstempel-Domain (NREF: kein Widerruf noetig).
// // @req REQ-GJ-65, REQ-GJ-66

import { useEffect, useState } from 'react';
import { PackageOpen, Rocket } from 'lucide-react';
import { DrawerShell } from '../shell/DrawerShell.tsx';
import { SectorCard } from './SectorCard.tsx';
import { flightProgress01, formatRestzeit } from './expeditionTexts.ts';
import {
  getStartDenials,
  type StartExpeditionOutcome,
} from '../../engine/venture/expeditions.ts';
import { sectors as sectorConfigs } from '../../config/jamParameters.ts';
import {
  selectExpedition,
  selectLighterDay,
  useVentureSnapshot,
} from '../../state/useVentureSnapshot.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';

export interface ExpeditionenDrawerProps {
  open: boolean;
  onClose: () => void;
  gate: SenseGate;
  /** „Zur Kiste": Drawer schliessen + EIN Highlight-Puls am Pad (JamRoot). */
  onGoToCrate: () => void;
  /** Abflug-Cue nach erfolgreichem Start (JamAudio-Zentrum in JamRoot). */
  onLaunch?: (outcome: StartExpeditionOutcome) => void;
}

export function ExpeditionenDrawer({ open, onClose, gate, onGoToCrate, onLaunch }: ExpeditionenDrawerProps) {
  const { state, actions } = useVentureSnapshot();
  const lighterDay = selectLighterDay(state);
  const instant = gate.transitionMs === 0;

  // Lokale Uhr nur bei offenem Drawer MIT laufendem Flug: die Restzeit
  // faellt sekundlich ganzzahlig (der Store notifiziert nicht je Sekunde).
  const away = state.expedition.status === 'away';
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!open || !away) return undefined;
    const timer = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [open, away]);

  const expedition = selectExpedition(state, away ? nowMs : Date.now());
  const sectorName =
    expedition.sectorId === null
      ? null
      : (sectorConfigs.find((s) => s.id === expedition.sectorId)?.name ?? null);
  const progress01 = flightProgress01(
    state.expedition.launchedAtMs,
    state.expedition.etaMs,
    away ? nowMs : Date.now(),
  );

  const startSector = (sectorId: (typeof sectorConfigs)[number]['id']): void => {
    const outcome = actions.startExpedition(sectorId); // @req REQ-GJ-65
    if (outcome.started) onLaunch?.(outcome);
  };

  return (
    <DrawerShell open={open} onClose={onClose} title="Expeditionen" instant={instant}>
      {/* Ruhiger Orientierungs-Satz unter dem Titel. // @req REQ-GJ-121 */}
      <p className="text-sm leading-snug text-[#94A3B8]">
        Drohne fliegt in Sektoren und bringt Material-Kisten mit — Treibstoff: Energiezellen.
      </p>
      <div className="flex flex-col gap-3">
        {away && (
          <article
            data-testid="expedition-live-card"
            className="rounded-lg border border-[rgba(56,189,248,0.3)] bg-[#121826]/80 p-3 backdrop-blur-sm"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[rgba(56,189,248,0.3)] text-[#38BDF8]">
                <Rocket size={14} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-medium text-[#F1F5F9]">{sectorName}</h3>
                <p className="text-[11px] text-[#94A3B8]">Die Drohne ist unterwegs</p>
              </div>
              <span
                data-testid="expedition-restzeit"
                className="shrink-0 whitespace-nowrap text-xs tabular-nums text-[#F1F5F9]"
              >
                {formatRestzeit(expedition.restzeitMs)}
              </span>
            </div>
            <div
              data-testid="expedition-progress"
              role="progressbar"
              aria-label="Flugfortschritt"
              aria-valuemin={0}
              aria-valuenow={Math.round(progress01 * 100)}
              aria-valuemax={100}
              className="mt-2 h-1 overflow-hidden rounded-full bg-[rgba(148,163,184,0.15)]"
            >
              <span
                className="block h-full rounded-full bg-[#38BDF8]"
                style={{
                  width: `${Math.round(progress01 * 100)}%`,
                  transition: instant ? 'none' : 'width 500ms linear',
                }}
              />
            </div>
          </article>
        )}

        {state.expedition.status === 'crateReady' && (
          <article
            data-testid="expedition-crate-card"
            className="rounded-lg border border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.06)] p-3 backdrop-blur-sm"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[rgba(245,158,11,0.45)] text-[#F59E0B]">
                <PackageOpen size={14} aria-hidden="true" />
              </span>
              <p className="min-w-0 flex-1 text-sm text-[#F1F5F9]">
                Eine Fundkiste wartet auf der Landeplattform.
              </p>
            </div>
            <button
              type="button"
              data-testid="expedition-goto-crate"
              onClick={onGoToCrate}
              className="mt-2.5 flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-[rgba(245,158,11,0.45)] bg-[rgba(245,158,11,0.12)] text-xs font-medium text-[#F59E0B] hover:bg-[rgba(245,158,11,0.18)]"
            >
              <PackageOpen size={13} aria-hidden="true" />
              Zur Kiste
            </button>
          </article>
        )}

        {sectorConfigs.map((sector) => (
          <SectorCard
            key={sector.id}
            sector={sector}
            lighterDay={lighterDay}
            gate={gate}
            denials={getStartDenials(state, sector.id, away ? nowMs : Date.now())}
            onStart={() => startSector(sector.id)}
          />
        ))}
      </div>
    </DrawerShell>
  );
}
