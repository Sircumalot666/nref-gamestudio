// C1 · Blitz-Auftraege: EINE Karte, grosser Countdown-Ring, Kurve offen,
// primaerer Knopf „Jetzt machen“, Bestaetigung sofort (< 1 s Gefuehl).
// // @req REQ-GJ-21

import { useEffect, useRef, useState } from 'react';
import { Zap } from 'lucide-react';
import type { BlitzOrder } from '../../engine/simTypes.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { Btn, HeadRow, PanelCard, RewardPing } from './shell.tsx';
import { cn } from '../cn.ts';

const CURVE_SUFFIX = 'bleibt 1';

function mmss(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Ring in SVG — smooth nur, wo Bewegung erlaubt ist (Gate entscheidet). */
function CountRing({ frac, gate, label }: { frac: number; gate: SenseGate; label: string }) {
  const [, force] = useState(0);
  const fracRef = useRef(frac);
  fracRef.current = frac;
  useEffect(() => {
    if (!gate.motion) return undefined;
    let raf = 0;
    const tick = () => {
      force((n) => (n + 1) % 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [gate.motion]);

  const R = 26;
  const C = 2 * Math.PI * R;
  const shown = Math.min(1, Math.max(0, fracRef.current));
  return (
    <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0" role="img" aria-label={label}>
      <circle cx="32" cy="32" r={R} fill="none" stroke="rgba(148,163,184,0.18)" strokeWidth="5" />
      <circle
        cx="32"
        cy="32"
        r={R}
        fill="none"
        stroke="#38BDF8"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray={C}
        strokeDashoffset={C * (1 - shown)}
        transform="rotate(-90 32 32)"
      />
      <text x="32" y="36" textAnchor="middle" fontSize="13" fontWeight="600" fill="#F1F5F9">
        {/* Restsekunden grob: Ringanteil mal Fenster — Anzeige reicht fuer 2-min-Fenster */}
        {Math.ceil(shown * 120)}
        <tspan fontSize="8" fill="#94A3B8">
          {' s'}
        </tspan>
      </text>
    </svg>
  );
}

export function OrdersPanel({
  order,
  gate,
  onAct,
}: {
  order: BlitzOrder | null;
  gate: SenseGate;
  onAct: () => { ok: boolean; amount?: number };
}) {
  const [flash, setFlash] = useState<{ amount: number; key: number } | null>(null);
  const [miss, setMiss] = useState<number | null>(null);

  // Restlaufzeit lokal ableiten (Wallclock, Engine-Timestamps sind echt).
  const [nowTs, setNowTs] = useState(Date.now());
  useEffect(() => {
    if (!gate.motion) return undefined;
    const iv = window.setInterval(() => setNowTs(Date.now()), 250);
    return () => window.clearInterval(iv);
  }, [gate.motion, order?.id]);

  useEffect(() => {
    if (flash === null && miss === null) return undefined;
    const t = window.setTimeout(() => {
      setFlash(null);
      setMiss(null);
    }, 1600);
    return () => window.clearTimeout(t);
  }, [flash, miss]);

  if (!order) return null;

  const totalMs = Math.max(1, order.expiresAtMs - order.opensAtMs);
  const remainMs = Math.max(0, order.expiresAtMs - nowTs);
  const frac = remainMs / totalMs;
  const closed = remainMs <= 0;

  const act = () => {
    const res = onAct();
    if (res.ok && (res.amount ?? 0) > 0) setFlash({ amount: res.amount ?? 0, key: Date.now() });
    else setMiss(Date.now());
  };

  return (
    <PanelCard label="Blitz-Auftrag">
      <HeadRow
        title="Blitz-Auftrag"
        right={<Zap size={14} aria-hidden className={cn('text-[#38BDF8]', gate.motion && 'gw-breath')} />}
      />
      <div className="flex items-center gap-3">
        <CountRing frac={frac} gate={gate} label={`Noch ${mmss(remainMs / 1000)} Sekunden`} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold leading-snug text-[#F1F5F9]" title={order.label}>
            {order.label}
          </div>
          <div className="mt-0.5 text-xs text-[#94A3B8]" title="Wiederholst du die Tat, sinkt der Ertrag sanft — unten bleibt er, nie auf null.">
            Ertrag: {order.yields.join(' → ')} → {CURVE_SUFFIX}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Btn variant="primary" onClick={act} disabled={closed} className="flex-1">
          Jetzt machen
        </Btn>
        {flash && <RewardPing key={flash.key} amount={flash.amount} vivid={gate.particles === 2} />}
      </div>
      {miss !== null && (
        <p className="mt-2 text-xs text-[#A78BFA]">Fenster vorbei — das naechste wartet schon.</p>
      )}
      {flash && <p className="mt-2 text-xs text-[#94A3B8]">Das zaehlt. Wirklich.</p>}
    </PanelCard>
  );
}
