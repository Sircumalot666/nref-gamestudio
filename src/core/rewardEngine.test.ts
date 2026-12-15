import { describe, it, expect } from 'vitest';
import {
  computeBaseReward,
  computeDegressiveMultiplier,
  computeReward,
  getTransparencySnapshot,
  mulberry32,
  type RewardInput,
} from './rewardEngine';
import {
  REWARD_DEGRESSIVE_START,
  REWARD_DEGRESSIVE_FLOOR,
  BASE_REWARD_POINTS,
  VARIABLE_BONUS_PROBABILITY,
} from '../config/designParameters.ts';

function input(over: Partial<RewardInput> = {}): RewardInput {
  return {
    baseReward: BASE_REWARD_POINTS,
    isSmallTask: true,
    repeatedCount: 0,
    bonusProbability: 0.2,
    bonusMagnitude: 2,
    ...over,
  };
}

// ---------------------------------------------------------------------------
// REQ-BEL-01 — variable Verstärkung
// ---------------------------------------------------------------------------
describe('REQ-BEL-01 variable reinforcement', () => {
  it('ist im Basis-Ertrag deterministisch', () => {
    expect(computeBaseReward()).toBe(BASE_REWARD_POINTS);
    expect(computeReward(input({ bonusProbability: 0, bonusMagnitude: 1 }))).toEqual({
      base: BASE_REWARD_POINTS,
      degressionStage: 0,
      multiplier: 1,
      core: BASE_REWARD_POINTS,
      bonusGranted: false,
      bonus: 0,
      total: BASE_REWARD_POINTS,
      probability: 0,
      wasPunitive: false,
    });
  });

  it('gewährt Bonus bei rng() < probability', () => {
    const withBonus = computeReward(
      input({ bonusProbability: 0.5, bonusMagnitude: 2, rng: () => 0.1 }),
    );
    expect(withBonus.bonusGranted).toBe(true);
    expect(withBonus.bonus).toBe(BASE_REWARD_POINTS);
    expect(withBonus.total).toBe(2 * BASE_REWARD_POINTS);
  });

  it('gewährt keinen Bonus bei rng() >= probability', () => {
    const noBonus = computeReward(
      input({ bonusProbability: 0.5, bonusMagnitude: 2, rng: () => 0.9 }),
    );
    expect(noBonus.bonusGranted).toBe(false);
    expect(noBonus.bonus).toBe(0);
  });

  it('ist mit derselben rng-Sequenz reproduzierbar', () => {
    const a = computeReward(
      input({ bonusProbability: 0.5, bonusMagnitude: 3, rng: mulberry32(12345) }),
    );
    const b = computeReward(
      input({ bonusProbability: 0.5, bonusMagnitude: 3, rng: mulberry32(12345) }),
    );
    expect(a).toEqual(b);
  });

  it('ist nie bestrafend (total > 0, wasPunitive false)', () => {
    const r = computeReward(input({ bonusProbability: 1 }));
    expect(r.wasPunitive).toBe(false);
    expect(r.total).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// REQ-BEL-03 — degressive Degression, niemals null
// ---------------------------------------------------------------------------
describe('REQ-BEL-03 degression', () => {
  it('gibt unter dem Start-Kontingent den vollen Ertrag (multiplier 1)', () => {
    for (let c = 0; c < REWARD_DEGRESSIVE_START; c += 1) {
      expect(computeDegressiveMultiplier(c)).toBe(1);
    }
  });

  it('flacht ab dem Kontingent abfallend', () => {
    const at = computeDegressiveMultiplier(REWARD_DEGRESSIVE_START);
    expect(at).toBe(1);
    expect(computeDegressiveMultiplier(REWARD_DEGRESSIVE_START + 1)).toBeLessThan(at);
  });

  it('hält den Floor (>= floor) und ist niemals 0', () => {
    for (const c of [0, 1, REWARD_DEGRESSIVE_START, 10, 50, 1000, 10000]) {
      const m = computeDegressiveMultiplier(c);
      expect(m).toBeGreaterThanOrEqual(REWARD_DEGRESSIVE_FLOOR);
      expect(m).toBeGreaterThan(0);
    }
  });

  it('erreicht asymptotisch den Floor (nie darunter, nie 0)', () => {
    const m = computeDegressiveMultiplier(100000);
    expect(m).toBeCloseTo(REWARD_DEGRESSIVE_FLOOR, 6);
    expect(m).toBeGreaterThan(0);
  });

  it('erzeugt für base 0 niemals 0 (epsilon-Schranke)', () => {
    const r = computeReward(
      { ...input({ baseReward: 0, bonusProbability: 1 }), repeatedCount: 1000 },
    );
    expect(r.total).toBeGreaterThan(0);
    expect(r.multiplier).toBeGreaterThanOrEqual(REWARD_DEGRESSIVE_FLOOR);
  });

  it('rewards total ist core + bonus (additiv)', () => {
    const r = computeReward(input({ bonusProbability: 1, bonusMagnitude: 3 }));
    expect(r.total).toBe(Math.round(r.core + r.bonus));
  });
});

// ---------------------------------------------------------------------------
// REQ-BEL-02 — Transparenz
// ---------------------------------------------------------------------------
describe('REQ-BEL-02 transparency snapshot', () => {
  it('liefert alle Felder (Antid-Dark-Pattern)', () => {
    const s = getTransparencySnapshot(0);
    expect(s.baseReward).toBe(BASE_REWARD_POINTS);
    expect(s.degressionStartCount).toBe(REWARD_DEGRESSIVE_START);
    expect(s.degressionFloor).toBe(REWARD_DEGRESSIVE_FLOOR);
    expect(s.degressionStage).toBe(0);
    expect(s.currentMultiplier).toBe(1);
    expect(s.expectedCore).toBe(BASE_REWARD_POINTS);
    expect(s.variableBonusProbability).toBe(VARIABLE_BONUS_PROBABILITY);
    expect(s.isAtFloor).toBe(false);
  });

  it('markiert isAtFloor bei hoher Degression', () => {
    const s = getTransparencySnapshot(100000);
    expect(s.isAtFloor).toBe(true);
    expect(s.currentMultiplier).toBeGreaterThanOrEqual(REWARD_DEGRESSIVE_FLOOR);
  });
});
