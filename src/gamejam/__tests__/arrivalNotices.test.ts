// Pruefsuite zum Andocker-Satzbaukasten (REQ-GJ-33): Determinismus je
// recordId, kanonische Poolgroessen, Leerlauf-Rueckfall, Trimming-Hygiene.

import { describe, expect, it } from 'vitest';
import {
  buildArrivalNotice,
  EMPTY_SENTENCES,
  FIND_SENTENCES,
  type ArrivalNoticeInput,
} from '../engine/systems/arrivalNotices.ts';
import { hashInt, hashString } from '../engine/rng.ts';

/** Spiegelt die Kanon-Formel (hashInt(hashString(recordId), 5)). */
function poolIndexOf(recordId: string, poolLength: number): number {
  return Math.min(poolLength - 1, Math.floor(hashInt(hashString(recordId), 5) * poolLength));
}

function findExpected(recordId: string, name: string, relic: string, origin: string): string {
  const tpl = FIND_SENTENCES[poolIndexOf(recordId, FIND_SENTENCES.length)] as NonNullable<
    typeof FIND_SENTENCES[number]
  >;
  return tpl(name, relic, origin);
}

function emptyExpected(recordId: string, name: string): string {
  const tpl = EMPTY_SENTENCES[poolIndexOf(recordId, EMPTY_SENTENCES.length)] as NonNullable<
    typeof EMPTY_SENTENCES[number]
  >;
  return tpl(name, '', '');
}

const BASE_FIND: ArrivalNoticeInput = {
  recordId: 'dock-1',
  memberName: 'Marlene',
  relicName: 'Messingknopf',
  originPlace: 'von der Eisbucht-Boje 44',
  isEmpty: false,
};

describe('arrivalNotices (REQ-GJ-33)', () => {
  it('Find-Saetze enthalten Name, Fund und Ort — Wortgetreu je Variante', () => {
    const out = buildArrivalNotice(BASE_FIND);
    expect(out).toBe(findExpected(BASE_FIND.recordId, 'Marlene', 'Messingknopf', 'von der Eisbucht-Boje 44'));
    expect(out).toContain('Marlene');
    expect(out).toContain('Messingknopf');
    expect(out).toContain('von der Eisbucht-Boje 44');
  });

  it('Dieselbe recordId erzahlt fuer immer denselben Satz (kein Reroll)', () => {
    const a = buildArrivalNotice(BASE_FIND);
    const b = buildArrivalNotice({ ...BASE_FIND });
    expect(a).toBe(b);
    // Namen tauschen aendert nur die Substitution, nie die Template-Wahl.
    const swapped = buildArrivalNotice({ ...BASE_FIND, memberName: 'Okafor' });
    expect(swapped).toBe(findExpected(BASE_FIND.recordId, 'Okafor', 'Messingknopf', 'von der Eisbucht-Boje 44'));

    // Und ueber viele recordIds erreichen wir ALLE drei Fund-Varianten.
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) seen.add(poolIndexOf(`dock-gen-${i}`, FIND_SENTENCES.length));
    expect(seen.size).toBe(FIND_SENTENCES.length);
  });

  it('Leerer Reliktname faellt in die Leerlauf-Reihe zurueck', () => {
    const out = buildArrivalNotice({ ...BASE_FIND, relicName: '' });
    expect(out).toBe(emptyExpected(BASE_FIND.recordId, 'Marlene'));
    expect(out).not.toContain('Messingknopf');
  });

  it('isEmpty dominiert — selbst mit beigefügtem Relikt bleibt es still', () => {
    const out = buildArrivalNotice({ ...BASE_FIND, isEmpty: true });
    expect(out).toBe(emptyExpected(BASE_FIND.recordId, 'Marlene'));
    expect(out).not.toBe(findExpected(BASE_FIND.recordId, 'Marlene', 'Messingknopf', 'von der Eisbucht-Boje 44'));
  });

  it('Whitespace-Eingaben werden gestutzt — Ergebnis identisch zur sauberen Form', () => {
    const padded = buildArrivalNotice({
      ...BASE_FIND,
      memberName: '  Marlene ',
      relicName: ' Messingknopf ',
      originPlace: ' von der Eisbucht-Boje 44 ',
    });
    expect(padded).toBe(buildArrivalNotice(BASE_FIND));
  });

  it('fehlender Ort (undefined wie null) bleibt grammatik-heil toleriert', () => {
    const viaUndefined = buildArrivalNotice({ ...BASE_FIND, originPlace: undefined });
    const viaNull = buildArrivalNotice({ ...BASE_FIND, originPlace: null });
    expect(viaUndefined).toBe(viaNull);
    expect(viaUndefined.endsWith('.')).toBe(true);
  });

  it('Kanon-Groessen: drei Fund-Varianten, zwei Leerlauf-Varianten', () => {
    expect(FIND_SENTENCES).toHaveLength(3);
    expect(EMPTY_SENTENCES).toHaveLength(2);
    expect(EMPTY_SENTENCES[0]('Wer auch immer', '', '')).toBe('Der Laderaum blieb leer.');
    expect(EMPTY_SENTENCES[1]('Torben', '', '')).toContain('Torben');
    expect(EMPTY_SENTENCES[1]('Torben', '', '')).toContain('ohne Fund, ganz ohne Aufsehen.');
  });

  it('Sauberkeitssaum: jeder Satz endet punktweise und traegt kein Emoji', () => {
    const samples: string[] = [];
    for (let i = 0; i < 24; i++) {
      samples.push(buildArrivalNotice({ ...BASE_FIND, recordId: `hygiene-${i}` }));
      samples.push(buildArrivalNotice({ ...BASE_FIND, recordId: `hygiene-${i}`, isEmpty: true }));
    }
    for (const s of samples) {
      expect(s.endsWith('.')).toBe(true);
      expect(/^[\p{L}\p{N}\p{P}\p{Zs}]+$/u.test(s)).toBe(true);
    }
  });
});
