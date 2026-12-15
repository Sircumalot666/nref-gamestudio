// @req REQ-ERF-01
// @req REQ-FOK-01
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PenLine, Plus } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';
import { cn } from '../lib/utils.ts';

export function BrainDumpInbox({ className }: { className?: string }) {
  const { brainDumpInbox, focusMode, captureBrainDump, profile } = useSensory();
  const [text, setText] = useState('');

  const submit = () => {
    if (!text.trim()) return;
    captureBrainDump(text);
    setText('');
  };

  const recent = brainDumpInbox.slice(-3).reverse();

  // @req REQ-FOK-01 — Ausblenden während aktiver Fokussitzung.
  return (
    <div
      className={cn(
        'pointer-events-none fixed inset-x-0 bottom-0 z-20 px-4 pb-4',
        className,
      )}
    >
      <AnimatePresence>
        {!focusMode && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: profile.transitionDuration || 0.25 }}
            className="pointer-events-auto mx-auto w-full max-w-2xl"
          >
            <div className="rounded-2xl border border-[rgba(148,163,184,0.16)] bg-[#121826]/90 p-3 backdrop-blur-md">
              <div className="mb-2 flex items-center gap-2 px-1">
                <PenLine className="h-3.5 w-3.5 text-[#A78BFA]" strokeWidth={2} />
                <span className="text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
                  Signal-Empfang (Brain-Dump) — reibungsfrei, keine Pflichtfelder
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submit();
                  }}
                  placeholder="Was ist los? (Enter zum Erfassen)"
                  className="flex-1 bg-transparent text-[14px] text-[#F1F5F9] placeholder:text-[#94A3B8] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={submit}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#A78BFA]/90 px-3 py-1.5 text-[12px] font-semibold text-[#0B0F17] transition-transform active:scale-[0.98]"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
                  Erfassen
                </button>
              </div>

              {recent.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {recent.map((entry) => (
                    <span
                      key={entry.id}
                      className="rounded-full border border-[rgba(167,139,250,0.22)] bg-[rgba(167,139,250,0.08)] px-2.5 py-1 text-[11px] text-[#C4B5FD]"
                    >
                      {entry.text}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
