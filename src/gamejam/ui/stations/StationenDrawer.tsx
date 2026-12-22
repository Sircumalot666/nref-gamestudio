// StationenDrawer — der Stationen-Ausbau (Phase 2 W2): DrawerShell mit den
// vier Karten Generator, Drohnen-Dock, Werkbank, Sternenprojektor direkt aus
// der Snapshot-Schicht (gleicher Store wie die Top-Bar — Buchungen spiegeln
// sofort). Oeffnet ein Hotspot den Drawer (Werkbank/Generator), faehrt die
// Fokus-Karte in den Viewport und traegt 1,2 s eine Akzentlinie. Der
// Generator-Stufe-1-Moment zeigt ein einmaliges Floating-Feedback
// („+50 Bauteile · +2 Energiezellen", ch1-Bonus aus jamParameters) am Ort
// der Generator-Karte und feuert den warmen Akkord ueber das zentrale
// JamAudio-Gate in JamRoot (calm bleibt still, Mute blockt jeden Cue) —
// das Warmbild selbst blendet die bestehende ch1-Bindung in der Buehne.
// // @req REQ-GJ-64

import { useEffect, useRef, useState } from 'react';
import { DrawerShell } from '../shell/DrawerShell.tsx';
import { FloatDelta, type FloatDeltaEvent } from '../planner/FloatDelta.tsx';
import { StationCard } from './StationCard.tsx';
import {
  selectLighterDay,
  selectResourceBundle,
  selectStationCost,
  useVentureSnapshot,
} from '../../state/useVentureSnapshot.ts';
import { chapters as chapterConfigs } from '../../config/jamParameters.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { StationId } from '../../engine/ventureTypes.ts';

const STATION_ORDER: readonly StationId[] = ['generator', 'droneDock', 'workbench', 'starProjector'];

export interface StationenDrawerProps {
  open: boolean;
  onClose: () => void;
  gate: SenseGate;
  /** Hotspot-Fokus: Karte scrollt in den Viewport + 1,2 s Akzentlinie. */
  focusStation: StationId | null;
  /** Generator 0 -> 1: warmer Audio-Akkord (JamAudio-Zentrum in JamRoot). */
  onGeneratorWarm?: () => void;
}

export function StationenDrawer({
  open,
  onClose,
  gate,
  focusStation,
  onGeneratorWarm,
}: StationenDrawerProps) {
  const { state, actions } = useVentureSnapshot();
  const resources = selectResourceBundle(state);
  const lighterDay = selectLighterDay(state);
  const instant = gate.transitionMs === 0;

  const cardRefs = useRef<Record<StationId, HTMLElement | null>>({
    generator: null,
    droneDock: null,
    workbench: null,
    starProjector: null,
  });
  const [accent, setAccent] = useState<StationId | null>(null);
  const [genFloat, setGenFloat] = useState<FloatDeltaEvent | null>(null);
  const floatSeq = useRef(0);

  // Hotspot-Fokus: Karte in den Viewport scrollen, Akzentlinie 1,2 s.
  useEffect(() => {
    if (!open || focusStation === null) return undefined;
    cardRefs.current[focusStation]?.scrollIntoView({
      block: 'center',
      behavior: instant ? 'auto' : 'smooth',
    });
    setAccent(focusStation);
    const timer = window.setTimeout(() => setAccent(null), 1200);
    return () => window.clearTimeout(timer);
  }, [open, focusStation, instant]);

  const handleUpgrade = (station: StationId): void => {
    const before = state.stations[station].level;
    const outcome = actions.stationUpgrade(station);
    // Generator-Stufe-1-Sondermoment: einmaliges Floating-Feedback am Ort
    // der Karte + Akkord (calm: stiller Textwechsel, kein Blitz).
    if (station === 'generator' && before === 0 && outcome.upgraded) {
      const ch1 = chapterConfigs.find((c) => c.id === 1);
      floatSeq.current += 1;
      setGenFloat({
        id: floatSeq.current,
        text: `+${ch1?.bonusParts ?? 0} Bauteile · +${ch1?.bonusCells ?? 0} Energiezellen`,
      });
      onGeneratorWarm?.();
    }
  };

  return (
    <DrawerShell open={open} onClose={onClose} title="Stationen" instant={instant}>
      {/* Ruhiger Orientierungs-Satz unter dem Titel. // @req REQ-GJ-121 */}
      <p className="text-sm leading-snug text-[#94A3B8]">
        Stationskerne ausbauen — Generator produziert, Dock fliegt, Werkbank schmiedet, Projektor forscht.
      </p>
      <div className="flex flex-col gap-3">
        {STATION_ORDER.map((station) => (
          <StationCard
            key={station}
            station={station}
            level={state.stations[station].level}
            cost={selectStationCost(state, station)}
            parts={resources.parts}
            lighterDay={lighterDay}
            building={
              state.pendingConstruction !== null &&
              state.pendingConstruction !== undefined &&
              state.pendingConstruction.kind === 'station' &&
              state.pendingConstruction.refId === station
            } // @req REQ-GJ-107, REQ-GJ-105 — Karten-Naht des Bau-Postens
            gate={gate}
            accent={accent === station}
            cardRef={(el) => {
              cardRefs.current[station] = el;
            }}
            onUpgrade={() => handleUpgrade(station)}
          >
            {station === 'generator' && genFloat !== null ? (
              <FloatDelta
                event={genFloat}
                gate={gate}
                testid="station-float-generator"
                className="right-3 top-2"
              />
            ) : undefined}
          </StationCard>
        ))}
      </div>
    </DrawerShell>
  );
}
