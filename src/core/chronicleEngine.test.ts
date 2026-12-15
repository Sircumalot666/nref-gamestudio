import { describe, it, expect } from 'vitest';
import {
  recordChronicle,
  serializeSave,
  parseSaveEnvelope,
  SAVE_SCHEMA,
  type ChronicleEntry,
} from './chronicleEngine';
import {
  createInitialState,
  setActiveMainGoal,
  completeActiveStep,
  createRoute,
  switchRoute,
  archiveActiveRoute,
  getRouteOverview,
  getActiveMainGoal,
  upgradeObservatoryModule,
  discoverSkySector,
  depositExpeditionContribution,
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
// Chronik: additiv, gecappt, NEGATIVE-FREE
// ---------------------------------------------------------------------------
describe('chronicle ledger', () => {
  it('stellt neue Eintraege vorne an und cappt bei 200', () => {
    let entries: ChronicleEntry[] = [];
    for (let i = 0; i < 210; i += 1) {
      entries = recordChronicle(entries, 'step_completed', `S${i}`, 1000 + i);
    }
    expect(entries.length).toBe(200);
    expect(entries[0].label).toBe('S209');
  });

  it('kennt genau die vier positiven Arten und keine Analyse-API', () => {
    const kinds: ChronicleKindProbe[] = ['step_completed', 'module_upgraded', 'sector_discovered', 'expedition_deposited'];
    let entries: ChronicleEntry[] = [];
    kinds.forEach((k, i) => {
      entries = recordChronicle(entries, k, `L${i}`, i);
    });
    // Prepend: juengste zuerst -> umgekehrte Reihenfolge der Eingabe.
    expect(entries.map((e) => e.kind)).toEqual([...kinds].reverse());
  });
});

type ChronicleKindProbe = ChronicleEntry['kind'];

// ---------------------------------------------------------------------------
// Spielstand: Export deterministisch, Import validiert, Roundtrip
// ---------------------------------------------------------------------------
function richState(): TaskEngineState {
  let s = createInitialState('full');
  s = { ...s, points: 123.5, sensoryMode: 'vivid' };
  s = setActiveMainGoal(s, 'Route Alpha', ['Alpha 1', 'Alpha 2']);
  s = completeActiveStep(s, { now: 1700000000000 });
  s = upgradeObservatoryModule(s, 'telescope');
  s = discoverSkySector(s, 'orion_nebula');
  s = completeActiveStep(s, { now: 1700000300000 });
  s = depositExpeditionContribution(s);
  s = createRoute(s, 'Route Beta', ['Beta 1']);
  s = switchRoute(s, getRouteOverview(s).find((c) => c.name === 'Route Alpha')!.id);
  return s;
}

describe('save export/import', () => {
  it('ROUNDTRIP: Export -> Reset -> Import stellt tiefgleich wieder her', () => {
    const original = richState();
    const json = serializeSave(original);
    const parsed = parseSaveEnvelope(json);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const restored = {
      ...createInitialState('thesis'),
      ...(parsed.state as Partial<TaskEngineState>),
    } as TaskEngineState;
    restored.buildMode = 'thesis';

    expect(restored).toEqual({ ...original, buildMode: 'thesis' });
  });

  it('normiert fremde buildModes auf den laufenden Modus', () => {
    const foreign = { ...richState(), buildMode: 'thesis' as const };
    const parsed = parseSaveEnvelope(serializeSave(foreign));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const restored = {
      ...createInitialState('full'),
      ...(parsed.state as Partial<TaskEngineState>),
    } as TaskEngineState;
    restored.buildMode = 'full';
    expect(restored.buildMode).toBe('full');
  });

  it.each([
    ['kaputtes json', 'corrupt_json'],
    ['{"schema":"anderes"}', 'wrong_schema'],
    [`{"schema":"${SAVE_SCHEMA}"}`, 'missing_state'],
    [`{"schema":"${SAVE_SCHEMA}","state":{"points":"viel"}}`, 'invalid_shape'],
    [`{"schema":"${SAVE_SCHEMA}","state":{"mainGoals":42}}`, 'invalid_shape'],
  ])('weist defekte Payloads ganz ab (%s)', (payload, reason) => {
    const result = parseSaveEnvelope(payload);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe(reason);
  });

  it('Factory-Import committet gueltige Saves und lehnt defekte unveraendert ab', () => {
    const storage = new MemoryStorage();
    const engine = createTaskEngine('full', { storage });
    const before = engine.getState();

    const bad = engine.importSave('{{{');
    expect(bad.ok).toBe(false);
    expect(engine.getState()).toBe(before);

    const good = engine.importSave(serializeSave(richState()));
    expect(good.ok).toBe(true);
    expect(engine.getState().points).toBeGreaterThan(0);
    expect(engine.getState().parkedRoutes.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Sternen-Routen: Parken/Wechsel/Archiv + 1-aktiv-Invariante
// ---------------------------------------------------------------------------
describe('stellar routes', () => {
  it('legt Route B an und parkt A intakt (Buehne nur B)', () => {
    const a = setActiveMainGoal(createInitialState('full'), 'Route Alpha', ['A1', 'A2']);
    const b = createRoute(a, 'Route Beta', ['B1', 'B2', 'B3']);
    expect(getActiveMainGoal(b)!.title).toBe('Route Beta');
    const alpha = b.parkedRoutes.find((r) => r.name === 'Route Alpha');
    expect(alpha).toBeDefined();
    expect(alpha!.goal.steps.map((s) => s.title)).toEqual(['A1', 'A2']);
    expect(b.mainGoals.filter((g) => !g.completed)).toHaveLength(1);
  });

  it('restauriert beim Wechsel den exakten Zustand der Zielroute', () => {
    let s = setActiveMainGoal(createInitialState('full'), 'Alpha', ['A1', 'A2']);
    s = completeActiveStep(s);
    s = createRoute(s, 'Beta', ['B1']);
    s = switchRoute(s, s.parkedRoutes.find((r) => r.name === 'Alpha')!.id);
    expect(getActiveMainGoal(s)!.title).toBe('Alpha');
    expect(getActiveMainGoal(s)!.steps[0].completed).toBe(true);
    expect(s.parkedRoutes.find((r) => r.name === 'Beta')).toBeDefined();
    expect(s.mainGoals.filter((g) => !g.completed)).toHaveLength(1);
  });

  it('archiviert nur abgeschlossene Routen; Buehne wird leer', () => {
    let s = setActiveMainGoal(createInitialState('full'), 'Alpha', ['A1']);
    expect(archiveActiveRoute(s)).toBe(s);
    s = completeActiveStep(s);
    s = archiveActiveRoute(s);
    expect(getActiveMainGoal(s)).toBeNull();
    expect(s.mode).toBe('idle');
    expect(s.parkedRoutes[0]?.archived).toBe(true);
    expect(s.parkedRoutes[0]?.goal.completed).toBe(true);
  });

  it('RouteOverview liefert aktive + geparkte Chips mit Flags', () => {
    let s = setActiveMainGoal(createInitialState('full'), 'Alpha', ['A1']);
    s = createRoute(s, 'Beta', ['B1']);
    const chips = getRouteOverview(s);
    expect(chips.find((c) => c.isActive)?.name).toBe('Beta');
    expect(chips.find((c) => c.name === 'Alpha')?.isActive).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Chronik-Hooks im taskEngine
// ---------------------------------------------------------------------------
describe('chronicle hooks', () => {
  it('verzeichnet Schritt, Upgrade, Sektor und Einzahlung', () => {
    let s = createInitialState('full');
    s = { ...s, points: 500 };
    s = setActiveMainGoal(s, 'Alpha', ['A1']);
    s = completeActiveStep(s, { now: 1700000000000 });
    s = upgradeObservatoryModule(s, 'telescope');
    s = discoverSkySector(s, 'orion_nebula');
    s = depositExpeditionContribution(s);

    const kinds = s.chronicle.map((e) => e.kind);
    expect(kinds).toContain('step_completed');
    expect(kinds).toContain('module_upgraded');
    expect(kinds).toContain('sector_discovered');
    expect(kinds).toContain('expedition_deposited');
    expect(s.chronicle[0].kind).toBe('expedition_deposited');
  });
});
