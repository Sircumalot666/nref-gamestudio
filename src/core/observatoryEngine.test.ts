import { describe, it, expect } from 'vitest';
import {
  OBSERVATORY_MODULES,
  OBSERVATORY_MODULE_IDS,
  createObservatoryLevels,
  getUpgradeCost,
  checkUpgrade,
  raiseLevel,
  type ObservatoryLevels,
} from './observatoryEngine';
import {
  OBSERVATORY_MAX_MODULE_LEVEL,
  OBSERVATORY_UPGRADE_COST_BASE,
  OBSERVATORY_UPGRADE_COST_GROWTH,
} from '../config/designParameters.ts';
import {
  createInitialState,
  upgradeObservatoryModule,
  createTaskEngine,
  type TaskEngineState,
} from './taskEngine';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) { return this.map.get(key) ?? null; }
  setItem(key: string, value: string) { this.map.set(key, value); }
  removeItem(key: string) { this.map.delete(key); }
}

// ---------------------------------------------------------------------------
// REQ-BEL-04 — Katalog, Kosten, Validierung, Cap
// ---------------------------------------------------------------------------
describe('REQ-BEL-04 observatory engine', () => {
  it('fuehrt genau 4 Module mit je 3 Stufen-Efekten', () => {
    expect(OBSERVATORY_MODULE_IDS).toEqual(['telescope', 'astrolabe', 'relay', 'biosphere']);
    for (const def of OBSERVATORY_MODULES) {
      expect(def.levelEffects.length).toBe(3);
    }
  });

  it('berechnet transparente Kosten als ceil(base * growth^level)', () => {
    for (let l = 0; l < OBSERVATORY_MAX_MODULE_LEVEL; l += 1) {
      const expected = Math.ceil(
        OBSERVATORY_UPGRADE_COST_BASE * Math.pow(OBSERVATORY_UPGRADE_COST_GROWTH, l),
      );
      expect(getUpgradeCost(l)).toBe(expected);
    }
    expect(getUpgradeCost(0)).toBe(OBSERVATORY_UPGRADE_COST_BASE);
    expect(getUpgradeCost(1)).toBeGreaterThan(getUpgradeCost(0));
  });

  it('lehnt ab: unbekanntes Modul, Cap, zu wenig Energie', () => {
    const lv = createObservatoryLevels();
    expect(checkUpgrade(lv, 'death_star', 9999).reason).toBe('unknown_module');
    const maxed = { ...lv, telescope: OBSERVATORY_MAX_MODULE_LEVEL };
    expect(checkUpgrade(maxed, 'telescope', 9999).reason).toBe('max_level');
    expect(checkUpgrade(lv, 'telescope', getUpgradeCost(0) - 1).reason).toBe('insufficient_energy');
    expect(checkUpgrade(lv, 'telescope', getUpgradeCost(0)).ok).toBe(true);
  });

  it('hebt Stufen additiv und respektiert den Cap', () => {
    let lv: ObservatoryLevels = createObservatoryLevels();
    for (let i = 0; i < 5; i += 1) lv = raiseLevel(lv, 'astrolabe');
    expect(lv.astrolabe).toBe(OBSERVATORY_MAX_MODULE_LEVEL);
    expect(lv.telescope).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// REQ-BEL-04 — Integration: Energieabzug, Ablehnung, NO-DECAY
// ---------------------------------------------------------------------------
describe('REQ-BEL-04 taskEngine integration', () => {
  function funded(amount: number): TaskEngineState {
    return { ...createInitialState('full'), points: amount };
  }

  it('zieht exakte Kosten ab und erhoehen die Stufe', () => {
    const cost = getUpgradeCost(0);
    const s = funded(cost + 7);
    const upgraded = upgradeObservatoryModule(s, 'telescope');
    expect(upgraded.observatoryLevels.telescope).toBe(1);
    expect(upgraded.points).toBe(s.points - cost);
  });

  it('veraendert bei Ablehnung weder Stufe noch Guthaben', () => {
    const s = funded(getUpgradeCost(0) - 1);
    expect(upgradeObservatoryModule(s, 'biosphere')).toBe(s);
  });

  it('NO-DECAY: Stufen ueberleben beliebig grossen Zeitfortschritt + Reload', () => {
    const storage = new MemoryStorage();
    // Energiekonto vorbefüllen, damit die öffentlichen Upgrades anschlagen koennen.
    storage.setItem(
      'nref.task-engine.v1',
      JSON.stringify({ ...createInitialState('full'), points: 500 }),
    );
    const engine = createTaskEngine('full', { storage });
    engine.upgradeModule('telescope');
    engine.upgradeModule('telescope');
    engine.upgradeModule('relay');
    const before = engine.getState().observatoryLevels;
    expect(before.telescope).toBe(2);
    expect(before.relay).toBe(1);

    // Simulation eines Jahres-Zeitsprungs; die Stufenlogik liest keine Uhr.
    const farFuture = createTaskEngine('full', {
      storage,
      now: () => Date.now() + 365 * 24 * 3600 * 1000,
    });
    expect(farFuture.getState().observatoryLevels).toEqual(before);

    farFuture.upgradeModule('telescope');
    expect(farFuture.getState().observatoryLevels.telescope).toBe(3);
  });
});
