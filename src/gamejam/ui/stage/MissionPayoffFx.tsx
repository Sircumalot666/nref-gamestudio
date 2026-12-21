// MissionPayoffFx — Buehnen-Payoff der Missionsmomente (Phase 5B, W7/PAYOFF):
// Diese Ebene konsumiert die Buehnen-Stufen-Events des Stores (drainStage-
// Events, Splice-Semantik = GENAU EIN Konsum je Moment) und spielt sie als
// ruhige Payoffs aus:
//
// - missionCompleted: Impuls zur Werkbank — vivid ueber den BESTEHENDEN
//   ParticlePool-Pfad (workshop:sparkburst, hx 'werkbank'), balanced als
//   dezenter radialer Puls-Ring; schwebende GANZZAHL-Belohnungen ueber der
//   Buehne (FloatDelta-System) plus eine kurze warme Okafor-Reaktion.
// - missionCutShort: DEZENTE Variante — kein Impuls, nur die Floats und ein
//   ruhiger Okafor-Satz (Ehrlichkeit loben, nie bemerken lassen).
// - constructionFinished: kraeftiger, aber ruhiger Impuls Richtung Generator
//   (vivid sparkburst hx 'generator'; balanced fester Ring), Float
//   "Ausbau fertig" und Okafor-Gratulation.
//
// Reiz-Matrix: calm bewegt GAR NICHTS — kein Ring, kein Funken (die Impuls-
// Kanäle enden ohnehin hinter gate.particles >= 2 bzw. gate.motion), kein
// Ton. Bewusst GEWAEHLT: In calm bleiben die statischen Float-Einblendungen
// und der statische Okafor-Satz sichtbar (gleiche Philosophie wie FloatDelta/
// OfflineModal: Information ja, Bewegung nein); der Impuls entfaellt restlos.
// // @req REQ-GJ-107, REQ-GJ-103, REQ-GJ-105

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStageEvent } from '../../state/useVentureSnapshot.ts';
import { getSharedVentureStore } from '../../state/useVentureSnapshot.ts';
import { FloatDelta, type FloatDeltaEvent } from '../planner/FloatDelta.tsx';
import { rotateThought } from '../workshop/OkaforThought.tsx';
import { BENCH_LAMP, GENERATOR_CORE } from '../workshop/layoutConstants.ts';

/** Defensives Abruf-Netz neben dem reaktiven Subscribe (Paritaet KapitelBanner). */
const POLL_FALLBACK_MS = 500; // @req REQ-GJ-107
/** Staffelung der Ressourcen-Floats innerhalb eines Moments. */
const FLOAT_STAGGER_MS = 380; // Praesentation, kein Balance-Param
/** Sichtdauer des Okafor-Satzes (Paritaet zur Werkstatt-Sprechblase). */
const SAY_VISIBLE_MS = 4000; // Praesentation, kein Balance-Param
/** Lebensdauer eines Puls-Rings (balanced). */
const RING_VISIBLE_MS = 950; // Praesentation, kein Balance-Param

/** Warme Okafor-Reaktionen auf einen COMPLETEN Missionsabschluss (mind. 4, kein Sofort-Repeat). */
const SAY_COMPLETED: readonly string[] = [
  'Abgehakt und abgerechnet. Solides Stück Arbeit.',
  'Die Werkbank nimmt das gern. Ehrlicher Lohn.',
  'Eine Mission weniger im Kopf. Das fühlt sich richtig an.',
  'Fertiggestellt. Der Generator mag solche Momente.',
]; // @req REQ-GJ-107

/** Ruhige Okafor-Sätze zum ehrlichen Frueh-Cut (Rest straffrei verschoben). */
const SAY_CUT_SHORT: readonly string[] = [
  'Ehrlich gestoppt — der Rest wartet geduldig.',
  'Halbe Sache, ganze Ehre. Der Rest ruht bis morgen.',
  'Aufhören, während es läuft — klug entschieden.',
  'Der Rest wandert straffrei auf den Folgetag.',
]; // @req REQ-GJ-103, REQ-GJ-107

/** Okafor-Gratulation zum fertigen Ueber-Nacht-Ausbau. */
const SAY_CONSTRUCTION: readonly string[] = [
  'Der neue Ausbau sitzt. Sieht gut aus.',
  'Fertig montiert — die Werkstatt wächst ruhig vor sich hin.',
  'Abgenommen und ans Netz. Gut gemacht.',
  'Was über Nacht reifte, ist jetzt da.',
]; // @req REQ-GJ-105, REQ-GJ-107

/** Ressourcen-Schiene eines Floats (testid payoff-float-<resource>). */
type PayoffResource = 'parts' | 'cells' | 'xp'; // @req REQ-GJ-107

/** Label-Vokabular der Buehne (dieselben Woerter wie TopBar/Zeremonie). */
const RESOURCE_LABEL: Record<PayoffResource, string> = {
  parts: 'Bauteile',
  cells: 'Energiezellen',
  xp: 'XP',
}; // @req REQ-GJ-107

/**
 * Positions-Klasse je Ressource-Float (LITERAL-Klassen — Tailwind-JIT
 * erkennt keine dynamisch zusammengebauten Namen): mittig, gestaffelte
 * Hoehenanker in Prozent der Buehnenhoehe. // @req REQ-GJ-107
 */
const FLOAT_CLASS: Record<PayoffResource, string> = {
  parts: 'left-1/2 -translate-x-1/2 top-[20%]',
  cells: 'left-1/2 -translate-x-1/2 top-[27%]',
  xp: 'left-1/2 -translate-x-1/2 top-[34%]',
}; // Praesentation, kein Balance-Param

/** Radialer Puls-Ring der balanced-Stufe (Position = Szenen-Anker). */
interface PayoffRing {
  id: number;
  ax: number;
  ay: number;
  r: number;
  hue: string;
  firm: boolean;
}

/** Ganzzahliga Positive-Anteile eines Payloads (ehrlich klein erlaubt, nie negativ). */
function payoffAmount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value)); // ganzzahlig // @req REQ-GJ-107
}

/** Familien-Zuordnung des Okafor-Satzes je Event-Art. */
function sayFamilyOf(ev: VentureStageEvent): readonly string[] {
  switch (ev.key) {
    case 'missionCompleted':
      return SAY_COMPLETED; // @req REQ-GJ-107
    case 'missionCutShort':
      return SAY_CUT_SHORT; // @req REQ-GJ-107
    case 'constructionFinished':
      return SAY_CONSTRUCTION; // @req REQ-GJ-107
  }
}

export interface MissionPayoffFxProps {
  gate: SenseGate; // @req REQ-GJ-107
  /**
   * EIN kurzer positiver Audio-Cue beim missionCompleted — die Sensorik-
   * Entscheidung (calm still, Mute blockt) trifft der Besitzer des
   * zentralen JamAudio-Gates. // @req REQ-GJ-107
   */
  onMissionPaid: () => void; // @req REQ-GJ-107
}

/**
 * Konsum-Ebene der Buehnen-Payoffs: haengt sich an den Shared-Store
 * (primär reaktiv via subscribe, defensiv 500-ms-Netz) und entnimmt die
 * Events mit Splice-Semantik — jeder Moment wird GENAU EINMAL ausgespielt,
 * StrictMode-Doppelmounts räumen ihre Uhren sauber ab. // @req REQ-GJ-107
 */
export function MissionPayoffFx({ gate, onMissionPaid }: MissionPayoffFxProps) {
  const [floats, setFloats] = useState<Record<PayoffResource, FloatDeltaEvent | null>>({
    parts: null,
    cells: null,
    xp: null,
  }); // @req REQ-GJ-107
  const [say, setSay] = useState<{ id: number; text: string } | null>(null); // @req REQ-GJ-107
  const [rings, setRings] = useState<PayoffRing[]>([]); // @req REQ-GJ-107

  const seqRef = useRef(0);
  const sayTickRef = useRef(0);
  const lastSayRef = useRef<string | null>(null);
  const timersRef = useRef<Set<number>>(new Set());
  // Latest-Ref-Muster: der Kanal-Effekt haengt allein am Store (Paritaet
  // KapitelBanner); Reiz-Modus und Callback werden UEBERRefs stets aktuell
  // gelesen, damit ein Sinn-Wechsel mitten in laufenden Uhren weder alte
  // Entscheidungen wiederholt noch geparkte Momente verliert.
  // // @req REQ-GJ-107
  const gateRef = useRef(gate);
  gateRef.current = gate; // @req REQ-GJ-107
  const paidRef = useRef(onMissionPaid);
  paidRef.current = onMissionPaid; // @req REQ-GJ-107

  /** Arm eine Einmal-Uhr und merke sie zum kompromisslosen Abbau vor. */
  const arm = (delayMs: number, fn: () => void): void => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, delayMs);
    timersRef.current.add(id);
  };

  useEffect(() => {
    const store = getSharedVentureStore();

    const applyMoment = (ev: VentureStageEvent): void => {
      // 1) Ganzzahl-Floats je vorhandener Ressource (staffelnd, ruhig).
      const rows: Array<{ key: PayoffResource; raw: number }> = [
        { key: 'parts', raw: ev.parts },
        { key: 'cells', raw: ev.cells },
        { key: 'xp', raw: ev.xp },
      ]; // @req REQ-GJ-107
      let stagger = 0;
      for (const row of rows) {
        const amount = payoffAmount(row.raw); // ganzzahlig // @req REQ-GJ-107
        if (amount <= 0) continue;
        const key = row.key;
        const delay = stagger;
        stagger += FLOAT_STAGGER_MS;
        arm(delay, () => {
          seqRef.current += 1;
          const event: FloatDeltaEvent = {
            id: seqRef.current,
            text: `+${amount} ${RESOURCE_LABEL[key]}`,
          }; // ganzzahlig // @req REQ-GJ-107
          setFloats((prev) => ({ ...prev, [key]: event }));
        });
      }

      // 2) Impuls zur Werkbank bzw. zum Generator — NUR in Bewegungsmodi:
      //    vivid funkelt ueber den bestehenden Szenen-Pool, balanced pulst
      //    dezent als Ring; calm bekommt GAR NICHTS Bewegtes (gewaehlte
      //    Regel, siehe Header). // @req REQ-GJ-107
      if (ev.key === 'missionCompleted' || ev.key === 'constructionFinished') {
        const hx = ev.key === 'missionCompleted' ? 'werkbank' : 'generator';
        if (gateRef.current.particles >= 2) {
          window.dispatchEvent(
            new CustomEvent<{ hx?: string }>('workshop:sparkburst', { detail: { hx } }),
          ); // @req REQ-GJ-107 — bestehender ParticlePool-Pfad
        } else if (gateRef.current.motion) {
          const anchor = hx === 'werkbank' ? BENCH_LAMP : GENERATOR_CORE;
          seqRef.current += 1;
          const ring: PayoffRing = {
            id: seqRef.current,
            ax: anchor.cx,
            ay: anchor.cy,
            r: anchor.r,
            hue: hx === 'werkbank' ? 'rgba(245,158,11,0.42)' : 'rgba(56,189,248,0.4)',
            firm: ev.key === 'constructionFinished',
          };
          setRings((prev) => [...prev, ring]);
          arm(RING_VISIBLE_MS, () => {
            setRings((prev) => prev.filter((entry) => entry.id !== ring.id));
          });
        }
      }

      // 3) Kurze Okafor-Reaktion (bestehendes Rotationsgesetz, kein
      //    Sofort-Repeat; Paritaet zur Werkstatt-Sprechblase).
      const family = sayFamilyOf(ev); // @req REQ-GJ-107
      sayTickRef.current += 1;
      const text = rotateThought(family, lastSayRef.current, sayTickRef.current);
      lastSayRef.current = text;
      seqRef.current += 1;
      const sayEntry = { id: seqRef.current, text };
      setSay(sayEntry);
      arm(SAY_VISIBLE_MS, () => {
        setSay((prev) => (prev !== null && prev.id === sayEntry.id ? null : prev));
      });

      // 4) EIN kurzer positiver Cue — NUR missionCompleted; die calm/Mute-
      //    Entscheidung liegt beim zentralen JamAudio-Gate (Besitzer).
      if (ev.key === 'missionCompleted') paidRef.current(); // @req REQ-GJ-107
    };

    const drainOnce = (): void => {
      const events = store.drainStageEvents(); // Splice: genau ein Konsum // @req REQ-GJ-107
      // Synchrone Ausspielung JE Moments: nur kosmetische Innerhalb-Moment-
      // Staffelungen laufen ueber Uhren — der Kernmoment (Satz, Impuls,
      // erster Float, Cue) ist sofort da und kann durch einen StrictMode-
      // Remount niemals verloren gehen (Uhren sterben, Daten nicht).
      // // @req REQ-GJ-107
      for (const ev of events) applyMoment(ev);
    };

    drainOnce();
    const unsubscribe = store.subscribe(drainOnce);
    const net = window.setInterval(drainOnce, POLL_FALLBACK_MS);
    return () => {
      unsubscribe();
      window.clearInterval(net);
      for (const id of timersRef.current) window.clearTimeout(id);
      timersRef.current.clear();
    };
    // gate/onMissionPaid sind stabil pro Reiz-Modus bzw. Callback-Identitaet;
    // der Kanal selbst haengt allein am Store (Paritaet KapitelBanner).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const instant = gate.transitionMs === 0; // calm: alles statisch // @req REQ-GJ-107

  return (
    <div data-testid="payoff-layer" className="pointer-events-none absolute inset-0 z-30">
      {/* Radiale Puls-Ringe (NUR balanced — vivid funkelt in der Szene,
          calm bleibt vollends still). // @req REQ-GJ-107 */}
      {rings.map((ring) => (
        <motion.span
          key={ring.id}
          aria-hidden="true"
          initial={{ opacity: ring.firm ? 0.55 : 0.4, scale: 0.55 }}
          animate={{ opacity: 0, scale: ring.firm ? 2.1 : 1.7 }}
          transition={{ duration: RING_VISIBLE_MS / 1000, ease: 'easeOut' }}
          className="absolute rounded-full border"
          style={{
            left: `${(ring.ax - ring.r) * 100}%`,
            top: `${(ring.ay - ring.r) * 100}%`,
            width: `${ring.r * 2 * 100}%`,
            height: `${ring.r * 2 * 100}%`,
            borderColor: ring.hue,
          }}
        />
      ))}

      {/* Schwebende Ganzzahl-Belohnungen (FloatDelta-System; calm zeigt
          denselben Wert still stehend statisch). // @req REQ-GJ-107 */}
      {(['parts', 'cells', 'xp'] as const).map((key) =>
        floats[key] !== null ? (
          <FloatDelta
            key={key}
            event={floats[key]}
            gate={gate}
            testid={`payoff-float-${key}`}
            className={FLOAT_CLASS[key]} /* @req REQ-GJ-107 — Anker je Ressource */
          />
        ) : null,
      )}

      {/* Kurze warme Okafor-Reaktion (Glas-Sprechblase der Buehne, ruhige
          Autoblende; calm erscheint/verschwindet rein statisch).
          // @req REQ-GJ-107 */}
      <div
        className="absolute"
        style={{ left: '13%', top: '26%', width: '34%' }} /* Paritaet OkaforThought */
      >
        <AnimatePresence>
          {say !== null && (
            <motion.div
              role="status"
              data-testid="payoff-okaforsay"
              initial={{ opacity: instant ? 1 : 0, y: instant ? 0 : 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: instant ? 0 : 4 }}
              transition={{ duration: instant ? 0 : 0.25 }}
              className="relative rounded-xl border border-[rgba(148,163,184,0.24)] bg-[#1A2234]/90 px-3 py-2 text-xs leading-snug text-[#F1F5F9] shadow-lg backdrop-blur-md"
            >
              {say.text}
              <span
                aria-hidden="true"
                className="absolute -bottom-[5px] left-6 h-2.5 w-2.5 rotate-45 border-b border-r border-[rgba(148,163,184,0.24)] bg-[#1A2234]"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
