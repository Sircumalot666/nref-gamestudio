// @req REQ-BEL-06
// @req REQ-BEL-02
// @req REQ-REI-01
// @req REQ-REI-02
//
// Das 10-Sekunden-Reaktor-Ritual (Sprint 9, full-exklusiv):
//  - Klarer, haptischer Ausloese-Button ("Kern einspeisen").
//  - balanced/vivid: 2 Sekunden Spannungsaufbau (rotierende Ringe, Licht-Aufladung,
//    steigender Ton) -> knackiger Reveal mit RewardBurst und Relikt-Grafik.
//  - calm: sofortiger, ruhiger Reveal ohne Blinken und ohne Sound.
//  - Transparente Chancen-Anzeige über unaufdringlichen Info-Toggle.

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Info, Sparkles, BatteryCharging, PackageOpen } from 'lucide-react';
import { useSensory } from '../../context/SensoryContext.tsx';
import { playReactorCharge, playReactorReveal } from '../../core/gameSfx.ts';
import { REACTOR_MINI_BONUS_PER_MINUTE } from '../../config/designParameters.ts';
import { RARITY_ACCENT, RARITY_LABEL, RelicArt } from './RelicArt.tsx';
import { RewardBurst } from './RewardBurst.tsx';
import { cn } from '../../lib/utils.ts';
import type { ReactorActivationResult } from '../../core/taskEngine.ts';

const CHARGE_MS = 2000;

function fmt(n: number, digits = 2): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: digits });
}

/** Raritaets-Spannungsaufbau: rotierende Ringe + pulsierender Kern (nie in calm). */
function ChargingRings({ accent }: { accent: string }) {
  return (
    <svg viewBox="0 0 200 200" className="h-56 w-56" data-testid="reactor-charge-rings" aria-hidden="true">
      {[0, 1, 2].map((ring) => (
        <motion.circle
          key={ring}
          cx={100}
          cy={100}
          r={70 - ring * 18}
          fill="none"
          stroke={accent}
          strokeWidth={2 - ring * 0.4}
          strokeDasharray={ring === 1 ? '10 8' : ring === 2 ? '4 10' : undefined}
          initial={{ rotate: 0, opacity: 0.2 }}
          animate={{ rotate: ring % 2 === 0 ? 360 : -360, opacity: [0.25, 0.85, 0.35] }}
          transition={{
            rotate: { duration: 2.4 - ring * 0.6, repeat: Infinity, ease: 'linear' },
            opacity: { duration: 1, repeat: Infinity, ease: 'easeInOut' },
          }}
          style={{ transformOrigin: '100px 100px' }}
        />
      ))}
      <motion.circle
        cx={100}
        cy={100}
        r={26}
        fill={`${accent}26`}
        stroke={accent}
        strokeWidth={1.6}
        initial={{ scale: 0.7, opacity: 0.4 }}
        animate={{ scale: [0.7, 1.25, 0.9], opacity: [0.4, 1, 0.75] }}
        transition={{ duration: 0.9, repeat: Infinity, ease: 'easeInOut' }}
        style={{ transformOrigin: '100px 100px' }}
      />
      <circle cx={100} cy={100} r={5} fill={accent} />
    </svg>
  );
}

export function ReactorModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { energyCores, reactorView, activateReactorAction, profile } = useSensory();
  const [phase, setPhase] = useState<'ready' | 'charging' | 'reveal'>('ready');
  const [result, setResult] = useState<ReactorActivationResult | null>(null);
  const [showChances, setShowChances] = useState(false);
  const [burst, setBurst] = useState(0);
  const timerIdRef = useRef<number | null>(null);

  const calm = profile.mode === 'calm';

  useEffect(() => {
    return () => {
      if (timerIdRef.current !== null) window.clearTimeout(timerIdRef.current);
    };
  }, []);

  // Beim Oeffnen: Ritual-Zustand sauber zuruecksetzen.
  useEffect(() => {
    if (open) {
      setPhase('ready');
      setResult(null);
      setBurst(0);
    }
  }, [open]);

  const feed = () => {
    if (energyCores < 1) return;
    const activation = activateReactorAction();
    if (!activation.ok) return;
    setResult(activation);
    if (calm) {
      setPhase('reveal');
      return;
    }
    playReactorCharge(profile.mode);
    setPhase('charging');
    if (timerIdRef.current !== null) window.clearTimeout(timerIdRef.current);
    timerIdRef.current = window.setTimeout(() => {
      setPhase('reveal');
      if (activation.ok) {
        playReactorReveal(activation.rarity, profile.mode);
      }
      setBurst((b) => b + 1);
    }, CHARGE_MS);
  };

  const close = () => {
    if (phase === 'charging') return;
    onClose();
  };

  const reveal = result?.ok ? result : null;
  const accent = reveal ? RARITY_ACCENT[reveal.rarity] : '#38BDF8';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: profile.transitionDuration || 0.2 }}
          className="fixed inset-0 z-50 grid place-items-center bg-[#0B0F17]/85 px-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          data-testid="reactor-modal"
        >
          <motion.div
            initial={{ scale: calm ? 1 : 0.94, y: calm ? 0 : 14 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ duration: profile.transitionDuration || 0.2 }}
            className="relative w-full max-w-md overflow-hidden rounded-3xl border p-6 text-center"
            style={{ borderColor: `${accent}55`, background: `linear-gradient(180deg, ${accent}10, #121826 60%)` }}
          >
            <RewardBurst trigger={burst} accent={accent} testId="reactor-burst" />

            {/* Kopf */}
            <div className="mb-4 flex items-center justify-between">
              <p className="flex items-center gap-2 text-[11px] tracking-[0.22em] text-[#94A3B8] uppercase">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={2} style={{ color: accent }} />
                Signal-Dekoder
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowChances((v) => !v)}
                  aria-pressed={showChances}
                  title="Ziehungs-Chancen einblenden"
                  data-testid="reactor-chances-toggle"
                  className={cn(
                    'grid h-8 w-8 place-items-center rounded-full border transition-colors',
                    showChances
                      ? 'border-[rgba(56,189,248,0.4)] bg-[rgba(56,189,248,0.12)] text-[#7DD3FC]'
                      : 'border-[rgba(148,163,184,0.2)] text-[#94A3B8] hover:text-[#F1F5F9]',
                  )}
                >
                  <Info className="h-4 w-4" strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={close}
                  disabled={phase === 'charging'}
                  aria-label="Schliessen"
                  data-testid="reactor-close"
                  className="grid h-8 w-8 place-items-center rounded-full border border-[rgba(148,163,184,0.2)] text-[#94A3B8] transition-colors hover:text-[#F1F5F9] disabled:opacity-40"
                >
                  <X className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>
            </div>

            {/* Kern-Zaehler */}
            <p className="mb-4 text-[12px] tabular-nums text-[#94A3B8]" data-testid="reactor-core-count">
              Energie-Kerne: <span className="font-semibold text-[#F1F5F9]">{energyCores}</span>
            </p>

            {/* Chancen-Tabelle (offen, unaufdringlich) */}
            <AnimatePresence initial={false}>
              {showChances && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: profile.transitionDuration || 0.2 }}
                  className="mb-4 overflow-hidden"
                >
                  <div
                    className="rounded-2xl border border-[rgba(148,163,184,0.14)] bg-[#0B0F17]/60 p-3 text-left"
                    data-testid="reactor-chances"
                  >
                    {reactorView.chances.map((chance) => {
                      const ownedOfRarity = reactorView.collection.filter(
                        (entry) => entry.def.rarity === chance.rarity && entry.owned,
                      ).length;
                      const totalOfRarity = reactorView.collection.filter(
                        (entry) => entry.def.rarity === chance.rarity,
                      ).length;
                      return (
                        <div
                          key={chance.rarity}
                          className="flex items-center justify-between border-b border-[rgba(148,163,184,0.08)] py-1.5 text-[11px] last:border-b-0"
                        >
                          <span className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ background: RARITY_ACCENT[chance.rarity] }}
                            />
                            {RARITY_LABEL[chance.rarity]}
                          </span>
                          <span className="tabular-nums text-[#94A3B8]">
                            {Math.round(chance.probability * 100)} % · Duplikat +
                            {reactorView.duplicateEnergy[chance.rarity]} · {ownedOfRarity}/{totalOfRarity}
                          </span>
                        </div>
                      );
                    })}
                    <p className="mt-2 text-[10px] leading-snug text-[#94A3B8]">
                      Jeder Kern bringt garantiert ein neues Relikt oder Duplikat-Energie — keine Nieten.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Phasen */}
            {phase === 'ready' && (
              <div className="flex flex-col items-center gap-4">
                <div className="h-40 w-40 opacity-90">
                  <ChargingRingsIdle accent={accent} />
                </div>
                <motion.button
                  type="button"
                  whileTap={energyCores >= 1 && !calm ? { scale: 0.95 } : undefined}
                  onClick={feed}
                  disabled={energyCores < 1}
                  data-testid="reactor-feed"
                  className={cn(
                    'inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-[13px] font-semibold transition-transform',
                    energyCores >= 1
                      ? 'bg-[#38BDF8] text-[#0B0F17]'
                      : 'cursor-not-allowed border border-[rgba(148,163,184,0.2)] text-[#94A3B8]',
                  )}
                >
                  <BatteryCharging className="h-4 w-4" strokeWidth={2.25} />
                  Kern einspeisen
                </motion.button>
                {energyCores < 1 && (
                  <p className="text-[12px] text-[#94A3B8]" data-testid="reactor-locked-hint">
                    Erledige einen Schritt fuer den naechsten Kern
                  </p>
                )}
              </div>
            )}

            {phase === 'charging' && (
              <div className="flex flex-col items-center gap-4 py-2" data-testid="reactor-charge-phase">
                <ChargingRings accent={accent} />
                <p className="text-[12px] tracking-[0.2em] text-[#94A3B8] uppercase">
                  Signal wird dekodiert
                </p>
              </div>
            )}

            {phase === 'reveal' && reveal && (
              <motion.div
                initial={calm ? false : { scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                className="flex flex-col items-center gap-3"
                data-testid="reactor-reveal-card"
              >
                {reveal.kind === 'relic' && reveal.relic ? (
                  <>
                    <p className="text-[11px] tracking-[0.22em] uppercase" style={{ color: accent }}>
                      {RARITY_LABEL[reveal.rarity]}
                    </p>
                    <div className="h-40 w-56">
                      <RelicArt def={reveal.relic} />
                    </div>
                    <p className="text-xl font-semibold text-[#F1F5F9]" data-testid="reactor-reveal-name">
                      {reveal.relic.name}
                    </p>
                    <p className="text-[12px] text-[#7DD3FC]" data-testid="reactor-reveal-effect">
                      {reveal.relic.effectKind === 'rate'
                        ? `+${fmt(reveal.relic.rateBonusUnits * REACTOR_MINI_BONUS_PER_MINUTE, 1)}/min Basis-Rate`
                        : `Lichtstimmung: ${reveal.relic.lightMood}`}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]" data-testid="reactor-reveal-place">
                      In deiner Station platziert · {reveal.relic.slotLabel}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-[11px] tracking-[0.22em] uppercase" style={{ color: accent }}>
                      Doppelfund
                    </p>
                    <div className="grid h-40 w-56 place-items-center rounded-2xl border border-[rgba(245,158,11,0.3)] bg-[rgba(245,158,11,0.07)]">
                      <PackageOpen className="h-14 w-14 text-[#F59E0B]" strokeWidth={1.5} />
                    </div>
                    <p className="text-xl font-semibold text-[#FCD34D]" data-testid="reactor-reveal-duplicate">
                      +{reveal.energyGranted} Ausbau-Energie
                    </p>
                    <p className="text-[11px] text-[#94A3B8]" data-testid="reactor-reveal-place">
                      {reveal.relic ? `Doppelt: ${reveal.relic.name}` : 'Katalog vollstaendig'}
                    </p>
                  </>
                )}
                <button
                  type="button"
                  onClick={close}
                  data-testid="reactor-close-reveal"
                  className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#38BDF8] px-5 py-2 text-[13px] font-semibold text-[#0B0F17] transition-transform active:scale-[0.97]"
                >
                  Weiter
                </button>
              </motion.div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Ruhiger Grundzustand des Reaktors (Phase 'ready'). */
function ChargingRingsIdle({ accent }: { accent: string }) {
  return (
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle cx={100} cy={100} r={70} fill="none" stroke={`${accent}33`} strokeWidth={1.4} />
      <circle cx={100} cy={100} r={52} fill="none" stroke={`${accent}22`} strokeWidth={1} strokeDasharray="4 10" />
      <circle cx={100} cy={100} r={26} fill={`${accent}14`} stroke={`${accent}55`} strokeWidth={1.4} />
      <circle cx={100} cy={100} r={5} fill={accent} opacity={0.7} />
    </svg>
  );
}
