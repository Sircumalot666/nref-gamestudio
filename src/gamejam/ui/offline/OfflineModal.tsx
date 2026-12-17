// OfflineModal — sanfte Abholung der Abwesenheits-Gutschrift (UI-B W6):
// Beim Laden nach Abwesenheit — nur wenn partsGained > 0 UND der Generator
// mindestens Stufe 1 besitzt — erscheint EIN sanftes Glas-Modal:
// „Willkommen zurueck", Abwesenheitsdauer in Menschen-Worten (Engine-
// Formatfunktion formatOfflineDuration: „3 Std 12 Min", unter einer Minute
// „weniger als eine Minute") und der ganzzahlige Bauteil-Ertrag. EIN
// Primär-Knopf „Abholen" quittiert (collectOffline ist die Idempotenz-
// Quittung: Die Gutschrift selbst buchte applyOfflineProgress beim Laden
// atomar; leerer Report = No-Op, Doppel-Buchung strukturell ausgeschlos-
// sen). Esc UND Backdrop loesen NICHT ohne Abholung — 1-Klick-Pflicht, kein
// Datenverlust durch Wegklicken. 0 Ertrag => kein Modal (Engine-Gate).
// Motion-gated (calm: ohne Animationsaufwand); Floating-Feedback „+N" am
// Modal-Schluss, warm (calm: still). // @req REQ-GJ-68

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Cog } from 'lucide-react';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { OfflineReport } from '../../engine/ventureTypes.ts';
import { formatOfflineDuration } from '../../engine/venture/offline.ts';
import { selectOfflineReport, useVentureSnapshot } from '../../state/useVentureSnapshot.ts';
import { FloatDelta, type FloatDeltaEvent } from '../planner/FloatDelta.tsx';

/**
 * Reine Modal-Sichtbarkeit (Unit-testbar): Nur bei echtem Ertrag UND
 * laufendem Generator. // @req REQ-GJ-68
 */
export function offlineModalVisible(report: OfflineReport | null, generatorLevel: number): boolean {
  return report !== null && report.partsGained > 0 && generatorLevel >= 1; // @req REQ-GJ-68
}

export interface OfflineModalProps {
  gate: SenseGate;
  /** Warmer Audio-Cue nach der Abholung (JamAudio-Zentrum in JamRoot). */
  onCollected?: () => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function OfflineModal({ gate, onCollected }: OfflineModalProps) {
  const { state, actions } = useVentureSnapshot();
  const report = selectOfflineReport(state);
  const visible = offlineModalVisible(report, state.stations.generator.level);
  const instant = gate.transitionMs === 0;
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [floatEvent, setFloatEvent] = useState<FloatDeltaEvent | null>(null);
  const floatSeq = useRef(0);

  // Fokus-Verhaftung: Beim Oeffnen sitzt der Fokus auf „Abholen"; Tab
  // kreist im Modal (Esc/Backdrop loesen bewusst NICHT aus — 1-Klick-Pflicht).
  useEffect(() => {
    if (!visible) return undefined;
    const root = panelRef.current;
    if (root !== null) {
      (root.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ?? root).focus();
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Tab') return;
      const panel = panelRef.current;
      if (panel === null) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (items.length === 0) return;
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
  }, [visible]);

  const handleCollect = useCallback((): void => {
    const out = actions.collectOffline(); // @req REQ-GJ-68 — Quittung, idempotent
    if (!out.collected) return;
    floatSeq.current += 1;
    setFloatEvent({ id: floatSeq.current, text: `+${out.report?.partsGained ?? 0} Bauteile` });
    onCollected?.();
  }, [actions, onCollected]);

  return (
    <>
      <AnimatePresence>
        {visible && report !== null && (
          <motion.div
            data-testid="offline-modal"
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: instant ? 1 : 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: instant ? 1 : 0 }}
            transition={{ duration: instant ? 0 : 0.25 }}
          >
            {/* Backdrop: bewusst OHNE Schliess-Klick — kein Datenverlust
                durch Wegklicken, die Gutschrift bleibt bis zur Abholung. */}
            <div className="absolute inset-0 bg-[#0B0F17]/70 backdrop-blur-[3px]" aria-hidden="true" />
            <motion.div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              tabIndex={-1}
              data-testid="offline-modal-panel"
              className="relative w-[min(380px,100%)] rounded-xl border border-[rgba(148,163,184,0.24)] bg-[#1A2234]/95 p-5 shadow-2xl backdrop-blur-xl"
              initial={{ opacity: instant ? 1 : 0, y: instant ? 0 : 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: instant ? 1 : 0, y: instant ? 0 : 8 }}
              transition={{ duration: instant ? 0 : 0.25, ease: 'easeOut' }}
            >
              <h2 id={titleId} className="text-sm font-medium text-[#F1F5F9]">
                Willkommen zurueck
              </h2>
              <p data-testid="offline-duration" className="mt-2 text-sm text-[#F1F5F9]">
                Du warst {formatOfflineDuration(report.cappedMs)} weg.
              </p>
              <p data-testid="offline-parts" className="mt-1.5 flex items-center gap-1.5 text-sm text-[#F1F5F9]">
                <Cog size={14} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
                <span>
                  Werkstatt hat <span className="tabular-nums">{report.partsGained}</span> Bauteile
                  produziert.
                </span>
              </p>
              <button
                type="button"
                data-testid="offline-collect"
                onClick={handleCollect}
                className="mt-4 flex h-10 w-full items-center justify-center gap-1.5 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-xs font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]"
              >
                Abholen
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating-Feedback „+N" am Modal-Schluss, warm (calm: still). */}
      {floatEvent !== null && (
        <span className="pointer-events-none fixed left-1/2 top-[58%] z-50 -translate-x-1/2">
          <FloatDelta event={floatEvent} gate={gate} testid="offline-float" />
        </span>
      )}
    </>
  );
}
