// @req REQ-REI-01
// @req REQ-ZIEL-01
// @req REQ-FOK-01
// @req REQ-ERF-04
// @req REQ-BEL-04
// @req REQ-BEL-05
// @req REQ-SOZ-02
// @req REQ-ERF-03
//
// Game-Shell des full-Modus (Sprint 8): HUD-Ressourcenleiste, vier klar
// getrennte Decks (Bruecke / Basis / Sternenkarte / Chronik) und sauberen
// Deck-Umschalter. AK-SHELL-03: alles liegt im normalen Layout-Fluss —
// KEIN Element ueberlappt ein anderes; einzig systemische Dialog-Overlays
// (Notfall, Transparenz) bleiben erlaubt.

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Radar, LayoutGrid, Compass, ScrollText } from 'lucide-react';
import { useSensory } from '../../context/SensoryContext.tsx';
import { cn } from '../../lib/utils.ts';
import { GameHudBar } from './GameHudBar.tsx';
import { SpaceDebrisField } from './SpaceDebrisField.tsx';
import { BaseGridDeck } from './BaseGridDeck.tsx';
import { ChronicleDeck } from './ChronicleDeck.tsx';
import { MissionDeck } from './MissionDeck.tsx';
import { WelcomeYieldModal } from './WelcomeYieldModal.tsx';
import { HudFrame } from '../HudFrame.tsx';
import { RouteSwitcher } from '../RouteSwitcher.tsx';
import { StarAtlasPanel } from '../StarAtlasPanel.tsx';
import { BrainDumpInbox } from '../BrainDumpInbox.tsx';

type DeckId = 'bridge' | 'base' | 'starmap' | 'chronicle';

const DECKS: { id: DeckId; label: string; Icon: typeof Radar; hint: string }[] = [
  { id: 'bridge', label: 'Bruecke', Icon: Radar, hint: 'Aktive Mission, Fokus-Schild & Orbit-Signale' },
  { id: 'base', label: 'Basis', Icon: LayoutGrid, hint: 'Bau-Raster & passiver Energie-Ertrag' },
  { id: 'starmap', label: 'Sternenkarte', Icon: Compass, hint: 'Sternenatlas & Gemeinschafts-Expedition' },
  { id: 'chronicle', label: 'Chronik', Icon: ScrollText, hint: 'Meilensteine & Spielstand-Sicherung' },
];

// ---------------------------------------------------------------------------
// Bruecke: Missions-Konsole + Orbit-Feld + Funkspruch-Erfassung
// ---------------------------------------------------------------------------

function BridgeDeck() {
  return (
    <div className="space-y-5">
      <SpaceDebrisField />
      <RouteSwitcher />
      <MissionDeck />
      <footer className="relative z-10 pb-2" data-testid="bottom-hud-dock">
        <BrainDumpInbox docked />
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sternenkarte: Atlas + Expedition
// ---------------------------------------------------------------------------

function StarMapDeckContent() {
  return (
    <HudFrame className="space-y-5 p-5 sm:p-7" testId="star-map-deck">
      <header>
        <p className="flex items-center gap-2 text-[11px] tracking-[0.22em] text-[#94A3B8] uppercase">
          <Compass className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
          Sternenkarte
        </p>
        <p className="mt-1 text-[11px] text-[#94A3B8]">
          Kartiere freigegebene Sektoren und speise die Gemeinschafts-Expedition — gemeinsam,
          ohne Rangliste.
        </p>
      </header>
      <StarAtlasPanel />
    </HudFrame>
  );
}

// ---------------------------------------------------------------------------
// Chronik: Meilensteine + Savegame
// ---------------------------------------------------------------------------

function ChronicleDeckContent() {
  return (
    <HudFrame className="max-w-3xl p-5 sm:p-7" testId="chronicle-deck-frame">
      <ChronicleDeck />
    </HudFrame>
  );
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

export function FullGameShell() {
  const { profile } = useSensory();
  const [deck, setDeck] = useState<DeckId>('bridge');
  const move = profile.transitionDuration || 0.15;

  return (
    <div className="relative z-10 flex min-h-screen flex-col">
      <GameHudBar />

      {/* Deck-Umschalter — genau ein aktives Deck, Uebergang weich, calm sofort */}
      <nav        className="border-b border-[rgba(148,163,184,0.10)] bg-[#0B0F17]/55 backdrop-blur-sm"
        data-testid="deck-nav"
        aria-label="Deck-Navigation"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-1.5 px-4 py-2.5">
          {DECKS.map(({ id, label, Icon, hint }) => {
            const active = deck === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setDeck(id)}
                aria-pressed={active}
                title={hint}
                data-testid={`deck-tab-${id}`}
                className={cn(
                  'relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-[12px] font-semibold transition-colors',
                  active ? 'text-[#0B0F17]' : 'text-[#94A3B8] hover:text-[#F1F5F9]',
                )}
              >
                {active && (
                  <motion.span
                    layoutId="deck-pill"
                    transition={{ duration: profile.transitionDuration }}
                    className="absolute inset-0 rounded-full bg-[#38BDF8]"
                  />
                )}
                <Icon className="relative h-4 w-4" strokeWidth={2} />
                <span className="relative">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className="flex flex-1 items-start justify-center px-4 py-6">
        <div className="w-full max-w-6xl">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={deck}
              initial={{ opacity: 0, y: move ? 10 : 0 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: move ? -8 : 0 }}
              transition={{ duration: move }}
              data-testid={`deck-${deck}`}
            >
              {deck === 'bridge' ? <BridgeDeck /> : null}
              {deck === 'base' ? <BaseGridDeck /> : null}
              {deck === 'starmap' ? <StarMapDeckContent /> : null}
              {deck === 'chronicle' ? <ChronicleDeckContent /> : null}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* @req REQ-ERF-05 — straffreier Willkommens-Bericht (einmal pro App-Load). */}
      <WelcomeYieldModal />
    </div>
  );
}
