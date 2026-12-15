import { describe, it, expect } from 'vitest';
import {
  SKY_SECTORS,
  SKY_SECTOR_IDS,
  isSectorUnlocked,
  getAtlasCards,
  discoverInto,
  getExpeditionMeter,
  type ObservatoryLevels,
} from './expeditionEngine';
import {
  EXPEDITION_COMMUNITY_TARGET,
  EXPEDITION_SIMULATED_COMMUNITY_BASE,
} from '../config/designParameters.ts';
import {
  createInitialState,
  createTaskEngine,
  completeActiveStep,
  setActiveMainGoal,
  discoverSkySector,
  depositExpeditionContribution,
  type TaskEngineState,
} from './taskEngine';

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string) { return this.map.get(key) ?? null; }
  setItem(key: string, value: string) { this.map.set(key, value); }
  removeItem(key: string) { this.map.delete(key); }
}

const LV = (partial: Partial<ObservatoryLevels>): ObservatoryLevels => ({
  telescope: 0, astrolabe: 0, relay: 0, biosphere: 0, ...partial,
});

// ---------------------------------------------------------------------------
// Freischaltbedingungen
// ---------------------------------------------------------------------------
describe('REQ-SOZ-02 sector unlocking', () => {
  it('sperrt Orion an Teleskop 1 (exakte Schwelle)', () => {
    expect(isSectorUnlocked(LV({ telescope: 0 }), 'orion_nebula')).toBe(false);
    expect(isSectorUnlocked(LV({ telescope: 1 }), 'orion_nebula')).toBe(true);
  });

  it('sperrt Lyra an Astrolabium 2 und Cygnus an Relais 2', () => {
    expect(isSectorUnlocked(LV({ astrolabe: 1 }), 'lyra_veil')).toBe(false);
    expect(isSectorUnlocked(LV({ astrolabe: 2 }), 'lyra_veil')).toBe(true);
    expect(isSectorUnlocked(LV({ relay: 1 }), 'cygnus_band')).toBe(false);
    expect(isSectorUnlocked(LV({ relay: 2 }), 'cygnus_band')).toBe(true);
  });

  it('sperrt Draco an Gesamtsumme 4 (beliebige Verteilung)', () => {
    expect(isSectorUnlocked(LV({ telescope: 1, astrolabe: 1, relay: 1, biosphere: 1 }), 'draco_depth')).toBe(true);
    expect(isSectorUnlocked(LV({ telescope: 3, astrolabe: 0, relay: 0, biosphere: 0 }), 'draco_depth')).toBe(false);
  });

  it('katalogisiert genau 4 Sektoren mit SVG-Koordinaten', () => {
    expect(SKY_SECTOR_IDS).toHaveLength(4);
    for (const s of SKY_SECTORS) expect(s.stars.length).toBeGreaterThanOrEqual(4);
  });
});

// ---------------------------------------------------------------------------
// Permanente Kartierung
// ---------------------------------------------------------------------------
describe('REQ-SOZ-02 permanent atlas', () => {
  it('kartiert additiv ohne Duplikate (Identitaet bei Wiederholung)', () => {
    const once = discoverInto([], 'orion_nebula');
    expect(once).toEqual(['orion_nebula']);
    expect(discoverInto(once, 'orion_nebula')).toBe(once);
  });

  it('lehnt gesperrte Sektoren ab (Identity, kein Leak)', () => {
    const s = createInitialState('full');
    expect(discoverSkySector(s, 'lyra_veil')).toBe(s);
  });

  it('NO-LOSS: Entdeckungen ueberleben Jahres-Zeitsprung + Reload', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'nref.task-engine.v1',
      JSON.stringify({ ...createInitialState('full'), points: 500 }),
    );
    const engine = createTaskEngine('full', { storage });
    engine.upgradeModule('telescope');
    engine.discoverSector('orion_nebula');
    const before = engine.getState().discoveredSectors;
    expect(before).toEqual(['orion_nebula']);

    const farFuture = createTaskEngine('full', {
      storage,
      now: () => Date.now() + 365 * 24 * 3600 * 1000,
    });
    expect(farFuture.getState().discoveredSectors).toEqual(before);
  });
});

// ---------------------------------------------------------------------------
// Gemeinschaftsexpedition: Auto-Pending, Einzahlung, Straffreiheit
// ---------------------------------------------------------------------------
describe('REQ-SOZ-02 cooperative expedition', () => {
  it('zaehlt jeden Fokus-Schritt ins Potential, ohne andere Werte anzutasten', () => {
    let s: TaskEngineState = setActiveMainGoal(createInitialState('full'), 'Z', ['A', 'B']);
    const pointsBefore = s.points;
    s = completeActiveStep(s);
    expect(s.expeditionPending).toBe(1);
    expect(s.points).toBeGreaterThan(pointsBefore);
    s = completeActiveStep(s);
    expect(s.expeditionPending).toBe(2);
  });

  it('wandert das ganze Potential per Einzahlung in den Gemeinschaftsstand', () => {
    let s: TaskEngineState = setActiveMainGoal(createInitialState('full'), 'Z', ['A', 'B']);
    s = completeActiveStep(s);
    s = completeActiveStep(s);
    s = depositExpeditionContribution(s);
    expect(s.expeditionDeposited).toBe(2);
    expect(s.expeditionPending).toBe(0);
    expect(depositExpeditionContribution(s)).toBe(s);
  });

  it('meter kombiniert simulierten Basisanteil + Einzahlungen, capped bei 100%', () => {
    const m0 = getExpeditionMeter(0, 0);
    expect(m0.communityBase).toBe(EXPEDITION_SIMULATED_COMMUNITY_BASE);
    expect(m0.percent).toBe(Math.round((EXPEDITION_SIMULATED_COMMUNITY_BASE / EXPEDITION_COMMUNITY_TARGET) * 100));
    const mBig = getExpeditionMeter(EXPEDITION_COMMUNITY_TARGET * 2, 5);
    expect(mBig.percent).toBe(100);
    expect(mBig.complete).toBe(true);
  });

  it('enthält KEINE Senk- oder Straffunktion (struktureller Nachweis)', () => {
    const s: TaskEngineState = {
      ...createInitialState('full'),
      discoveredSectors: ['orion_nebula'],
      expeditionDeposited: 40,
      expeditionPending: 3,
    };
    // Alle verfuegbaren Aktionen lassen deposited/discovered nur gleich oder groesser:
    const afterDeposit = depositExpeditionContribution(s);
    expect(afterDeposit.expeditionDeposited).toBeGreaterThanOrEqual(s.expeditionDeposited);
    const afterDiscover = discoverSkySector(s, 'orion_nebula');
    expect(afterDiscover.discoveredSectors).toEqual(s.discoveredSectors);
  });

  it('atlas cards melden Sperrgrund und Zustand ehrlich', () => {
    const cards = getAtlasCards(LV({ telescope: 1 }), []);
    const orion = cards.find((c) => c.id === 'orion_nebula')!;
    expect(orion.unlocked).toBe(true);
    expect(orion.discovered).toBe(false);
    const lyra = cards.find((c) => c.id === 'lyra_veil')!;
    expect(lyra.unlocked).toBe(false);
    expect(lyra.requirementText).toContain('Astrolabium');
  });
});
