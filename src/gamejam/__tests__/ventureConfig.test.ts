// Phase-1-Abnahme der neuen jamParameters-Konfiguration (REQ-GJ-55), der
// Frisch-Fabrik ventureTypes (REQ-GJ-56) und des Interims-Snapshots.
// // @req REQ-GJ-55, REQ-GJ-56

import { describe, expect, it } from 'vitest';
import jamParametersSource from '../config/jamParameters.ts?raw';
import {
  checklistYield,
  chapters,
  generatorPartsPerMin,
  lighterDay,
  materials,
  modules,
  offline,
  rank,
  relics,
  researchNodes,
  saveFormat,
  sectors,
  startResources,
  stationLevel,
  stationUpgradeCost,
  stations,
  taskCategories,
  taskWeights,
  xpForNextRank,
} from '../config/jamParameters.ts';
import { createFreshVentureState } from '../engine/ventureTypes.ts';

describe('jamParameters (REQ-GJ-55)', () => {
  it('Aufgabengewichte exakt nach Startwerte-Tabelle', () => {
    expect(taskWeights.small).toEqual({ parts: 30, cells: 1, xp: 15 });
    expect(taskWeights.standard).toEqual({ parts: 75, cells: 2, xp: 40 });
    expect(taskWeights.big).toEqual({ parts: 180, cells: 4, xp: 100 });
  });

  it('Checklisten-Ertrag: +10 Bauteile, +5 XP je Unterpunkt', () => {
    expect(checklistYield).toEqual({ parts: 10, xp: 5 });
  });

  it('Aufgaben-Kategorien: Arbeit, Studium, Alltag, Projekt', () => {
    expect([...taskCategories]).toEqual(['Arbeit', 'Studium', 'Alltag', 'Projekt']);
  });

  it('Start-Ressourcen: 0 Bauteile, 3 Energiezellen, 0 Sternenstaub', () => {
    expect(startResources).toEqual({ parts: 0, cells: 3, stardust: 0 });
  });

  it('Rang-Sockel: min 1, max 20, +5 % Ertrag je Rang', () => {
    expect(rank.min).toBe(1);
    expect(rank.max).toBe(20);
    expect(rank.bonusPerRankPct).toBe(5);
  });

  it('Rang-XP-Kurve floor(100 · r^1.5): Rang 1 = 100, Rang 4 = 800', () => {
    expect(xpForNextRank(1)).toBe(100);
    expect(xpForNextRank(2)).toBe(282);
    expect(xpForNextRank(4)).toBe(800);
    expect(xpForNextRank(20)).toBe(Math.floor(100 * Math.pow(20, 1.5)));
  });

  it('Offline-Cap 12 h; Leichter Tag halbiert Kosten auf Faktor 0,5', () => {
    expect(offline.capHours).toBe(12);
    expect(lighterDay.costFactor).toBe(0.5);
    expect(lighterDay.scopeNote).toBe('Kosten halbiert, Erträge voll');
  });

  it('Stationen: Stufenrahmen 0 bis 10', () => {
    expect(stationLevel).toEqual({ min: 0, max: 10 });
  });

  it('Upgrade-Kosten floor(60 · 1.55^lvl): Stufe 0 = 60, Stufe 5 formelkonform', () => {
    expect(stationUpgradeCost(0)).toBe(60);
    expect(stationUpgradeCost(5)).toBe(Math.floor(60 * Math.pow(1.55, 5)));
  });

  it('Generator-Produktion: Stufe 0 = 0/min, ab Stufe 1 floor(12 · lvl^1.35)', () => {
    expect(generatorPartsPerMin(0)).toBe(0);
    expect(generatorPartsPerMin(1)).toBe(12);
    expect(generatorPartsPerMin(10)).toBe(Math.floor(12 * Math.pow(10, 1.35)));
  });

  it('Drohnen-Dock: -6 % Flugzeit je Stufe, Boden 0,5, Sektoren ab Stufe 0/2/4/6', () => {
    expect(stations.droneDock.flightTimeReductionPerLevelPct).toBe(6);
    expect(stations.droneDock.minFlightTimeFactor).toBe(0.5);
    expect(stations.droneDock.sectorUnlockLevels).toEqual({ s1: 0, s2: 2, s3: 4, s4: 6 });
  });

  it('Werkbank: Rezept-Tier-Stufen 1/3/5, Modul-Slots 1/2/3/4', () => {
    expect(stations.workbench.recipeTierLevels).toEqual([1, 3, 5]);
    expect(stations.workbench.moduleSlotsByLevel).toEqual({ 1: 1, 2: 2, 4: 3, 6: 4 });
  });

  it('Sternenprojektor: +10 % seltene Funde, -8 % Signalintervall, Boden 0,4', () => {
    expect(stations.starProjector.rareChancePerLevelPct).toBe(10);
    expect(stations.starProjector.signalIntervalReductionPerLevelPct).toBe(8);
    expect(stations.starProjector.minSignalFactor).toBe(0.4);
  });

  it('Vier Sektoren mit exakten Expeditions-Sockeln', () => {
    expect(sectors.map((s) => [s.id, s.dockLevel, s.cells, s.durationSec])).toEqual([
      ['s1', 0, 1, 20],
      ['s2', 2, 2, 45],
      ['s3', 4, 3, 90],
      ['s4', 6, 5, 180],
    ]);
  });

  it('Sektor-Beutespannen und Chancen exakt nach Tabelle', () => {
    expect(sectors[0].parts).toEqual([40, 70]);
    expect(sectors[0].stardust).toBeNull();
    expect(sectors[0].relicChancePct).toBe(0);
    expect(sectors[1].parts).toEqual([90, 160]);
    expect(sectors[1].stardust).toEqual([1, 3]);
    expect(sectors[2].materials).toEqual([
      { material: 'sternenglas', chancePct: 40 },
      { material: 'aetherLinse', chancePct: 60 },
    ]);
    expect(sectors[2].relicChancePct).toBe(10);
    expect(sectors[3].parts).toEqual([280, 450]);
    expect(sectors[3].stardust).toEqual([5, 12]);
    expect(sectors[3].relicChancePct).toBe(25);
  });

  it('5 Materialien, 8 Module, 7 Relikte, 6 Forschungs-Knoten, 5 Kapitel', () => {
    expect(Object.keys(materials)).toHaveLength(5);
    expect(Object.keys(modules)).toHaveLength(8);
    expect(Object.keys(relics)).toHaveLength(7);
    expect(researchNodes).toHaveLength(6);
    expect(chapters).toHaveLength(5);
  });

  it('Modul-Rezepte: je exakt 2 gueltige Material-Ids', () => {
    const materialIds = Object.keys(materials);
    for (const mod of Object.values(modules)) {
      expect(mod.recipe).toHaveLength(2);
      for (const mat of mod.recipe) {
        expect(materialIds).toContain(mat);
      }
    }
  });

  it('Forschungs-Kosten exakt: Staub 15..480, Bauteile 100..10000', () => {
    expect(researchNodes.map((n) => n.stardust)).toEqual([15, 30, 60, 120, 240, 480]);
    expect(researchNodes.map((n) => n.parts)).toEqual([100, 250, 600, 1500, 4000, 10000]);
  });

  it('Kapitel-Boni wortgetreu aus GAME_VISION §4', () => {
    expect(chapters[0].bonus).toBe('+50 Bauteile, +2 Energiezellen');
    expect(chapters[1].bonusMaterials).toEqual({ kupferspule: 1, messingRitzel: 1 });
    expect(chapters[2].bonus).toBe('+100 Bauteile, +5 Sternenstaub');
    expect(chapters[3].bonusModuleSlots).toBe(1);
    expect(chapters[4].unlockSector).toBe('s4');
    expect(chapters[4].bonusRelic).toBe('ehrenRelikt');
  });

  it('Save-Format ist v4', () => {
    expect(saveFormat.version).toBe(4);
  });

  it('Traceability: @req REQ-GJ-55/56 auf allen Konfigurations-Schluesseln, null Alt-Tags', () => {
    const src = jamParametersSource;
    expect((src.match(/@req REQ-GJ-55/g) ?? []).length).toBeGreaterThanOrEqual(60);
    expect((src.match(/@req REQ-GJ-56/g) ?? []).length).toBeGreaterThanOrEqual(1);
    expect(src).not.toMatch(/@req (NJ-|REQ-GJ-[0-4]\d|REQ-GJ-5[0-4])\b/);
    // NREF-Konformitaet: keine Straf- oder Verfalls-Parameter in der Konfiguration.
    expect(src).not.toMatch(/(streak|decay|penalty|verfall)/i);
  });
});

describe('createFreshVentureState (REQ-GJ-56)', () => {
  it('exakte Startwerte: 0/3/0 Ressourcen, Rang 1, alle Stationen Stufe 0, keine Aufgaben', () => {
    const s = createFreshVentureState(1000);
    expect(s.v).toBe(4);
    expect(s.resources).toEqual({ parts: 0, cells: 3, stardust: 0 });
    expect(s.rank).toBe(1);
    expect(s.xp).toBe(0);
    expect(s.tasks).toEqual([]);
    expect(s.stations.generator.level).toBe(0);
    expect(s.stations.droneDock.level).toBe(0);
    expect(s.stations.workbench.level).toBe(0);
    expect(s.stations.starProjector.level).toBe(0);
    expect(s.relics).toEqual([]);
    expect(s.modules).toEqual([{ index: 0, moduleId: null }]);
    expect(s.chapters).toEqual([
      { chapter: 1, achieved: false, achievedAtMs: null },
      { chapter: 2, achieved: false, achievedAtMs: null },
      { chapter: 3, achieved: false, achievedAtMs: null },
      { chapter: 4, achieved: false, achievedAtMs: null },
      { chapter: 5, achieved: false, achievedAtMs: null },
    ]);
    expect(s.inventory).toEqual({
      kupferspule: 0,
      messingRitzel: 0,
      quarzKern: 0,
      sternenglas: 0,
      aetherLinse: 0,
    });
    expect(s.research).toEqual({
      1: { unlocked: false },
      2: { unlocked: false },
      3: { unlocked: false },
      4: { unlocked: false },
      5: { unlocked: false },
      6: { unlocked: false },
    });
    expect(s.offlineReport).toBeNull();
    expect(s.sensory).toBe('balanced');
    expect(s.muted).toBe(false);
    expect(s.lighterDay).toBe(false);
    expect(s.lastSeenMs).toBe(1000);
  });

  it('Fabrik ist deterministisch und ohne Seiteneffekte', () => {
    const a = createFreshVentureState(42);
    const b = createFreshVentureState(42);
    expect(a).toEqual(b);
  });
});
