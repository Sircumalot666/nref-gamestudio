// Schleier: neutrale Willkommenszahlung (kein Schuldwortschatz) und
// Meditationszustand (praesentativ, Oekonomie laeuft weiter). // @req NJ-MEDITATE

import { Gift, Moon, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { fmtNum } from './format.ts';

export function Veils({
  welcome,
  onDismiss,
  meditating,
  onWake,
}: {
  welcome: { amount: number; gapMin: number } | null;
  onDismiss: () => void;
  meditating: boolean;
  onWake: () => void;
}) {
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    if (welcome) {
      setShowWelcome(true);
      const t = setTimeout(() => {
        setShowWelcome(false);
        onDismiss();
      }, 8000);
      return () => clearTimeout(t);
    }
    setShowWelcome(false);
    return undefined;
  }, [welcome, onDismiss]);

  return (
    <>
      <AnimatePresence>
        {showWelcome && welcome && (
          <motion.div
            key="welcome"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-auto absolute left-1/2 top-16 z-20 -translate-x-1/2"
          >
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1A2234]/90 px-4 py-2.5 shadow-xl backdrop-blur">
              <Gift size={16} className="shrink-0 text-[#F59E0B]" aria-hidden />
              <div className="text-sm text-[#F1F5F9]">
                Der Berg hat weitergearbeitet:{' '}
                <strong className="text-[#F59E0B]">+{fmtNum(welcome.amount)}</strong> Photonen{' '}
                <span className="text-xs text-[#94A3B8]">({welcome.gapMin} min)</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowWelcome(false);
                  onDismiss();
                }}
                aria-label="Schließen"
                className="rounded p-1 text-[#94A3B8] transition hover:bg-white/10 hover:text-[#F1F5F9]"
              >
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {meditating && (
          <motion.div
            key="meditation"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="absolute inset-0 z-30 flex items-center justify-center bg-[#070A10]/70 backdrop-blur-[2px]"
          >
            <div className="flex flex-col items-center gap-4 text-center">
              <Moon size={22} className="text-[#A78BFA]" aria-hidden />
              <p className="text-sm text-[#94A3B8]">Die Nacht hält. Dein Werk wartet.</p>
              <button
                type="button"
                onClick={onWake}
                className="rounded-full border border-[#38BDF8]/50 px-4 py-2 text-sm text-[#F1F5F9] transition-colors duration-200 hover:bg-[#38BDF8]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
              >
                Zurück zur Arbeit
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
