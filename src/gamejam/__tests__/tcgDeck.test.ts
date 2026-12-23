// tcgDeck.test — Deckbau-Domaene (Stufe 2): Regel-Matrix, Kurve, Starter-
// Legalitaet und Picker-Katalog. // @req REQ-TCG-09

import { describe, expect, it } from 'vitest';
import { tcg } from '../config/jamParameters.ts';
import { averageCurveCost, starterDeckReport, validateDeck } from '../engine/tcg/deck.ts';
import { createFreshTcgState } from '../engine/tcg/tcgTypes.ts';

const STARTER = tcg.starterDeck as readonly string[];

describe('Deck-Regel-Matrix (REQ-TCG-09)', () => {
  it('Starter-Deck ist legal (15 Karten, 2 Fraktionen indirekt ok)', () => {
    const report = starterDeckReport(); // @req REQ-TCG-09
    expect(report.legal).toBe(true); // @req REQ-TCG-09
    expect(report.violations).toEqual([]); // @req REQ-TCG-09
    expect(report.curve.reduce((a, b) => a + b, 0)).toBe(15); // @req REQ-TCG-09
  });

  it('Falsche Groesse wird gemeldet', () => {
    expect(validateDeck(STARTER.slice(0, 14)).violations.some((v) => v.code === 'size')).toBe(true); // @req REQ-TCG-09
    expect(validateDeck([...STARTER, STARTER[0]]).violations.some((v) => v.code === 'size')).toBe(true); // @req REQ-TCG-09
  });

  it('3 Kopien eines Commons verletzen den Kopien-Deckel', () => {
    const illegal = [...STARTER.slice(0, 12), 'bastion-wachposten', 'bastion-wachposten', 'bastion-wachposten']; // @req REQ-TCG-09
    expect(illegal.length).toBe(15); // @req REQ-TCG-09
    expect(validateDeck(illegal).violations.some((v) => v.code === 'copies')).toBe(true); // @req REQ-TCG-09
  });

  it('3 Legendaries verletzen das Gesamtlimit', () => {
    const legs = tcg.cardSet.filter((c) => c.rarity === 'legendary').slice(0, 3).flatMap((c) => [c.id]); // @req REQ-TCG-09
    const filler = STARTER.slice(0, 12); // @req REQ-TCG-09
    const illegal = [...filler, ...legs]; // @req REQ-TCG-09
    expect(illegal.length).toBe(15); // @req REQ-TCG-09
    expect(validateDeck(illegal).violations.some((v) => v.code === 'legendaryTotal')).toBe(true); // @req REQ-TCG-09
  });

  it('3 Fraktionen verletzen das Fraktions-Limit', () => {
    const mixed = [
      'bastion-wachposten', 'bastion-wachposten', 'bastion-maurer', 'bastion-maurer', 'bastion-bohrschanze',
      'kaskade-quellnymphe', 'kaskade-quellnymphe', 'kaskade-eiskristall', 'kaskade-eiskristall', 'kaskade-nebelweber',
      'schwarm-sporenling', 'schwarm-sporenling', 'schwarm-beisser', 'schwarm-beisser', 'schwarm-mykelfront',
    ]; // @req REQ-TCG-09
    expect(validateDeck(mixed).violations.some((v) => v.code === 'factions')).toBe(true); // @req REQ-TCG-09
  });

  it('2 Fraktionen + Neutral sind legal', () => {
    const legal = [
      'bastion-wachposten', 'bastion-wachposten', 'bastion-maurer', 'bastion-maurer', 'bastion-bohrschanze',
      'kaskade-quellnymphe', 'kaskade-quellnymphe', 'kaskade-eiskristall', 'kaskade-eiskristall', 'kaskade-nebelweber',
      'neutral-sternwartenkadett', 'neutral-sternwartenkadett', 'neutral-teleskoptechniker', 'neutral-teleskoptechniker', 'neutral-versorgungsdrohne',
    ]; // @req REQ-TCG-09
    const report = validateDeck(legal); // @req REQ-TCG-09
    expect(report.legal).toBe(true); // @req REQ-TCG-09
    expect(report.factions.sort()).toEqual(['bastion', 'kaskade']); // @req REQ-TCG-09
  });

  it('Kurve aggregiert Kosten-Stufen 1..7 korrekt', () => {
    const report = starterDeckReport(); // @req REQ-TCG-09
    // Starter: 2x C1(maurer), 2x C1(reparatur), 2x C2(wachposten), 2x C2(signalhorn),
    // 2x C3(bohr), 2x C3(front), 2x R4(phalanx), 1x E5(arkthur).
    expect(report.curve[1]).toBe(4); // @req REQ-TCG-09
    expect(report.curve[2]).toBe(4); // @req REQ-TCG-09
    expect(report.curve[3]).toBe(4); // @req REQ-TCG-09
    expect(report.curve[4]).toBe(2); // @req REQ-TCG-09
    expect(report.curve[5]).toBe(1); // @req REQ-TCG-09
    expect(averageCurveCost(report.curve)).toBe(2.5); // @req REQ-TCG-09 — gerundet auf eine Nachkommastelle (37/15)
  });

  it('Ownership-Pruefung beachtet den Sammlungs-Bestand', () => {
    const collection = createFreshTcgState(1, STARTER); // @req REQ-TCG-09
    const greedy = [...STARTER.slice(0, 13), 'kaskade-quellnymphe', 'kaskade-quellnymphe']; // @req REQ-TCG-09 — nicht besessen
    const report = validateDeck(greedy, { owned: collection.owned }); // @req REQ-TCG-09
    expect(report.violations.some((v) => v.code === 'ownership')).toBe(true); // @req REQ-TCG-09
  });
});
