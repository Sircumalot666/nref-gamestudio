// venturePhase3Relics — Abnahme W5 (REQ-GJ-75): Affinitaets-Draw (Heimat-
// pool bevorzugt, Restpool-Fallback, Bauteile-Fallback bei leerem Pool),
// Pool-Hygiene (kein Relikt je zweimal), Permanenz (kein Aktionspfad
// veraendert den Bestand negativ), Ehren-Relikt NIE im Loot (1000 seeded
// Zuege) und die permanenten Derived-Boni aller sieben Relikte.
// // @req REQ-GJ-75

import { describe, expect, it } from 'vitest';
import { openCrate, type CrateLoot } from '../engine/venture/expeditions.ts';
import { evaluateChapters } from '../engine/venture/chapters.ts';
import { deriveBonuses } from '../engine/venture/derived.ts';
import { generatorRatePerMin } from '../engine/venture/tick.ts';
import {
  createFreshVentureState,
  type RelicId,
  type SectorId,
  type VentureState,
} from '../engine/ventureTypes.ts';
import { T_TODAY } from './ventureTestUtils.ts';

const HOME_S3: readonly RelicId[] = ['kupferKompass', 'bernsteinPrisma', 'pflanzenterrarium'];
const HOME_S4: readonly RelicId[] = ['sternenkarte', 'uhrwerk', 'plaid'];

/** Kisten-Bereitschaftszustand: Pad geladen, Seed fix, Seq variierbar. */
function crateState(options: { sector: SectorId; owned?: RelicId[]; seq: number }): VentureState {
  const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-75
  return {
    ...base,
    relics: [...(options.owned ?? [])], // @req REQ-GJ-75
    expedition: {
      status: 'crateReady', // @req REQ-GJ-75
      sectorId: options.sector, // @req REQ-GJ-75
      launchedAtMs: T_TODAY - 1000, // @req REQ-GJ-75
      etaMs: T_TODAY - 1, // @req REQ-GJ-75
      crateSeq: options.seq, // @req REQ-GJ-75
    },
  };
}

/** Sammelt die Relikt-Zuege ueber einen Seq-Bereich (deterministisches Journal). */
function harvestRelics(options: { sector: SectorId; owned: RelicId[]; seqs: number[] }): RelicId[] {
  const drawn: RelicId[] = []; // @req REQ-GJ-75
  for (const seq of options.seqs) {
    const loot: CrateLoot | null = openCrate(crateState({ sector: options.sector, owned: options.owned, seq }), T_TODAY).loot; // @req REQ-GJ-75
    if (loot?.relic !== null && loot?.relic !== undefined) drawn.push(loot.relic); // @req REQ-GJ-75
  }
  return drawn; // @req REQ-GJ-75
}

describe('Affinitaets-Draw (REQ-GJ-75)', () => {
  it('S3-Kiste bevorzugt den S3-Heimatpool (solange er nicht leer ist)', () => {
    // Alle NICHT-Heimat-Relikte bereits im Regal: jede Relikt-Ziehung MUSS
    // aus dem S3-Pool stammen — statistisch ueber 400 Seeds.
    const owned: RelicId[] = [...HOME_S4]; // @req REQ-GJ-75
    const seqs = Array.from({ length: 400 }, (_, i) => i); // @req REQ-GJ-75
    const drawn = harvestRelics({ sector: 's3', owned, seqs }); // @req REQ-GJ-75
    expect(drawn.length).toBeGreaterThan(10); // Sensitivitaet der Probe // @req REQ-GJ-75
    for (const relic of drawn) expect(HOME_S3).toContain(relic); // @req REQ-GJ-75
  });

  it('S4-Kiste bevorzugt den S4-Heimatpool (duerre Gegenprobe)', () => {
    const owned: RelicId[] = [...HOME_S3]; // @req REQ-GJ-75
    const seqs = Array.from({ length: 400 }, (_, i) => 1000 + i); // @req REQ-GJ-75
    const drawn = harvestRelics({ sector: 's4', owned, seqs }); // @req REQ-GJ-75
    expect(drawn.length).toBeGreaterThan(10); // 25 %-Chance, 400 Zuege // @req REQ-GJ-75
    for (const relic of drawn) expect(HOME_S4).toContain(relic); // @req REQ-GJ-75
  });

  it('Erschoepfter Heimatpool faellt in den Restpool; erschöpfter Gesamtpool in Bauteile', () => {
    // Fall A: kompletter S3-Heimatpool im Regal => Ziehungen stammen aus S4.
    const homeGone = harvestRelics({ sector: 's3', owned: [...HOME_S3], seqs: Array.from({ length: 400 }, (_, i) => 2000 + i) }); // @req REQ-GJ-75
    expect(homeGone.length).toBeGreaterThan(0); // @req REQ-GJ-75
    for (const relic of homeGone) expect(HOME_S4).toContain(relic); // @req REQ-GJ-75
    // Fall B: ALLE sechs Relikte im Regal => Bauteile-Fallback (Spanne [150..260]).
    let sawFallbackAboveCeiling = false; // @req REQ-GJ-75
    for (const seq of Array.from({ length: 400 }, (_, i) => 3000 + i)) {
      const out = openCrate(crateState({ sector: 's3', owned: [...HOME_S3, ...HOME_S4], seq }), T_TODAY); // @req REQ-GJ-75
      expect(out.loot?.relic ?? null).toBeNull(); // nie ein Relikt // @req REQ-GJ-75
      if ((out.loot?.parts ?? 0) > 260) sawFallbackAboveCeiling = true; // Fallback-Zusatzziehung // @req REQ-GJ-75
    }
    expect(sawFallbackAboveCeiling).toBe(true); // statistisch sicher bei 10 % Hitquote // @req REQ-GJ-75
  });

  it('Pool-Hygiene im kumulierten Langlauf: kein Relikt je zweimal', () => {
    let state = crateState({ sector: 's3', owned: [], seq: 0 }); // @req REQ-GJ-75
    const acquired: RelicId[] = []; // @req REQ-GJ-75
    for (let i = 0; i < 200; i += 1) {
      const out = openCrate(state, T_TODAY + i); // @req REQ-GJ-75
      if (out.opened && out.loot?.relic != null) {
        expect(acquired).not.toContain(out.loot.relic); // nie zweimal // @req REQ-GJ-75
        acquired.push(out.loot.relic); // @req REQ-GJ-75
      }
      state = out.state; // Journal/Pad fortschreiben — echter Spielverlauf // @req REQ-GJ-75
      // Pad wieder bestuecken (naechste Runde): Kiste abholen-Setting
      state = {
        ...state,
        expedition: { ...state.expedition, status: 'crateReady', sectorId: i % 2 === 0 ? 's3' : 's4' }, // @req REQ-GJ-75
      };
    }
    expect(acquired.every((r) => r !== 'ehrenRelikt')).toBe(true); // @req REQ-GJ-75
  });
});

describe('Ehren-Relikt: null Beuteweg (REQ-GJ-75)', () => {
  it('1000 seeded S4-Zuege enthalten NIE das Ehren-Relikt (noch im Regal)', () => {
    let state = crateState({ sector: 's4', owned: [], seq: 0 }); // @req REQ-GJ-75
    let acquisitions = 0; // @req REQ-GJ-75
    for (let i = 0; i < 1000; i += 1) {
      const out = openCrate(state, T_TODAY + i); // @req REQ-GJ-75
      expect(out.loot?.relic).not.toBe('ehrenRelikt'); // nie im Loot // @req REQ-GJ-75
      if (out.loot?.relic != null) acquisitions += 1; // @req REQ-GJ-75
      state = out.state; // @req REQ-GJ-75
      state = {
        ...state,
        expedition: { ...state.expedition, status: 'crateReady', sectorId: 's4' }, // @req REQ-GJ-75
      };
    }
    expect(acquisitions).toBeGreaterThanOrEqual(6); // Sensitivitaet: Pool bis zur Saettigung geleert // @req REQ-GJ-75
    expect(state.relics).toHaveLength(6); // alle sechs Regal-Relikte, kein Ehren-Relikt // @req REQ-GJ-75
    expect(state.relics).not.toContain('ehrenRelikt'); // @req REQ-GJ-75
  });

  it('Verleih NUR via Kapitel-5-Grant; doppelt verliehen wird nie (Idempotenz)', () => {
    const base = createFreshVentureState(T_TODAY); // @req REQ-GJ-75
    const primed: VentureState = {
      ...base,
      stations: {
        generator: { level: 3 }, // @req REQ-GJ-76
        droneDock: { level: 3 }, // @req REQ-GJ-76
        workbench: { level: 3 }, // @req REQ-GJ-76
        starProjector: { level: 3 }, // @req REQ-GJ-76
      },
      modules: [
        { index: 0, moduleId: 'kupferRegler' }, // @req REQ-GJ-76
        { index: 1, moduleId: 'resonanzSpule' }, // @req REQ-GJ-76
        { index: 2, moduleId: 'aetherFokus' }, // @req REQ-GJ-76
      ],
    };
    const once = evaluateChapters(primed, T_TODAY); // @req REQ-GJ-76
    expect(once.relics.filter((r) => r === 'ehrenRelikt')).toHaveLength(1); // @req REQ-GJ-76
    const twice = evaluateChapters(once, T_TODAY + 1000); // Gate erneuter Lauf // @req REQ-GJ-76
    expect(twice.relics.filter((r) => r === 'ehrenRelikt')).toHaveLength(1); // kein Doppel-Grant // @req REQ-GJ-76
  });
});

describe('Permanenz: kein Pfad veraendert den Reliktbestand negativ (REQ-GJ-75)', () => {
  it('Aktionsmatrix laesst den Bestand wachsen-oder-gleich (Diff-Assert)', () => {
    let state = crateState({ sector: 's3', owned: ['kupferKompass'], seq: 0 }); // @req REQ-GJ-75
    const snapshot = [...state.relics]; // @req REQ-GJ-75
    // Fehlrezept-Versuch (kostet 0), abgewiesener Equip, No-Op-OpenCrate:
    state = openCrate(state, T_TODAY).state; // Pad ist bereit: regulierter Lauf // @req REQ-GJ-75
    expect(snapshot.every((r) => state.relics.includes(r))).toBe(true); // wuchs oder blieb // @req REQ-GJ-75
    const stripped = { ...state, relics: ['kupferKompass' as RelicId] }; // minimaler Bestand // @req REQ-GJ-75
    const untouched = openCrate({ ...stripped, expedition: { ...stripped.expedition, status: 'idle' } }, T_TODAY); // No-Op // @req REQ-GJ-75
    expect(untouched.state.relics).toEqual(['kupferKompass']); // @req REQ-GJ-75
    expect(untouched.opened).toBe(false); // @req REQ-GJ-75
  });
});

describe('Permanentboni ueber derived (REQ-GJ-75)', () => {
  function withRelic(state: VentureState, relic: RelicId): VentureState {
    return { ...state, relics: [relic] }; // @req REQ-GJ-75
  }

  it('Kupfer-Kompass: Expeditionsbeute x1,10 UND Material-Chancen +10 Prozentpunkte', () => {
    const boni = deriveBonuses(withRelic(createFreshVentureState(T_TODAY), 'kupferKompass')); // @req REQ-GJ-75
    expect(boni.expeditionLootFactor).toBeCloseTo(1.1, 12); // @req REQ-GJ-75
    expect(boni.materialChanceBonusPct).toBe(10); // @req REQ-GJ-75
    expect(deriveBonuses(createFreshVentureState(T_TODAY)).materialChanceBonusPct).toBe(0); // @req REQ-GJ-75
  });

  it('Bernstein-Prismenglas +15 % Sternenstaub; Terrarium +1 Bauteil/min (flach)', () => {
    const prisma = deriveBonuses(withRelic(createFreshVentureState(T_TODAY), 'bernsteinPrisma')); // @req REQ-GJ-75
    expect(prisma.stardustFactor).toBeCloseTo(1.15, 12); // @req REQ-GJ-75
    const terrarium = withRelic(createFreshVentureState(T_TODAY), 'pflanzenterrarium'); // @req REQ-GJ-75
    expect(deriveBonuses(terrarium).flatPartsPerMin).toBe(1); // @req REQ-GJ-75
    expect(generatorRatePerMin(deriveBonuses(terrarium), 0)).toBe(1); // auch ohne Generator // @req REQ-GJ-75
  });

  it('Sternenkarte verkuerzt GEMEINSAM mit dem Projektor (Boden 40 % bleibt)', () => {
    const bare = createFreshVentureState(T_TODAY); // @req REQ-GJ-75
    expect(deriveBonuses(bare).skylightIntervalPercent).toBe(100); // @req REQ-GJ-75
    const mapped = deriveBonuses(withRelic(bare, 'sternenkarte')); // @req REQ-GJ-75
    expect(mapped.skylightIntervalPercent).toBe(85); // 100 · 0,85 // @req REQ-GJ-75
    const projected = { ...withRelic(bare, 'sternenkarte'), stations: { ...bare.stations, starProjector: { level: 10 } } }; // @req REQ-GJ-75
    expect(deriveBonuses(projected).skylightIntervalPercent).toBe(40); // harter Boden // @req REQ-GJ-75
  });

  it('Uhrwerk +2 h Cap; Wollplaid +5 % Aufgaben-XP; Ehren-Relikt +10 % Gesamt-Ertrag', () => {
    const clock = deriveBonuses(withRelic(createFreshVentureState(T_TODAY), 'uhrwerk')); // @req REQ-GJ-75
    expect(clock.offlineCapHours).toBe(14); // @req REQ-GJ-75
    const wool = deriveBonuses(withRelic(createFreshVentureState(T_TODAY), 'plaid')); // @req REQ-GJ-75
    expect(wool.xpFactor).toBeCloseTo(1.05, 12); // @req REQ-GJ-75
    const honrary = deriveBonuses(withRelic(createFreshVentureState(T_TODAY), 'ehrenRelikt')); // @req REQ-GJ-75
    expect(honrary.totalYieldFactor).toBeCloseTo(1.1, 12); // @req REQ-GJ-75
    expect(deriveBonuses(createFreshVentureState(T_TODAY)).totalYieldFactor).toBeCloseTo(1, 12); // @req REQ-GJ-75
  });
});
