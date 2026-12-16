// C5 · Schmiede: drei Vorlagen in Alltagssprache, Aufwandspreis offen,
// Zeremonie (Hitze, Schlag, Stempel) ergibt den Gutschein, der NIE verfaellt.
// Einloesen nur mit Bestaetigungsschritt. // @req REQ-GJ-26

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Hammer, Ticket, X } from 'lucide-react';
import type { Coupon, CouponTier } from '../../engine/simTypes.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { TIERS, STANDARD_TEMPLATES, tierCost } from '../../engine/systems/forgeCoupons.ts';
import { forge } from '../../config/jamParameters.ts';
import { fmtNum } from '../format.ts';
import { Btn, FIELD_INPUT, Fold } from './shell.tsx';
import { cn } from '../cn.ts';

const TIER_WORD: Record<CouponTier, string> = {
  schlicht: 'schlicht',
  glaenzend: 'glänzend',
  golden: 'golden',
};

const TIER_ANKER: Record<CouponTier, string> = {
  schlicht: '≈ zwei Blitz-Taten',
  glaenzend: '≈ ein Fokus-Abschluss',
  golden: '≈ ein Hauptziel-Schritt',
};

type Ceremonial = 'idle' | 'hitze' | 'schlag' | 'stempel';

export function ForgePanel({
  coupons,
  parts,
  gate,
  onForge,
  onRedeem,
}: {
  coupons: Coupon[];
  parts: number;
  gate: SenseGate;
  open?: boolean;
  onToggle?: () => void;
  onForge: (tier: CouponTier, title: string) => void;
  onRedeem: (couponId: string) => void;
}) {
  const [tier, setTier] = useState<CouponTier>('schlicht');
  const [title, setTitle] = useState(STANDARD_TEMPLATES[coupons.length % STANDARD_TEMPLATES.length] ?? '');
  const [phase, setPhase] = useState<Ceremonial>('idle');
  const [armed, setArmed] = useState<string | null>(null);
  // Eigener Klappzustand: standardmaessig ZUGEKLAPPT (Layoutbudget rechte Spalte),
  // unabhaengig vom breitenbildlichen Startwert anderer Panels. // @req REQ-GJ-26
  const [selfOpen, setSelfOpen] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => {
      for (const t of timers.current) window.clearTimeout(t);
    },
    [],
  );

  useEffect(() => {
    if (armed === null) return undefined;
    const t = window.setTimeout(() => setArmed(null), 3500);
    return () => window.clearTimeout(t);
  }, [armed]);

  const schedule = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  const smithIt = () => {
    const clean = title.trim();
    if (!clean) return;
    const proceed = () => onForge(tier, clean);
    if (!gate.motion) {
      proceed();
      setPhase('stempel');
      schedule(() => setPhase('idle'), 1200);
      return;
    }
    setPhase('hitze');
    schedule(() => setPhase('schlag'), 700);
    schedule(() => {
      proceed();
      setPhase('stempel');
    }, 1350);
    schedule(() => setPhase('idle'), 2600);
  };

  const pocket = coupons.filter((c) => c.redeemedAtMs === null);
  const history = coupons.filter((c) => c.redeemedAtMs !== null).slice(-6).reverse();

  // Summenbadge: gebundene Bauteile aller noch einloesbaren Gutscheine.
  const committed = pocket.reduce((acc, c) => acc + tierCost(c.tier), 0);

  return (
    <Fold
      title="Schmiede"
      open={selfOpen}
      onToggle={() => setSelfOpen((v) => !v)}
      badge={
        <span className="ml-auto flex items-center gap-1.5 text-[11px] tabular-nums text-[#94A3B8]">
          <span>· {fmtNum(committed)} Bauteile</span>
          {selfOpen ? (
            <X size={14} aria-hidden className="shrink-0 text-[#CBD5E1]" />
          ) : (
            <>
              <Ticket size={13} aria-hidden className={cn('shrink-0', pocket.length > 0 && 'text-[#F59E0B]')} />
              {pocket.length > 0 && <span>{pocket.length}</span>}
            </>
          )}
        </span>
      }
    >
      <div className="max-h-[300px] space-y-2 overflow-y-auto pr-0.5">
        <input
          className={FIELD_INPUT}
          value={title}
          maxLength={80}
          aria-label="Was soll der Gutschein gelten?"
          placeholder="Worüber freust du dich?"
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className="flex gap-1.5" role="radiogroup" aria-label="Größe des Gutscheins">
          {TIERS.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tier === t}
              title={TIER_ANKER[t]}
              onClick={() => setTier(t)}
              className={cn(
                'min-h-[44px] flex-1 rounded-xl border px-1.5 text-[11px] font-medium gw-ease focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]',
                tier === t
                  ? 'border-[#F59E0B]/60 bg-[#241B10]/90 text-[#F59E0B]'
                  : 'border-[rgba(148,163,184,0.12)] bg-white/5 text-[#94A3B8] hover:bg-white/10',
              )}
            >
              {TIER_WORD[t]}
              <span className="block text-[10px] tabular-nums opacity-80">{forge.tierCostAnchors[t]}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Btn
            variant="warm"
            className="flex-1"
            disabled={phase !== 'idle' || parts < forge.tierCostAnchors[tier] || title.trim().length === 0}
            onClick={smithIt}
          >
            <Hammer size={15} aria-hidden className={cn(phase === 'schlag' && 'gw-balance-pop')} />
            {phase === 'hitze' ? 'Glut wird heiß…' : phase === 'schlag' ? 'Schlag!' : 'Schmieden'}
          </Btn>
        </div>
        <p className="text-[11px] leading-relaxed text-[#94A3B8]" title="Kosten entsprechen dem echten Aufwand dahinter. Gutscheine verlieren sich nie — kein Ablaufdatum, nirgends.">
          {TIER_ANKER[tier]} · gilt für immer, sobald geschmiedet.
        </p>

        <AnimatePresence>
          {(phase === 'stempel' || pocket.length > 0) && (
            <motion.ul
              key="pocket"
              initial={gate.motion ? { opacity: 0, y: 6 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={gate.motion ? { opacity: 0 } : undefined}
              transition={{ duration: gate.motion ? 0.25 : 0 }}
              className="max-h-36 space-y-1 overflow-y-auto border-t border-[rgba(148,163,184,0.12)] pt-2"
              aria-label="Gutschein-Tasche"
            >
              {pocket.slice(0, 4).map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-xs text-[#F1F5F9]">
                    {c.grantedFree && <span className="mr-1 text-[10px] text-[#F59E0B]">Geschenk</span>}
                    {c.title}
                  </span>
                  {armed === c.id ? (
                    <Btn size="sm" variant="warm" onClick={() => { onRedeem(c.id); setArmed(null); }}>
                      Sicher?
                    </Btn>
                  ) : (
                    <Btn size="sm" variant="ghost" onClick={() => setArmed(c.id)} aria-label={`Gutschein "${c.title}" einlösen`}>
                      Einlösen
                    </Btn>
                  )}
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>

        {history.length > 0 && (
          <details className="group/hist">
            <summary className="cursor-pointer list-none text-[11px] text-[#94A3B8] hover:text-[#CBD5E1]">
              {history.length} eingelöst — nachlesen
            </summary>
            <ul className="mt-1 space-y-0.5">
              {history.map((c) => (
                <li key={c.id} className="truncate text-[11px] text-[#94A3B8] line-through decoration-[#94A3B8]/50">
                  {c.title}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </Fold>
  );
}
