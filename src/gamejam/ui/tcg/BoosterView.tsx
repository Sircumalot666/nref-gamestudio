// BoosterView — Booster-Ritual der Aether-Chronik (Stufe 1): drei Pack-
// Stufen mit transparenten Quoten/Pity-Anzeigen, Leicht-Tag-Einstiegs-
// angebot, 3-Sekunden-Choreografie (Aufreissen, Seltenheitsglow, 3D-Flip,
// Siegelring-Moment) und IMMER sofort klickbarem `Alle aufdecken`.
// Reiz-Disziplin: calm statisch/still, balanced dezent, vivid voll.
// // @req REQ-TCG-07

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Info, Sparkles } from 'lucide-react';
import { tcg } from '../../config/jamParameters.ts';
import { cardById } from '../../engine/tcg/collection.ts';
import type { TcgPackKind, TcgPackOpening, TcgState } from '../../engine/tcg/tcgTypes.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { cn } from '../cn.ts';
import { CardBack, CardFrame } from './CardFrame.tsx';

export interface BoosterViewProps {
  tcgState: TcgState;
  gate: SenseGate;
  onBuyPack: (kind: TcgPackKind, faction: 'bastion' | 'kaskade' | 'schwarm' | null, opts?: { intro?: boolean }) => { accepted: boolean; refusal: string | null; opening: TcgPackOpening | null };
  onSound: (cue: 'tear' | 'flip' | 'shine' | 'wild' | 'coin') => void;
  onClosing: () => void;
}

type RitualPhase = 'idle' | 'tearing' | 'revealing' | 'done';

/** Klartext-Quotenzeile (NREF: volle Offenlegung). */
const ODDS_LINES: readonly string[] = [
  'Standard: 4 Karten, Slot 3 garantiert Rare oder besser.',
  'Fraktion: 4 Karten nur aus der gewaehlten Fraktion.',
  'Prismatic: garantiert Epic/Legendary und mindestens 1 Holo-Foil.',
  'Pity: Pack 1 Epic, Legendary binnen 6 Packs, Epic alle 4, Legendary alle 12.',
  'Duplikatschutz bis zum Playset; Ueberkopien schmelzen sofort zu Staub.',
];

interface PackTile {
  kind: TcgPackKind;
  faction: 'bastion' | 'kaskade' | 'schwarm' | null;
  name: string;
  price: number;
  accent: string;
  note: string;
}

export function BoosterView(props: BoosterViewProps) {
  const { tcgState, gate, onBuyPack, onClosing } = props;
  const instant = gate.transitionMs === 0;
  const [phase, setPhase] = useState<RitualPhase>('idle');
  const [opening, setOpening] = useState<TcgPackOpening | null>(null);
  const [flipMask, setFlipMask] = useState<boolean[]>([false, false, false, false]);
  const [notice, setNotice] = useState<string | null>(null); // @req REQ-TCG-01 — Politik F4
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const tiles: PackTile[] = useMemo(
    () => [
      { kind: 'standard', faction: null, name: 'Standard-Booster', price: tcg.packs.standardCost, accent: '#38BDF8', note: 'Gesamtset · Slot 3 Rare+' },
      { kind: 'fraction', faction: 'bastion', name: 'Bastion-Booster', price: tcg.packs.fractionCost, accent: '#A78BFA', note: 'Nur Bastion' },
      { kind: 'fraction', faction: 'kaskade', name: 'Kaskade-Booster', price: tcg.packs.fractionCost, accent: '#A78BFA', note: 'Nur Kaskade' },
      { kind: 'fraction', faction: 'schwarm', name: 'Schwarm-Booster', price: tcg.packs.fractionCost, accent: '#F59E0B', note: 'Nur Schwarm' },
      { kind: 'prismatic', faction: null, name: 'Prismatic-Booster', price: tcg.packs.prismaticCost, accent: '#F59E0B', note: 'Epic/L + Foil garantiert' },
    ],
    [],
  );

  const introAvailable = tcgState.introPackDays.length === 0; // dayKey-Gate entscheidet im Store // @req REQ-TCG-01

  const beginRitual = useCallback(
    (payload: TcgPackOpening) => {
      setOpening(payload);
      setFlipMask([false, false, false, false]);
      setPhase('tearing');
      props.onSound('tear'); // @req REQ-TCG-07 — Aufreissen (calm still via Gate)
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
      if (!instant) {
        timers.current.push(window.setTimeout(() => setPhase('revealing'), 1000));
        for (let i = 0; i < payload.pulls.length; i += 1) {
          timers.current.push(window.setTimeout(() => {
            setFlipMask((mask) => mask.map((v, idx) => (idx <= i ? true : v)));
            const pull = payload.pulls[i]; // @req REQ-TCG-07
            const card = cardById(pull.cardId); // @req REQ-TCG-07
            if (pull.foil || card?.rarity === 'epic' || card?.rarity === 'legendary') props.onSound('shine'); // @req REQ-TCG-07
            else props.onSound('flip'); // @req REQ-TCG-07
          }, 1000 + i * 550));
        }
        timers.current.push(window.setTimeout(() => setPhase('done'), 1000 + payload.pulls.length * 550));
      } else {
        setFlipMask([true, true, true, true]);
        setPhase('done');
      }
      if (payload.wildcardWon !== null) props.onSound('wild'); // @req REQ-TCG-03 — Siegelring-Moment
      if (payload.dustGained > 0) props.onSound('coin'); // @req REQ-TCG-03 — Schmelz-Ertrag
    },
    [instant, props],
  );

  const revealAll = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setFlipMask([true, true, true, true]);
    setPhase('done');
  }, []);

  const close = useCallback(() => {
    setOpening(null);
    setPhase('idle');
    onClosing();
  }, [onClosing]);

  useEffect(() => {
    if (phase !== 'done') return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, close]);

  const dustShown = opening?.dustGained ?? 0;
  const wildcardShown = opening?.wildcardWon ?? null;

  return (
    <section data-testid="tcg-booster" className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-4 py-4">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold text-[#F1F5F9]">Booster</h2>
        <p className="text-[11px] text-[#94A3B8]">
          Pakete oeffnen: {Math.floor(tcgState.packsOpened)} geöffnet · Siegelring {Math.floor(tcgState.packsIntoWildCycle)}/{Math.floor(tcg.wildcard.everyNPacks)}
        </p>
      </header>

      {/* Politik F4: stille Kauf-Verweigerung ersetzt durch ruhiges Klartext-
          Feedback inklusive fehlender Marken — ein Spieler hielt den Button
          fuer kaputt. // @req REQ-TCG-01 */}
      {notice !== null && (
        <p data-testid="tcg-booster-notice" className="text-[11px] text-[#F59E0B]">{notice}</p>
      )}

      {/* Transparenz-Panel (NREF: Klartext-Quoten + Live-Pity). */}
      <div data-testid="tcg-odds-panel" className="rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 p-3">
        <div className="mb-2 flex items-center gap-1.5 text-[#38BDF8]">
          <Info size={13} aria-hidden="true" />
          <span className="text-[11px] font-medium">Offene Quoten & Garantien</span>
        </div>
        <ul className="space-y-0.5">
          {ODDS_LINES.map((line) => (
            <li key={line} className="text-[11px] leading-relaxed text-[#94A3B8]">{line}</li>
          ))}
        </ul>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-[11px] tabular-nums sm:grid-cols-4">
          <dt className="text-[#94A3B8]">Seit Epic</dt>
          <dd className="text-[#F1F5F9]">{Math.floor(tcgState.packsSinceEpic)}/{Math.floor(tcg.pity.epicGapMax)} Packs</dd>
          <dt className="text-[#94A3B8]">Seit Legendary</dt>
          <dd className="text-[#F1F5F9]">{Math.floor(tcgState.packsSinceLegendary)}/{Math.floor(tcg.pity.legendaryGapMax)} Packs</dd>
          <dt className="text-[#94A3B8]">Wildcard-Stock</dt>
          <dd className="text-[#F1F5F9]">Epic {Math.floor(tcgState.wildcards.epic)} · Leg {Math.floor(tcgState.wildcards.legendary)}</dd>
          <dt className="text-[#94A3B8]">Foils gesamt</dt>
          <dd className="text-[#F1F5F9]">{Math.floor(Object.values(tcgState.foiled).reduce((acc, n) => acc + n, 0))}</dd>
        </dl>
      </div>

      {/* Pack-Tiles. */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {tiles.map((tile) => {
          const affordable = tcgState.marks >= tile.price;
          return (
            <button
              key={`${tile.kind}-${tile.faction ?? 'any'}`}
              type="button"
              data-testid={`tcg-pack-${tile.kind}${tile.faction ? `-${tile.faction}` : ''}`}
              onClick={() => {
                const outcome = onBuyPack(tile.kind, tile.faction); // @req REQ-TCG-03
                if (outcome.accepted && outcome.opening !== null) {
                  setNotice(null); // @req REQ-TCG-01
                  beginRitual(outcome.opening); // @req REQ-TCG-07
                } else {
                  setNotice(polishRefusalText(outcome.refusal, tile.price, tcgState.marks)); // @req REQ-TCG-01
                }
              }}
              className={cn(
                'group relative flex flex-col items-start gap-1 rounded-xl border bg-[#121826]/80 p-3 text-left',
                instant ? 'transition-none' : 'transition-colors duration-200',
                affordable
                  ? 'border-[rgba(148,163,184,0.2)] hover:border-[rgba(56,189,248,0.5)]'
                  : 'border-[rgba(148,163,184,0.1)] opacity-60 hover:border-[rgba(245,158,11,0.4)]',
              )}
            >
              <span className="text-xs font-semibold text-[#F1F5F9]">{tile.name}</span>
              <span className="text-[10px] text-[#94A3B8]">{tile.note}</span>
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold tabular-nums" style={{ color: tile.accent }}>
                <Sparkles size={12} aria-hidden="true" />
                {Math.floor(tile.price)} Marken
              </span>
              {(() => {
                const stock = tile.kind === 'standard'
                  ? tcgState.giftPacks.standard // @req REQ-TCG-13
                  : tile.kind === 'fraction'
                    ? tcgState.giftPacks.fraction // @req REQ-TCG-13
                    : tcgState.giftPacks.prismatic; // @req REQ-TCG-13
                if (stock <= 0) return null; // @req REQ-TCG-13
                return (
                  <span data-testid={`tcg-gift-badge-${tile.kind}`} className="absolute right-2 top-2 rounded-full border border-[rgba(245,158,11,0.6)] bg-[rgba(245,158,11,0.15)] px-1.5 py-0.5 text-[9px] font-semibold text-[#F59E0B]">
                    Gratis x{Math.floor(stock)}
                  </span>
                );
              })()}
            </button>
          );
        })}
        {/* Leicht-Tag-Einstiegsangebot (genau 1x, 55 Marken). */}
        <button
          type="button"
          data-testid="tcg-pack-intro"
          disabled={!introAvailable}
          onClick={() => {
            const outcome = onBuyPack('standard', null, { intro: true }); // @req REQ-TCG-01
            if (outcome.accepted && outcome.opening !== null) {
              setNotice(null); // @req REQ-TCG-01
              beginRitual(outcome.opening); // @req REQ-TCG-07
            } else {
              setNotice(polishRefusalText(outcome.refusal, tcg.packs.introPackPrice, tcgState.marks)); // @req REQ-TCG-01
            }
          }}
          className={cn(
            'col-span-2 flex flex-col items-start gap-1 rounded-xl border p-3 text-left sm:col-span-1',
            instant ? 'transition-none' : 'transition-colors duration-200',
            introAvailable
              ? 'border-[rgba(245,158,11,0.5)] bg-[rgba(245,158,11,0.08)] hover:border-[rgba(245,158,11,0.8)]'
              : 'cursor-not-allowed border-[rgba(148,163,184,0.1)] bg-transparent opacity-50',
          )}
        >
          <span className="text-xs font-semibold text-[#F59E0B]">Einstiegs-Pack (Leichter Tag)</span>
          <span className="text-[10px] text-[#94A3B8]">Genau 1x an Leichten Tagen</span>
          <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold tabular-nums text-[#F59E0B]">
            <Sparkles size={12} aria-hidden="true" />
            {Math.floor(tcg.packs.introPackPrice)} Marken
          </span>
        </button>
      </div>

      {/* Ritual-Overlay. */}
      <AnimatePresence>
        {opening !== null && (
          <motion.div
            key="tcg-ritual"
            data-testid="tcg-ritual-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Booster-Ritual"
            initial={instant ? undefined : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={instant ? undefined : { opacity: 0 }}
            transition={instant ? { duration: 0 } : { duration: 0.25 }}
            className="fixed inset-0 z-40 flex items-center justify-center bg-[rgba(11,15,23,0.88)] p-4"
          >
            <div className="flex w-full max-w-xl flex-col items-center gap-4 rounded-2xl border border-[rgba(148,163,184,0.2)] bg-[#1A2234] p-5">
              <p className="text-xs font-medium text-[#94A3B8]">
                {phase === 'tearing' ? 'Paket wird aufgerissen ...' : phase === 'revealing' ? 'Karten kommen hervor ...' : 'Ziehen dieses Packs'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {opening.pulls.map((pull, index) => {
                  const card = cardById(pull.cardId);
                  if (card === null) return null;
                  const flipped = flipMask[index] === true;
                  const highlight = pull.foil || card.rarity === 'epic' || card.rarity === 'legendary';
                  return (
                    <div key={`${pull.cardId}-${index}`} className="[perspective:600px]">
                      {!flipped ? (
                        <CardBack className={cn(sizeClassFor(index), !instant && 'shadow-lg')} />
                      ) : (
                        <motion.div
                          initial={instant ? undefined : { rotateY: 180, scale: 0.9 }}
                          animate={{ rotateY: 0, scale: 1 }}
                          transition={instant ? { duration: 0 } : { duration: 0.4, ease: 'easeOut' }}
                          onAnimationComplete={
                            !instant
                              ? () => {
                                  if (highlight) {
                                    /* Glanzmoment tonal (calm bleibt stumm via Gate). */
                                  }
                                }
                              : undefined
                          }
                        >
                          <CardFrame
                            card={card}
                            size={sizeEnumFor(index)}
                            foilCount={pull.foil ? 1 : 0}
                            highlight={highlight}
                            animate={!instant}
                            testid={`tcg-pulled-${index}`}
                          />
                        </motion.div>
                      )}
                    </div>
                  );
                })}
              </div>
              {phase === 'done' && (
                <p className="text-[11px] text-[#94A3B8]" data-testid="tcg-ritual-summary">
                  {dustShown > 0 && <>+{Math.floor(dustShown)} Staub (Schmelze) · </>}
                  {wildcardShown !== null && <>Siegelring-Wildcard: {wildcardShown === 'legendary' ? 'Legendary' : 'Epic'} · </>}
                  {dustShown === 0 && wildcardShown === null && 'Sauber gezogen.'}
                </p>
              )}
              <div className="flex items-center gap-2">
                {phase !== 'done' && (
                  <button
                    type="button"
                    data-testid="tcg-reveal-all"
                    onClick={revealAll}
                    className={cn(
                      'rounded-md border border-[rgba(56,189,248,0.5)] bg-[rgba(56,189,248,0.12)] px-3 py-1.5 text-xs font-medium text-[#38BDF8]',
                      instant ? 'transition-none' : 'transition-colors duration-200 hover:bg-[rgba(56,189,248,0.2)]',
                    )}
                  >
                    Alle aufdecken
                  </button>
                )}
                <button
                  type="button"
                  data-testid="tcg-ritual-close"
                  onClick={close}
                  className={cn(
                    'rounded-md border border-[rgba(148,163,184,0.25)] px-3 py-1.5 text-xs text-[#94A3B8]',
                    instant ? 'transition-none' : 'transition-colors duration-200 hover:text-[#F1F5F9]',
                  )}
                >
                  Schliessen
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function sizeClassFor(_index: number): string {
  return 'w-[104px] aspect-[63/88]';
}
function sizeEnumFor(_index: number): 'sm' | 'md' {
  return 'sm';
}

/** Politik F4: Klartext zur Ablehnung, inklusive fehlender Marken. // @req REQ-TCG-01 */
function polishRefusalText(refusal: string | null, price: number, marks: number): string {
  switch (refusal) {
    case 'tooPoor':
      return `Zu wenig Marken — es fehlen ${Math.max(0, Math.floor(price - marks))}. Quest-Zeit zahlt 20 Marken je 15 Minuten.`; // @req REQ-TCG-01
    case 'introNeedsLightDay':
      return 'Das Einstiegs-Pack gibt es nur an einem Leichten Tag.'; // @req REQ-TCG-01
    case 'introAlreadyUsed':
      return 'Das Einstiegs-Pack war heute schon dran — morgen wieder.'; // @req REQ-TCG-01
    default:
      return 'Kauf derzeit nicht moeglich.'; // @req REQ-TCG-01
  }
}
