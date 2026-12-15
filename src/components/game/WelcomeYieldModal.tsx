// @req REQ-ERF-05
// @req REQ-REI-01
//
// Willkommens-Bericht (Sprint 9, full-exklusiv): Wenn seit dem letzten Besuch
// passiver Basis-Ertrag aufgelaufen ist, begruesst ein ruhiges, straffreies
// Modal mit Ein-Klick-Abholung. „Spaeter“ schliesst ohne jede Konsequenz —
// der Ertrag bleibt unberuehrt angelauen (kein Verfall, kein Druck, kein Rot).

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BatteryCharging, Zap } from 'lucide-react';
import { useSensory } from '../../context/SensoryContext.tsx';
import { playSfx } from '../../core/gameSfx.ts';
import { useFloatingFeedback } from './FloatingFeedback.tsx';
import { RewardBurst } from './RewardBurst.tsx';

function fmt(n: number): string {
  return n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

export function WelcomeYieldModal() {
  const { getWelcomeSummary, collectBaseYieldAction, profile } = useSensory();
  // Berechtigung wird EINMAL pro App-Load gesnapshottet (kein Nachtaufen).
  const [summary] = useState(() => getWelcomeSummary());
  const [dismissed, setDismissed] = useState(false);
  const feedback = useFloatingFeedback();
  const [burst, setBurst] = useState(0);

  if (!summary.eligible || dismissed) return null;

  const collect = () => {
    const granted = collectBaseYieldAction();
    if (granted > 0) {
      playSfx('collect', profile.mode);
      setBurst((b) => b + 1);
    }
    setDismissed(true);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: profile.transitionDuration || 0.2 }}
        className="fixed inset-0 z-50 grid place-items-center bg-[#0B0F17]/80 px-4 backdrop-blur-md"
        role="dialog"
        aria-modal="true"
        data-testid="welcome-modal"
      >
        <motion.div
          initial={{ scale: profile.mode === 'calm' ? 1 : 0.95, y: profile.mode === 'calm' ? 0 : 12 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ duration: profile.transitionDuration || 0.2 }}
          className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-[rgba(56,189,248,0.3)] bg-[#121826] p-6 text-center"
        >
          <div ref={feedback.containerRef}>
            {feedback.layer}
            <RewardBurst trigger={burst} accent="#38BDF8" testId="welcome-burst" />

            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-[rgba(56,189,248,0.24)] bg-[rgba(56,189,248,0.08)]">
              <BatteryCharging className="h-5 w-5 text-[#38BDF8]" strokeWidth={1.9} />
            </span>

            <h2 className="mt-4 text-lg font-semibold tracking-tight text-[#F1F5F9]">
              Willkommen zurueck
            </h2>
            <p className="mt-1 text-[13px] leading-relaxed text-[#94A3B8]">
              Deine Basis hat in deiner Abwesenheit weitergearbeitet:
            </p>

            <p
              className="mt-4 inline-flex items-center gap-2 rounded-full border border-[rgba(245,158,11,0.24)] bg-[rgba(245,158,11,0.07)] px-4 py-2 text-lg font-semibold tabular-nums text-[#FCD34D]"
              data-testid="welcome-amount"
            >
              <Zap className="h-4 w-4 text-[#F59E0B]" strokeWidth={2} />
              +{fmt(summary.amount)} Energie
            </p>

            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                onClick={collect}
                data-testid="welcome-collect"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#38BDF8] px-4 py-2.5 text-[13px] font-semibold text-[#0B0F17] transition-transform active:scale-[0.98]"
              >
                <BatteryCharging className="h-4 w-4" strokeWidth={2.25} />
                Abholen
              </button>
              <button
                type="button"
                onClick={() => setDismissed(true)}
                data-testid="welcome-later"
                className="inline-flex items-center justify-center rounded-full border border-[rgba(148,163,184,0.2)] px-4 py-2.5 text-[13px] font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
              >
                Spaeter — bleibt sicher angelauen
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
