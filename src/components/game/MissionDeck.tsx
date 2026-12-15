// @req REQ-ZIEL-01
// @req REQ-FOK-01
// @req REQ-FOK-02
// @req REQ-BEL-06
// @req REQ-REI-01
// @req REQ-REI-02
//
// Entschlackte Bruecken-Buehne (Sprint 9, full-exklusiv, Diorama-First):
// GENAU 1 fokussierte Schritt-Karte mit knackigem Abschluss-Button
// (spuerbarer Klick-Bounce + Funkenflug Richtung Reaktor) und direkt daneben
// der leuchtende Reaktor-Trigger mit Kern-Zaehler. Keine Panel-in-Panel-Kästen,
// keine Erklae.saetze — die Szene hinter dem HUD bleibt sichtbar.

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CircleCheck, Play, CircleStop, Target, Plus, Zap, Sparkles } from 'lucide-react';
import { useSensory } from '../../context/SensoryContext.tsx';
import { playSfx } from '../../core/gameSfx.ts';
import { cn } from '../../lib/utils.ts';
import { RewardFeedback } from '../RewardFeedback.tsx';
import { EvidenceField } from '../EvidenceField.tsx';
import { FocusSessionControl } from '../FocusSessionControl.tsx';
import { RewardBurst } from './RewardBurst.tsx';
import { anchorIn, useFloatingFeedback } from './FloatingFeedback.tsx';
import { ReactorModal } from './ReactorModal.tsx';

// ---------------------------------------------------------------------------
// Funkenflug: kleiner Partikel-Impuls vom Abschluss-Button Richtung Reaktor
// (nur balanced/vivid; in calm bleibt alles ruhig).
// ---------------------------------------------------------------------------

interface Spark {
  key: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

function SparkFlight({ sparks }: { sparks: Spark[] }) {
  const { profile } = useSensory();
  if (profile.mode === 'calm' || sparks.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-visible" aria-hidden="true">
      {sparks.flatMap((spark) =>
        [0, 1, 2, 3, 4].map((i) => {
          const midX = (spark.from.x + spark.to.x) / 2 + (i - 2) * 14;
          const midY = (spark.from.y + spark.to.y) / 2 - (16 + i * 6);
          const color = i % 2 === 0 ? '#38BDF8' : '#FCD34D';
          return (
            <motion.span
              key={`${spark.key}-${i}`}
              initial={{ x: spark.from.x, y: spark.from.y, opacity: 0, scale: 0.5 }}
              animate={{
                x: [spark.from.x, midX, spark.to.x],
                y: [spark.from.y, midY, spark.to.y],
                opacity: [0, 1, 0],
                scale: [0.4, 1, 0.6],
              }}
              transition={{ duration: 0.55, delay: i * 0.055, ease: 'easeIn' }}
              className="absolute left-0 top-0 block h-1.5 w-1.5 rounded-full"
              style={{ background: color, boxShadow: `0 0 6px ${color}` }}
            />
          );
        }),
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Eigene Etappenziele direkt an die Mission funken
// ---------------------------------------------------------------------------

function StepComposer() {
  const { addStepAction } = useSensory();
  const [text, setText] = useState('');

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!text.trim()) return;
        addStepAction(text);
        setText('');
      }}
      className="mt-4 flex flex-wrap items-center gap-2"
      data-testid="step-composer"
    >
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Eigenes Etappenziel funken..."
        data-testid="step-composer-input"
        className="min-w-[160px] flex-1 rounded-full border border-[rgba(148,163,184,0.18)] bg-[#0B0F17]/60 px-4 py-2 text-[13px] text-[#F1F5F9] placeholder:text-[#94A3B8] focus:outline-none focus:border-[rgba(56,189,248,0.4)]"
      />
      <button
        type="submit"
        data-testid="step-composer-submit"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8] px-3.5 py-2 text-[12px] font-semibold text-[#0B0F17] transition-transform active:scale-[0.97]"
      >
        <Plus className="h-3.5 w-3.5" strokeWidth={2.25} />
        Hinzufuegen
      </button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Reaktor-Trigger: leuchtender Kern-Zaehler neben der Schritt-Karte
// ---------------------------------------------------------------------------

function ReactorTrigger({
  cores,
  onOpen,
  cardRef,
}: {
  cores: number;
  onOpen: () => void;
  cardRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { profile } = useSensory();
  const calm = profile.mode === 'calm';
  const vivid = profile.mode === 'vivid';
  const ready = cores >= 1;

  return (
    <div
      ref={cardRef}
      className={cn(
        'relative w-full shrink-0 rounded-3xl border p-5 text-center backdrop-blur-md lg:w-[300px]',
        ready
          ? 'border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.06)]'
          : 'border-[rgba(148,163,184,0.14)] bg-[#121826]/45',
      )}
      data-testid="reactor-trigger"
    >
      {/* Reaktor-Kern */}
      <svg viewBox="0 0 120 120" className="mx-auto h-32 w-32" aria-hidden="true">
        <circle cx={60} cy={60} r={46} fill="none" stroke={ready ? 'rgba(245,158,11,0.35)' : 'rgba(148,163,184,0.18)'} strokeWidth={1.6} />
        <circle
          cx={60}
          cy={60}
          r={34}
          fill="none"
          stroke={ready ? 'rgba(245,158,11,0.25)' : 'rgba(148,163,184,0.12)'}
          strokeWidth={1.2}
          strokeDasharray="6 9"
        />
        {vivid && ready ? (
          <motion.circle
            cx={60}
            cy={60}
            r={34}
            fill="none"
            stroke="rgba(245,158,11,0.5)"
            strokeWidth={1.2}
            strokeDasharray="6 9"
            initial={false}
            animate={{ rotate: 360 }}
            transition={{ duration: 9, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '60px 60px' }}
          />
        ) : null}
        <motion.circle
          cx={60}
          cy={60}
          r={20}
          fill={ready ? 'rgba(245,158,11,0.16)' : 'rgba(148,163,184,0.08)'}
          stroke={ready ? '#F59E0B' : 'rgba(148,163,184,0.4)'}
          strokeWidth={1.6}
          initial={false}
          animate={ready && !calm ? { scale: [1, 1.07, 1], opacity: [0.85, 1, 0.85] } : { scale: 1, opacity: 1 }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
          style={{ transformOrigin: '60px 60px' }}
        />
        <path
          d="M60 48 L60 72 M48 60 L72 60"
          stroke={ready ? '#FCD34D' : 'rgba(148,163,184,0.5)'}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </svg>

      <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] tracking-[0.22em] text-[#94A3B8] uppercase">
        <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" strokeWidth={2} />
        Signal-Dekoder
      </p>

      <p className="mt-2 text-2xl font-semibold tabular-nums text-[#F1F5F9]" data-testid="core-counter">
        {cores}
        <span className="ml-1.5 align-middle text-[11px] font-medium tracking-wide text-[#94A3B8]">
          Kern{cores === 1 ? '' : 'e'}
        </span>
      </p>

      <motion.button
        type="button"
        whileTap={ready && !calm ? { scale: 0.95 } : undefined}
        onClick={onOpen}
        disabled={!ready}
        data-testid="reactor-open"
        className={cn(
          'mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition-transform',
          ready
            ? 'bg-[#F59E0B] text-[#0B0F17]'
            : 'cursor-not-allowed border border-[rgba(148,163,184,0.2)] text-[#94A3B8]',
        )}
      >
        <Zap className="h-4 w-4" strokeWidth={2.25} />
        Kern einspeisen
      </motion.button>

      {!ready && (
        <p className="mt-3 text-[11px] leading-snug text-[#94A3B8]" data-testid="reactor-locked-hint">
          Erledige einen Schritt fuer den naechsten Kern
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Deck
// ---------------------------------------------------------------------------

export function MissionDeck() {
  const {
    activeMainGoal,
    visibleStep,
    profile,
    focusMode,
    enterFocusMode,
    exitFocusMode,
    completeActiveStep,
    lastReward,
    energyCores,
  } = useSensory();

  const feedback = useFloatingFeedback();
  const [reactorOpen, setReactorOpen] = useState(false);
  const [stepBurst, setStepBurst] = useState(0);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const completeAnchorRef = useRef<{ x: number; y: number } | null>(null);
  const reactorCardRef = useRef<HTMLDivElement | null>(null);
  const prevRewardIdRef = useRef<string | null>(lastReward?.id ?? null);

  // @req REQ-REI-02 — Juice bei Schritt-Abschluss: SFX, Burst, Floating-Numbers
  // und Funkenflug Richtung Reaktor (calm: still und statisch).
  useEffect(() => {
    const id = lastReward?.id ?? null;
    if (id !== prevRewardIdRef.current) {
      prevRewardIdRef.current = id;
      if (id !== null) {
        playSfx('step', profile.mode);
        setStepBurst((b) => b + 1);
        const anchor = completeAnchorRef.current;
        if (anchor) {
          feedback.push(
            `+${lastReward!.total.toLocaleString('de-DE', { maximumFractionDigits: 2 })} Energie`,
            anchor,
            '#FCD34D',
          );
          feedback.push(`+1 Kern`, { x: anchor.x + 46, y: anchor.y - 22 }, '#7DD3FC');
        }
        const to = anchorIn(
          feedback.containerRef.current?.getBoundingClientRect() ?? null,
          reactorCardRef.current,
        );
        const from = completeAnchorRef.current;
        if (from) setSparks((prev) => [...prev.slice(-2), { key: Date.now(), from, to }]);
      }
    }
    // feedback.push ist stabil (useCallback), daher schlanke Deps ausreichend.
  }, [lastReward?.id, lastReward?.total, profile.mode]);

  const goal = activeMainGoal;
  const total = goal?.steps.length ?? 0;
  const done = goal?.steps.filter((s) => s.completed).length ?? 0;
  const allDone = total > 0 && done === total;

  const handleComplete = (event: { currentTarget: EventTarget | null }) => {
    completeAnchorRef.current = anchorIn(
      feedback.containerRef.current?.getBoundingClientRect() ?? null,
      event.currentTarget instanceof HTMLElement ? event.currentTarget : null,
    );
    completeActiveStep();
  };

  return (
    <div ref={feedback.containerRef} className="relative" data-testid="mission-deck">
      {feedback.layer}
      <SparkFlight sparks={sparks} />
      <RewardBurst trigger={stepBurst} accent="#F59E0B" testId="step-burst" />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        {/* --- GENAU 1 fokussierte Schritt-Karte --- */}
        <div className="min-w-0 flex-1 rounded-3xl border border-[rgba(56,189,248,0.18)] bg-[#121826]/45 p-5 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex min-w-0 items-center gap-2 text-[11px] font-semibold tracking-[0.22em] text-[#94A3B8] uppercase">
              <Target className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" strokeWidth={2} />
              <span className="truncate">{goal ? goal.title : 'Keine aktive Mission'}</span>
            </h2>
            {goal && (
              <span className="shrink-0 text-[11px] tabular-nums text-[#94A3B8]" data-testid="mission-progress">
                {done}/{total}
              </span>
            )}
          </div>

          <AnimatePresence mode="wait">
            {visibleStep ? (
              <motion.div
                key={visibleStep.id}
                initial={{ opacity: 0, y: profile.transitionDuration ? 8 : 0 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: profile.transitionDuration ? -8 : 0 }}
                transition={{ duration: profile.transitionDuration || 0.15 }}
                className="mt-4"
              >
                <p className="text-xl font-medium leading-snug text-[#F1F5F9]" data-testid="active-step-title">
                  {visibleStep.title}
                </p>

                <motion.button
                  type="button"
                  whileTap={profile.mode !== 'calm' ? { scale: 0.94 } : undefined}
                  onClick={(e) => handleComplete(e)}
                  data-testid="complete-step"
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#38BDF8] px-5 py-2.5 text-[14px] font-semibold text-[#0B0F17] shadow-[0_0_24px_-6px_rgba(56,189,248,0.55)] transition-transform active:scale-[0.96]"
                >
                  <CircleCheck className="h-4 w-4" strokeWidth={2.25} />
                  Schritt abschließen
                </motion.button>

                <EvidenceField game />
              </motion.div>
            ) : (
              <motion.div
                key="rest"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mt-4"
              >
                {goal ? (
                  <p className="text-[13px] text-[#94A3B8]" data-testid="mission-rest">
                    {allDone
                      ? 'Mission abgeschlossen — neue Route anlegen oder Etappenziel hinzufuegen.'
                      : 'Kein offenes Etappenziel — fuege eines hinzu oder lege eine neue Route an.'}
                  </p>
                ) : (
                  <p className="text-[13px] text-[#94A3B8]" data-testid="mission-rest">
                    Keine aktive Mission — lege oben eine neue Route an.
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {goal ? <StepComposer /> : null}

          <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[rgba(148,163,184,0.10)] pt-4">
            <button
              type="button"
              onClick={focusMode ? () => exitFocusMode() : () => enterFocusMode()}
              aria-pressed={focusMode}
              data-testid="focus-toggle"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors',
                focusMode
                  ? 'border-[rgba(56,189,248,0.4)] bg-[rgba(56,189,248,0.12)] text-[#7DD3FC]'
                  : 'border-[rgba(148,163,184,0.2)] text-[#94A3B8] hover:text-[#F1F5F9]',
              )}
            >
              {focusMode ? (
                <>
                  <CircleStop className="h-3.5 w-3.5" strokeWidth={2} />
                  Fokus beenden
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" strokeWidth={2} />
                  Fokus
                </>
              )}
            </button>
            <RewardFeedback />
          </div>
        </div>

        {/* --- Reaktor-Trigger mit Kern-Zaehler --- */}
        <ReactorTrigger
          cores={energyCores}
          onOpen={() => setReactorOpen(true)}
          cardRef={reactorCardRef}
        />
      </div>

      <div className="mt-4">
        <FocusSessionControl />
      </div>

      <ReactorModal open={reactorOpen} onClose={() => setReactorOpen(false)} />
    </div>
  );
}
