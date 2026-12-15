// @req REQ-NOT-01
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Timer, CircleCheck } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';

export function EmergencyOverlay() {
  const { emergencyMode, emergencyTask, completeEmergencyTask, exitEmergencyMode, profile } =
    useSensory();

  return (
    <AnimatePresence>
      {emergencyMode && emergencyTask && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: profile.transitionDuration || 0.3 }}
          className="fixed inset-0 z-40 grid place-items-center bg-[#0B0F17]/86 px-6 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ scale: profile.transitionDuration ? 0.96 : 1, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: profile.transitionDuration || 0.3 }}
            className="w-full max-w-md rounded-3xl border border-[rgba(167,139,250,0.24)] bg-[#1A2234] p-8 text-center shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]"
          >
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-[rgba(167,139,250,0.3)] bg-[rgba(167,139,250,0.10)]">
              <Shield className="h-5 w-5 text-[#A78BFA]" strokeWidth={1.9} />
            </span>

            <h2 className="mt-5 text-xl font-semibold tracking-tight text-[#F1F5F9]">
              Notfallmodus
            </h2>
            <p className="mt-1 text-[13px] text-[#94A3B8]">
              Ruhiger Einstieg — genau eine triviale Aufgabe, keine Sanktion.
            </p>

            <div className="mt-6 rounded-2xl border border-[rgba(167,139,250,0.2)] bg-[rgba(167,139,250,0.06)] p-5">
              <p className="mb-2 flex items-center justify-center gap-2 text-[11px] tracking-[0.2em] text-[#C4B5FD] uppercase">
                <Timer className="h-3.5 w-3.5" strokeWidth={2} />
                {emergencyTask.durationMinutes} Minuten
              </p>
              <p className="text-[15px] font-medium text-[#F1F5F9]">{emergencyTask.title}</p>
            </div>

            <div className="mt-7 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => completeEmergencyTask()}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#A78BFA] px-4 py-2.5 text-[13px] font-semibold text-[#0B0F17] transition-transform active:scale-[0.98]"
              >
                <CircleCheck className="h-4 w-4" strokeWidth={2.25} />
                Abschließen
              </button>
              <button
                type="button"
                onClick={() => exitEmergencyMode()}
                className="inline-flex items-center justify-center rounded-full border border-[rgba(148,163,184,0.2)] bg-transparent px-4 py-2.5 text-[13px] font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
              >
                Später — keine Bestrafung
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
