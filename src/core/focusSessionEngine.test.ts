import { describe, it, expect } from 'vitest';
import {
  startFocusSession,
  toggleShield,
  endFocusSession,
  elapsedMinutes,
  evaluateSession,
} from './focusSessionEngine';
import {
  ESTIMATION_ACCURACY_BONUS_POINTS,
  ESTIMATION_TOLERANCE_PERCENT,
} from '../config/designParameters.ts';

const NOW = Date.UTC(2026, 5, 1, 9, 0, 0);
const MIN = 60000;

function session(shield = false) {
  return startFocusSession({ estimatedMinutes: 25, shieldActive: shield, now: NOW });
}

// ---------------------------------------------------------------------------
// REQ-FOK-02 — Lebenszyklus, Schild, Schaetzung ohne Strafe
// ---------------------------------------------------------------------------
describe('REQ-FOK-02 focus session engine', () => {
  it('startet laufend und endet sauber', () => {
    const s = session();
    expect(s.status).toBe('running');
    expect(elapsedMinutes(s, NOW + 10 * MIN)).toBeCloseTo(10, 5);
    const ended = endFocusSession(s, NOW + 30 * MIN);
    expect(ended.status).toBe('ended');
    expect(elapsedMinutes(ended, NOW + 999 * MIN)).toBeCloseTo(30, 5);
  });

  it('schaltet das freiwillige Ablenkungsschild hin und her', () => {
    let s = session(false);
    expect(s.shieldActive).toBe(false);
    s = toggleShield(s);
    expect(s.shieldActive).toBe(true);
    s = toggleShield(s);
    expect(s.shieldActive).toBe(false);
    const frozen = endFocusSession(s, NOW + MIN);
    expect(toggleShield(frozen)).toBe(frozen);
  });

  it('belohnt treffsichaete Schaetzung innerhalb der Toleranz', () => {
    const s = session();
    const ev = evaluateSession(endFocusSession(s, NOW + 24 * MIN), NOW + 24 * MIN);
    expect(ev.actualMinutes).toBeCloseTo(24, 5);
    expect(ev.tolerancePercent).toBe(ESTIMATION_TOLERANCE_PERCENT);
    expect(ev.estimateAccurate).toBe(true);
    expect(ev.bonusPoints).toBe(ESTIMATION_ACCURACY_BONUS_POINTS);
  });

  it('kennt die Toleranzgrenze (exakt am Band gilt als treffsicher)', () => {
    const tolMin = (ESTIMATION_TOLERANCE_PERCENT / 100) * 25;
    const s = session();
    const ev = evaluateSession(
      endFocusSession(s, NOW + (25 + tolMin) * MIN),
      NOW + (25 + tolMin) * MIN,
    );
    expect(ev.estimateAccurate).toBe(true);
    expect(ev.bonusPoints).toBe(ESTIMATION_ACCURACY_BONUS_POINTS);
  });

  it('straft UEberschreitung niemals (kein Abzug, keine Sanktion)', () => {
    const before = 42;
    const s = session();
    const evLate = evaluateSession(endFocusSession(s, NOW + 90 * MIN), NOW + 90 * MIN);
    expect(evLate.deltaMinutes).toBeGreaterThan(0);
    expect(evLate.estimateAccurate).toBe(false);
    expect(evLate.bonusPoints).toBe(0);
    expect(evLate.penalized).toBe(false);
    // Strukturelle Garantie: Punkte koennen nur additiv wirken.
    const credited = before + evLate.bonusPoints;
    expect(credited).toBe(before);
  });

  it('bewertet starke Unterschaetzung ebenfalls ruhig ohne Bonus', () => {
    const s = session();
    const ev = evaluateSession(endFocusSession(s, NOW + 3 * MIN), NOW + 3 * MIN);
    expect(ev.deltaMinutes).toBeLessThan(0);
    expect(ev.estimateAccurate).toBe(false);
    expect(ev.bonusPoints).toBe(0);
    expect(ev.penalized).toBe(false);
  });
});
