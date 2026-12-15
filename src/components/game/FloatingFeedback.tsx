// @req REQ-REI-02
//
// Floating-Numbers (Sprint 8): aufsteigende "+N Energie"-Werte am Ort des
// Abschlusses (Schritt, Upgrade, Ertragssammlung, Debris-Verwertung).
// calm: statisch ohne Aufwaertsbewegung (nur sanftes Ausblenden).
// Die Ebene ist pointer-events-none und liegt IMMER unter Bedienelementen.

import { useCallback, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSensory } from '../../context/SensoryContext.tsx';

export interface FloatingItem {
  id: number;
  text: string;
  x: number;
  y: number;
  color: string;
}

/**
 * Anchor-Helfer: Position eines Elements relativ zu seinem Container
 * (fuer den Startpunkt der aufsteigenden Zahl).
 */
export function anchorIn(
  containerRect: DOMRect | null,
  element: HTMLElement | null,
): { x: number; y: number } {
  if (!containerRect || !element) return { x: 0, y: 0 };
  const r = element.getBoundingClientRect();
  return {
    x: r.left - containerRect.left + r.width / 2,
    y: r.top - containerRect.top + r.height / 2,
  };
}

export function useFloatingFeedback(): {
  push: (text: string, anchor: { x: number; y: number }, color?: string) => void;
  pushFromEvent: (
    text: string,
    event: { currentTarget: EventTarget | null },
    containerRef: { current: HTMLDivElement | null },
    color?: string,
  ) => void;
  layer: ReactNode;
  containerRef: { current: HTMLDivElement | null };
} {
  const [items, setItems] = useState<FloatingItem[]>([]);
  const idRef = useRef(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const push = useCallback(
    (text: string, anchor: { x: number; y: number }, color = '#FCD34D') => {
      idRef.current += 1;
      setItems((prev) => [
        ...prev,
        { id: idRef.current, text, x: anchor.x, y: anchor.y, color },
      ]);
    },
    [],
  );

  const pushFromEvent = useCallback(
    (
      text: string,
      event: { currentTarget: EventTarget | null },
      ref: { current: HTMLDivElement | null },
      color?: string,
    ) => {
      const el = event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
      const anchor = anchorIn(ref.current?.getBoundingClientRect() ?? null, el);
      push(text, anchor, color);
    },
    [push],
  );

  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const layer = <FloatingFeedbackLayer items={items} onComplete={remove} />;

  return { push, pushFromEvent, layer, containerRef };
}

function FloatingFeedbackLayer({
  items,
  onComplete,
}: {
  items: FloatingItem[];
  onComplete: (id: number) => void;
}) {
  const { profile } = useSensory();
  const animateUp = profile.mode !== 'calm';

  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 overflow-visible"
      aria-hidden="true"
      data-testid="floating-feedback-layer"
    >
      <AnimatePresence>
        {items.map((item) => (
          <span
            key={item.id}
            className="absolute"
            style={{ left: item.x, top: item.y, transform: 'translate(-50%, -50%)' }}
          >
            <motion.span
              initial={{ opacity: 0, y: 0, scale: 0.6 }}
              animate={
                animateUp
                  ? { opacity: [1, 1, 0], y: -72, scale: 1.15 }
                  : { opacity: [1, 1, 0], y: 0, scale: 1 }
              }
              exit={{ opacity: 0 }}
              transition={
                animateUp
                  ? { duration: 1.1, ease: 'easeOut', times: [0, 0.55, 1] }
                  : { duration: 1.4, times: [0, 0.6, 1] }
              }
              onAnimationComplete={() => onComplete(item.id)}
              className="block whitespace-nowrap text-[15px] font-bold tabular-nums drop-shadow-[0_2px_6px_rgba(11,15,23,0.9)]"
              style={{ color: item.color }}
            >
              {item.text}
            </motion.span>
          </span>
        ))}
      </AnimatePresence>
    </div>
  );
}
