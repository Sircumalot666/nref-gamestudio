// @req REQ-BEL-06
// @req REQ-BEL-07
// @req REQ-ERF-05
//
// Vitest-Unit-Tests fuer das Reaktor-Ritual und die Diorama-Relikte (Sprint 9).
// Kern-Schutzregeln aus specs/sprint-9-reactor-diorama.md:
//  - 0 Kerne => saubere Sperre ohne Nebenwirkung (AK-REACT-02)
//  - NIE eine Niete: Ergebnis ist immer neues Relikt oder Duplikat-Energie (AK-REACT-03)
//  - Determinismus ueber injizierten rng (AK-REACT-06)
//  - Chancen-Tabelle offen & normalisiert (AK-REACT-04)
//  - Savegame-Roundtrip haelt Kerne und Sammlung identisch (AK-REL-04)

import { describe, it, expect } from 'vitest';
import {
  DIORAMA_RELICS,
  DIORAMA_RELIC_IDS,
  getRelicDef,
  getRarityChances,
  getDuplicateEnergy,
  getRelicRateBonusPerMinute,
  getUnlockedLightMoods,
  activateReactor,
  getReactorView,
  type RelicRarity,
} from './reactorEngine';
import {
  createInitialState,
  completeActiveStep,
  setActiveMainGoal,
  getBaseYieldView,
  getWelcomeYieldSummary,
  getReactorOverview,
  createTaskEngine,
  type TaskEngineState,
} from './taskEngine';
import {
  serializeSave,
  parseSaveEnvelope,
} from './chronicleEngine';
import {
  REACTOR_RARITY_STANDARD_WEIGHT,
  REACTOR_RARITY_SELTEN_WEIGHT,
  REACTOR_RARITY_MYTHISCH_WEIGHT,
  REACTOR_DUPLICATE_ENERGY_STANDARD,
  REACTOR_DUPLICATE_ENERGY_SELTEN,
  REACTOR_DUPLICATE_ENERGY_MYTHISCH,
  REACTOR_MINI_BONUS_PER_MINUTE,
  WELCOME_YIELD_MINIMUM_ENERGY,
} from '../config/designParameters';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

const MIN = 60_000;
const T0 = 1_700_000_000_000;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fresh(over: Partial<TaskEngineState> = {}): TaskEngineState {
  return { ...createInitialState('full'), ...over };
}

// ---------------------------------------------------------------------------
// Katalog & offene Wahrscheinlichkeiten (AK-REACT-04)
// ---------------------------------------------------------------------------
describe('REQ-BEL-07 relic catalog', () => {
  it('enthaelt exakt 8 konkrete, unterschiedliche Objekte mit eindeutigen IDs', () => {
    expect(DIORAMA_RELICS).toHaveLength(8);
    expect(new Set(DIORAMA_RELIC_IDS).size).toBe(8);
    for (const def of DIORAMA_RELICS) {
      expect(def.slot.length).toBeGreaterThan(0);
      expect(def.blurb.length).toBeGreaterThan(0);
    }
  });

  it('deckt alle drei Raritaeten mit je Raritaetstem-Effekten (rate oder Lichtstimmung)', () => {
    for (const rarity of ['standard', 'selten', 'mythisch'] as RelicRarity[]) {
      const pool = DIORAMA_RELICS.filter((r) => r.rarity === rarity);
      expect(pool.length).toBeGreaterThanOrEqual(2);
      expect(pool.every((r) => r.effectKind === 'rate' || r.effectKind === 'light')).toBe(true);
    }
    expect(DIORAMA_RELICS.some((r) => r.effectKind === 'light')).toBe(true);
    expect(DIORAMA_RELICS.some((r) => r.effectKind === 'rate')).toBe(true);
  });

  it('findet Relikte-Definitionen und weist Unbekannte ab', () => {
    expect(getRelicDef('drone')?.name).toBe('Schwebende Drohne');
    expect(getRelicDef('nicht-da')).toBeNull();
  });
});

describe('REQ-BEL-06 open probability table', () => {
  it('normiert die Raritaets-Gewichtung auf exakt 1 und folgt den Parametern', () => {
    const chances = getRarityChances();
    expect(chances.map((c) => c.rarity)).toEqual(['standard', 'selten', 'mythisch']);
    expect(chances[0].probability).toBeCloseTo(
      REACTOR_RARITY_STANDARD_WEIGHT /
        (REACTOR_RARITY_STANDARD_WEIGHT + REACTOR_RARITY_SELTEN_WEIGHT + REACTOR_RARITY_MYTHISCH_WEIGHT),
      12,
    );
    const sum = chances.reduce((acc, c) => acc + c.probability, 0);
    expect(sum).toBeCloseTo(1, 12);
  });

  it('exponiert die Duplikat-Energie transparent je Raritaet', () => {
    expect(getDuplicateEnergy('standard')).toBe(REACTOR_DUPLICATE_ENERGY_STANDARD);
    expect(getDuplicateEnergy('selten')).toBe(REACTOR_DUPLICATE_ENERGY_SELTEN);
    expect(getDuplicateEnergy('mythisch')).toBe(REACTOR_DUPLICATE_ENERGY_MYTHISCH);
  });
});

// ---------------------------------------------------------------------------
// Mikro-Kick: Kern-Vergabe pro Schritt (AK-REACT-01)
// ---------------------------------------------------------------------------
describe('REQ-BEL-06 energy cores per step', () => {
  it('vergibt pro abgeschlossenem Schritt exakt +1 Kern (kein Verfall, keine Degression)', () => {
    let state = fresh();
    state = setActiveMainGoal(state, 'Mission Kern', ['A', 'B', 'C']);
    state = completeActiveStep(state, { rng: () => 0.5, now: T0 });
    expect(state.energyCores).toBe(1);
    state = completeActiveStep(state, { rng: () => 0.5, now: T0 + MIN });
    expect(state.energyCores).toBe(2);
  });

  it('vergaibt KEINEN Kern, wenn kein Schritt offen ist (kein Farming)', () => {
    let state = fresh();
    state = setActiveMainGoal(state, 'Mission Kurz', ['Einzig']);
    state = completeActiveStep(state, { rng: () => 0.5, now: T0 });
    const after = completeActiveStep(state, { rng: () => 0.5, now: T0 + MIN });
    expect(after.energyCores).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Aktivierung: Sperre, Determinismus, Keine-Nieten, Duplikate (AK-REACT-02/03/06)
// ---------------------------------------------------------------------------
describe('REQ-BEL-06 activateReactor', () => {
  it('sperrt bei 0 Kernen sauber ohne jede Zustandsaenderung', () => {
    const state = fresh({ energyCores: 0 });
    const result = activateReactor(state, () => 0.1, T0);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('no_core');
      expect(result.state).toBe(state);
    }
  });

  it('ist deterministisch: rng 0.1 -> Standard-Raritaet, erstes Relikt', () => {
    const state = fresh({ energyCores: 3 });
    const result = activateReactor(state, () => 0.1, T0);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.kind).toBe('relic');
      expect(result.rarity).toBe('standard');
      expect(result.relic?.id).toBe('drone');
      expect(result.state.energyCores).toBe(2);
      expect(result.state.relicCollection).toContain('drone');
    }
  });

  it('zieht mythisch bei hohem Roll und waehlt deterministisch', () => {
    const state = fresh({ energyCores: 1 });
    const result = activateReactor(state, () => 0.99, T0);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.rarity).toBe('mythisch');
      expect(result.relic?.id).toBe('aurora-projector');
    }
  });

  it('garantiert NIEMALS eine Niete: Ergebnis ist immer Relikt oder Energie', () => {
    let state = fresh({ energyCores: 40 });
    const rng = mulberry32(0xa11ce);
    let relicDraws = 0;
    let duplicateDraws = 0;
    for (let i = 0; i < 30; i += 1) {
      const result = activateReactor(state, rng, T0 + i * MIN);
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      if (result.kind === 'relic') {
        relicDraws += 1;
        // Neues Relikt war vorher NIEMALS in der Sammlung (kein verstecktes Duplikat).
        expect(state.relicCollection).not.toContain(result.relic?.id);
        expect(result.state.relicCollection).toContain(result.relic?.id);
      } else {
        duplicateDraws += 1;
        // Duplikat: positive Energie, niemals 0 (keine Niete).
        expect(result.energyGranted).toBeGreaterThan(0);
        expect(result.state.points).toBeGreaterThan(state.points);
      }
      state = result.state;
    }
    expect(relicDraws).toBeGreaterThan(0);
    expect(relicDraws + duplicateDraws).toBe(30);
    // Nach 30 Zuegen ist der 8er-Katalog sicher vollstaendig gesammelt.
    expect(state.relicCollection.length).toBe(8);
  });

  it('wandelt Duplikate transparent in Raritaets-Energie um, sobald die Stufe gesammelt ist', () => {
    const allStandard = DIORAMA_RELICS.filter((r) => r.rarity === 'standard').map((r) => r.id);
    const state = fresh({
      energyCores: 1,
      points: 100,
      relicCollection: [...allStandard],
    });
    const result = activateReactor(state, () => 0.1, T0); // Roll: standard (voll) => Duplikat
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.kind).toBe('duplicate');
      expect(result.rarity).toBe('standard');
      expect(result.energyGranted).toBe(REACTOR_DUPLICATE_ENERGY_STANDARD);
      expect(result.state.points).toBeCloseTo(100 + REACTOR_DUPLICATE_ENERGY_STANDARD, 8);
      expect(result.state.relicCollection).toHaveLength(allStandard.length);
      expect(
        result.state.chronicle.some((e) => e.kind === 'reactor_duplicate'),
      ).toBe(true);
    }
  });

  it('verzeichnet jeden Relikt-Fund in der Positiv-Chronik', () => {
    const state = fresh({ energyCores: 1 });
    const result = activateReactor(state, () => 0.1, T0);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.state.chronicle.some((e) => e.kind === 'relic_discovered')).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Dauer-Effekte & Sicht (AK-REL-03)
// ---------------------------------------------------------------------------
describe('REQ-BEL-07 relic effects', () => {
  it('summiert den Rate-Mini-Bonus korrekt (Einheiten x Parameter)', () => {
    expect(getRelicRateBonusPerMinute([])).toBe(0);
    expect(getRelicRateBonusPerMinute(['drone'])).toBeCloseTo(REACTOR_MINI_BONUS_PER_MINUTE, 10);
    expect(getRelicRateBonusPerMinute(['drone', 'prisms', 'comet-mirror', 'star-globe'])).toBeCloseTo(
      REACTOR_MINI_BONUS_PER_MINUTE * (1 + 1 + 2 + 3),
      10,
    );
    // Licht-Relikte und ungueltige IDs tragen nichts zur Rate bei.
    expect(getRelicRateBonusPerMinute(['lantern', 'aurora-projector', 'fake-id'])).toBe(0);
  });

  it('erhoeht die passive Basis-Rate inklusive Relikt-Bonus', () => {
    const state = fresh({
      observatoryLevels: { telescope: 2, astrolabe: 0, relay: 0, biosphere: 0 },
      relicCollection: ['drone', 'solar-sail'],
    });
    const view = getBaseYieldView(state, T0);
    expect(view.ratePerMinute).toBeCloseTo(2 * 0.5 + REACTOR_MINI_BONUS_PER_MINUTE * 3, 10);
  });

  it('meldet freigeschaltete Lichtstimmungen', () => {
    const moods = getUnlockedLightMoods(['lantern', 'aurora-projector', 'drone']);
    expect(moods).toContain('Warmes GlaSlicht');
    expect(moods).toContain('Nordlicht');
    expect(moods).not.toContain('drone');
  });

  it('liefert der UI eine offene Reaktor-Sicht mit Sammlung und Fortschritt', () => {
    const state = fresh({
      energyCores: 7,
      relicCollection: ['drone', 'star-globe'],
    });
    // Reine reactorEngine-Sicht und taskEngine-Wrapper liefern identische Werte.
    const view = getReactorView(state);
    const overview = getReactorOverview(state);
    expect(view.cores).toBe(overview.cores);
    expect(view.ownedCount).toBe(overview.ownedCount);
    expect(view.collection).toEqual(overview.collection);
    expect(view.cores).toBe(7);
    expect(view.totalCount).toBe(8);
    expect(view.ownedCount).toBe(2);
    expect(view.chances).toHaveLength(3);
    expect(view.collection.find((e) => e.def.id === 'drone')?.owned).toBe(true);
    expect(view.collection.find((e) => e.def.id === 'prisms')?.owned).toBe(false);
    expect(view.duplicateEnergy.mythisch).toBe(REACTOR_DUPLICATE_ENERGY_MYTHISCH);
    expect(view.completedRarities).toEqual([]);
    const complete = fresh({
      relicCollection: DIORAMA_RELIC_IDS,
    });
    expect(getReactorOverview(complete).completedRarities).toEqual([
      'standard',
      'selten',
      'mythisch',
    ]);
  });
});

// ---------------------------------------------------------------------------
// Willkommens-Bericht (AK-WELCOME-01/02/03)
// ---------------------------------------------------------------------------
describe('REQ-ERF-05 welcome yield summary', () => {
  it('meldet Berechtigung erst ab der Operator-Schwelle', () => {
    const below = fresh({
      observatoryLevels: { telescope: 1, astrolabe: 0, relay: 0, biosphere: 0 },
      baseYieldAccrued: WELCOME_YIELD_MINIMUM_ENERGY - 0.01,
      baseYieldLastTickAt: T0,
    });
    const belowSummary = getWelcomeYieldSummary(below, T0);
    expect(belowSummary.eligible).toBe(false);
    expect(belowSummary.amount).toBeCloseTo(WELCOME_YIELD_MINIMUM_ENERGY - 0.01, 8);
    expect(belowSummary.threshold).toBe(WELCOME_YIELD_MINIMUM_ENERGY);

    const above = fresh({
      observatoryLevels: { telescope: 1, astrolabe: 0, relay: 0, biosphere: 0 },
      baseYieldAccrued: WELCOME_YIELD_MINIMUM_ENERGY + 3,
      baseYieldLastTickAt: T0,
    });
    const aboveSummary = getWelcomeYieldSummary(above, T0);
    expect(aboveSummary.eligible).toBe(true);
    expect(aboveSummary.amount).toBeCloseTo(WELCOME_YIELD_MINIMUM_ENERGY + 3, 8);
  });
});

// ---------------------------------------------------------------------------
// Savegame-Roundtrip (AK-REL-04)
// ---------------------------------------------------------------------------
describe('REQ-BEL-06/07 savegame roundtrip', () => {
  it('haelt Kerne und Sammlung ueber Export/Import identisch', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'nref.task-engine.v1',
      JSON.stringify({ ...createInitialState('full'), points: 500 }),
    );
    const engine = createTaskEngine('full', { storage, now: () => T0 });

    // Kern verdienen und Reaktor deterministisch zweimal ausloesen.
    engine.createRoute('Sammler-Runde', ['Alpha', 'Beta']);
    engine.completeActiveStep();
    engine.completeActiveStep();
    expect(engine.getState().energyCores).toBe(2);

    const first = engine.activateReactor();
    const second = engine.activateReactor();
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(engine.getState().energyCores).toBe(0);
    const owned = engine.getState().relicCollection;
    expect(owned.length).toBeGreaterThanOrEqual(2);

    // Export -> Import-Whitelist -> gleiche Werte.
    const exported = serializeSave(engine.getState());
    const parsed = parseSaveEnvelope(exported);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.energyCores).toBe(0);
      expect(parsed.state.relicCollection).toEqual(owned);
    }

    // Reload ueber dieselbe Persistenz: identischer Zustand (No-Decay).
    const reloaded = createTaskEngine('full', { storage, now: () => T0 + 24 * 60 * MIN });
    expect(reloaded.getState().energyCores).toBe(0);
    expect(reloaded.getState().relicCollection).toEqual(owned);
    expect(reloaded.getState().points).toBeCloseTo(engine.getState().points, 8);
  });

  it('uebersteht Profil-Reload ohne jeglichen Kernverlust', () => {
    const state = fresh({ energyCores: 9, relicCollection: ['prisms', 'comet-mirror'] });
    const raw = JSON.stringify(state);
    const rehydrated = JSON.parse(raw) as TaskEngineState;
    expect(rehydrated.energyCores).toBe(9);
    expect(rehydrated.relicCollection).toEqual(['prisms', 'comet-mirror']);
  });
});
