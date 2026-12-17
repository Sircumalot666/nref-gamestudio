// CrateCeremony — die Kisten-Zeremonie AM FUNDORT (UI-B W4): kein Slot-
// machine-Zirkus. Das Overlay erscheint als ruhige Glas-Karte ueber der
// Landeplattform (nicht zentriert): erst der Deckel-Transform (~crateReveal-
// DurationMs, balanced; vivid zusaetzlich EIN dezenter Funkenstoss ueber den
// bestehenden ParticlePool-Pfad — verdrahtet ueber den fx.crateOpens-Zaehler
// in JamRoot; calm OHNE Bewegungsablauf, das Ergebnis erscheint statisch),
// ERST NACH der bereits atomar gebuchten Transaktion die Ergebnis-Klartext-
// Karte: Bauteile +X, Material +1 <Name>, Sternenstaub +N, falls Relikt der
// Relikt-Name hervorgehoben plus EIN warmer Satz — Ganzzahl-Disziplin,
// nuedchterne Lucide-Icons, null Emojis, null Quoten-Prosa. Dazu Floating-
// Feedback am Pad und ein warmer Audio-Cue (JamAudio-Zentrum in JamRoot;
// Mute-Gate, calm bleibt still). Kein Vorab-Spoiler: Vor dem Oeffnen existiert
// nirgends ein Klartext der Beute. „Weiter" schliesst: Kiste verschwindet,
// das Pad bleibt frei, die Drohne bleibt als Motiv. Fokus-Falle + Esc
// schliessen (nach der Verbuchung harmlos). // @req REQ-GJ-66

import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Cog, Gem, Settings, Hexagon, Aperture, Sparkles, type LucideIcon } from 'lucide-react';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { MaterialId } from '../../engine/ventureTypes.ts';
import { materials as materialConfigs, relics as relicConfigs } from '../../config/jamParameters.ts';
import { crateRevealDurationMs } from '../../config/jamParameters.ts';
import type { CrateLoot } from '../../engine/venture/expeditions.ts';
import { FloatDelta, type FloatDeltaEvent } from '../planner/FloatDelta.tsx';

/**
 * Reine Zeremonien-Phase: calm (instant) ueberspringt den Bewegungsablauf —
 * das Ergebnis erscheint statisch; sonst 'reveal' bis zur Reveal-Dauer,
 * danach 'result'. // @req REQ-GJ-66
 */
export function ceremonyPhase(
  elapsedMs: number,
  revealDurationMs: number,
  instant: boolean,
): 'reveal' | 'result' {
  if (instant) return 'result'; // @req REQ-GJ-66
  return elapsedMs >= revealDurationMs ? 'result' : 'reveal'; // @req REQ-GJ-66
}

/** Nuedchterne Lucide-Icons je Schmiede-Material (keine Emojis). // @req REQ-GJ-66 */
export const MATERIAL_ICONS: Record<MaterialId, LucideIcon> = {
  kupferspule: Cog,
  messingRitzel: Settings, // Zahnradscheibe (Ritzel)
  quarzKern: Hexagon,
  sternenglas: Gem,
  aetherLinse: Aperture,
};

/** Der EINE warme Satz zum Relikt-Fund (ruhig, ohne Fanfare). // @req REQ-GJ-66 */
const RELIC_SENTENCE = 'Ein seltener Fund mit eigener Geschichte. Die Werkstatt bewahrt ihn gut auf.';

export interface CrateCeremonyProps {
  loot: CrateLoot;
  gate: SenseGate;
  onClose: () => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function CrateCeremony({ loot, gate, onClose }: CrateCeremonyProps) {
  const instant = gate.transitionMs === 0;
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'reveal' | 'result'>(() =>
    ceremonyPhase(0, crateRevealDurationMs, instant),
  );
  const [floatEvent, setFloatEvent] = useState<FloatDeltaEvent | null>(null);
  const floatSeq = useRef(0);

  // Reveal-Timer (balanced/vivid): nach der Reveal-Dauer steht das Ergebnis.
  useEffect(() => {
    if (instant || phase === 'result') return undefined;
    const timer = window.setTimeout(() => setPhase('result'), crateRevealDurationMs);
    return () => window.clearTimeout(timer);
  }, [instant, phase]);

  // Floating-Feedback am Pad: einmalig mit dem Ergebnis sichtbar.
  useEffect(() => {
    if (phase !== 'result') return;
    floatSeq.current += 1;
    setFloatEvent({ id: floatSeq.current, text: `+${loot.parts} Bauteile` });
  }, [phase, loot.parts]);

  // Fokus-Falle + Esc (nach der Verbuchung harmlos). Der Fokus sitzt im
  // Ergebnis auf dem „Weiter"-Knopf; Tab kreist im Overlay.
  useEffect(() => {
    const root = panelRef.current;
    if (phase === 'result' && root !== null) {
      const first = root.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ?? root;
      first.focus();
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (panel === null) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (items.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      const active = document.activeElement;
      const within = active instanceof Node && panel.contains(active);
      if (event.shiftKey) {
        if (active === firstEl || !within) {
          event.preventDefault();
          lastEl.focus();
        }
      } else if (active === lastEl || !within) {
        event.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [onClose, phase]);

  const materialEntries = Object.entries(loot.materials) as Array<[MaterialId, number]>;
  const revealMs = instant ? 0 : crateRevealDurationMs / 1000;

  return (
    <motion.div
      data-testid="crate-ceremony"
      className="absolute bottom-4 right-4 z-30 w-[min(340px,calc(100%-2rem))]"
      initial={{ opacity: instant ? 1 : 0, y: instant ? 0 : 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: instant ? 1 : 0, y: instant ? 0 : 8 }}
      transition={{ duration: instant ? 0 : 0.25, ease: 'easeOut' }}
    >
      <AnimatePresence mode="wait">
        {phase === 'reveal' ? (
          <motion.div
            key="reveal"
            data-testid="crate-reveal"
            role="img"
            aria-label="Die Fundkiste wird geöffnet"
            className="relative flex h-40 items-end justify-center overflow-hidden rounded-xl border border-[rgba(245,158,11,0.4)] bg-[#1A2234]/95 px-4 shadow-2xl backdrop-blur-xl"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {/* Ruhige Deckel-Enthuellung: Kistenrumpf steht, der Deckel hebt sich. */}
            <motion.svg
              viewBox="0 0 100 100"
              className="h-36 w-36"
              aria-hidden="true"
              initial={false}
            >
              <ellipse cx="50" cy="62" rx="44" ry="34" fill="rgba(245,158,11,0.14)" />
              <rect
                x="14"
                y="48"
                width="72"
                height="42"
                rx="5"
                fill="rgba(26,34,52,0.92)"
                stroke="rgba(245,158,11,0.7)"
                strokeWidth="2.5"
              />
              <motion.path
                d="M12 48 Q50 22 88 48"
                fill="rgba(26,34,52,0.9)"
                stroke="rgba(245,158,11,0.75)"
                strokeWidth="2.5"
                strokeLinecap="round"
                initial={{ y: 0, opacity: 1 }}
                animate={{ y: -26, opacity: 0.25 }}
                transition={{ duration: revealMs, ease: 'easeOut' }}
              />
              <motion.rect
                x="44"
                y="44"
                width="12"
                height="11"
                rx="2"
                fill="#0B0F17"
                stroke="rgba(245,158,11,0.85)"
                strokeWidth="2"
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ duration: revealMs }}
              />
            </motion.svg>
          </motion.div>
        ) : (
          <motion.div
            key="result"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            data-testid="crate-result"
            className="relative rounded-xl border border-[rgba(245,158,11,0.4)] bg-[#1A2234]/95 p-4 shadow-2xl backdrop-blur-xl"
            initial={{ opacity: instant ? 1 : 0, y: instant ? 0 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: instant ? 0 : 0.2, ease: 'easeOut' }}
          >
            <h2 id={titleId} className="text-sm font-medium text-[#F1F5F9]">
              Fundkiste geöffnet
            </h2>
            <ul className="mt-2 flex flex-col gap-1.5">
              <li
                data-testid="crate-result-parts"
                className="flex items-center gap-2 text-sm text-[#F1F5F9]"
              >
                <Cog size={14} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
                <span className="tabular-nums">+{loot.parts} Bauteile</span>
              </li>
              {materialEntries.map(([materialId, amount]) => {
                const Icon = MATERIAL_ICONS[materialId];
                return (
                  <li
                    key={materialId}
                    data-testid={`crate-result-material-${materialId}`}
                    className="flex items-center gap-2 text-sm text-[#F1F5F9]"
                  >
                    <Icon size={14} className="shrink-0 text-[#A78BFA]" aria-hidden="true" />
                    <span className="tabular-nums">
                      +{amount} {materialConfigs[materialId].name}
                    </span>
                  </li>
                );
              })}
              {loot.stardust > 0 && (
                <li
                  data-testid="crate-result-stardust"
                  className="flex items-center gap-2 text-sm text-[#F1F5F9]"
                >
                  <Sparkles size={14} className="shrink-0 text-[#A78BFA]" aria-hidden="true" />
                  <span className="tabular-nums">+{loot.stardust} Sternenstaub</span>
                </li>
              )}
              {loot.relic !== null && (
                <li
                  data-testid="crate-result-relic"
                  className="flex items-start gap-2 border-t border-[rgba(148,163,184,0.12)] pt-2 text-sm"
                >
                  <Gem size={14} className="mt-0.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                  <span>
                    <span className="font-medium text-[#F59E0B]">
                      {relicConfigs[loot.relic].name}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-[#94A3B8]">
                      {RELIC_SENTENCE}
                    </span>
                  </span>
                </li>
              )}
            </ul>
            <button
              type="button"
              data-testid="crate-close"
              onClick={onClose}
              className="mt-3 flex h-9 w-full items-center justify-center rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-xs font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]"
            >
              Weiter
            </button>
            {floatEvent !== null && (
              <FloatDelta
                event={floatEvent}
                gate={gate}
                testid="crate-float"
                className="-top-3 right-3"
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
