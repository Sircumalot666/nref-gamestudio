// FloatDelta — schwebende Wert-Rueckmeldung nach Buchungen (REQ-GJ-62):
// calm: stille, unbewegte Wert-Einblendung (1,5 s, danach aus — keine
// Bewegung, keine Partikel, kein Ton); balanced: sanfter Aufstieg der Zahl
// am Anker (0,25 s Ease, ~800 ms Steigung); vivid: Bounce-Steig zusaetzlich
// zum Funkenpuls, der ueber den bestehenden ParticlePool-Pfad
// (workshop:sparkburst, verdrahtet in JamRoot) in die Szene geht. // @req REQ-GJ-62

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';

/** Ein Buchungs-Ereignis: id (monoton steigend) ersetzt den Vorgaenger. */
export interface FloatDeltaEvent {
  id: number;
  text: string;
}

export interface FloatDeltaProps {
  event: FloatDeltaEvent | null;
  gate: SenseGate;
  /** Positionsklassen im relativen Elter (z. B. "left-0 -top-2"). */
  className?: string;
  /** Testid (Default "planner-float"); Abschluss-Floats tragen eine eigene. */
  testid?: string;
}

export function FloatDelta({ event, gate, className, testid = 'planner-float' }: FloatDeltaProps) {
  const [live, setLive] = useState<FloatDeltaEvent | null>(null);
  const timerRef = useRef<number>(0);

  useEffect(() => {
    if (event === null) return;
    setLive(event);
    window.clearTimeout(timerRef.current);
    // calm: 1,5 s stehen; balanced/vivid: Aufstieg ~1,35 s
    timerRef.current = window.setTimeout(
      () => setLive(null),
      gate.floatStyle === 'static' ? 1500 : 1350,
    );
    return () => window.clearTimeout(timerRef.current);
  }, [event, gate.floatStyle]);

  const style = gate.floatStyle;

  return (
    <span
      aria-hidden="true"
      data-testid={testid}
      data-float-style={style}
      className={cn('pointer-events-none absolute select-none', className)}
    >
      <AnimatePresence>
        {live !== null &&
          (style === 'static' ? (
            <motion.span
              key={live.id}
              initial={{ opacity: 1, y: 0 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 0 }}
              transition={{ duration: gate.transitionMs / 1000 }}
              className="block whitespace-nowrap text-xs font-medium tabular-nums text-[#94A3B8]"
            >
              {live.text}
            </motion.span>
          ) : style === 'rise' ? (
            <motion.span
              key={live.id}
              initial={{ opacity: 0, y: 2 }}
              animate={{ opacity: [0, 1, 1, 0], y: [2, -12, -28, -42] }}
              exit={{ opacity: 0, y: -42 }}
              transition={{ duration: 1.35, times: [0, 0.18, 0.72, 1], ease: 'easeOut' }}
              className="block whitespace-nowrap text-xs font-semibold tabular-nums text-[#F59E0B]"
            >
              {live.text}
            </motion.span>
          ) : (
            <motion.span
              key={live.id}
              initial={{ opacity: 0, y: 0 }}
              animate={{ opacity: [0, 1, 1, 0], y: [0, -16, -10, -48] }}
              exit={{ opacity: 0, y: -48 }}
              transition={{ duration: 1.25, times: [0, 0.2, 0.62, 1], ease: 'easeOut' }}
              className="block whitespace-nowrap text-xs font-semibold tabular-nums text-[#F59E0B]"
            >
              {live.text}
            </motion.span>
          ))}
      </AnimatePresence>
    </span>
  );
}
