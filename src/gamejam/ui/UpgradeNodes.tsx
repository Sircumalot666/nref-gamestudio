// Diaetetische Upgrade-Knoten an Weltankern (breit) bzw. Randleiste (schmal).
// Preise/Formeln/Wirkungen offen im Tooltipp. // @req NJ-OPENTRANS

import { Aperture, Egg, Flame, Link2, type LucideIcon } from 'lucide-react';
import {
  ANCHOR_CORE,
  ANCHOR_HATCH,
  ANCHOR_LANTERN,
  ANCHOR_MIRROR,
} from '../config/jamParameters.ts';
import { STAGE_NAMES, type JamSnapshot, type UpgradeKind } from '../engine/simTypes.ts';
import { cn } from './cn.ts';
import { fmtNum } from './format.ts';

interface NodeMeta {
  kind: UpgradeKind;
  name: string;
  icon: LucideIcon;
  x: number;
  y: number;
  formula: string;
  effect: (snap: JamSnapshot) => string;
}

const NODES: NodeMeta[] = [
  {
    kind: 'eggs',
    name: 'Brutstätte',
    icon: Egg,
    x: ANCHOR_HATCH.x,
    y: ANCHOR_HATCH.y + 14,
    formula: 'Kosten: ceil(25 · 1.6^Stufe) Photonen',
    effect: (s) => `Nächste Drohne schlüpft sofort (${s.drones}/6 aktiv). Ehrliches Limit: 6.`,
  },
  {
    kind: 'tether',
    name: 'Leitseil',
    icon: Link2,
    x: ANCHOR_LANTERN.x,
    y: ANCHOR_LANTERN.y + 40,
    formula: 'Kosten: ceil(40 · 1.8^Stufe) Photonen',
    effect: (s) => `Flugtempo ×0.85 je Stufe (Boden ×0.35, aktuell ${s.speedFactor.toFixed(2)}) · Kapazität ${s.capacityNext} Ladungen.`,
  },
  {
    kind: 'mirror',
    name: 'Resonanzspiegel',
    icon: Aperture,
    x: ANCHOR_MIRROR.x,
    y: ANCHOR_MIRROR.y + 30,
    formula: 'Kosten: ceil(60 · 1.9^Stufe) Photonen',
    effect: (s) => `Ladungswert ×1.25 je Stufe (aktuell ×${s.mirrorMult.toFixed(2)}).`,
  },
];

export function UpgradeNodes({
  snap,
  onBuy,
  onIgnite,
  onHover,
}: {
  snap: JamSnapshot;
  onBuy: (kind: UpgradeKind) => void;
  onIgnite: () => void;
  onHover: (kind: UpgradeKind | null) => void;
}) {
  const narrow = snap.view.w < 1280;
  // Progressive Disclosure mit Koerper: Silhouetten ab Beat 3, kaufbar ab Beat 6.
  const shopVisible = snap.beat >= 3;
  const shopLocked = snap.beat < 6;
  const showIgnition = snap.beat >= 5 || snap.sparks > 0;

  return (
    <>
      {shopVisible &&
        NODES.map((meta) => {
          const view = snap.upgrades.find((u) => u.kind === meta.kind);
          if (!view) return null;
          const style = narrow
            ? undefined
            : { left: snap.view.ox + meta.x * snap.view.scale, top: snap.view.oy + meta.y * snap.view.scale };
          return (
            <div
              key={meta.kind}
              className={
                narrow
                  ? 'pointer-events-auto'
                  : 'pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2'
              }
              style={style}
              onMouseEnter={() => onHover(meta.kind)}
              onMouseLeave={() => onHover(null)}
            >
              <NodeButton meta={meta} view={view} snap={snap} onBuy={onBuy} locked={shopLocked} />
            </div>
          );
        })}
      {showIgnition && <IgnitionNode snap={snap} onIgnite={onIgnite} narrow={narrow} />}
    </>
  );
}

function NodeButton({
  meta,
  view,
  snap,
  onBuy,
  locked,
}: {
  meta: NodeMeta;
  view: JamSnapshot['upgrades'][number];
  snap: JamSnapshot;
  onBuy: (kind: UpgradeKind) => void;
  locked: boolean;
}) {
  const Icon = meta.icon;
  const disabled = locked || view.exhausted || !view.affordable;
  return (
    <div className="group relative">
      <button
        type="button"
        disabled={disabled}
        aria-label={`${meta.name} verbessern`}
        onClick={() => onBuy(meta.kind)}
        className={cn(
          'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs backdrop-blur-sm transition-colors duration-200',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]',
          locked
            ? 'cursor-help border-white/[0.06] bg-[#0E1420]/60 text-[#94A3B8]/60'
            : view.exhausted
              ? 'cursor-default border-white/10 bg-[#121826]/70 text-[#94A3B8]'
              : view.affordable
                ? 'gw-afford border-[#38BDF8]/50 bg-[#122032]/85 text-[#F1F5F9] hover:border-[#38BDF8] hover:bg-[#1A2234]'
                : 'border-white/10 bg-[#121826]/70 text-[#94A3B8]',
        )}
      >
        <Icon
          size={14}
          className={locked ? 'text-[#94A3B8]/50' : view.affordable ? 'text-[#38BDF8]' : 'text-[#94A3B8]'}
          aria-hidden
        />
        <span className="whitespace-nowrap font-medium">{meta.name}</span>
        <span
          className={cn(
            'tabular-nums',
            !locked && view.affordable ? 'text-[#38BDF8]' : 'text-[#94A3B8]',
          )}
        >
          {view.exhausted ? 'voll' : `${fmtNum(view.cost)}`}
        </span>
      </button>
      <div
        role="tooltip"
        className="pointer-events-none invisible absolute bottom-full left-1/2 z-20 mb-2 w-60 -translate-x-1/2 rounded-lg border border-white/10 bg-[#1A2234] p-2.5 text-[11px] leading-relaxed text-[#94A3B8] opacity-0 shadow-xl transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
      >
        <div className="font-semibold text-[#F1F5F9]">
          {meta.name} · Stufe {view.level}
        </div>
        {locked && <div className="mt-1 italic text-[#A78BFA]">Folgt nach deiner ersten Wache.</div>}
        <div className="mt-1">{meta.formula}</div>
        <div className="mt-1 text-[#CBD5E1]">
          {view.exhausted ? (view.reason ?? 'erschoepft') : meta.effect(snap)}
        </div>
      </div>
    </div>
  );
}

function IgnitionNode({
  snap,
  onIgnite,
  narrow,
}: {
  snap: JamSnapshot;
  onIgnite: () => void;
  narrow: boolean;
}) {
  const ig = snap.ignition;
  const exhausted = ig.cost === null;
  const nextName = exhausted ? 'Fernecho' : (STAGE_NAMES[snap.stage + 1] ?? 'Fernecho');
  const style = narrow
    ? undefined
    : {
        left: snap.view.ox + ANCHOR_CORE.x * snap.view.scale,
        top: snap.view.oy + (ANCHOR_CORE.y - 118) * snap.view.scale,
      };
  return (
    <div
      className={narrow ? 'pointer-events-auto' : 'pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2'}
      style={style}
    >
      <div className="group relative">
        <button
          type="button"
          disabled={!ig.affordable || exhausted}
          aria-label="Ignitionsstufe entzuenden"
          onClick={onIgnite}
          className={cn(
            'flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs backdrop-blur-sm transition-colors duration-200',
            'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F59E0B]',
            exhausted
              ? 'cursor-default border-white/10 bg-[#121826]/70 text-[#94A3B8]'
              : ig.affordable
                ? 'gw-afford-amber border-[#F59E0B]/50 bg-[#241B10]/85 text-[#F1F5F9] hover:border-[#F59E0B] hover:bg-[#2A2013]'
                : 'border-white/10 bg-[#121826]/70 text-[#94A3B8]',
          )}
        >
          <Flame size={14} className={ig.affordable ? 'text-[#F59E0B]' : 'text-[#94A3B8]'} aria-hidden />
          <span className="whitespace-nowrap font-medium">{exhausted ? 'Fundament vollendet' : `Zünde ${nextName}`}</span>
          {!exhausted && (
            <span className={cn('tabular-nums', ig.affordable ? 'text-[#F59E0B]' : 'text-[#94A3B8]')}>
              {ig.cost} · {ig.have}/{ig.cost}
            </span>
          )}
        </button>
        <div
          role="tooltip"
          className="pointer-events-none invisible absolute bottom-full left-1/2 z-20 mb-2 w-64 -translate-x-1/2 rounded-lg border border-white/10 bg-[#1A2234] p-2.5 text-[11px] leading-relaxed text-[#94A3B8] opacity-0 shadow-xl transition-opacity duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
        >
          <div className="font-semibold text-[#F1F5F9]">Ignitionsstufen — nur Funken, nur echte Aufgaben</div>
          <div className="mt-1">Kosten: 5 / 15 / 40 Funken. Jede Stufe: Sternrate ×1.5 plus permanente Weltverwandlung (Aurora, Zweistring, Fernrohr).</div>
          <div className="mt-1 text-[#CBD5E1]">
            {exhausted ? 'Das α-Fundament ist vollendet — die Höhe wartet auf die nächste Iteration.' : `Aktuell ${ig.have}/${ig.cost ?? 0} Funken.`}
          </div>
        </div>
      </div>
    </div>
  );
}
