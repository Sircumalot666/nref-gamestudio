// Paket-C-Fundament: ALLE HUD-Panels bauen auf diesen wenigen Bausteinen.
// Style-Haertung an EINER Stelle (Glasflaeche, Radien, Fokusringe, 44px-Touch),
// SensoryContext zentral ueber Root-Klassen (.gw-calm/.gw-vivid) + senseGate.
// Kein Panel-in-Panel: Innenleben trennt sich nur per Haarlinien. // @req REQ-GJ-21..27

import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { senseGate, type SenseGate } from '../../engine/render/senseGate.ts';
import type { Sense } from '../../engine/simTypes.ts';
import { fmtNum } from '../format.ts';
import { cn } from '../cn.ts';

/** Sinn-Bruecke: logische Zweige (ruhig? salient?) kommen NUR hier her. */
export function useGate(sense: Sense): SenseGate {
  return senseGate(sense);
}

/** Eine Media-Query als State (Resize-sicher, SSR-arm). */
export function useWide(minPx: number): boolean {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= minPx);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${minPx}px)`);
    const update = () => setWide(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [minPx]);
  return wide;
}

/**
 * Injected-Once-Stylesheet: Uebergangszeiten + Feedback-Amplitude haengen
 *ausschliesslich an den Root-Klassen, die JamRoot aus dem Sinne zieht.
 */
export function PanelStyles() {
  return (
    <style>{`
      .gw-ease { transition-property: background-color, border-color, color, fill, stroke, opacity, box-shadow, transform; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); transition-duration: 250ms; }
      .gw-calm .gw-ease { transition-duration: 0ms; }
      @keyframes gwSoftPop { 0% { transform: scale(1); } 40% { transform: scale(1.07); } 100% { transform: scale(1); } }
      @keyframes gwHardPop { 0% { transform: scale(1); } 35% { transform: scale(1.16); } 70% { transform: scale(0.97); } 100% { transform: scale(1); } }
      .gw-balance-pop { animation: gwSoftPop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1); }
      .gw-vivid .gw-balance-pop { animation: gwHardPop 0.55s cubic-bezier(0.34, 1.56, 0.64, 1); }
      .gw-calm .gw-balance-pop { animation: none; }
      @keyframes gwRiseFade { 0% { opacity: 0; transform: translateY(8px); } 18% { opacity: 1; } 100% { opacity: 0; transform: translateY(-30px); } }
      .gw-rise-note { animation: gwRiseFade 1.15s ease-out forwards; }
      .gw-calm .gw-rise-note { animation: none; opacity: 1; transform: none; }
      @keyframes gwTwinkleDot { 0% { opacity: 0; transform: scale(0.4) rotate(0deg); } 45% { opacity: 1; transform: scale(1) rotate(90deg); } 100% { opacity: 0; transform: scale(0.4) rotate(180deg); } }
      .gw-dot { position: absolute; width: 6px; height: 6px; border-radius: 2px; background: #F59E0B; opacity: 0; }
      .gw-vivid .gw-dot { animation: gwTwinkleDot 0.7s ease-out forwards; }
      @keyframes gwBuildEdge {
        0% { box-shadow: 0 0 0 1px rgba(245, 158, 11, 0.8), 0 0 20px rgba(245, 158, 11, 0.28); }
        100% { box-shadow: 0 0 0 1px rgba(245, 158, 11, 0), 0 0 0 rgba(245, 158, 11, 0); }
      }
      .gw-build-edge { animation: gwBuildEdge 1s ease-out both; border-radius: 1rem; }
      .gw-build-static { box-shadow: 0 0 0 1px rgba(245, 158, 11, 0.55); border-radius: 1rem; }
      @keyframes gwBreath { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
      .gw-breath { animation: gwBreath 2.6s ease-in-out infinite; }
      .gw-calm .gw-breath { animation: none; opacity: 0.9; }
    `}</style>
  );
}

/** Die eine Glasflaeche des Studios — Panels schweben, halbtransparent. */
export const GLASS_SURFACE =
  'rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#121826]/85 shadow-lg shadow-black/25 backdrop-blur-md';

export function PanelCard({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={label} className={cn(GLASS_SURFACE, 'pointer-events-auto p-3', className)}>
      {children}
    </section>
  );
}

export function HeadRow({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="mb-2 flex min-h-6 items-center justify-between gap-2">
      <h2 className="truncate text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">{title}</h2>
      {right}
    </div>
  );
}

/** Einklappphler: ganze 44px-Zeile, Chevon dreht (instant in calm). */
export function Fold({
  title,
  badge,
  caption,
  open,
  onToggle,
  children,
  className,
  expandOverlay = false,
}: {
  title: string;
  badge?: ReactNode;
  caption?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  className?: string;
  expandOverlay?: boolean;
}) {
  return (
    <PanelCard
      label={title}
      className={cn(
        className,
        expandOverlay && 'relative',
        // Stapel-Reparatur: Glas-Siblings bilden je einen Stacking-Context
        // (backdrop-blur) — spaeter im DOM gewinnt. Ohne Boost begraebe das
        // Folgepanel das absolut ausgehaengte Flyout (Klick-Interception).
        expandOverlay && open && 'z-40',
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="-mx-1 -my-1 flex min-h-[44px] w-[calc(100%+0.5rem)] items-center justify-between gap-2 rounded-xl px-1 text-left gw-ease hover:bg-white/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#38BDF8]"
      >
        <span className="flex min-w-0 flex-1 items-center gap-2">
          <ChevronDown
            size={15}
            aria-hidden
            className={cn('shrink-0 text-[#94A3B8] gw-ease', open ? '' : '-rotate-90')}
          />
          <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            {title}
          </span>
          <span className="ml-auto flex min-w-0 items-center gap-2">
            {caption && (
              <span className="hidden text-[10px] normal-case tracking-normal text-[#94A3B8]/70 lg:inline">
                {caption}
              </span>
            )}
            {badge}
          </span>
        </span>
      </button>
      {open &&
        (expandOverlay ? (
          <div className="absolute inset-x-0 top-full z-30 mt-1.5 rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#121826]/95 p-3 shadow-xl shadow-black/40 backdrop-blur-md">
            {children}
          </div>
        ) : (
          <div className="mt-2">{children}</div>
        ))}
    </PanelCard>
  );
}

type BtnVariant = 'primary' | 'warm' | 'ghost';

const BTN_BASE =
  'inline-flex select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border font-medium gw-ease disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] active:scale-[0.97]';

const BTN_VARIANT: Record<BtnVariant, string> = {
  primary: 'border-[#38BDF8]/50 bg-[#122032]/90 text-[#F1F5F9] hover:border-[#38BDF8] hover:bg-[#1A2234]',
  warm: 'border-[#F59E0B]/50 bg-[#241B10]/90 text-[#F59E0B] hover:border-[#F59E0B] hover:bg-[#2A2013]',
  ghost: 'border-transparent bg-white/5 text-[#CBD5E1] hover:bg-white/10 hover:text-[#F1F5F9]',
};

const BTN_SIZE = {
  sm: 'min-h-[44px] px-2.5 text-xs',
  md: 'min-h-[44px] px-3.5 text-sm',
} as const;

export function Btn({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: keyof typeof BTN_SIZE }) {
  return <button type={type} className={cn(BTN_BASE, BTN_VARIANT[variant], BTN_SIZE[size], className)} {...rest} />;
}

export const FIELD_INPUT =
  'min-h-[44px] w-full rounded-xl border border-[rgba(148,163,184,0.12)] bg-[#0E1420]/80 px-3 text-sm text-[#F1F5F9] outline-none gw-ease placeholder:text-[#94A3B8]/60 focus:border-[#38BDF8]/60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#38BDF8]';

/**
 * Alltagsklartext fuer eine Fundchance — keine Prozent-Mystik im Haupttext,
 * die exakte Zahl bleibt klein daneben (Transparenz-Auflage).
 */
export function oddsPhrase(p: number): { main: string; exact: string } {
  const pct = Math.round(p * 100);
  let main: string;
  if (pct >= 90) main = 'Fast jeder Flug findet etwas';
  else if (pct >= 60) main = 'Meistens wird etwas gefunden';
  else if (pct >= 40) main = 'Oft wird etwas gefunden';
  else if (pct >= 30) main = 'Etwa jeder dritte Flug fuehrt zu einem Relikt';
  else if (pct >= 20) main = 'Etwa jeder fuenfte Flug fuehrt zu einem Relikt';
  else if (pct >= 10) main = 'Etwa jeder zehnte Flug fuehrt zu einem Relikt';
  else main = 'Seltene Funde — der Flug lohnt trotzdem';
  return { main, exact: `${pct} %` };
}

/**
 * Kleiner, sensorgestufter Erfolgsimpuls: +N steigt auf, vivid funkelt.
 * EINE Komponente fuer ALLE Abschluss-Pfade (Blitz-Knopf UND echtes
 * Abhaken, REQ-GJ-30): identische Klasse, Groesse und Amplitude — die
 * Optik-Paritaet ist strukturell, nicht stilistisch. Der optionale
 * Nachsatz traegt den Meilenstein-Zuschlag als eigenen Hinweis.
 */
export function RewardPing({
  amount,
  vivid,
  label = 'Bauteile',
  note,
}: {
  amount: number;
  vivid: boolean;
  label?: string;
  note?: string;
}) {
  return (
    <span className="relative inline-block" aria-hidden>
      <span className="gw-rise-note inline-block rounded-full bg-[#F59E0B]/15 px-2 py-0.5 text-xs font-semibold text-[#F59E0B]">
        +{fmtNum(Math.floor(amount))} {label}
        {note ? <span className="font-normal"> · {note}</span> : null}
      </span>
      {vivid && (
        <>
          <span className="gw-dot" style={{ left: -8, top: -6 }} />
          <span className="gw-dot" style={{ right: -10, top: 2, animationDelay: '90ms' }} />
          <span className="gw-dot" style={{ left: 10, bottom: -8, animationDelay: '170ms' }} />
        </>
      )}
    </span>
  );
}
