// configUtf8Hygiene — Regressionsschutz gegen Umlaut-Korruption (Rescue-
// Pass): ALLE Config-Strings des einzigen Parameter-Zentrums werden auf
// Mojibake-Signaturen geprueft (Ã/Â-Folgen, â€-Tripel, Replacement-
// Character). Ein positiver Kontrollfall haelt den Detektor selbst bei
// lebendig — gruene Vacuitaet ist ausgeschlossen. // @req REQ-GJ-55

import { describe, expect, it } from 'vitest';
import * as jam from '../config/jamParameters.ts';
import { startExpedition } from '../engine/venture/expeditions.ts';
import { createFreshVentureState } from '../engine/ventureTypes.ts';
import { T_TODAY } from './ventureTestUtils.ts';

/** Mojibake-Signaturen: UTF-8-Bytes als Latin-1 gelesen (Ã¤/Ã¶/Ã¼/ÃŸ,
 * Â-Folgen, â€-Typografika) und der Replacement-Character. */
const MOJIBAKE_SIGNATURE =
  /[\u00C3][\u0080-\u00BF]|[\u00C2][\u00A0-\u00BF]|[\u00E2][\u0080-\u00BF][\u0080-\u00BF]|\uFFFD/u; // @req REQ-GJ-55

/** Sammelt rekursiv jeden String-Blattwert einer beliebigen Struktur. */
function harvestStrings(source: unknown, into: string[]): void {
  if (typeof source === 'string') {
    into.push(source); // @req REQ-GJ-55
    return;
  }
  if (Array.isArray(source)) {
    for (const item of source) harvestStrings(item, into); // @req REQ-GJ-55
    return;
  }
  if (typeof source === 'object' && source !== null) {
    for (const value of Object.values(source)) harvestStrings(value, into); // @req REQ-GJ-55
  }
  // Funktionen/primitive Nicht-Strings tragen keine Config-Texte.
}

describe('Detektor-Lebendigkeit (positiver Kontrollfall)', () => {
  it('korrupte Synthetik wird ROT gemeldet', () => {
    expect(MOJIBAKE_SIGNATURE.test('Tr\u00FCmmerg\u00FCrtel')).toBe(false); // korrektes UTF-8 // @req REQ-GJ-55
    expect(MOJIBAKE_SIGNATURE.test('Tr\u00C3\u00BCmmerg\u00C3\u00BCrtel')).toBe(true); // Doppelkodierung // @req REQ-GJ-55
    expect(MOJIBAKE_SIGNATURE.test('F\u00FCr\uFFFD')).toBe(true); // Replacement-Character // @req REQ-GJ-55
  });
});

describe('Alle Config-Strings von jamParameters sind mojibake-frei', () => {
  const strings: string[] = [];
  harvestStrings(Object.values(jam as Record<string, unknown>), strings); // @req REQ-GJ-55

  it('ueberhaupt Substanz geerntet (Selbstschutz gegen leeren Harvest)', () => {
    expect(strings.length).toBeGreaterThan(40); // @req REQ-GJ-55
  });

  it('keine Mojibake-Signatur in irgendeinem Config-String', () => {
    const offenders = strings.filter((value) => MOJIBAKE_SIGNATURE.test(value)); // @req REQ-GJ-55
    expect(offenders).toEqual([]); // @req REQ-GJ-55
  });

  it('die Kanon-Termini stehen korrekt im Config-Zentrum', () => {
    const sectorNames = (jam.sectors as readonly { name: string }[]).map((s) => s.name); // @req REQ-GJ-55
    expect(sectorNames).toContain('Trümmergürtel'); // @req REQ-GJ-55
    const chapterTwo = (jam.chapters as readonly { id: number; condition: string }[]).find(
      (c) => c.id === 2,
    ); // @req REQ-GJ-55
    expect(chapterTwo?.condition).toContain('öffnen'); // @req REQ-GJ-55
  });
});

describe('Laufzeit-Producer: Expeditions-Ablehnung spricht sauberes Deutsch', () => {
  it('Dock-Ablehnung beginnt mit Fuer-Wort ohne Korruption', () => {
    const state = createFreshVentureState(T_TODAY); // @req REQ-GJ-55
    const denied = startExpedition(state, 's4', T_TODAY); // @req REQ-GJ-55
    expect(denied.started).toBe(false); // @req REQ-GJ-55
    const dockDenial = denied.denials.find((d) => d.kind === 'dockLevel'); // @req REQ-GJ-55
    expect(dockDenial?.text.startsWith('Für ')).toBe(true); // @req REQ-GJ-55
    expect(MOJIBAKE_SIGNATURE.test(dockDenial?.text ?? '')).toBe(false); // @req REQ-GJ-55
  });
});
