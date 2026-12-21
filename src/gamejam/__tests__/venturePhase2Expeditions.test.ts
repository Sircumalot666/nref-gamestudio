// venturePhase2Expeditions — Abnahme der Expeditions-Engine W3 (REQ-GJ-65):
// (a) Preconditions: alle vier Ablehnungen einzeln, typisiert, freundlich,
//     null Zustandsaenderung. (b) startExpedition: Launch-Tick in EINEM
//     Commit, Reload-Mitte-im-Flug ohne Refund. (c) Ankunft: eta im Tick-
//     UND Load-Pfad exakt 1x (idempotent). (d) openCrate: Atomaritaet,
//     Determinismus (gleicher Save + Seq), Relikt-Uniqueness, Pool-
//     Erschoepfung => Bauteile-Fallback, ch2 genau 1x, KEIN Vorab-Spoiler.
//     // @req REQ-GJ-65

import { describe, expect, it } from 'vitest';
import {
  arriveIfDue,
  getStartDenials,
  openCrate,
  startExpedition,
} from '../engine/venture/expeditions.ts';
import { deriveBonuses } from '../engine/venture/derived.ts';
import { hashInt } from '../engine/venture/hash.ts';
import {
  loadVentureState,
  serializeVentureState,
  VENTURE_SAVE_KEY,
} from '../persistence/ventureSave.ts';
import type { ExpeditionsState, RelicId, SectorId, VentureState } from '../engine/ventureTypes.ts';
import { freshState, memoryStorage, T_TODAY } from './ventureTestUtils.ts';

/** 1 Sekunde in Millisekunden — mathematische Einheit. */
const SEC = 1000;

function withExpedition(state: VentureState, patch: Partial<ExpeditionsState>): VentureState {
  return { ...state, expedition: { ...state.expedition, ...patch } };
}

function withCells(state: VentureState, cells: number): VentureState {
  return { ...state, resources: { ...state.resources, cells } };
}

function withDock(state: VentureState, level: number): VentureState {
  return { ...state, stations: { ...state.stations, droneDock: { level } } };
}

function withProjector(state: VentureState, level: number): VentureState {
  return { ...state, stations: { ...state.stations, starProjector: { level } } };
}

function withRelics(state: VentureState, ...relics: RelicId[]): VentureState {
  return { ...state, relics: [...relics] };
}

/** Gestarteter s1-Flug (Zellen 3 -> 2, eta +20 s, Faktor 1). */
function launchedS1(nowMs: number): VentureState {
  return startExpedition(freshState(nowMs), 's1', nowMs).state;
}

/** Gelandete s1-Kiste (Kiste auf dem Pad, Evidenz 1). */
function crateReadyS1(nowMs: number): VentureState {
  return arriveIfDue(launchedS1(nowMs), nowMs + 20 * SEC).state;
}

// --- (a) Preconditions: typisierte, freundliche Ablehnungen ------------------------

describe('getStartDenials: alle vier Ablehnungen (REQ-GJ-65)', () => {
  it('Dock-Stufe zu niedrig: NUR dockLevel, Sektor + beide Stufen im Klartext', () => {
    // s3 braucht Dock 4; 3 Energiezellen reichen fuer die 3 Zellen-Kosten.
    const denials = getStartDenials(withDock(freshState(T_TODAY), 0), 's3', T_TODAY);
    expect(denials).toHaveLength(1);
    expect(denials[0].kind).toBe('dockLevel');
    if (denials[0].kind === 'dockLevel') {
      expect(denials[0].sectorName).toBe('Relais-Turm');
      expect(denials[0].requiredDockLevel).toBe(4);
      expect(denials[0].dockLevel).toBe(0);
      expect(denials[0].text).toContain('Relais-Turm');
      expect(denials[0].text).toContain('4');
    }
  });

  it('Energiezellen zu wenig: NUR cells, Kosten via costWithLightDay (floor, mindestens 1)', () => {
    const denials = getStartDenials(withCells(freshState(T_TODAY), 0), 's1', T_TODAY);
    expect(denials).toHaveLength(1);
    expect(denials[0].kind).toBe('cells');
    if (denials[0].kind === 'cells') {
      expect(denials[0].cost).toBe(1);
      expect(denials[0].available).toBe(0);
    }
    // Leichter Tag halbiert: s2 kostet 2 -> max(1, floor(1)) = 1.
    const light = getStartDenials(withDock(withCells({ ...freshState(T_TODAY), lighterDay: true }, 0), 2), 's2', T_TODAY);
    expect(light[0].kind).toBe('cells');
    if (light[0].kind === 'cells') expect(light[0].cost).toBe(1);
  });

  it('Grenzfall: Zellen EXACT gleich Kosten => KEINE Ablehnung', () => {
    expect(getStartDenials(withCells(freshState(T_TODAY), 1), 's1', T_TODAY)).toHaveLength(0);
  });

  it('Laufender Flug: NUR flightRunning mit Restzeit >= 0', () => {
    const state = withExpedition(freshState(T_TODAY), {
      status: 'away',
      sectorId: 's1',
      launchedAtMs: T_TODAY,
      etaMs: T_TODAY + 12_000,
    });
    const denials = getStartDenials(state, 's1', T_TODAY + 1000);
    expect(denials).toHaveLength(1);
    expect(denials[0].kind).toBe('flightRunning');
    if (denials[0].kind === 'flightRunning') {
      expect(denials[0].remainingMs).toBe(11_000);
    }
  });

  it('Kisten-Pad belegt: NUR crateReady (exakt EINE Kiste — LEKTION cratePadBusy)', () => {
    const state = withExpedition(freshState(T_TODAY), {
      status: 'crateReady',
      sectorId: 's1',
      launchedAtMs: T_TODAY,
      etaMs: T_TODAY,
    });
    const denials = getStartDenials(state, 's1', T_TODAY);
    expect(denials).toHaveLength(1);
    expect(denials[0].kind).toBe('crateReady');
  });

  it('Kombination: Dock UND Zellen => beide Gruende, stabile Reihenfolge', () => {
    const denials = getStartDenials(withCells(withDock(freshState(T_TODAY), 1), 0), 's2', T_TODAY);
    expect(denials.map((d) => d.kind)).toEqual(['dockLevel', 'cells']);
  });

  it('Ablehnung aendert den Zustand NICHT (Referenz-Stabilitaet, startExpedition = No-Op)', () => {
    const state = withCells(freshState(T_TODAY), 0);
    const out = startExpedition(state, 's1', T_TODAY);
    expect(out.state).toBe(state);
    expect(out.started).toBe(false);
    expect(out.paidCells).toBe(0);
    expect(out.etaMs).toBeNull();
    expect(out.denials).toHaveLength(1);
    expect(out.denials[0].kind).toBe('cells');
  });

  it('Unbekannter Sektor: typisierte defensive Ablehnung ohne Abzug', () => {
    const denials = getStartDenials(freshState(T_TODAY), 's9' as SectorId, T_TODAY);
    expect(denials).toHaveLength(1);
    expect(denials[0].kind).toBe('unknownSector');
  });
});

// --- (b) startExpedition: Launch-Tick ----------------------------------------------

describe('startExpedition: Launch-Tick (REQ-GJ-65)', () => {
  it('Zellenabzug + launchedAtMs/etaMs in EINEM Commit (Diff-Assert)', () => {
    const before = freshState(T_TODAY);
    const out = startExpedition(before, 's1', T_TODAY);
    expect(out.started).toBe(true);
    expect(out.denials).toHaveLength(0);
    expect(out.paidCells).toBe(1);
    expect(out.state).not.toBe(before);
    expect(out.state.resources.cells).toBe(2); // 3 - 1
    expect(out.state.expedition).toEqual({
      status: 'away',
      sectorId: 's1',
      launchedAtMs: T_TODAY,
      etaMs: T_TODAY + 20_000,
      crateSeq: 0,
    });
    // EIN Commit: alle anderen Kanaele unberuehrt (kein Zwischenstand).
    expect(out.state.resources.parts).toBe(before.resources.parts);
    expect(out.state.resources.stardust).toBe(before.resources.stardust);
    expect(out.state.chapterEvidence).toEqual(before.chapterEvidence);
  });

  it('Flugzeit-Faktor: Dock-Stufe 3 => eta = Start + floor(20 s · 0,82) = +16 400 ms', () => {
    // Handgerechnet: 1 − 0,06 · 3 = 0,82; 20 000 ms · 0,82 = 16 400 ms exakt.
    const out = startExpedition(withDock(freshState(T_TODAY), 3), 's1', T_TODAY);
    expect(out.etaMs).toBe(T_TODAY + 16_400);
    expect(out.state.expedition.etaMs).toBe(T_TODAY + 16_400);
  });

  it('Leichter Tag halbiert die Zellen-Kosten (floor, mindestens 1): s2 -> 1', () => {
    const state = withDock(withCells({ ...freshState(T_TODAY), lighterDay: true }, 1), 2);
    const out = startExpedition(state, 's2', T_TODAY);
    expect(out.started).toBe(true);
    expect(out.paidCells).toBe(1);
    expect(out.state.resources.cells).toBe(0);
  });

  it('Reload mitten im Flug: away bleibt, Zeitstempel exakt, KEINE Zellen-Rueckgabe', () => {
    // negatives Refund-Assert: nach dem Neuaufbau bleiben die Zellen ABGEZOGEN.
    const flying = startExpedition(freshState(T_TODAY), 's1', T_TODAY).state;
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(flying) });
    const reloaded = loadVentureState(storage, T_TODAY + 5_000);
    // Fokus-Felder sind bewusst EPHEMER (nicht Teil des v4-Saves) — der
    // RoundTrip vergleicht die persistierbare Projektion.
    const { focusActive, focusTaskId, ...persistableFlying } = flying;
    expect(reloaded).toEqual(persistableFlying); // vollstaendiger RoundTrip
    expect(reloaded.expedition.status).toBe('away');
    expect(reloaded.expedition.launchedAtMs).toBe(T_TODAY);
    expect(reloaded.expedition.etaMs).toBe(T_TODAY + 20_000);
    expect(reloaded.resources.cells).toBe(2); // NICHT 3 — kein Refund, kein Verdampfen
  });

  it('Doppel-Start waehrend des Flugs: flightRunning-Ablehnung, kein zweiter Abzug', () => {
    const flying = launchedS1(T_TODAY);
    const out = startExpedition(flying, 's1', T_TODAY + 1000);
    expect(out.started).toBe(false);
    expect(out.state).toBe(flying);
    expect(out.state.resources.cells).toBe(2);
    expect(out.denials.map((d) => d.kind)).toEqual(['flightRunning']);
  });
});

// --- (c) Ankunft: reine Zeitstempel-Domain -----------------------------------------

describe('arriveIfDue: Ankunft im Tick- und Load-Pfad (REQ-GJ-65)', () => {
  it('eta abgelaufen im TICK-Pfad: crateReady exakt 1x, Evidenz + Sektor einmal', () => {
    const flying = launchedS1(T_TODAY);
    const first = arriveIfDue(flying, T_TODAY + 20_000);
    expect(first.arrived).toBe(true);
    expect(first.state.expedition.status).toBe('crateReady');
    expect(first.state.chapterEvidence.expeditionsCompleted).toBe(1);
    expect(first.state.chapterEvidence.sectorsFlown).toEqual(['s1']);
    expect(first.state.resources).toEqual(flying.resources); // KEIN Vorab-Spoiler
    // Idempotenz: zweite Pruefung ist No-Op, Evidenz bleibt exakt 1.
    const second = arriveIfDue(first.state, T_TODAY + 21_000);
    expect(second.arrived).toBe(false);
    expect(second.state).toBe(first.state);
    expect(second.state.chapterEvidence.expeditionsCompleted).toBe(1);
  });

  it('eta abgelaufen im LOAD-Pfad: Store-Neuaufbau landet die Kiste exakt 1x', () => {
    const flying = launchedS1(T_TODAY);
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(flying) });
    const loaded = loadVentureState(storage, T_TODAY + 60_000);
    expect(loaded.expedition.status).toBe('away'); // Laden allein landet nicht
    const landed = arriveIfDue(loaded, T_TODAY + 60_000);
    expect(landed.arrived).toBe(true);
    expect(landed.state.expedition.status).toBe('crateReady');
    const again = arriveIfDue(landed.state, T_TODAY + 61_000);
    expect(again.arrived).toBe(false);
    expect(again.state.chapterEvidence.expeditionsCompleted).toBe(1);
  });

  it('Vor der Zeit und im Leerlauf: No-Op mit Referenz-Stabilitaet', () => {
    expect(arriveIfDue(launchedS1(T_TODAY), T_TODAY + 19_999)).toEqual({
      state: launchedS1(T_TODAY),
      arrived: false,
    });
    const idle = freshState(T_TODAY);
    expect(arriveIfDue(idle, T_TODAY + 999_999).arrived).toBe(false);
  });

  it('Gleicher Sektor zweimal geflogen: sectorsFlown bleibt je einmal', () => {
    let state = crateReadyS1(T_TODAY);
    state = openCrate(state, T_TODAY + 25_000).state; // Pad frei, Seq 1
    state = startExpedition(state, 's1', T_TODAY + 30_000).state;
    state = arriveIfDue(state, T_TODAY + 50_000).state;
    expect(state.chapterEvidence.sectorsFlown).toEqual(['s1']);
    expect(state.chapterEvidence.expeditionsCompleted).toBe(2);
  });

  it('KEIN Vorab-Spoiler: Flug/Kiste tragen KEINE Belohnungsdaten nach aussen', () => {
    const fresh = freshState(T_TODAY);
    const flying = startExpedition(fresh, 's1', T_TODAY).state;
    const landed = arriveIfDue(flying, T_TODAY + 20_000).state;
    // Vor dem OEffnen bewegt sich ausser dem Launch-Abzug KEIN Ertragskanal.
    expect(landed.resources).toEqual({ ...fresh.resources, cells: fresh.resources.cells - 1 });
    expect(landed.inventory).toEqual(fresh.inventory);
    expect(landed.relics).toEqual(fresh.relics);
    // Die Expeditions-Daten sind reine Zeitstempel: null Loot-Felder im Objekt.
    expect(Object.keys(landed.expedition).sort()).toEqual(
      ['crateSeq', 'etaMs', 'launchedAtMs', 'sectorId', 'status'],
    );
  });
});

// --- (d) openCrate: atomare Kisten-Zeremonie ---------------------------------------

describe('openCrate: Atomaritaet + Determinismus (REQ-GJ-65)', () => {
  it('Atomaritaet: Roll + Buchung + Seq++ + idle + ch2-Evidenz in EINER Transaktion', () => {
    const state = crateReadyS1(T_TODAY);
    const frozen = structuredClone(state);
    const out = openCrate(state, T_TODAY + 25_000);
    expect(out.opened).toBe(true);
    // Zwischenstands-Beweis: der INPUT bleibt unberuehrt (reine Funktion).
    expect(state).toEqual(frozen);
    // ALLE Kanaele gleichzeitig im Ergebnis: Ressourcen, Inventar (nur der
    // ch2-Grant: +1 Kupferspule, +1 Messing-Ritzel), Evidenz, Journal, Pad.
    expect(out.state.expedition).toEqual({
      status: 'idle',
      sectorId: null,
      launchedAtMs: null,
      etaMs: null,
      crateSeq: 1,
    });
    expect(out.state.chapterEvidence.cratesOpened).toBe(1);
    expect(out.state.resources.parts).toBe(out.loot?.parts ?? 0);
    expect(out.state.inventory.kupferspule).toBe(1);
    expect(out.state.inventory.messingRitzel).toBe(1);
    const grant = out.state.chapterGrants.find((g) => g.chapter === 2);
    expect(grant?.materialized).toBe(true);
    expect(out.state.chapters[1].achieved).toBe(true);
  });

  it('Seed-Pin: s1-Beute folgt exakt dem Journal-Vertrag (Save-Seed lastSeenMs:Seq:i)', () => {
    // Handgerechnet mit FNV-1a: seed '1797498000000:0' — [0] Bauteil-Basis
    // 40 + d0 % 31 = 40; [1]/[2] Material-Chancen 55 %/45 % verfehlen beide;
    // s1 hat keinen Sternenstaub-Kanal und 0 % Relikt-Chance.
    const state = crateReadyS1(T_TODAY);
    const out = openCrate(state, T_TODAY + 25_000);
    expect(out.loot).toEqual({ parts: 40, materials: {}, stardust: 0, relic: null });
    // White-Box: identische Formel aus dem Journal-Vertrag.
    const d0 = hashInt(`${T_TODAY}:0:0`);
    const d1 = hashInt(`${T_TODAY}:0:1`);
    const d2 = hashInt(`${T_TODAY}:0:2`);
    expect(out.loot?.parts).toBe(40 + (d0 % 31));
    expect(out.loot?.materials).toEqual(
      d1 % 10_000 < 5_500 ? { kupferspule: 1 } : {},
    );
    expect(d2 % 10_000).toBeGreaterThanOrEqual(4_500); // Ritzel-Chance verfehlt
  });

  it('Determinismus: gleicher Save + gleicher Seq => gleiche Beute (100 Rollouts)', () => {
    const state = crateReadyS1(T_TODAY);
    const first = openCrate(state, T_TODAY + 25_000);
    for (let i = 0; i < 100; i += 1) {
      const repeat = openCrate(structuredClone(state), T_TODAY + 25_000 + i);
      expect(repeat.loot).toEqual(first.loot);
      expect(repeat.state.resources).toEqual(first.state.resources);
      expect(repeat.state.inventory).toEqual(first.state.inventory);
      expect(repeat.state.expedition.crateSeq).toBe(1);
    }
    // Gleicher Save (serialisiert) + gleicher Seq => gleiche Ziehung.
    const storage = memoryStorage({ [VENTURE_SAVE_KEY]: serializeVentureState(state) });
    const reloaded = loadVentureState(storage, T_TODAY + 26_000);
    expect(openCrate(reloaded, T_TODAY + 26_000).loot).toEqual(first.loot);
  });

  it('Relikt-Chance + rareChanceBonus: s4-Beute mit Relikt aus dem Restpool', () => {
    // Seed-Suche (deterministisch): lastSeenMs = T_TODAY + 3 laesst die
    // s4-Relikt-Chance (25 % + 10 % · Projektor-Stufe 3) treffen.
    const now = T_TODAY + 3;
    let state = withProjector(withDock(freshState(now), 6), 3);
    state = { ...state, lastSeenMs: now };
    state = withExpedition(state, { status: 'crateReady', sectorId: 's4', launchedAtMs: now, etaMs: now });
    const out = openCrate(state, now + SEC);
    const boni = deriveBonuses(state);
    expect(boni.rareChanceBonus).toBeCloseTo(0.3, 12); // 10 % · Projektor 3
    expect(out.opened).toBe(true);
    // Handgerechnet: Basis 365 Bauteile, Staub floor(10 · 1,3) = 13, Pool-
    // Position d4 % 6 = 5 => 'plaid' (Restpool frisch, ohne Ehren-Relikt).
    expect(out.loot).toEqual({ parts: 365, materials: { aetherLinse: 1 }, stardust: 13, relic: 'plaid' });
    expect(out.state.relics).toEqual(['plaid']);
    expect(out.state.resources.stardust).toBe(13);
    expect(out.state.resources.parts).toBe(365);
  });

  it('Relikt-Uniqueness: besessene Relikte taugen NIE als Beute (Restpool ohne Duplikat)', () => {
    // Alle Loot-Relikte ausser kupferKompass sind bereits im Regal: der
    // Restpool hat genau EIN Element — jede Pool-Position zieht genau dieses.
    const now = T_TODAY + 3;
    const owned: RelicId[] = ['bernsteinPrisma', 'pflanzenterrarium', 'sternenkarte', 'uhrwerk', 'plaid'];
    let state = withRelics(withDock(freshState(now), 6), ...owned);
    state = { ...state, lastSeenMs: now };
    state = withExpedition(state, { status: 'crateReady', sectorId: 's4', launchedAtMs: now, etaMs: now });
    const out = openCrate(state, now + SEC);
    expect(out.loot?.relic).toBe('kupferKompass');
    expect(out.state.relics).toHaveLength(6);
  });

  it('Pool erschoepft => Bauteile-Fallback statt Relikt', () => {
    // Alle 6 Loot-Relikte (plus Ehren-Relikt, das nie Beute sein kann) sind
    // besessen: Die Relikt-Chance trifft, der Restpool ist leer — die
    // Ziehung faellt als zusaetzliche Bauteil-Ziehung aus der s4-Spanne
    // zurueck. Kupfer-Kompass im Regal faltet die Beute mit 1,10 (LEKTION
    // P3: EINE Rundungsstelle an der Buchungsgrenze je Ziehung).
    const now = T_TODAY + 3;
    const owned: RelicId[] = [
      'kupferKompass',
      'bernsteinPrisma',
      'pflanzenterrarium',
      'sternenkarte',
      'uhrwerk',
      'plaid',
      'ehrenRelikt',
    ];
    let state = withRelics(withDock(freshState(now), 6), ...owned);
    state = { ...state, lastSeenMs: now };
    state = withExpedition(state, { status: 'crateReady', sectorId: 's4', launchedAtMs: now, etaMs: now });
    const out = openCrate(state, now + SEC);
    const boni = deriveBonuses(state);
    expect(boni.expeditionLootFactor).toBeCloseTo(1.1, 12); // Kupfer-Kompass
    expect(out.opened).toBe(true);
    expect(out.loot?.relic).toBeNull();
    expect(out.state.relics).toHaveLength(7); // kein neues Relikt
    // Fallback = zusaetzliche Ziehung aus der Bauteil-Spanne [280..450],
    // gefaltet wie der Haupt-Bauteil-Kanal (Journal-Positionen 0 und 4).
    const fold = boni.expeditionLootFactor * boni.totalYieldFactor;
    const baseParts = Math.floor((280 + (hashInt(`${now}:0:0`) % 171)) * fold);
    const fallbackParts = Math.floor((280 + (hashInt(`${now}:0:4`) % 171)) * fold);
    expect(out.loot?.parts).toBe(baseParts + fallbackParts);
    expect(Number.isInteger(out.loot?.parts)).toBe(true);
  });

  it('ch2-Verbuchung genau 1x: der zweite Flug vergibt keinen zweiten Grant', () => {
    let state = crateReadyS1(T_TODAY);
    state = openCrate(state, T_TODAY + 25_000).state;
    expect(state.chapterGrants).toHaveLength(1);
    const grant = state.chapterGrants[0];
    expect(grant.chapter).toBe(2);
    expect(grant.materialized).toBe(true);
    const ch2 = state.chapters[1];
    expect(ch2.achieved).toBe(true);
    const achievedAt = ch2.achievedAtMs;

    // Zweiter Flug: Beute ohne zweiten Grant, ch2-Zeitstempel unangetastet.
    const kupferBefore = state.inventory.kupferspule;
    state = startExpedition(state, 's1', T_TODAY + 30_000).state;
    state = arriveIfDue(state, T_TODAY + 50_000).state;
    state = openCrate(state, T_TODAY + 51_000).state;
    expect(state.chapterGrants).toHaveLength(1);
    expect(state.chapters[1].achievedAtMs).toBe(achievedAt);
    const lootKupfer = hashInt(`${state.lastSeenMs}:1:1`) % 10_000 < 5_500 ? 1 : 0;
    expect(state.inventory.kupferspule).toBe(kupferBefore + lootKupfer);
  });

  it('Doppel-OEffnen: No-Op — Pad frei, Seq/Beute unangetastet', () => {
    const opened = openCrate(crateReadyS1(T_TODAY), T_TODAY + 25_000).state;
    const again = openCrate(opened, T_TODAY + 26_000);
    expect(again.opened).toBe(false);
    expect(again.loot).toBeNull();
    expect(again.state).toBe(opened);
  });

  it('Ganzzahl-Disziplin: das serialisierte Ergebnis enthaelt keinen Dezimalpunkt', () => {
    let state = crateReadyS1(T_TODAY);
    state = openCrate(state, T_TODAY + 25_000).state;
    expect(serializeVentureState(state)).not.toMatch(/\d\.\d/);
  });
});
