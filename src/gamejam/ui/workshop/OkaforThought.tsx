// OkaforThought — die Werkstatt-Sprache der Buehne (Phase 2 W1): Klick auf
// Okafor zeigt eine kurze Glas-Sprechblase mit einem warmen werkstatt-
// deutschen Gedanken (2-8 Woerter). Auswahl kontextabhaengig: ch1 offen vs.
// abgeschlossen (Generator-Stufe >= 1), laufende Expedition, wartende
// Fundkiste. Die Rotation ist deterministisch ohne Sofortwiederholung
// (lokale Historie reicht); nach rund 4 s blendet die Blase aus
// (0,25 s in balanced/vivid, calm sofort). Die reine Auswahllogik ist
// testbar (__tests__/okaforActor.test.ts). Der Landeplattform-Hotspot
// oeffnet seit UI-B den echten Expeditionen-Drawer (REQ-GJ-65).
// // @req REQ-GJ-63

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { SenseGate } from '../../engine/render/senseGate.ts';

/** Kontext der Gedankenwahl (Werte aus useVentureSnapshot). */
export interface OkaforThoughtContext {
  /** Generator-Stufe >= 1: Kapitel 1 abgeschlossen, Werkstatt warm. */
  warm: boolean;
  /** Eine Expedition ist unterwegs (Drohne aus dem Bild). */
  expeditionAway: boolean;
  /** Eine Fundkiste wartet auf dem Lande-Pad. */
  crateReady: boolean;
}

const POOL_COLD: readonly string[] = [
  'Der Generator wartet auf seinen ersten Funken.',
  'Noch Notstrom. Wird schon.',
  'Kalte Bank, warmer Plan.',
  'Ein Ausbau haelt uns alle warm.',
];

const POOL_WARM: readonly string[] = [
  'Der Generator brummt. Schoen.',
  'Waerme ist gut fuer die Haende.',
  'Sie laeuft ruhig, die alte Maschine.',
  'Bauteile fuer die naechste Stufe.',
];

const POOL_AWAY: readonly string[] = [
  'Die Drohne ist unterwegs. Geduld.',
  'Sie fliegt ihren Bogen gut.',
  'Warten gehoert zum Handwerk.',
];

const POOL_CRATE: readonly string[] = [
  'Da wartet eine Kiste an der Rampe.',
  'Die Kiste will geoeffnet werden.',
  'Ein Fund wartet unten rechts.',
];

/** Kontextabhaengiger Gedanken-Bestand (Kiste vor Flug vor Warm/Kalt). */
export function okaforThoughtPool(ctx: OkaforThoughtContext): readonly string[] {
  if (ctx.crateReady) return POOL_CRATE;
  if (ctx.expeditionAway) return POOL_AWAY;
  return ctx.warm ? POOL_WARM : POOL_COLD;
}

/**
 * Deterministische Rotation ohne Sofortwiederholung: der tick-te Gedanke
 * des Pools, uebersprungen, falls er exakt der zuletzt gezeigte ist.
 */
export function rotateThought(pool: readonly string[], lastText: string | null, tick: number): string {
  if (pool.length === 0) return '';
  if (pool.length === 1) return pool[0];
  const start = ((tick % pool.length) + pool.length) % pool.length;
  for (let i = 0; i < pool.length; i += 1) {
    const candidate = pool[(start + i) % pool.length];
    if (candidate !== lastText) return candidate;
  }
  return pool[start];
}

/** Auto-Ausblendung der Sprechblasen (Startwert). */
const SPEECH_HIDE_MS = 4000;

interface SpeechBubbleProps {
  testid: string;
  gate: SenseGate;
  text: string | null;
  /** Tafelkoordinaten (Anteile) der Blase innerhalb der Buehne. */
  anchor: { left01: number; top01: number; width01: number };
}

function SpeechBubble({ testid, gate, text, anchor }: SpeechBubbleProps) {
  const instant = gate.transitionMs === 0;
  return (
    <div
      className="pointer-events-none absolute z-30"
      style={{
        left: `${anchor.left01 * 100}%`,
        top: `${anchor.top01 * 100}%`,
        width: `${anchor.width01 * 100}%`,
      }}
    >
      <AnimatePresence>
        {text !== null && (
          <motion.div
            role="status"
            data-testid={testid}
            initial={{ opacity: instant ? 1 : 0, y: instant ? 0 : 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: instant ? 0 : 4 }}
            transition={{ duration: instant ? 0 : 0.25 }}
            className="relative rounded-xl border border-[rgba(148,163,184,0.24)] bg-[#1A2234]/90 px-3 py-2 text-xs leading-snug text-[#F1F5F9] shadow-lg backdrop-blur-md"
          >
            {text}
            <span
              aria-hidden="true"
              className="absolute -bottom-[5px] left-6 h-2.5 w-2.5 rotate-45 border-b border-r border-[rgba(148,163,184,0.24)] bg-[#1A2234]"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export interface OkaforThoughtProps {
  /** Klick-Zaehler: jede Erhoehung waehlt den naechsten Gedanken. */
  seq: number;
  ctx: OkaforThoughtContext;
  gate: SenseGate;
}

/** Okafor-Blase ueber dem Gangkorridor. // @req REQ-GJ-63 */
export function OkaforThought({ seq, ctx, gate }: OkaforThoughtProps) {
  const [text, setText] = useState<string | null>(null);
  const lastTextRef = useRef<string | null>(null);
  const tickRef = useRef(0);
  const timerRef = useRef(0);

  useEffect(() => {
    if (seq <= 0) return undefined;
    tickRef.current += 1;
    const next = rotateThought(okaforThoughtPool(ctx), lastTextRef.current, tickRef.current);
    lastTextRef.current = next;
    setText(next);
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setText(null), SPEECH_HIDE_MS);
    return () => window.clearTimeout(timerRef.current);
    // ctx ist nur zum Klick-Zeitpunkt relevant: ein Kontextwechsel allein
    // (ohne neuen Klick) eroeffnet keine Blase.
  }, [seq]);

  return (
    <SpeechBubble
      testid="okafor-thought"
      gate={gate}
      text={text}
      anchor={{ left01: 0.13, top01: 0.26, width01: 0.34 }}
    />
  );
}
