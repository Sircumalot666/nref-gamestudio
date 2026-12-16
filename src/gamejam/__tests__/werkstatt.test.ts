// Suite Iteration 5 (REQ-GJ-41..46): DIE WERKSTATT — genau 1 aktive Aufgabe,
// Baselines-Zaehler ab Alt-Saves bei 0, kalendertagsweiter „Leichter Tag",
// SYNCHRONES warmes Feedback, EINMALIGER Durchbruch, Legacy-Gate Default aus.

import { describe, expect, it } from 'vitest';
import { legacyStation, werkstatt } from '../config/jamParameters.ts';
import { JamEngine } from '../engine/JamEngine.ts';
import { selectWerkstatt } from '../state/useJamSnapshot.ts';
import { loadInto, makeV2Save, MemStorage, T0 } from './fixtures.ts';

const DAY_A = '2026-03-01';
const DAY_B = '2026-03-02';

function makeEngine(memory: MemStorage, todayIso: string = DAY_A): JamEngine {
  return new JamEngine({ storage: memory, now: () => T0, todayIso: () => todayIso });
}

function seeded(tasksDoneHistoric = 0): { eng: JamEngine; memory: MemStorage } {
  const memory = new MemStorage();
  loadInto(memory, makeV2Save((s) => {
    s.tasksDoneCount = tasksDoneHistoric;
    s.iter2.rng.seed = 7;
  }));
  const eng = makeEngine(memory);
  eng.drainEvents(); // Boot-Radau (Besatz-Ankunft usw.) abgreifen
  return { eng, memory };
}

describe('werkstatt — Durchbruchsgrenze (REQ-GJ-46)', () => {
  it('2 Abschlüsse: kein Durchbruch; 3.: GENAU EIN Feuer; Wiederholung feuert nicht erneut', () => {
    const { eng } = seeded();
    const ids = ['A', 'B', 'C', 'D'].map((l) => eng.addTask(l) ?? '');
    expect(eng.setActiveTask(ids[0] ?? '')).toBe(true);
    expect(eng.completeActiveTask().ok).toBe(true);
    expect(eng.setActiveTask(ids[1] ?? '')).toBe(true);
    expect(eng.completeActiveTask().ok).toBe(true);

    let ws = selectWerkstatt(eng.getSnapshot());
    expect(ws.tasksCompletedSinceBaseline).toBe(2);
    expect(ws.breakthroughAchieved).toBe(false);
    // @req REQ-GJ-45 — JEDER Abschluss blitzt kurz warm auf (Mini-Zeremonie,
    // miniCeremonyMs < warmFeedback.maxMs); der große Durchbruch bleibt exclusiv.
    expect(ws.phase).toBe('ceremony');

    eng.setActiveTask(ids[2] ?? '');
    expect(eng.completeActiveTask().ok).toBe(true);
    ws = selectWerkstatt(eng.getSnapshot());
    expect(ws.tasksCompletedSinceBaseline).toBe(3);
    expect(ws.breakthroughAchieved).toBe(true);

    const breakthroughs = eng.drainEvents().filter((e) => e.kind === 'werkstattBreakthrough');
    expect(breakthroughs).toHaveLength(1); // GENAU EINMAL

    // Wiederholung (manuell neu gewählt) feuert NIEMALS erneut.
    eng.setActiveTask(ids[3] ?? '');
    expect(eng.completeActiveTask().ok).toBe(true);
    expect(selectWerkstatt(eng.getSnapshot()).tasksCompletedSinceBaseline).toBe(4);
    expect(eng.drainEvents().some((e) => e.kind === 'werkstattBreakthrough')).toBe(false);
    expect(selectWerkstatt(eng.getSnapshot()).phase).toBe('warmHome'); // Dauerzustand
    eng.destroy();
  });

  it('kein Auto-Nachschub: nach jedem Abschluss ist der Fokus LEER bis zur manuellen Wahl', () => {
    const { eng } = seeded();
    const id = eng.addTask('Solo') ?? '';
    eng.setActiveTask(id);
    expect(selectWerkstatt(eng.getSnapshot()).activeTask?.id).toBe(id);
    eng.completeActiveTask();
    expect(selectWerkstatt(eng.getSnapshot()).activeTask).toBeNull(); // kein Nachschub
    expect(eng.releaseActiveTask(), 'Freigabe ohne Aktiva bleibt harmlos').toBeUndefined();

    const bogus = eng.setActiveTask('unbekannt');
    expect(bogus).toBe(false);
    expect(selectWerkstatt(eng.getSnapshot()).activeTask).toBeNull();
    eng.destroy();
  });
});

describe('werkstatt — Alt-Save-Migration (REQ-GJ-46)', () => {
  it('Fixture-Save ohne neue Felder: Zähler 0, Durchbruch unerreicht trotz historischer Last', () => {
    const memory = new MemStorage();
    loadInto(memory, makeV2Save((s) => {
      s.tasksDoneCount = 412; // historische Abschlüsse aus Alt-Zeiten
      s.tasks = [
        { id: 'alt1', label: 'Damals erledigt', createdAt: T0 - 5000, doneAt: T0 - 4000 },
        { id: 'alt2', label: 'Noch offen', createdAt: T0 - 3000 },
      ];
    }));
    const eng = makeEngine(memory);
    const ws = selectWerkstatt(eng.getSnapshot());
    expect(ws.tasksCompletedSinceBaseline).toBe(0); // Baseline-Start, Geschichte ignoriert
    expect(ws.breakthroughAchieved).toBe(false);
    expect(ws.phase).toBe('coldEmergency'); // die einmalige Inszenierung bleibt jedem vorbehalten
    expect(ws.tasksToBreakthrough).toBe(werkstatt.tasksToBreakthrough);
    eng.destroy();
  });
});

describe('werkstatt — Leichter Tag (REQ-GJ-44)', () => {
  it('wirksam am selben Kalendertag, ungültig nach Tageswechsel, Umschalten ohne Zähler-Effekt', () => {
    const { eng, memory } = seeded();
    const nominal = werkstatt.nominalTaskHurdleMs;
    expect(eng.werkstattHurdleMs()).toBe(nominal);

    eng.setWerkstattEasyDay(true);
    expect(eng.werkstattHurdleMs()).toBe(Math.round(nominal * 0.5)); // Faktor aus Parametern
    expect(selectWerkstatt(eng.getSnapshot()).easyDayEffective).toBe(true);

    // Umschalten hin und her: null Seiteneffekt auf Zähler/Vermögen.
    eng.setWerkstattEasyDay(false);
    expect(eng.werkstattHurdleMs()).toBe(nominal);
    eng.setWerkstattEasyDay(true);
    eng.addTask('Hürdenlauf');
    eng.setActiveTask(eng.getSnapshot().tasksOpen[0]?.id ?? '');
    eng.completeActiveTask();
    expect(selectWerkstatt(eng.getSnapshot()).tasksCompletedSinceBaseline).toBe(1);
    expect(eng.drainEvents().every((e) => e.kind !== 'werkstattBreakthrough')).toBe(true);
    expect(eng.getSnapshot().notice).toBeNull(); // keine Reset-Meldung

    eng.flushSave();
    eng.destroy();

    // Reload AM ANDEREN Kalendertag: Preference überlebt, wirkt aber NICHT mehr.
    const engNextDay = makeEngine(memory, DAY_B);
    const wsNext = selectWerkstatt(engNextDay.getSnapshot());
    expect(wsNext.easyDayPreferred).toBe(true);
    expect(wsNext.easyDayEffective).toBe(false);
    expect(engNextDay.werkstattHurdleMs()).toBe(nominal);
    engNextDay.destroy();

    // Reload AM SELBEN Tag: weiterhin wirksam (kalendertagsweit bis zum Wechsel).
    const memSame = new MemStorage();
    loadInto(memSame, makeV2Save());
    const engSame = makeEngine(memSame, DAY_A);
    engSame.setWerkstattEasyDay(true);
    engSame.flushSave();
    engSame.destroy();
    const engAgain = makeEngine(memSame, DAY_A);
    expect(selectWerkstatt(engAgain.getSnapshot()).easyDayEffective).toBe(true);
    engAgain.destroy();
  });

  it('Hürdenfaktor beschleunigt die Abschlussanzeige exakt um den Parameterfaktor', () => {
    const { eng } = seeded();
    const id = eng.addTask('Viertelstunde') ?? '';
    eng.startFocus(id);
    eng.advance(150000);
    const plain = eng.getSnapshot().focus?.fill01 ?? 0;
    eng.setWerkstattEasyDay(true);
    const eased = eng.getSnapshot().focus?.fill01 ?? 0;
    expect(eased / plain).toBeCloseTo(2, 6); // Hürde halbiert → doppelt so schnell gefüllt
    eng.destroy();
  });
});

describe('werkstatt — synchrones Feedback (REQ-GJ-45)', () => {
  it('Callback + Ereignis entstehen im SELBEN Tick wie die Complete-Action', () => {
    const { eng } = seeded();
    const seen: Array<{ ordinal: number; breakthrough: boolean }> = [];
    const off = eng.onWerkstattCompletion((pay) => seen.push({ ordinal: pay.ordinal, breakthrough: pay.breakthrough }));

    const id = eng.addTask('Sofort') ?? '';
    eng.setActiveTask(id);
    const receipt = eng.completeActiveTask();
    expect(receipt.ok).toBe(true);

    // Ohne EINEN einzigen tick()/advance()-Aufruf:
    expect(seen).toEqual([{ ordinal: 1, breakthrough: false }]);
    const kinds = eng.drainEvents().map((e) => e.kind);
    expect(kinds).toContain('werkstattTaskCompleted');

    // Durchbruch ebenfalls synchron im selben Aufrufstack:
    const bSeen: boolean[] = [];
    eng.onWerkstattCompletion((pay) => bSeen.push(pay.breakthrough));
    for (let i = 0; i < 2; i++) {
      eng.setActiveTask(eng.addTask(`Weitere ${i}`) ?? '');
      eng.completeActiveTask();
    }
    expect(bSeen[bSeen.length - 1]).toBe(true); // 3. Abschluss trägt das Flag synchron
    off();
    eng.destroy();
  });
});

describe('werkstatt — Legacy-Gate (REQ-GJ-41)', () => {
  it('Default ist AUS; Werkstatt-Abschluss führt KEINE Alt-Nebenwirkungen aus', () => {
    expect(legacyStation.enabled).toBe(false); // Parameter-Default
    const { eng } = seeded();
    expect(eng.isLegacyStationEnabled()).toBe(false);

    const before = eng.getSnapshot();
    const id = eng.addTask('Still') ?? '';
    eng.setActiveTask(id);
    expect(eng.completeActiveTask().ok).toBe(true);
    const after = eng.getSnapshot();

    expect(after.chunks).toHaveLength(before.chunks.length); // kein Schrottborn
    expect(after.debrisStats.totalSpawned).toBe(before.debrisStats.totalSpawned);
    expect(after.world.patina).toBe(before.world.patina); // keine Patina-Seite
    expect(after.currentOrder?.id).toBe(before.currentOrder?.id); // keine Blitz-Rotation
    expect(after.sparks).toBe(before.sparks + 1); // Buchhaltung selbst bleibt korrekt
    eng.destroy();
  });

  it('Legacy-Pfad bleibt unangetastet funktionfähig (Parken statt Entfernen)', () => {
    const { eng } = seeded();
    const before = eng.getSnapshot();
    const id = eng.addTask('Klassiker') ?? '';
    expect(eng.completeTask(id).ok).toBe(true);
    const after = eng.getSnapshot();
    expect(after.debrisStats.totalSpawned).toBe(before.debrisStats.totalSpawned + 1); // Alt-Pfad arbeitet weiter
    expect(selectWerkstatt(after).tasksCompletedSinceBaseline).toBe(0); // zählt bewusst NICHT in die Baseline
    eng.destroy();
  });
});

describe('werkstatt — Persistenz/Flush intakt (Regression + REQ-GJ-46)', () => {
  it('Durchbruch-Flag überlebt Reload; Zähler läuft weiter; kein zweites Feuer je Leben', () => {
    const { eng, memory } = seeded();
    for (let i = 0; i < 3; i++) {
      eng.setActiveTask(eng.addTask(`B${i}`) ?? '');
      eng.completeActiveTask();
    }
    eng.flushSave();
    eng.destroy();

    const eng2 = makeEngine(memory);
    const ws = selectWerkstatt(eng2.getSnapshot());
    expect(ws.breakthroughAchieved).toBe(true);
    expect(ws.phase).toBe('warmHome'); // Reload landet direkt im Warmzustand
    expect(ws.tasksCompletedSinceBaseline).toBe(3);
    eng2.setActiveTask(eng2.addTask('Danach') ?? '');
    eng2.completeActiveTask();
    expect(eng2.drainEvents().some((e) => e.kind === 'werkstattBreakthrough')).toBe(false);
    expect(selectWerkstatt(eng2.getSnapshot()).tasksCompletedSinceBaseline).toBe(4);
    eng2.destroy();

    // Byte-stabiler Roundtrip mit neuer Sektion (Idempotenz).
    const dumpOnce = memory.dump();
    const eng3 = makeEngine(memory);
    eng3.flushSave();
    eng3.destroy();
    expect(memory.dump()).toBe(dumpOnce);
  });
});
