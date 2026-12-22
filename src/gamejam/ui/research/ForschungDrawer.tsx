// ForschungDrawer — der Drawer „Forschung & Regal“ (Phase 3, W4+W5): links
// die sechs Forschungs-Knoten als ruhige Kartenpfade (Status gesperrt/be-
// reit/erforscht, Sperrgrund sanft benannt als fehlende Vorgaenger, Kosten
// in Bauteilen via costWithLightDay und rabattfreiem Sternenstaub, Kaufen-
// Knopf nur wenn wirklich kaufbar), rechts darunter das Relikt-Regal mit
// sechs Sammelrelikten — gefunden farbig mit Bonus-Text, unentdeckt als
// stille SVG-Silhouette mit Fundort-Hinweis und publizierter Chance. Erfolg
// gibt dezentes Floating-Feedback; Ablehnungen kosten 0 und mahnen nicht.
// // @req REQ-GJ-74, REQ-GJ-75

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BadgeCheck,
  Cog,
  FlaskConical,
  Lock,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import { DrawerShell } from '../shell/DrawerShell.tsx';
import { FloatDelta, type FloatDeltaEvent } from '../planner/FloatDelta.tsx';
import { BuildingBadge } from '../construction/BuildingBadge.tsx'; // @req REQ-GJ-107
import { RegalMotif } from './RegalMotifs.tsx';
import { plateOriginLine, shelfPlates } from './regalModel.ts';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import {
  isResearchAvailable,
  isResearchCompleted,
  researchDependenciesOf,
  type ResearchPurchaseOutcome,
} from '../../engine/venture/research.ts';
import { costWithLightDay } from '../../engine/venture/chapters.ts';
import { researchNodes } from '../../config/jamParameters.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';
import { useVentureSnapshot } from '../../state/useVentureSnapshot.ts';

export interface ForschungDrawerProps {
  open: boolean;
  onClose: () => void;
  gate: SenseGate;
  /** Abschlussmoment: warmer Cue + vivid-Glutimpuls (verdrahtet in JamRoot). */
  onResearchSuccess?: (outcome: ResearchPurchaseOutcome) => void;
  /** Blockierter Versuch: dezenter Hinweis-Ton, kein Alarm (verdrahtet in JamRoot). */
  onResearchRejected?: () => void;
}

type NoticeKind = 'info' | 'quiet' | 'success';

interface Notice {
  kind: NoticeKind;
  text: string;
}

interface NodeViewModel {
  id: number; // Knoten-Id 1..6 // @req REQ-GJ-74
  name: string;
  effect: string;
  completed: boolean;
  available: boolean;
  blocked: boolean;
  blockerNames: string | null; // sanfter Sperrgrund: fehlende Vorgaenger // @req REQ-GJ-74
  partsCost: number; // via costWithLightDay (Leichter Tag, floor, min 1) // @req REQ-GJ-74
  stardustCost: number; // rabattfrei, exakt reserviert // @req REQ-GJ-74
  purchasable: boolean;
  /** Dieser Knoten reift gerade im Ueber-Nacht-Slot (ruhiges Badge, gesperrter Knopf). // @req REQ-GJ-107 */
  building: boolean;
}

const CARD_CLASS =
  'rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/80 backdrop-blur-sm';
const HEAD_CLASS = 'text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]';

function statusGlyph(completed: boolean, available: boolean): { Icon: LucideIcon; tone: string; label: string } {
  if (completed) return { Icon: BadgeCheck, tone: 'text-[#38BDF8]', label: 'Erforscht' };
  if (available) return { Icon: FlaskConical, tone: 'text-[#F59E0B]', label: 'Bereit' };
  return { Icon: Lock, tone: 'text-[#94A3B8]', label: 'Gesperrt' };
}

/** Reine ViewModel-Ableitung je Knoten (keine Bonusrechnung im UI). // @req REQ-GJ-74 */
function nodeViewModels(state: VentureState): NodeViewModel[] {
  return researchNodes.map((cfg) => {
    const completed = isResearchCompleted(state, cfg.id); // @req REQ-GJ-74
    const available = isResearchAvailable(state, cfg.id); // @req REQ-GJ-74
    const blockers = researchDependenciesOf(cfg.id).filter(
      (depId) => !isResearchCompleted(state, depId), // @req REQ-GJ-74
    );
    const blockerNames =
      blockers.length === 0
        ? null
        : blockers
            .map((depId) => researchNodes.find((node) => node.id === depId)?.name ?? `Knoten ${depId}`)
            .join(' + ');
    const partsCost = costWithLightDay(cfg.parts, state.lighterDay); // @req REQ-GJ-74
    const affordable =
      state.resources.parts >= partsCost && state.resources.stardust >= cfg.stardust;
    // Bau-Naht (UIB-3): refId der Forschung ist String(nodeId) — exakt die
    // Domäne, die purchaseResearch bucht. // @req REQ-GJ-107, REQ-GJ-105
    const building =
      state.pendingConstruction !== null &&
      state.pendingConstruction !== undefined &&
      state.pendingConstruction.kind === 'research' &&
      state.pendingConstruction.refId === String(cfg.id);
    return {
      id: cfg.id,
      name: cfg.name,
      effect: cfg.effect,
      completed,
      available,
      blocked: !completed && !available,
      blockerNames,
      partsCost,
      stardustCost: cfg.stardust,
      purchasable: available && affordable,
      building,
    };
  });
}

function refusalText(reason: ResearchPurchaseOutcome['reason']): string | null {
  switch (reason) {
    case 'dependencyMissing':
      return 'Der Weg dahin ist noch nicht frei — erst die Vorgaenger.';
    case 'missingParts':
      return 'Die Bauteile reichen dafuer noch nicht.';
    case 'missingStardust':
      return 'Es fehlt noch Sternenstaub.';
    default:
      return null;
  }
}

export function ForschungDrawer({
  open,
  onClose,
  gate,
  onResearchSuccess,
  onResearchRejected,
}: ForschungDrawerProps) {
  const { state, actions } = useVentureSnapshot();
  const instant = gate.transitionMs === 0;

  const [notice, setNotice] = useState<Notice | null>(null);
  const [floatEvent, setFloatEvent] = useState<FloatDeltaEvent | null>(null);
  const floatSeq = useRef(0);

  // Geschlossener Drawer raeumt transiente Rueckmeldungen still ab.
  useEffect(() => {
    if (!open) {
      setNotice(null);
      setFloatEvent(null);
    }
  }, [open]);

  const models = useMemo(() => nodeViewModels(state), [state]);
  const plates = useMemo(() => shelfPlates(), []);
  const ownedRelics = useMemo(() => new Set(state.relics), [state.relics]);
  const lighterDay = state.lighterDay;
  const hoverable = instant ? 'transition-none' : 'transition-colors duration-200';

  const buy = (model: NodeViewModel) => {
    const outcome = actions.buyResearch(model.id); // @req REQ-GJ-74
    if (outcome.purchased && outcome.nodeId !== null) {
      const cfg = researchNodes.find((node) => node.id === outcome.nodeId);
      setNotice({
        kind: 'success',
        text: `Freigeschaltet: ${cfg?.name ?? `Knoten ${outcome.nodeId}`} — ${outcome.paidParts} Bauteile, ${outcome.paidStardust} Sternenstaub.`,
      });
      floatSeq.current += 1;
      setFloatEvent({ id: floatSeq.current, text: cfg?.effect ?? 'Wirksam' });
      onResearchSuccess?.(outcome);
      return;
    }
    const text = refusalText(outcome.reason);
    if (text !== null) setNotice({ kind: 'quiet', text });
    onResearchRejected?.();
  };

  return (
    <DrawerShell open={open} onClose={onClose} title="Forschung & Regal" instant={instant}>
      {/* Ruhiger Orientierungs-Satz unter dem Titel. // @req REQ-GJ-121 */}
      <p className="text-sm leading-snug text-[#94A3B8]">
        Forschung schaltet dauerhafte Boni frei; das Regal birgt Relikte aus Kisten.
      </p>
      <div className="flex flex-col gap-4">
        {/* Forschungspfade: sechs Knoten, Dep-Graph 1 frei; 2<-1; 3<-1; 4<-(2+3); 5<-4; 6<-5 */}
        <section aria-label="Forschungspfade" data-testid="research-nodes" className="flex flex-col gap-2">
          {/* P9: Legenda der beiden Kostenmarken — Klartext statt raten. */}
          <div
            data-testid="research-cost-legend"
            className="flex items-center justify-end gap-3 px-1 text-[10px] text-[#94A3B8]"
          >
            <span className="flex items-center gap-1">
              <Cog size={10} className="text-[#A78BFA]" aria-hidden="true" />
              Bauteile
            </span>
            <span className="flex items-center gap-1">
              <Sparkles size={10} className="text-[#A78BFA]" aria-hidden="true" />
              Sternenstaub
            </span>
          </div>
          {models.map((model) => {
            const glyph = statusGlyph(model.completed, model.available);
            return (
              <article
                key={model.id}
                data-testid={`research-node-${model.id}`}
                aria-label={`Knoten ${model.id}: ${model.name}`}
                className={cn(
                  CARD_CLASS,
                  'flex items-stretch gap-3 p-3',
                  model.completed && 'border-[rgba(56,189,248,0.28)]',
                )}
              >
                <div className="flex w-9 shrink-0 flex-col items-center gap-1 pt-0.5">
                  <glyph.Icon size={18} className={glyph.tone} aria-hidden="true" />
                  <span className="text-[9px] leading-none text-[#94A3B8]">{glyph.label}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#F1F5F9]">
                    {model.id}. {model.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">{model.effect}</p>
                  {model.blockerNames !== null && (
                    <p
                      data-testid={`research-blocked-${model.id}`}
                      className="mt-1 text-[10px] text-[#A78BFA]"
                    >
                      Braucht: {model.blockerNames}
                    </p>
                  )}
                  {/* Bau-Badge (UIB-3): ruhige Marke unter dem Effekt-Text,
                      statisch in allen Reiz-Stufen. // @req REQ-GJ-107, REQ-GJ-105 */}
                  {model.building && <BuildingBadge refId={String(model.id)} />}
                </div>
                <div className="flex w-[92px] shrink-0 flex-col items-end justify-between gap-2">
                  <div className="flex flex-col items-end gap-0.5">
                    <span
                      data-testid={`research-cost-parts-${model.id}`}
                      className="flex items-center gap-1 text-[11px] tabular-nums text-[#94A3B8]"
                      title="Bauteile — bei Leichtem Tag halbiert"
                    >
                      <Cog size={11} className="text-[#A78BFA]" aria-hidden="true" />
                      {model.partsCost}
                    </span>
                    <span
                      data-testid={`research-cost-stardust-${model.id}`}
                      className="flex items-center gap-1 text-[11px] tabular-nums text-[#94A3B8]"
                      title="Sternenstaub — bleibt ungekraeftigt voll"
                    >
                      <Sparkles size={11} className="text-[#A78BFA]" aria-hidden="true" />
                      {model.stardustCost}
                    </span>
                    {lighterDay && !model.completed && (
                      <span
                        data-testid={`research-lightday-${model.id}`}
                        className="rounded-full border border-[rgba(167,139,250,0.35)] px-1.5 py-px text-[9px] leading-none text-[#A78BFA]"
                      >
                        Leichter Tag
                      </span>
                    )}
                  </div>
                  {model.completed ? (
                    <span className="pb-1 text-[10px] text-[#38BDF8]">Wirksam</span>
                  ) : (
                    <motion.button
                      type="button"
                      data-testid={`research-buy-${model.id}`}
                      onClick={() => buy(model)}
                      disabled={!model.purchasable || model.building} // @req REQ-GJ-107
                      title={model.building ? 'Im Bau' : undefined} // @req REQ-GJ-107
                      whileTap={instant || !model.purchasable || model.building ? undefined : { scale: 0.97 }}
                      transition={{ duration: 0.15 }}
                      className={cn(
                        'flex h-8 w-full items-center justify-center rounded-md border text-[11px] font-medium',
                        model.purchasable
                          ? 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]'
                          : 'cursor-default border-[rgba(148,163,184,0.12)] bg-transparent text-[#94A3B8] opacity-60',
                        hoverable,
                      )}
                    >
                      Erforschen
                    </motion.button>
                  )}
                </div>
              </article>
            );
          })}
        </section>

        {/* Status-Zone (Screenreader + ruhige Rueckmeldung) */}
        <div className="relative">
          <div
            data-testid="research-status"
            aria-live="polite"
            className={cn(
              'min-h-[2.5rem] rounded-md px-3 py-2 text-xs leading-relaxed',
              notice === null && 'bg-transparent text-transparent',
              notice?.kind === 'quiet' && 'bg-[rgba(167,139,250,0.08)] text-[#A78BFA]',
              notice?.kind === 'info' && 'bg-[rgba(148,163,184,0.08)] text-[#94A3B8]',
              notice?.kind === 'success' && 'bg-[rgba(245,158,11,0.08)] text-[#F1F5F9]',
            )}
          >
            {notice === null ? ' ' : notice.kind === 'success' && !gate.salience ? (
              <span className="text-[#94A3B8]">{notice.text}</span>
            ) : (
              notice.text
            )}
          </div>
          {floatEvent !== null && (
            <FloatDelta event={floatEvent} gate={gate} testid="research-float" className="-top-2 right-3" />
          )}
        </div>

        {/* Relikt-Regal: sechs permanente Sammelrelikte, Silhouetten ohne Zaehler */}
        <section aria-label="Relikt-Regal" data-testid="reliquien-regal" className={CARD_CLASS}>
          <h3 className={cn(HEAD_CLASS, 'px-3 pt-3')}>Relikt-Regal</h3>
          <div className="grid grid-cols-2 gap-2 p-3">
            {plates.map((plate) => {
              const discovered = ownedRelics.has(plate.relicId); // @req REQ-GJ-75
              return (
                <article
                  key={plate.relicId}
                  data-testid={`regal-tile-${plate.relicId}`}
                  className={cn(
                    'flex flex-col gap-1.5 rounded-lg border p-2.5',
                    discovered
                      ? 'border-[rgba(245,158,11,0.35)] bg-[#121826]/80'
                      : 'border-dashed border-[rgba(148,163,184,0.18)] bg-transparent',
                    hoverable,
                  )}
                >
                  <RegalMotif relicId={plate.relicId} discovered={discovered} />
                  <p
                    className={cn(
                      'truncate text-xs font-medium',
                      discovered ? 'text-[#F1F5F9]' : 'text-[#94A3B8]',
                    )}
                  >
                    {plate.name}
                  </p>
                  <p
                    data-testid={`regal-origin-${plate.relicId}`}
                    className="truncate text-[10px] text-[#94A3B8]"
                  >
                    {plateOriginLine(plate)}
                  </p>
                  <p
                    className={cn(
                      'truncate text-[10px]',
                      discovered ? 'text-[#F59E0B]' : 'text-[rgba(148,163,184,0.75)]',
                    )}
                  >
                    {plate.effect}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </DrawerShell>
  );
}
