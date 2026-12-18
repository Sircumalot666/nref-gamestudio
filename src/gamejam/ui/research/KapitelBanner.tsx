// KapitelBanner — dezentes Overlay-Banner fuer Rang-Aufstieg und Kapitel-
// abschluss (Phase 3, W7 / REQ-GJ-77): Karte in der #1A2234-Familie mit
// 1-px-Slate-Rand, Titel + genau einem Satz + gegebenenfalls Bonus-Zeile.
// Die Engine-Seite emittiert Keys (`rang:<r>` / `kapitel:<id>`) in die
// Ui-Event-Queue des Stores; dieses Overlay entnimmt sie sequenziell
// (JEDEMAL ein ruhiger Blick, kein Stapel-Pop), dedupliziert gegen das
// UI-Ledger (bannerLedger) — dismissed Keys poppen NIE erneut, auch nicht
// nach Reload. ESC und Close-Knopf schliessen, der Fokus landet auf der
// Karte und kehrt zum Ausloesser zurueck. Sensory-Matrix: calm ABSOLUT
// statisch (keine Bewegung, keine Partikel, kein Ton), balanced sanfter
// Fade (banner.fadeMsBalanced), vivid lediglich ein dezenter Glanzsaum —
// das Banner ist Information, kein Feuerwerk. // @req REQ-GJ-77

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { getSharedVentureStore } from '../../state/useVentureSnapshot.ts';
import { xpForNextRank, chapters as chapterConfigs, banner as bannerParams } from '../../config/jamParameters.ts';
import {
  EVENT_KEY_PREFIX_CHAPTER,
  EVENT_KEY_PREFIX_RANK,
} from '../../engine/venture/events.ts';
import {
  loadDismissedBannerKeys,
  rememberDismissedBannerKey,
} from './bannerLedger.ts';
import { shiftNextDisplayable } from './bannerQueue.ts'; // @req REQ-GJ-77

interface BannerContent {
  key: string; // deduplizierter Trigger-Key // @req REQ-GJ-77
  kicker: string;
  title: string;
  body: string;
  bonus: string | null;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Reine Uebersetzung eines Trigger-Keys in Banner-Inhalt (null = unbekannt,
 * Key wird still uebersprungen). Rang-Banner nennt die UNVERAENDERTE
 * Schwelle floor(100 · r^1.5) via xpForNextRank; Kapitel-Banner spricht
 * Titel und Bonus wörtlich aus der reservierten Kapitel-Tabelle.
 * // @req REQ-GJ-77
 */
export function bannerContentForKey(key: string): BannerContent | null {
  if (key.startsWith(EVENT_KEY_PREFIX_RANK)) {
    const rawRank = Number.parseInt(key.slice(EVENT_KEY_PREFIX_RANK.length), 10);
    if (!Number.isFinite(rawRank) || rawRank < 1) return null;
    return {
      key,
      kicker: 'Werkstatt-Rang',
      title: `Rang ${rawRank} erreicht`,
      body: 'Die Werkstatt tritt einen ruhigen Schritt weiter.',
      bonus: `Naechste Schwelle: ${xpForNextRank(rawRank)} XP`,
    };
  }
  if (key.startsWith(EVENT_KEY_PREFIX_CHAPTER)) {
    const rawId = Number.parseInt(key.slice(EVENT_KEY_PREFIX_CHAPTER.length), 10);
    const cfg = chapterConfigs.find((chapter) => chapter.id === rawId);
    if (cfg === undefined) return null;
    return {
      key,
      kicker: 'Kapitel',
      title: `Kapitel ${cfg.id}: ${cfg.title}`,
      body: 'Ein Kapitel der Werkstatt schliesst sich.',
      bonus: cfg.bonus,
    };
  }
  return null;
}

export function KapitelBanner({ gate }: { gate: SenseGate }) {
  const instant = gate.transitionMs === 0;
  const [current, setCurrent] = useState<BannerContent | null>(null);
  const [pulse, setPulse] = useState(0);
  const bufferRef = useRef<string[]>([]);
  const bufferedRef = useRef<Set<string>>(new Set());
  const dismissedRef = useRef<Set<string>>(new Set(loadDismissedBannerKeys()));
  const cardRef = useRef<HTMLDivElement | null>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  // Queue-Nachschub: primaer REAKTIV — der Store benachrichtigt Subscriber
  // nach JEDEM Commit (auch wenn dabei Ui-Keys eingereiht wurden), daher
  // haengt der Drain an store.subscribe; das Intervall bleibt bloss als
  // defensives Sicherheitsnetz. Bereits verworfene Keys fallen still
  // heraus — kein Wiederpoppen. Der Tick stoesst die Sequenz-Anzeige an.
  // // @req REQ-GJ-77
  useEffect(() => {
    const store = getSharedVentureStore();
    const drainOnce = (): void => {
      let touched = false;
      for (const key of store.drainUiEvents()) {
        if (dismissedRef.current.has(key) || bufferedRef.current.has(key)) continue;
        bufferedRef.current.add(key);
        bufferRef.current.push(key);
        touched = true;
      }
      if (touched) setPulse((value) => value + 1);
    };
    drainOnce();
    const unsubscribe = store.subscribe(drainOnce);
    const timer = window.setInterval(drainOnce, 600);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
  }, []);

  // Sequentielle Anzeige: sobald die Karte frei wird, rueckt der naechste
  // Key nach (je ein ruhiger Blick, kein Stapel-Pop). Unresolvierte Kopf-
  // Keys werden still verzehrt — Nachfolger blockieren NIE (Rescue-Pass:
  // schnelles Doppel-Enqueue ueberspringt keinen sichtbaren Key).
  // // @req REQ-GJ-77
  useEffect(() => {
    if (current !== null) return;
    const shift = shiftNextDisplayable(bufferRef.current, bannerContentForKey); // @req REQ-GJ-77
    if (shift.consumed === 0) return;
    for (let i = 0; i < shift.consumed; i += 1) {
      const dropped = bufferRef.current.shift(); // @req REQ-GJ-77
      if (dropped !== undefined) bufferedRef.current.delete(dropped); // @req REQ-GJ-77
    }
    if (shift.key === null) return;
    const content = bannerContentForKey(shift.key);
    if (content === null) return;
    setCurrent(content);
  }, [current, pulse]);

  // Fokus auf die Karte beim Erscheinen, Rueckgabe an den Ausloesser beim
  // Verschwinden. // @req REQ-GJ-77
  useEffect(() => {
    if (current === null) {
      const restore = restoreRef.current;
      restoreRef.current = null;
      if (restore !== null && document.contains(restore)) restore.focus();
      return;
    }
    restoreRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cardRef.current?.focus();
  }, [current]);

  const dismiss = useCallback((): void => {
    setCurrent((present) => {
      if (present !== null) {
        rememberDismissedBannerKey(present.key); // @req REQ-GJ-77
        dismissedRef.current.add(present.key);
      }
      return null;
    });
  }, []);

  // ESC + Fokus-Falle lite waehrend die Karte steht. // @req REQ-GJ-77
  useEffect(() => {
    if (current === null) return undefined;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        dismiss();
        return;
      }
      if (event.key !== 'Tab') return;
      const card = cardRef.current;
      if (card === null) return;
      const items = Array.from(card.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
      if (items.length === 0) {
        event.preventDefault();
        card.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const within = active instanceof Node && card.contains(active);
      if (event.shiftKey) {
        if (active === first || !within) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !within) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [current, dismiss]);

  const fadeSeconds = bannerParams.fadeMsBalanced / 1000; // @req REQ-GJ-77
  const transition = instant
    ? { duration: 0 }
    : { duration: fadeSeconds, ease: 'easeInOut' as const };

  return (
    <div
      data-testid="banner-root"
      aria-live="polite"
      className="pointer-events-none fixed bottom-[72px] left-0 right-0 z-30 flex justify-center"
    >
      <AnimatePresence>
        {current !== null && (
          <motion.div
            key={current.key}
            ref={cardRef}
            tabIndex={-1}
            role="status"
            data-testid="banner-card"
            style={
              !instant && gate.ambient >= 1
                ? { boxShadow: '0 0 24px rgba(245,158,11,0.12), 0 12px 40px rgba(11,15,23,0.55)' }
                : undefined
            }
            className="pointer-events-auto mx-4 w-[min(420px,calc(100vw-2rem))] rounded-xl border border-[rgba(148,163,184,0.24)] bg-[#1A2234]/95 p-4 shadow-2xl backdrop-blur-xl outline-none"
            initial={instant ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: instant ? 1 : 0 }}
            transition={transition}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p data-testid="banner-kicker" className="text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                  {current.kicker}
                </p>
                <h2 data-testid="banner-title" className="mt-0.5 text-sm font-medium text-[#F1F5F9]">
                  {current.title}
                </h2>
              </div>
              <button
                type="button"
                data-testid="banner-close"
                aria-label="Banner schliessen"
                onClick={dismiss}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] transition-colors duration-200 hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]"
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
            <p data-testid="banner-body" className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
              {current.body}
            </p>
            {current.bonus !== null && (
              <p
                data-testid="banner-bonus"
                className={cn(
                  'mt-1.5 text-[11px] tabular-nums',
                  gate.salience ? 'text-[#F59E0B]' : 'text-[#94A3B8]',
                )}
              >
                {current.bonus}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
