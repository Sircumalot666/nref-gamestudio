// Andocker-Rede (REQ-GJ-33): fertige Saetze aus kuratierten Vorlagen — reiner
// Satzbaukasten ohne Darstellungsinfos. Die Wahl der Variante ist DETERMINISTISCH
// uber die recordId (hash-basiert, kein Reroll): dieselbe Andock-Zeremonie
// erzaehlt fuer immer dieselbe Zeile. Eingaben werden gestutzt; fehlt das
// Relikt, greift die stille Leerlauf-Reihe — niemals Vorwurf, niemals Drama.

import { hashInt, hashString } from '../rng.ts';

/** Eingabe eines Ankunftsdatensatzes (alle Freitexte werden gestutzt). */
export interface ArrivalNoticeInput {
  recordId: string;
  memberName: string;
  relicName?: string | null;
  originPlace?: string | null;
  isEmpty: boolean;
}

/** Ein Template fuellt drei Slots: Wer / Was / Woher (Leerlauf ignoriert Rest). */
export type SentenceTemplate = (
  memberName: string,
  relicName: string,
  originPlace: string,
) => string;

/**
 * Fund-Varianten (exakt drei, jeweils eine Zeile, Welt-Sprache ohne
 * Pflichtenheft-Prosa): heimkehrend, bringend, andockend.
 */
export const FIND_SENTENCES: readonly SentenceTemplate[] = [
  (memberName, relicName, originPlace) => `${memberName} kehrt heim — dabei: ${relicName}, ${originPlace}.`,
  (memberName, relicName, originPlace) => `${memberName} bringt ${relicName} an Bord, ${originPlace}.`,
  (memberName, relicName, originPlace) => `Sanfte Andockluft: ${memberName} meldet ${relicName}, ${originPlace}.`,
] as const;

/**
 * Leerlauf-Varianten (exakt zwei): nackter Befund und personalisierte
 * Rueckkehr — beide betonen die Ruhe, nicht das Fehlen.
 */
export const EMPTY_SENTENCES: readonly SentenceTemplate[] = [
  () => 'Der Laderaum blieb leer.',
  (memberName) => `${memberName} war unterwegs — ohne Fund, ganz ohne Aufsehen.`,
] as const;

/** Deterministische Poolwahl: hashInt(hashString(recordId), 5) klemmt auf 0..n-1. */
function pickByRecordId<T>(
  pool: readonly T[],
  recordId: string,
  fallback: T,
): T {
  const idx = Math.min(
    pool.length - 1,
    Math.floor(hashInt(hashString(recordId), 5) * pool.length),
  );
  return pool[idx] ?? fallback;
}

/**
 * Baut DEN Satz einer Andock-Zeremonie: deterministisch je recordId, gestutzte
 * Eingaben, Leerlauf (isEmpty oder fehlendes Relikt) waehlt aus EMPTY_SENTENCES;
 * letzter Fallback bleibt stets EMPTY_SENTENCES[0]. // @req REQ-GJ-33
 */
export function buildArrivalNotice(input: ArrivalNoticeInput): string {
  const name = input.memberName.trim() || 'Die Crew';
  const relic = (input.relicName ?? '').trim();
  const origin = (input.originPlace ?? '').trim();

  if (input.isEmpty || relic === '') {
    const emptyTpl = pickByRecordId(EMPTY_SENTENCES, input.recordId, EMPTY_SENTENCES[0] as SentenceTemplate);
    return emptyTpl(name, relic, origin);
  }
  const findTpl = pickByRecordId(FIND_SENTENCES, input.recordId, FIND_SENTENCES[0] as SentenceTemplate);
  return findTpl(name, relic, origin);
}
