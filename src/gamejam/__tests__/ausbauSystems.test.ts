// Suite Iteration 6 (REQ-GJ-47..54): Ausbau-Ledger, Plattform-Gating,
// Gewichts-Yields inkl. Leichttag-Mindest-1, Ladungs-Konto, Expeditions-
// Lifecycle mit typisierten Ablehnungen, deterministische Fundkisten mit
// Restpool-Disziplin, Werkstück-Autoeinsammeln und Zero-Yield-Guard.
// Grenzfaelle statt Happy-Path-Sammlung.

import { describe, expect, it } from 'vitest';
import {
  crates as crateParams,
  droneOps,
  lightDay,
  loosePiece as loosePieceParams,
  upgrades as upgradeParams,
} from '../config/jamParameters.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import {
  applyPart,
  clampCargo,
  createAusbauSave,
  crateSeedBase,
  isPlatformUnlocked,
  normalizeAusbauSection,
  relicRestPool,
  setActiveProject,
} from '../engine/systems/upgrades.ts';
import {
  droneTargetsView,
  isTargetUnlocked,
  launchBlockReason,
  resolveDroneArrival,
  startDroneRun,
} from '../engine/systems/expeditions.ts';
import {
  deliverBonusParts,
  loosePieceOverdue,
  rollCrate,
  spawnLoosePiece,
  takeLoosePiece,
} from '../engine/systems/crates.ts';
import { computeCompletionYield } from '../engine/systems/werkstatt.ts';
import {
  selectAudioPrefs,
  selectCrate,
  selectDroneRun,
  selectLoosePiece,
  selectRelicts,
  selectUpgrades,
} from '../state/useJamSnapshot.ts';
import type { ReliktId } from '../engine/simTypes.ts';
import { loadInto, makeV2Save, MemStorage, T0 } from './fixtures.ts';

function makeEngine(memory: MemStorage): JamEngine {
  return new JamEngine({ storage: memory, now: () => T0 });
}

function seeded(): { eng: JamEngine; memory: MemStorage } {
  const memory = new MemStorage();
  loadInto(memory, makeV2Save((s) => {
    s.iter2.rng.seed = 11;
  }));
  const eng = makeEngine(memory);
  eng.drainEvents(); // Boot-Radau abgreifen
  return { eng, memory };
}

/** Erledigt n kleine Werkstatt-Abschluesse (Ertrag landet automatisch). */
function completeSmallTasks(eng: JamEngine, n: number): void {
  for (let i = 0; i < n; i++) {
    const id = eng.addTask(`Klein ${i}`);
    expect(id).not.toBeNull();
    expect(eng.setActiveTask(id as string)).toBe(true);
    expect(eng.completeActiveTask().ok).toBe(true);
  }
}

describe('ausbau — Ledger & Projektwahl (REQ-GJ-48)', () => {
  it('vier Projekte sichtbar, jeweils 0/3, keins aktiv; unsinnige Wahl abgelehnt', () => {
    const { eng } = seeded();
    const projects = selectUpgrades(eng.getSnapshot());
    expect(projects).toHaveLength(4);
    expect(projects.map((p) => p.id)).toEqual([
      'generator',
      'cozyCorner',
      'radioBench',
      'starProjector',
    ]);
    for (const p of projects) {
      expect(p.placed).toBe(0);
      expect(p.total).toBe(upgradeParams.partsPerProject);
      expect(p.fertig).toBe(false);
      expect(p.active).toBe(false);
    }
    expect(eng.setAusbauActiveProject('zeitmaschine')).toBe(false);
    expect(eng.setAusbauActiveProject('cozyCorner')).toBe(true);
    expect(selectUpgrades(eng.getSnapshot()).find((p) => p.active)?.id).toBe('cozyCorner');
    eng.destroy();
  });

  it('applyPart inkrementiert, latchet fertig bei 3 und weist das vierte Teil ab', () => {
    const a = createAusbauSave();
    expect(setActiveProject(a, 'generator')).toBe(true);
    expect(applyPart(a, 'generator')).toEqual({ ok: true, finished: false });
    expect(applyPart(a, 'generator')).toEqual({ ok: true, finished: false });
    expect(applyPart(a, 'generator')).toEqual({ ok: true, finished: true });
    expect(a.upgrades.generator).toEqual({ placed: 3, total: 3, fertig: true });
    expect(applyPart(a, 'generator')).toEqual({ ok: false, reason: 'vollendet' });
  });

  it('Teile ins NICHT-aktive Projekt gehen schriftlich verloren abgewiesen', () => {
    const a = createAusbauSave();
    setActiveProject(a, 'cozyCorner');
    expect(applyPart(a, 'generator')).toEqual({ ok: false, reason: 'inactiveProject' });
    expect(applyPart(a, 'nirgendwo')).toEqual({ ok: false, reason: 'unknownProject' });
  });

  it('placeUpgradePart belastet das Bauteile-Konto exakt; leere Tasche wird abgelehnt', () => {
    const { eng } = seeded();
    completeSmallTasks(eng, 2); // +2 Bauteile
    expect(eng.getSnapshot().parts).toBe(2);
    expect(eng.setAusbauActiveProject('generator')).toBe(true);
    expect(eng.placeUpgradePart('generator')).toEqual({ ok: true, cost: 1 });
    expect(eng.placeUpgradePart('generator')).toEqual({ ok: true, cost: 1 });
    expect(eng.getSnapshot().parts).toBe(0);
    const denied = eng.placeUpgradePart('generator');
    expect(denied.ok).toBe(false);
    expect(denied.reason).toBeTruthy();
    expect(selectUpgrades(eng.getSnapshot())[0]?.placed).toBe(2); // kein Geisterbaustein
    eng.destroy();
  });
});

describe('ausbau — Plattform-Gating (REQ-GJ-48/49)', () => {
  it('Plattform bleibt zu, bis der Generator fertig ist — System UND Engine', () => {
    expect(isPlatformUnlocked(createAusbauSave())).toBe(false);
    const ready = createAusbauSave();
    ready.upgrades.generator = { placed: 3, total: 3, fertig: true };
    expect(isPlatformUnlocked(ready)).toBe(true);

    const { eng } = seeded();
    expect(eng.launchDroneRun('truemerfeld')).toEqual({ ok: false, reason: 'platformLocked' });
    expect(eng.getSnapshot().ausbau.platformUnlocked).toBe(false);
    eng.destroy();
  });

  it('Generator fertig (3 Teile) schaltet die Plattform frei — Start gelingt dann', () => {
    const { eng } = seeded();
    completeSmallTasks(eng, 3); // +3 Bauteile, +3 Ladungen
    expect(eng.setAusbauActiveProject('generator')).toBe(true);
    for (let i = 0; i < 3; i++) expect(eng.placeUpgradePart('generator').ok).toBe(true);
    expect(eng.getSnapshot().ausbau.platformUnlocked).toBe(true);
    const launch = eng.launchDroneRun('truemerfeld');
    expect(launch.ok).toBe(true);
    expect(eng.getSnapshot().ausbau.expedition.status).toBe('away');
    eng.destroy();
  });
});

describe('ausbau — Gewichts-Yields (REQ-GJ-47)', () => {
  it('klein = 1/1, gros = 2/2; Snapshot-Diff je Abschluss exakt', () => {
    const { eng } = seeded();
    const before = eng.getSnapshot();
    completeSmallTasks(eng, 1);
    let after = eng.getSnapshot();
    expect(after.parts - before.parts).toBe(1);
    expect(after.ausbau.cargoCharges - before.ausbau.cargoCharges).toBe(1);

    const idBig = eng.addTask('Grosse Platte', 'big');
    expect(eng.setActiveTask(idBig as string)).toBe(true);
    const mid = eng.getSnapshot();
    expect(eng.completeActiveTask().ok).toBe(true);
    after = eng.getSnapshot();
    expect(after.parts - mid.parts).toBe(2);
    expect(after.ausbau.cargoCharges - mid.ausbau.cargoCharges).toBe(2);
    eng.destroy();
  });

  it('Leichter Tag halbiert den Tagesertrag, rundet aber NIE auf Null (Mindest-1)', () => {
    expect(computeCompletionYield('small', 1, { parts: 0, charges: 0 })).toMatchObject({
      parts: 1,
      charges: 1,
    });
    expect(computeCompletionYield('big', 1, { parts: 0, charges: 0 })).toMatchObject({
      parts: 2,
      charges: 2,
    });
    // Faktor 0,5: klein waere 0,5 — die Garantie zahlt trotzdem 1 aus.
    const leicht = computeCompletionYield('small', lightDay.hurdleFactor, { parts: 0, charges: 0 });
    expect(leicht.parts).toBeGreaterThanOrEqual(1);
    expect(leicht.charges).toBeGreaterThanOrEqual(1);
    expect(lightDay.hurdleFactor).toBeLessThan(1); // Parameter dreht dem Test das Wasser ab
  });

  it('Bruchreste wandern als Teilbestand weiter (Traegguthaben, faktorgetrieben)', () => {
    const first = computeCompletionYield('big', 0.75, { parts: 0, charges: 0 });
    expect(first.parts).toBe(1); // 1,5 → 1 ganz, 0,5 Rest
    expect(first.carryAfter.parts).toBeCloseTo(0.5, 10);
    const second = computeCompletionYield('big', 0.75, first.carryAfter);
    expect(second.parts).toBe(2); // 0,5 + 1,5 = 2,0 → 2 ganz
    expect(second.carryAfter.parts).toBeCloseTo(0, 10);
  });

  it('Leichter Tag wirkt flaechendeckend im Engine-Pfad (gross: 2 → 1)', () => {
    const { eng } = seeded();
    eng.setWerkstattEasyDay(true);
    const id = eng.addTask('Halbtagsblokc', 'big');
    expect(eng.setActiveTask(id as string)).toBe(true);
    const before = eng.getSnapshot();
    expect(eng.completeActiveTask().ok).toBe(true);
    const after = eng.getSnapshot();
    expect(after.parts - before.parts).toBe(1); // 2 × 0,5 = 1 — kein Abwrunden moeglich
    expect(after.ausbau.cargoCharges - before.ausbau.cargoCharges).toBe(1);
    eng.destroy();
  });

  it('Zero-Yield-Guard: ohne aktive Aufgabe entsteht KEIN Ertrag', () => {
    const { eng } = seeded();
    const before = eng.getSnapshot();
    const receipt = eng.completeActiveTask();
    expect(receipt.ok).toBe(false);
    const after = eng.getSnapshot();
    expect(after.parts).toBe(before.parts);
    expect(after.ausbau.cargoCharges).toBe(before.ausbau.cargoCharges);
    eng.destroy();
  });

  it('60 s Idle ohne echten Abschluss: null Bewegung in Ladungen und Bauteilen', () => {
    const { eng } = seeded();
    const before = eng.getSnapshot();
    eng.advance(60000);
    const after = eng.getSnapshot();
    expect(after.parts).toBe(before.parts);
    expect(after.ausbau.cargoCharges).toBe(before.ausbau.cargoCharges);
    eng.destroy();
  });
});

describe('ausbau — Ladungs-Konto & Kapazitaet (REQ-GJ-47)', () => {
  it('clampCargo haelt den Deckel ein (Parameter-getrieben)', () => {
    expect(clampCargo(-3)).toBe(0);
    expect(clampCargo(4.7)).toBe(4);
    expect(clampCargo(droneOps.cargoCapacityCharges + 10)).toBe(droneOps.cargoCapacityCharges);
  });

  it('Uberschuessige Ladungen saettigen sanft am Deckel, Bestand schrumpft nie', () => {
    const { eng } = seeded();
    completeSmallTasks(eng, 8); // +8 Ladungen — ueber den Deckel hinaus
    expect(eng.getSnapshot().ausbau.cargoCharges).toBe(droneOps.cargoCapacityCharges);
    eng.destroy();
  });

  it('Start zieht EXAKT 1 Ladung ab', () => {
    const { eng } = seeded();
    completeSmallTasks(eng, 3);
    eng.setAusbauActiveProject('generator');
    for (let i = 0; i < 3; i++) eng.placeUpgradePart('generator');
    const before = eng.getSnapshot().ausbau.cargoCharges;
    expect(eng.launchDroneRun('truemerfeld').ok).toBe(true);
    expect(eng.getSnapshot().ausbau.cargoCharges).toBe(before - 1);
    eng.destroy();
  });
});

describe('ausbau — Expeditions-Lifecycle (REQ-GJ-49)', () => {
  function hostWith(platform: boolean, active: boolean, charges: number, status: 'idle' | 'away' | 'crateReady' = 'idle') {
    const a = createAusbauSave();
    if (platform) a.upgrades.generator = { placed: 3, total: 3, fertig: true };
    if (active) a.activeUpgradeProject = 'cozyCorner';
    a.droneCargoCharges = charges;
    a.expedition = {
      status,
      targetId: status === 'idle' ? null : 'truemerfeld',
      launchedAtMs: status === 'idle' ? null : T0,
      etaMs: status === 'idle' ? null : 75000,
    };
    return a;
  }

  it('alle Ablehnungsgruende sind typisiert und einzeln greifend', () => {
    expect(launchBlockReason(hostWith(false, true, 5), 'truemerfeld')).toBe('platformLocked');
    expect(launchBlockReason(hostWith(true, false, 5), 'truemerfeld')).toBe('noActiveProject');
    expect(launchBlockReason(hostWith(true, true, 0), 'truemerfeld')).toBe('noCharge');
    expect(launchBlockReason(hostWith(true, true, 5, 'away'), 'truemerfeld')).toBe('alreadyAway');
    expect(launchBlockReason(hostWith(true, true, 5, 'crateReady'), 'truemerfeld')).toBe('cratePadBusy');
    expect(launchBlockReason(hostWith(true, true, 5), 'mondstaub')).toBe('targetUnknown');
    expect(launchBlockReason(hostWith(true, true, 5), 'wettersatellit')).toBe('targetLocked');
  });

  it('Erfolg setzt away(Start, ETA, Ziel); Ankunft NUR per Zeitvergleich, idempotent', () => {
    const a = hostWith(true, true, 2);
    const res = startDroneRun(a, 'truemerfeld', T0);
    expect(res).toEqual({ ok: true, etaMs: 75000 });
    expect(a.droneCargoCharges).toBe(1);
    expect(a.expedition).toEqual({
      status: 'away',
      targetId: 'truemerfeld',
      launchedAtMs: T0,
      etaMs: 75000,
    });
    expect(resolveDroneArrival(a, T0 + 74999)).toBe(false);
    expect(a.expedition.status).toBe('away');
    expect(resolveDroneArrival(a, T0 + 75000)).toBe(true);
    expect(a.expedition.status).toBe('crateReady');
    expect(resolveDroneArrival(a, T0 + 999999)).toBe(false); // idempotent
  });

  it('Engine-Grenzfahrt: 1 ms vor der ETA noch away, danach Kiste auf der Plattform', () => {
    const { eng } = seeded();
    completeSmallTasks(eng, 3);
    eng.setAusbauActiveProject('generator');
    for (let i = 0; i < 3; i++) eng.placeUpgradePart('generator');
    expect(eng.launchDroneRun('truemerfeld').ok).toBe(true);
    const eta = droneOps.targets[0].flightTimeMs;
    eng.advance(eta - 1);
    let exp = selectDroneRun(eng.getSnapshot());
    expect(exp.status).toBe('away');
    expect(exp.remainingMs).toBe(1);
    eng.advance(1);
    exp = selectDroneRun(eng.getSnapshot());
    expect(exp.status).toBe('crateReady');
    expect(selectCrate(eng.getSnapshot()).cratePending).toBe(true);
    expect(eng.launchDroneRun('truemerfeld')).toEqual({ ok: false, reason: 'cratePadBusy' });
    eng.destroy();
  });

  it('Zieltabelle: Ziel 1 immer offen, Ziele 2+3 erst mit fertigem Funktisch', () => {
    expect(isTargetUnlocked(0, false)).toBe(true);
    expect(isTargetUnlocked(1, false)).toBe(false);
    expect(isTargetUnlocked(2, false)).toBe(false);
    expect(isTargetUnlocked(1, true)).toBe(true);
    expect(isTargetUnlocked(2, true)).toBe(true);
    const locked = droneTargetsView(false);
    expect(locked.map((t) => t.unlocked)).toEqual([true, false, false]);
    expect(locked.map((t) => t.flightTimeMs)).toEqual([75000, 110000, 150000]);

    const { eng } = seeded();
    completeSmallTasks(eng, 9); // genug Material
    eng.setAusbauActiveProject('radioBench');
    for (let i = 0; i < 3; i++) eng.placeUpgradePart('radioBench');
    expect(selectDroneRun(eng.getSnapshot()).targets.map((t) => t.unlocked)).toEqual([
      true,
      true,
      true,
    ]);
    eng.destroy();
  });
});

describe('ausbau — Fundkisten (REQ-GJ-50)', () => {
  const SEED = 424242;

  it('identischer Seed + identischer Nonce ⇒ identisches Ergebnis (deterministisch)', () => {
    const seedBase = crateSeedBase(SEED);
    const pool = relicRestPool([]);
    const a = rollCrate({ seedBase, nonce: 7, relicPool: pool });
    const b = rollCrate({ seedBase, nonce: 7, relicPool: pool });
    expect(a).toEqual(b);
  });

  it('Quote und Bonusspanne kommen ausschliesslich aus den Parametern (Klartextpflicht)', () => {
    const { eng } = seeded();
    const crate = selectCrate(eng.getSnapshot());
    expect(crate.partsChancePercent).toBe(crateParams.partsChancePercent);
    expect(crate.bonusSpan).toEqual([crateParams.partBonusMin, crateParams.partBonusMax]);
    eng.destroy();
  });

  it('Relikte ziehen NUR aus dem Restpool — Doppelbesetzung strukturell unmoeglich', () => {
    const seedBase = crateSeedBase(SEED);
    const owned = new Set<ReliktId>();
    let strikes = 0;
    for (let nonce = 0; nonce < 20000 && owned.size < 6; nonce++) {
      const pool = relicRestPool([...owned]);
      const result = rollCrate({ seedBase, nonce, relicPool: pool });
      if (result.kind === 'relic') {
        expect(owned.has(result.relicId)).toBe(false); // INVARIANTE
        owned.add(result.relicId);
        strikes = 0;
      } else {
        strikes++;
      }
    }
    expect(owned.size).toBe(6); // Pool laesst sich voll bergen
    expect(strikes).toBeLessThan(20000);
  });

  it('erschöpfter Reliktpool erzwingt gruendlich Bauteile (nie Null, nie Duplikat)', () => {
    const seedBase = crateSeedBase(SEED);
    for (let nonce = 0; nonce < 25; nonce++) {
      const result = rollCrate({ seedBase, nonce, relicPool: [] });
      expect(result.kind).toBe('parts');
      if (result.kind === 'parts') {
        expect(result.amount).toBeGreaterThanOrEqual(crateParams.partBonusMin);
        expect(result.amount).toBeLessThanOrEqual(crateParams.partBonusMax);
      }
    }
  });

  it('Bonusteile landen im AKTIVEN Projekt; Ueberhang faellt als Zahl heraus', () => {
    const a = createAusbauSave();
    setActiveProject(a, 'cozyCorner');
    expect(deliverBonusParts(a, 2)).toEqual({ projectId: 'cozyCorner', placed: 2, overflow: 0 });
    expect(a.upgrades.cozyCorner.placed).toBe(2);
    expect(deliverBonusParts(a, 2)).toEqual({ projectId: 'cozyCorner', placed: 1, overflow: 1 });
    expect(a.upgrades.cozyCorner.fertig).toBe(true);
    expect(deliverBonusParts(a, 2)).toEqual({ projectId: 'cozyCorner', placed: 0, overflow: 2 });
    expect(deliverBonusParts({ ...a, activeUpgradeProject: null }, 3)).toEqual({
      projectId: null,
      placed: 0,
      overflow: 3,
    });
  });

  it('Engine-Oeffnung: Kiste verschwindet, Drohne kehrt heim, Ergebnis landet fachgerecht', () => {
    const { eng } = seeded();
    completeSmallTasks(eng, 3);
    eng.setAusbauActiveProject('generator');
    for (let i = 0; i < 3; i++) eng.placeUpgradePart('generator');
    eng.launchDroneRun('truemerfeld');
    eng.advance(droneOps.targets[0].flightTimeMs);
    const before = eng.getSnapshot();
    const opened = eng.openLandedCrate();
    expect(opened.ok).toBe(true);
    const after = eng.getSnapshot();
    expect(after.ausbau.cratePending).toBe(false);
    expect(after.ausbau.expedition.status).toBe('idle');
    const result = (opened as { result?: { kind: string } }).result;
    expect(result).toBeDefined();
    if (result?.kind === 'relic') {
      expect(after.ausbau.relics).toHaveLength(before.ausbau.relics.length + 1);
    } else {
      const progressed =
        after.parts > before.parts ||
        (after.ausbau.projects.find((p) => p.id === 'generator')?.placed ?? 0) >
          (before.ausbau.projects.find((p) => p.id === 'generator')?.placed ?? 0);
      expect(progressed).toBe(true);
    }
    expect(eng.openLandedCrate().ok).toBe(false); // nichts Zweites zu holen
    eng.destroy();
  });
});

describe('ausbau — Werkstueck (REQ-GJ-51)', () => {
  it('liegt synchron nach dem Abschluss, Hand-Einsammeln Raeumt Und Endet Sanft', () => {
    const { eng } = seeded();
    completeSmallTasks(eng, 1);
    expect(selectLoosePiece(eng.getSnapshot())).toBe(true);
    expect(eng.takeLoosePieceManually()).toBe(true);
    expect(selectLoosePiece(eng.getSnapshot())).toBe(false);
    expect(eng.takeLoosePieceManually()).toBe(false); // nichts Zweites da
    eng.destroy();
  });

  it('Auto-Einsammeln grenzscharf: 1 ms vor der Frist da, ab der Frist weg', () => {
    const { eng } = seeded();
    completeSmallTasks(eng, 1);
    eng.advance(loosePieceParams.autoCollectMs - 1);
    expect(selectLoosePiece(eng.getSnapshot())).toBe(true);
    eng.advance(1);
    expect(selectLoosePiece(eng.getSnapshot())).toBe(false); // Szene raumte selbst auf
    eng.destroy();
  });

  it('System-Grenzen: overdue erst ab >= autoCollectMs; nehmen ohne Stueck harmlos', () => {
    const a = createAusbauSave();
    spawnLoosePiece(a, T0);
    expect(loosePieceOverdue(a.loosePiece, T0 + loosePieceParams.autoCollectMs - 1, loosePieceParams.autoCollectMs)).toBe(false);
    expect(loosePieceOverdue(a.loosePiece, T0 + loosePieceParams.autoCollectMs, loosePieceParams.autoCollectMs)).toBe(true);
    expect(takeLoosePiece(a)).toBe(true);
    expect(takeLoosePiece(a)).toBe(false);
    expect(a.loosePiece).toBeNull();
  });
});

describe('ausbau — Normalisierung & Selektorrohre (REQ-GJ-47..54)', () => {
  it('Werksdefaults der ganzen Sektion; alter Mute-Schalter wird ehrenvoll geerbt', () => {
    expect(normalizeAusbauSection(undefined)).toMatchObject({
      droneCargoCharges: 0,
      cratePending: false,
      relics: [],
      audioMuted: false,
      crateSeq: 0,
    });
    expect(normalizeAusbauSection(undefined, true).audioMuted).toBe(true);
    const { eng } = seeded();
    expect(selectAudioPrefs(eng.getSnapshot())).toEqual({ audioMuted: false });
    eng.destroy();
  });

  it('kaputte Felder reparieren sich still (gekuemmte Defaults, keine Exceptions)', () => {
    const repaired = normalizeAusbauSection({
      upgrades: { generator: { placed: 99, total: 3, fertig: false } },
      expedition: { status: 'imOrbit' },
      relics: ['kompass', 'plombe', 'kompass'],
      droneCargoCharges: -4,
      loosePiece: { present: 'ja' },
    });
    expect(repaired.upgrades.generator).toEqual({ placed: 3, total: 3, fertig: true });
    expect(repaired.expedition.status).toBe('idle');
    expect(repaired.relics).toEqual(['kompass']); // Junk raus, Dublette raus
    expect(repaired.droneCargoCharges).toBe(0);
    expect(repaired.loosePiece).toBeNull();
  });

  it('Selektoren liefern die Fachrohre ohne Dekoration', () => {
    const { eng } = seeded();
    const snap = eng.getSnapshot();
    expect(selectRelicts(snap)).toEqual({ owned: [], restCount: 6 });
    expect(selectAudioPrefs(snap)).toEqual({ audioMuted: false });
    expect(selectUpgrades(snap)).toEqual(snap.ausbau.projects);
    expect(selectDroneRun(snap)).toEqual(snap.ausbau.expedition);
    eng.destroy();
  });
});
