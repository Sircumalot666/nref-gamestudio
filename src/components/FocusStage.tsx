// @req REQ-ZIEL-01
// @req REQ-FOK-01
// @req REQ-REI-01
//
// Fokus-Buehne — nur noch thesis-Modus (v1.0 unveraendert). Im full-Modus
// ersetzt die entschlackte Bruecken-Buehne (game/MissionDeck.tsx) diese Stage.
import { motion, AnimatePresence } from 'framer-motion';
import { CircleCheck, Play, CircleStop, Target } from 'lucide-react';
import { OrbitalProgress } from './OrbitalProgress.tsx';
import { RewardFeedback } from './RewardFeedback.tsx';
import { FocusSessionControl } from './FocusSessionControl.tsx';
import { EvidenceField } from './EvidenceField.tsx';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';

export function FocusStage({ className }: { className?: string }) {
  const {
    activeMainGoal,
    visibleStep,
    profile,
    focusMode,
    enterFocusMode,
    exitFocusMode,
    completeActiveStep,
  } = useSensory();

  const goal = activeMainGoal;
  const total = goal?.steps.length ?? 0;
  const done = goal?.steps.filter((s) => s.completed).length ?? 0;
  const progress = total > 0 ? done / total : 0;
  const allDone = total > 0 && done === total;

  const stageContent = (
    <>
      <div className="flex flex-col items-center gap-8 sm:flex-row sm:gap-12">
        <div className="shrink-0" style={{ opacity: profile.contrast === 'reduced' ? 0.72 : 1 }}>
          <OrbitalProgress progress={progress} />
        </div>

        <div className="flex-1">
          <p className="mb-2 flex items-center gap-2 text-[11px] tracking-[0.24em] text-[#94A3B8] uppercase">
            <Target className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
            Aktives Hauptziel
          </p>

          {goal ? (
            <h2 className="text-2xl font-semibold tracking-tight text-[#F1F5F9] sm:text-3xl">
              {goal.title}
            </h2>
          ) : (
            <h2 className="text-2xl font-semibold tracking-tight text-[#94A3B8]">
              Kein aktives Hauptziel
            </h2>
          )}

          <AnimatePresence mode="wait">
            {visibleStep ? (
              <motion.div
                key={visibleStep.id}
                initial={{ opacity: 0, y: profile.transitionDuration ? 8 : 0 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: profile.transitionDuration ? -8 : 0 }}
                transition={{ duration: profile.transitionDuration || 0.15 }}
                className="mt-6 w-full max-w-md rounded-2xl border border-[rgba(56,189,248,0.22)] bg-[rgba(56,189,248,0.06)] p-5"
              >
                <p className="mb-4 text-[11px] tracking-[0.2em] text-[#7DD3FC] uppercase">
                  Genau ein Schritt sichtbar
                </p>
                <p className="text-lg font-medium text-[#F1F5F9]">{visibleStep.title}</p>

                <button
                  type="button"
                  onClick={() => completeActiveStep()}
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#38BDF8] px-4 py-2 text-[13px] font-semibold text-[#0B0F17] transition-transform active:scale-[0.98]"
                >
                  <CircleCheck className="h-4 w-4" strokeWidth={2.25} />
                  Schritt abschließen
                </button>

                <EvidenceField />
              </motion.div>
            ) : (
              <motion.div
                key="rest"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="mt-6 w-full max-w-md rounded-2xl border border-[rgba(148,163,184,0.16)] bg-[#1A2234]/40 p-5"
              >
                {allDone ? (
                  <p className="text-[#94A3B8]">
                  Alle Schritte abgeschlossen. Der Fokus-Anker ruht im Ruhzustand.
                  </p>
                ) : (
                  <p className="text-[#94A3B8]">
                    Kein offener Schritt. Lege ein neues Hauptziel an.
                  </p>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-8 flex items-center gap-3">
            <button
              type="button"
              onClick={focusMode ? () => exitFocusMode() : () => enterFocusMode()}
              aria-pressed={focusMode}
              className={cn(
                'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[12px] font-medium transition-colors',
                focusMode
                  ? 'border-[rgba(56,189,248,0.4)] bg-[rgba(56,189,248,0.12)] text-[#7DD3FC]'
                  : 'border-[rgba(148,163,184,0.2)] bg-[#121826]/70 text-[#94A3B8] hover:text-[#F1F5F9]',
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
                  Fokus-Modus
                </>
              )}
            </button>
            <span className="text-[11px] tracking-wide text-[#94A3B8]">
              {done}/{total} Schritte
            </span>
          </div>

          <RewardFeedback />
          <FocusSessionControl />
        </div>
      </div>
    </>
  );

  return (
    <section
      className={cn(
        'relative mx-auto flex min-h-[68vh] w-full max-w-4xl items-center justify-center',
        className,
      )}
    >
      <div className="w-full rounded-3xl border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 p-8 backdrop-blur-sm sm:p-10">
        {stageContent}
      </div>
    </section>
  );
}
