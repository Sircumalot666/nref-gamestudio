// DeckBuilderView — vollwertiger 15-Karten-Deckbuilder (Stufe 2): Deck-
// Liste, Sammlungs-Picker, Kurven-Balken, Legalitaets-Check und 1-Klick-
// Wechsel zwischen bis zu 3 gespeicherten Decks (Starter bleibt Vorlage).
// // @req REQ-TCG-15, REQ-TCG-09

import { useMemo, useState } from 'react';
import { AlertTriangle, Save, Trash2 } from 'lucide-react';
import { tcg } from '../../config/jamParameters.ts';
import { allCards, cardById, copyLimitOf, ownedCopies } from '../../engine/tcg/collection.ts';
import { averageCurveCost, validateDeck } from '../../engine/tcg/deck.ts';
import type { TcgSavedDeck, TcgState } from '../../engine/tcg/tcgTypes.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { cn } from '../cn.ts';
import { CardFrame } from './CardFrame.tsx';

export interface DeckBuilderViewProps {
  tcgState: TcgState;
  gate: SenseGate;
  includeWave2: boolean; // @req REQ-TCG-18
  onSaveDeck: (name: string, cards: readonly string[]) => { accepted: boolean; refusal: string | null };
  onActivateDeck: (deckId: string | null) => void;
  onDeleteDeck: (deckId: string) => void;
}

export function DeckBuilderView(props: DeckBuilderViewProps) {
  const { tcgState, gate, includeWave2, onSaveDeck, onActivateDeck, onDeleteDeck } = props;
  const instant = gate.transitionMs === 0;
  const [editing, setEditing] = useState<readonly string[]>(tcg.starterDeck as readonly string[]); // @req REQ-TCG-15
  const [deckName, setDeckName] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const report = useMemo(() => validateDeck(editing, { owned: tcgState.owned }), [editing, tcgState.owned]); // @req REQ-TCG-09
  const avgCost = averageCurveCost(report.curve); // @req REQ-TCG-09
  const maxCurve = Math.max(1, ...report.curve); // @req REQ-TCG-15

  const ownedById = useMemo(() => {
    const map = new Map<string, number>(); // @req REQ-TCG-15
    for (const card of allCards(includeWave2)) map.set(card.id, ownedCopies(tcgState, card.id)); // @req REQ-TCG-15, REQ-TCG-18
    return map; // @req REQ-TCG-15
  }, [tcgState.owned, includeWave2]); // eslint-disable-line react-hooks/exhaustive-deps

  const addToDeck = (cardId: string): void => {
    const card = cardById(cardId); // @req REQ-TCG-15
    if (card === null) return; // @req REQ-TCG-15
    const inDeck = editing.filter((id) => id === cardId).length; // @req REQ-TCG-15
    if (inDeck >= copyLimitOf(cardId)) { setNotice(`"${card.name}" läuft höchstens ${copyLimitOf(cardId)}x.`); return; } // @req REQ-TCG-09
    if (editing.length >= tcg.deckRules.size) { setNotice('Das Deck ist voll — erst eine Karte entfernen.'); return; } // @req REQ-TCG-15
    setEditing([...editing, cardId]); // @req REQ-TCG-15
    setNotice(null); // @req REQ-TCG-15
  };

  const removeFromDeck = (index: number): void => {
    setEditing(editing.filter((_, i) => i !== index)); // @req REQ-TCG-15
  };

  const loadDeck = (deck: TcgSavedDeck | null): void => {
    onActivateDeck(deck?.id ?? null); // @req REQ-TCG-09 — 1-Klick-Wechsel aktiviert sofort
    if (deck === null) {
      setEditing(tcg.starterDeck as readonly string[]); // @req REQ-TCG-15 — Starter-Vorlage
      setDeckName('');
    } else {
      setEditing(deck.cards); // @req REQ-TCG-15
      setDeckName(deck.name); // @req REQ-TCG-15
    }
  };

  const save = (): void => {
    const outcome = onSaveDeck(deckName.trim().length > 0 ? deckName.trim() : `Deck ${tcgState.savedDecks.length + 1}`, editing); // @req REQ-TCG-15
    if (outcome.accepted) setNotice('Deck gespeichert und aktiv.');
    else setNotice(refusalText(outcome.refusal)); // @req REQ-TCG-15
  };

  return (
    <section data-testid="tcg-deckbuilder" className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-4">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-[#F1F5F9]">Deckbau</h2>
        <p className="text-[11px] text-[#94A3B8]">
          {Math.floor(editing.length)}/{Math.floor(tcg.deckRules.size)} Karten · Ø Kosten {avgCost.toFixed(1)} · Legendaries {Math.floor(report.legendaryCount)}/{Math.floor(tcg.deckRules.maxLegendariesTotal)} · Fraktionen {Math.floor(report.factions.length)}/{Math.floor(tcg.deckRules.maxFactions)}
        </p>
      </header>

      {notice !== null && <p data-testid="tcg-deckbuilder-notice" className="text-[11px] text-[#A78BFA]">{notice}</p>}

      {/* Gespeicherte Decks + Starter. */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="tcg-deck-template-starter"
          onClick={() => loadDeck(null)}
          className={cn(
            'rounded-md border px-2.5 py-1 text-[11px]',
            instant ? 'transition-none' : 'transition-colors duration-200',
            tcgState.activeDeckId === null
              ? 'border-[rgba(56,189,248,0.5)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8]'
              : 'border-[rgba(148,163,184,0.2)] text-[#94A3B8] hover:text-[#F1F5F9]',
          )}
        >
          Starter-Deck {tcgState.activeDeckId === null ? '(aktiv)' : ''}
        </button>
        {tcgState.savedDecks.map((deck) => (
          <span key={deck.id} className="flex items-center gap-1">
            <button
              type="button"
              data-testid={`tcg-deck-load-${deck.id}`}
              onClick={() => loadDeck(deck)}
              className={cn(
                'rounded-md border px-2.5 py-1 text-[11px]',
                instant ? 'transition-none' : 'transition-colors duration-200',
                tcgState.activeDeckId === deck.id
                  ? 'border-[rgba(56,189,248,0.5)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8]'
                  : 'border-[rgba(148,163,184,0.2)] text-[#94A3B8] hover:text-[#F1F5F9]',
              )}
            >
              {deck.name} {tcgState.activeDeckId === deck.id ? '(aktiv)' : ''}
            </button>
            <button
              type="button"
              data-testid={`tcg-deck-delete-${deck.id}`}
              aria-label={`Deck ${deck.name} löschen`}
              onClick={() => onDeleteDeck(deck.id)}
              className="rounded-md border border-[rgba(148,163,184,0.2)] p-1 text-[#94A3B8] hover:text-[#F1F5F9]"
            >
              <Trash2 size={11} aria-hidden="true" />
            </button>
          </span>
        ))}
      </div>

      {/* Editor: Deck-Liste + Kurve + Legalitaet. */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[2fr_1fr]">
        <div className="rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 p-3">
          <div className="mb-2 flex items-center gap-2">
            <input
              value={deckName}
              onChange={(event) => setDeckName(event.target.value)}
              placeholder="Deck-Name..."
              maxLength={24}
              data-testid="tcg-deck-name"
              className="w-40 rounded-md border border-[rgba(148,163,184,0.2)] bg-[#0B0F17] px-2 py-1 text-[11px] text-[#F1F5F9] placeholder:text-[#94A3B8]"
            />
            <button
              type="button"
              data-testid="tcg-deck-save"
              onClick={save}
              className={cn(
                'inline-flex items-center gap-1 rounded-md border border-[rgba(56,189,248,0.5)] bg-[rgba(56,189,248,0.12)] px-2.5 py-1 text-[11px] font-medium text-[#38BDF8]',
                instant ? 'transition-none' : 'transition-colors duration-200 hover:bg-[rgba(56,189,248,0.2)]',
              )}
            >
              <Save size={12} aria-hidden="true" />
              Speichern &amp; aktivieren
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {editing.map((cardId, index) => {
              const card = cardById(cardId); // @req REQ-TCG-15
              if (card === null) return null; // @req REQ-TCG-15
              return (
                <button
                  key={`${cardId}-${index}`}
                  type="button"
                  data-testid={`tcg-deck-card-${index}`}
                  onClick={() => removeFromDeck(index)}
                  title={`${card.name} — Klick entfernt`}
                  className="shrink-0"
                >
                  <CardFrame card={card} size="xs" animate={!instant} />
                </button>
              );
            })}
            {Array.from({ length: Math.max(0, tcg.deckRules.size - editing.length) }, (_, i) => (
              <span
                key={`empty-${i}`}
                className="flex h-[89px] w-[64px] items-center justify-center rounded-xl border border-dashed border-[rgba(148,163,184,0.25)] text-[10px] text-[#94A3B8]"
              >
                leer
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {/* Kurven-Balken. */}
          <div className="rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 p-3">
            <h3 className="mb-2 text-xs font-semibold text-[#F1F5F9]">Manakurve</h3>
            <div className="flex items-end gap-1.5" data-testid="tcg-deck-curve">
              {report.curve.slice(1).map((count, idx) => (
                <div key={idx} className="flex flex-1 flex-col items-center gap-0.5">
                  <span className="text-[9px] tabular-nums text-[#94A3B8]">{Math.floor(count)}</span>
                  <div
                    className="w-full rounded-t bg-[#38BDF8]"
                    style={{ height: `${Math.max(2, (count / maxCurve) * 56)}px` }}
                  />
                  <span className="text-[9px] text-[#94A3B8]">{idx + 1}</span>
                </div>
              ))}
            </div>
          </div>
          {/* Legalitaets-Check. */}
          <div className="rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 p-3" data-testid="tcg-deck-legality">
            <h3 className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[#F1F5F9]">
              {report.legal ? 'Regeln erfuellt' : <><AlertTriangle size={12} className="text-[#F59E0B]" aria-hidden="true" /> Regeln verletzt</>}
            </h3>
            {report.legal ? (
              <p className="text-[11px] text-[#94A3B8]">Bereit fuer die Arena.</p>
            ) : (
              <ul className="space-y-0.5">
                {report.violations.map((violation, idx) => (
                  <li key={idx} className="text-[11px] text-[#F59E0B]">{violation.message}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Sammlungs-Picker. */}
      <div className="rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 p-3">
        <h3 className="mb-2 text-xs font-semibold text-[#F1F5F9]">Sammlung — Klick fügt hinzu</h3>
        <div className="flex max-h-72 flex-wrap gap-1.5 overflow-y-auto pr-1">
          {allCards(includeWave2).map((card) => {
            const owned = ownedById.get(card.id) ?? 0; // @req REQ-TCG-15
            if (owned === 0) return null; // @req REQ-TCG-15 — nur besessene Karten
            const inDeck = editing.filter((id) => id === card.id).length; // @req REQ-TCG-15
            return (
              <button
                key={card.id}
                type="button"
                data-testid={`tcg-picker-${card.id}`}
                onClick={() => addToDeck(card.id)}
                title={`${card.name} (${inDeck}/${owned} im Deck)`}
                className={cn(
                  'relative shrink-0',
                  inDeck >= owned && 'opacity-40',
                )}
              >
                <CardFrame card={card} size="xs" ownedCount={owned} animate={!instant} />
                {inDeck > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#38BDF8] text-[9px] font-bold tabular-nums text-[#0B0F17]">
                    {Math.floor(inDeck)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function refusalText(refusal: string | null): string {
  switch (refusal) {
    case 'illegal':
      return 'Das Deck verletzt Regeln — Checks oben beachten.';
    case 'full':
      return 'Alle 3 Deck-Slots sind belegt — erst eins löschen.';
    case 'emptyName':
      return 'Bitte einen Deck-Namen wählen.';
    default:
      return 'Speichern derzeit nicht möglich.';
  }
}
