// venturePhase5bConstruction — Abnahme des Ueber-Nacht-Ausbaus (Phase 5B,
// Mikro-Ticket ENG-3): Kauf-Timing (klein sofort, gross ueber Nacht, be-
// setzter Bauplatz blockt freundlich), faire SOFORT-Kosten bei gereifter
// Ware, idempotente Abnahme ueber die EINEN Bestands-Applier, Reload-Fes-
// tigkeit und die Uhr-Bridge als alleiniger Reifungs-Treiber.
// // @req REQ-GJ-105, REQ-GJ-106

import { describe, expect, it } from 'vitest';
import {
  buildPendingConstruction,
  evaluatePurchaseTiming,
  todayKeyOf,
  tomorrowKeyOf,
} from '../engine/venture/tempo.ts';
import { applyStationLevel, stationUpgrade } from '../engine/venture/chapters.ts';
import { purchaseResearch, researchRankOf } from '../engine/venture/research.ts';
import {
  claimFinishedConstruction,
  createVentureStore,
  hasClaimableConstruction,
  type VentureStore,
} from '../state/useVentureSnapshot.ts';
import {
  parseVentureSave,
  serializeVentureState,
  VENTURE_SAVE_KEY,
} from '../persistence/ventureSave.ts';
import { freshState, ISO_TODAY, memoryStorage, T_TODAY } from './ventureTestUtils.ts';
import type { VentureState } from '../engine/ventureTypes.ts';

const ISO_TOMORROW = '2026-12-18'; // Folgetag von ISO_TODAY (2026-12-17)
const T_TOMORROW = T_TODAY + 24 * 60 * 60 * 1000; // fester Folgetag, gleiche Uhrzeit
const DAY_MS = 24 * 60 * 60 * 1000;

const COST_GEN_LVL0 = 60; // floor(60 * 1.55^0) — Generator 0 -> 1 (sofort)
const COST_GEN_LVL1 = 93; // floor(60 * 1.55^1) — Generator 1 -> 2 (ueber Nacht)

/** Brieftasche setzen (parts + optional stardust). */
function withWallet(state: VentureState, parts: number, stardust = 0): VentureState {
  return { ...state, resources: { ...state.resources, parts, stardust } };
}

/** Uhr-Bridge setzen (deterministische Buchungs- und Reifungstage). */
function withClock(state: VentureState, iso: string = isoAt(0)): VentureState {
  return { ...state, simClockIso: iso };
}

/** Bauposten-Seeds (manuell, um die Routen ungetestet zu lassen). */
function withPending(
  state: VentureState,
  kind: 'station' | 'research',
  refId: string,
  targetLevel: number,
  readyAtDate: string = ISO_TOMORROW,
): VentureState {
  return {
    ...state,
    pendingConstruction: {
      kind,
      refId,
      targetLevel,
      bookedAtDayKey: ISO_TODAY,
      readyAtDate,
    },
  };
}

/** Forschungs-Seeds: Knoten 1 abgeschlossen (Tor zu Rang 2 offen). */
function withNode1Done(state: VentureState): VentureState {
  const base = freshState(T_TODAY);
  return {
    ...state,
    research: { ...base.research, 1: { unlocked: true } },
    researchCompleted: [1],
  };
}

/** Store mit fixer Realzeit (die Bridge regiert sowieso, sobald gesetzt). */
function makeStore(preset: Record<string, string> = {}): VentureStore {
  return createVentureStore({ now: () => T_TODAY, storage: memoryStorage(preset), attachWindow: false });
}

/** ISO-Zeitstempel T_TODAY + Offset in Tagen (Bridge-Futter). */
function isoAt(dayOffset: number): string {
  return new Date(T_TODAY + dayOffset * DAY_MS).toISOString();
}

describe('Kauf-Timing: Skala entscheidet, der Bauplatz regiert zuerst (REQ-GJ-105)', () => {
  it('Generator Stufe 1 ist instant — auch an beliebigem Tag X (Skala, keine Uhr)', () => {
    expect(evaluatePurchaseTiming('station', { targetLevel: 1, rank: 0, busy: false })).toBe('instant'); // @req REQ-GJ-105
    expect(evaluatePurchaseTiming('station', { targetLevel: 1, rank: 99, busy: false })).toBe('instant'); // @req REQ-GJ-105 — Rang bleibt ungelesen
  });

  it('Stufe 2 und Rang 2 reifen ueber Nacht; die Fremd-Skalen bleiben ungelesen', () => {
    expect(evaluatePurchaseTiming('station', { targetLevel: 2, rank: 0, busy: false })).toBe('overnight'); // @req REQ-GJ-105
    expect(evaluatePurchaseTiming('research', { targetLevel: 99, rank: 1, busy: false })).toBe('instant'); // @req REQ-GJ-105 — Rang 1 instant
    expect(evaluatePurchaseTiming('research', { targetLevel: 99, rank: 2, busy: false })).toBe('overnight'); // @req REQ-GJ-105
  });

  it('Besetzter Bauplatz blockt VORRANGIG — selbst Klein-Ausbauten warten ab', () => {
    expect(evaluatePurchaseTiming('station', { targetLevel: 1, rank: 0, busy: true })).toBe('blocked-busy'); // @req REQ-GJ-105
    expect(evaluatePurchaseTiming('research', { targetLevel: 1, rank: 1, busy: true })).toBe('blocked-busy'); // @req REQ-GJ-105
  });
});

describe('Stations-Ausbau: sofort klein, ueber Nacht gross, Kosten immer fair (REQ-GJ-105)', () => {
  it('Generator 0 -> 1 bleibt instant: Stufe aktiv, kein Bauposten', () => {
    const out = stationUpgrade(withWallet(freshState(T_TODAY), 200), 'generator', T_TODAY);
    expect(out.upgraded).toBe(true); // @req REQ-GJ-105
    expect(out.timing).toBe('instant'); // @req REQ-GJ-105
    expect(out.paidParts).toBe(COST_GEN_LVL0); // @req REQ-GJ-105
    expect(out.state.stations.generator.level).toBe(1); // @req REQ-GJ-105
    expect(out.state.pendingConstruction).toBeUndefined(); // @req REQ-GJ-105 — kein Slot
  });

  it('Generator 1 -> 2 reift ueber Nacht: Kosten JETZT, Stufe UNVERAENDERT, Folgetag readyAt', () => {
    // Vorbereitung ueber den Seam (ch1 zahlt dabei EINMAL); die Brieftasche
    // wird DANACH neutral zurückgesetzt, damit die Debit-Mathe lesbar bleibt.
    const grown = withWallet(
      withClock(applyStationLevel(withWallet(freshState(T_TODAY), 300), 'generator', 1, T_TODAY)),
      300,
    );
    const out = stationUpgrade(grown, 'generator', T_TODAY);
    expect(out.timing).toBe('overnight'); // @req REQ-GJ-105
    expect(out.upgraded).toBe(false); // @req REQ-GJ-105 — Wirkung steht noch aus
    expect(out.paidParts).toBe(COST_GEN_LVL1); // @req REQ-GJ-105 — fair sofort gebucht
    expect(out.state.resources.parts).toBe(300 - COST_GEN_LVL1); // @req REQ-GJ-105
    expect(out.state.stations.generator.level).toBe(1); // @req REQ-GJ-105 — NICHT sofort angewendet
    expect(out.state.pendingConstruction).toEqual({
      kind: 'station', // @req REQ-GJ-105
      refId: 'generator', // @req REQ-GJ-105
      targetLevel: 2, // @req REQ-GJ-105
      bookedAtDayKey: ISO_TODAY, // @req REQ-GJ-105
      readyAtDate: ISO_TOMORROW, // @req REQ-GJ-105
    });
  });

  it('Zweiter Gross-Ausbau waehrend laufendem Bau: inert, Geld unberuehrt', () => {
    const busy = withPending(withWallet(freshState(T_TODAY), 500), 'research', '2', 2);
    const out = stationUpgrade(busy, 'generator', T_TODAY);
    expect(out.state).toBe(busy); // @req REQ-GJ-105 — null Diff per Referenz
    expect(out.upgraded).toBe(false); // @req REQ-GJ-105
    expect(out.timing).toBe('blocked-busy'); // @req REQ-GJ-105
    expect(out.paidParts).toBe(0); // @req REQ-GJ-105
    expect(out.state.resources.parts).toBe(500); // @req REQ-GJ-105
  });
});

describe('Forschung: Rang 1 sofort, Rang 2 ueber Nacht (REQ-GJ-105)', () => {
  it('Rangkarte des Graphen: 1 -> 1, 2/3 -> 2, 4 -> 3, 5 -> 4, 6 -> 5', () => {
    expect(researchRankOf(1)).toBe(1); // @req REQ-GJ-105
    expect(researchRankOf(2)).toBe(2); // @req REQ-GJ-105
    expect(researchRankOf(3)).toBe(2); // @req REQ-GJ-105
    expect(researchRankOf(4)).toBe(3); // @req REQ-GJ-105
    expect(researchRankOf(5)).toBe(4); // @req REQ-GJ-105
    expect(researchRankOf(6)).toBe(5); // @req REQ-GJ-105
  });

  it('Knoten 1 (Rang 1) bleibt instant: Freischaltung + Spiegelliste im selben Schritt', () => {
    const out = purchaseResearch(withWallet(freshState(T_TODAY), 300, 40), 1);
    expect(out.purchased).toBe(true); // @req REQ-GJ-105
    expect(out.timing).toBe('instant'); // @req REQ-GJ-105
    expect(out.state.research[1]?.unlocked).toBe(true); // @req REQ-GJ-105
    expect(out.state.researchCompleted).toEqual([1]); // @req REQ-GJ-105
    expect(out.state.pendingConstruction).toBeUndefined(); // @req REQ-GJ-105
  });

  it('Knoten 2 (Rang 2) reift ueber Nacht: beide Kosten fair, Wirkung UNVERAENDERT', () => {
    const out = purchaseResearch(withClock(withNode1Done(withWallet(freshState(T_TODAY), 800, 100))), 2);
    expect(out.timing).toBe('overnight'); // @req REQ-GJ-105
    expect(out.purchased).toBe(false); // @req REQ-GJ-105 — noch nichts benutzbar
    expect(out.reason).toBe('queuedOvernight'); // @req REQ-GJ-105
    expect(out.paidParts).toBe(250); // @req REQ-GJ-105 — fair sofort
    expect(out.paidStardust).toBe(30); // @req REQ-GJ-105 — rabattfrei sofort
    expect(out.state.resources.parts).toBe(550); // @req REQ-GJ-105
    expect(out.state.resources.stardust).toBe(70); // @req REQ-GJ-105
    expect(out.state.research[2]?.unlocked).toBe(false); // @req REQ-GJ-105 — NICHT sofort
    expect(out.state.researchCompleted).toEqual([1]); // @req REQ-GJ-105
    expect(out.state.pendingConstruction).toEqual({
      kind: 'research', // @req REQ-GJ-105
      refId: '2', // @req REQ-GJ-105 — Knoten-Id als String
      targetLevel: 2, // @req REQ-GJ-105 — schema-festes Feld traegt hier die Knoten-Id
      bookedAtDayKey: ISO_TODAY, // @req REQ-GJ-105
      readyAtDate: ISO_TOMORROW, // @req REQ-GJ-105
    });
  });

  it('Zweiter Forschungs-Gross-Ausbau waehrend laufendem Bau: inert, Wallet unberuehrt', () => {
    const busy = withPending(withNode1Done(withWallet(freshState(T_TODAY), 800, 100)), 'station', 'generator', 2);
    const out = purchaseResearch(busy, 2);
    expect(out.state).toBe(busy); // @req REQ-GJ-105 — null Diff per Referenz
    expect(out.purchased).toBe(false); // @req REQ-GJ-105
    expect(out.reason).toBe('constructionBusy'); // @req REQ-GJ-105
    expect(out.paidParts).toBe(0); // @req REQ-GJ-105
    expect(out.paidStardust).toBe(0); // @req REQ-GJ-105
    expect(out.state.resources.parts).toBe(800); // @req REQ-GJ-105
    expect(out.state.resources.stardust).toBe(100); // @req REQ-GJ-105
  });
});

describe('Abnahme: reif schaltet frei, unreif schlaeft, doppelt schlaeft (REQ-GJ-105)', () => {
  it('Claim VOR readyAtDate: inert (Referenz identisch), Selektor sagt nein', () => {
    const booked = withClock(withPending(withWallet(freshState(T_TODAY), 100), 'station', 'generator', 2));
    expect(hasClaimableConstruction(booked)).toBe(false); // @req REQ-GJ-105
    const out = claimFinishedConstruction(booked, T_TODAY);
    expect(out.claimed).toBe(false); // @req REQ-GJ-105
    expect(out.state).toBe(booked); // @req REQ-GJ-105 — null Diff
    expect(out.state.pendingConstruction).toEqual(booked.pendingConstruction); // @req REQ-GJ-105 — Posten bleibt
  });

  it('Claim AM readyAtDate: Stufe aktiv, Queue leer, ZWEITER Claim inert (idempotent)', () => {
    const booked = withClock(withPending(withWallet(freshState(T_TODAY), 100), 'station', 'generator', 2));
    expect(hasClaimableConstruction(withClock(booked, isoAt(1)))).toBe(true); // @req REQ-GJ-105 — Folgetag erreicht
    const first = claimFinishedConstruction(booked, T_TOMORROW);
    expect(first.claimed).toBe(true); // @req REQ-GJ-105
    expect(first.kind).toBe('station'); // @req REQ-GJ-105
    expect(first.refId).toBe('generator'); // @req REQ-GJ-105
    expect(first.targetLevel).toBe(2); // @req REQ-GJ-105
    expect(first.state.stations.generator.level).toBe(2); // @req REQ-GJ-105
    expect(first.state.pendingConstruction).toBeNull(); // @req REQ-GJ-105 — Slot geleert
    const second = claimFinishedConstruction(first.state, T_TOMORROW + DAY_MS);
    expect(second.claimed).toBe(false); // @req REQ-GJ-105 — idempotent
    expect(second.state).toBe(first.state); // @req REQ-GJ-105 — null Diff
  });

  it('Research-Claim am Folgetag: Knoten frei, Spiegelliste gepflegt, Slot leer', () => {
    const booked = withClock(withPending(withNode1Done(freshState(T_TODAY)), 'research', '2', 2));
    const out = claimFinishedConstruction(booked, T_TOMORROW);
    expect(out.claimed).toBe(true); // @req REQ-GJ-105
    expect(out.kind).toBe('research'); // @req REQ-GJ-105
    expect(out.refId).toBe('2'); // @req REQ-GJ-105
    expect(out.state.research[2]?.unlocked).toBe(true); // @req REQ-GJ-105
    expect(out.state.researchCompleted).toEqual([1, 2]); // @req REQ-GJ-105 — aufsteigend gepflegt
    expect(out.state.pendingConstruction).toBeNull(); // @req REQ-GJ-105
  });

  it('Korrupte refIds bleiben wirkungslos (Defensiv-Naht, kein Brick)', () => {
    const ghostStation = withPending(freshState(T_TODAY), 'station', 'phantom-wing', 5, ISO_TODAY);
    const ghostTry = claimFinishedConstruction(ghostStation, T_TODAY);
    expect(ghostTry.claimed).toBe(false); // @req REQ-GJ-105
    expect(ghostTry.state).toBe(ghostStation); // @req REQ-GJ-105
    const ghostResearch = withPending(freshState(T_TODAY), 'research', 'nicht-eine-zahl', 9, ISO_TODAY);
    const ghostTry2 = claimFinishedConstruction(ghostResearch, T_TODAY);
    expect(ghostTry2.claimed).toBe(false); // @req REQ-GJ-105
    expect(ghostTry2.state).toBe(ghostResearch); // @req REQ-GJ-105
  });

  it('applyStationLevel zieht die Kapitel-Gates nach (ch1 zahlt direkt am Seam)', () => {
    const lifted = applyStationLevel(freshState(T_TODAY), 'generator', 1, T_TODAY);
    expect(lifted.chapters[0]?.achieved).toBe(true); // @req REQ-GJ-105 — Gate im selben Schritt
    expect(lifted.chapterBonusPaid).toContain(1); // @req REQ-GJ-105
    expect(lifted.resources.parts).toBe(50); // @req REQ-GJ-105 — ch1-Bonus direkt gebucht
    expect(lifted.resources.cells).toBe(5); // @req REQ-GJ-105 — 3 Start + 2 Bonus
  });
});

describe('Uhr-Bridge und Reload: die Folgetag-Reifung folgt NUR der Bridge (REQ-GJ-105, REQ-GJ-106)', () => {
  it('buildPendingConstruction liest die Bridge: booked = Bridgetag, ready = Bridgemorgen', () => {
    const bridged = buildPendingConstruction({ simClockIso: isoAt(3) }, 'station', 'droneDock', 2);
    const bridgeNow = new Date(T_TODAY + 3 * DAY_MS).getTime();
    expect(bridged.bookedAtDayKey).toBe(todayKeyOf(bridgeNow)); // @req REQ-GJ-105, REQ-GJ-106
    expect(bridged.readyAtDate).toBe(tomorrowKeyOf(bridgeNow)); // @req REQ-GJ-105, REQ-GJ-106
  });

  it('Store-Journey: Buchung an Tag X (Bridge) -> Claim vorher inert -> Tageswechsel -> Abnahme + Event', () => {
    // Preset: Generator bereits Stufe 1 (ch1 verbraucht), Bridge im Blob.
    const seeded = withWallet(
      withClock(applyStationLevel(withWallet(freshState(T_TODAY), 400), 'generator', 1, T_TODAY)),
      400,
    );
    const preset = { [VENTURE_SAVE_KEY]: serializeVentureState(seeded) };
    const store = makeStore(preset);
    store.actions.setSimClock(isoAt(0)); // @req REQ-GJ-106 — Bridge regiert ab jetzt
    const up = store.actions.stationUpgrade('generator');
    expect(up.timing).toBe('overnight'); // @req REQ-GJ-105 — Stufe 1 -> 2
    expect(up.paidParts).toBe(COST_GEN_LVL1); // @req REQ-GJ-105
    let snap = store.getSnapshot();
    expect(snap.stations.generator.level).toBe(1); // @req REQ-GJ-105
    expect(snap.resources.parts).toBe(400 - COST_GEN_LVL1); // @req REQ-GJ-105
    expect(snap.pendingConstruction?.readyAtDate).toBe(ISO_TOMORROW); // @req REQ-GJ-105
    expect(store.drainStageEvents()).toEqual([]); // @req REQ-GJ-105 — Buchung queut keinen Moment
    const early = store.actions.claimFinishedConstruction();
    expect(early.claimed).toBe(false); // @req REQ-GJ-105 — noch unreif
    expect(store.getSnapshot().pendingConstruction?.readyAtDate).toBe(ISO_TOMORROW); // @req REQ-GJ-105 — null Diff
    store.actions.setSimClock(isoAt(1)); // @req REQ-GJ-106 — NUR die Bridge dreht den Tag (deps.now bleibt fix)
    expect(hasClaimableConstruction(store.getSnapshot())).toBe(true); // @req REQ-GJ-105, REQ-GJ-106
    const claim = store.actions.claimFinishedConstruction();
    expect(claim.claimed).toBe(true); // @req REQ-GJ-105
    snap = store.getSnapshot();
    expect(snap.stations.generator.level).toBe(2); // @req REQ-GJ-105
    expect(snap.pendingConstruction).toBeNull(); // @req REQ-GJ-105
    expect(snap.resources.parts).toBe(400 - COST_GEN_LVL1); // @req REQ-GJ-105 — keine Doppelladung
    const events = store.drainStageEvents();
    expect(events).toHaveLength(1); // @req REQ-GJ-105
    expect(events[0]).toMatchObject({
      key: 'constructionFinished', // @req REQ-GJ-105
      kind: 'station', // @req REQ-GJ-105
      refId: 'generator', // @req REQ-GJ-105
      targetLevel: 2, // @req REQ-GJ-105
    });
    expect(store.drainStageEvents()).toEqual([]); // @req REQ-GJ-105 — Kanal entleert
    const again = store.actions.claimFinishedConstruction();
    expect(again.claimed).toBe(false); // @req REQ-GJ-105 — idempotent im Store
    store.dispose();
  });

  it('Reload-Simulation: serialize -> parse -> Claim klappt weiter (v4-Roundtrip)', () => {
    const grown = withWallet(
      withClock(applyStationLevel(withWallet(freshState(T_TODAY), 300), 'generator', 1, T_TODAY)),
      300,
    );
    const booked = stationUpgrade(grown, 'generator', T_TODAY).state;
    expect(booked.pendingConstruction).toBeDefined(); // @req REQ-GJ-105 — Voraussetzung
    const parsed = parseVentureSave(serializeVentureState(booked));
    expect(parsed).not.toBeNull(); // @req REQ-GJ-105
    expect(parsed?.pendingConstruction).toEqual(booked.pendingConstruction); // @req REQ-GJ-105 — Slot reist mit
    const revived = claimFinishedConstruction(parsed as VentureState, T_TOMORROW);
    expect(revived.claimed).toBe(true); // @req REQ-GJ-105
    expect(revived.state.stations.generator.level).toBe(2); // @req REQ-GJ-105
    expect(revived.state.pendingConstruction).toBeNull(); // @req REQ-GJ-105
  });
});
