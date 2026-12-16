// Persistenz-Adapter: localStorage mit Backup-Key, Versions-Disposition und
// verlustfreier Migration. Iteration 2 (SAVE_VERSION_ITER2): Funken + Photonen
// werden 1:1 in das interne Bauteile-Konto konsolidiert (nichts verworfen, die
// alten Zaehler bleiben zusätzlich lesbar), gezuendete Sterne wandern als
// „Gruendungs-Sterne“-Plakette in die Vitrine, das Leichter-Tag-Flag wird
// ergaenzt. Aelteste Saves laden weiter; unbekannte Felder werden beim Revival
// bewusst ignoriert (Vorwaertskompatibilitaet). // @req REQ-GJ-29
//
// Iteration 3 (REQ-GJ-31/32): Crew-Anker + Relikt-Identitaeten sind ADDITIVE
// Felder — fehlende Werte werden deterministisch nachgefuellt (hash-basiert,
// kein Reroll), deshalb ist KEIN Versionsbump noetig; Writer bleiben v2.

import {
  isKnownWorkAnchor,
  SAVE_BACKUP_KEY,
  SAVE_KEY,
  SAVE_VERSION_ITER2,
  SAVE_VERSION_ITER6,
} from '../config/jamParameters.ts';
import { hashString } from '../engine/rng.ts';
import { backfillRelicIdentity } from '../engine/systems/expedition.ts';
import { workAnchorForMemberId } from '../engine/systems/crewLife.ts';
import { normalizeAusbauSection } from '../engine/systems/upgrades.ts';
import { normalizeWerkstattSection } from '../engine/systems/werkstatt.ts';
import type {
  Coupon,
  CrewMember,
  CrewPhase,
  GroundFind,
  WorldMemorySave,
  ExpeditionFlight,
  ExpeditionOutcome,
  GalleryEntry,
  JamSave,
  JamSaveV2,
  JamTask,
  LightDayAdjustment,
  MainQuestState,
  ModuleId,
  OrbitChunk,
  QuestStep,
  RelicIdentity,
  RelicRank,
  SavedStar,
  Sense,
  StationModule,
  StationModuleStatus,
} from '../engine/simTypes.ts';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Kopfloser Sicherheitsprobe: null, wenn Storage fehlt/verweigert (Privatmodus). */
export function probeStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const probe = '__gw_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return null;
  }
}

type LoadOptions = { now?: number };

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}
function intNum(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.trunc(v) : fallback;
}
function str(v: unknown, fallback: string): string {
  return typeof v === 'string' ? v : fallback;
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function reviveTask(raw: unknown): JamTask | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Partial<JamTask>;
  if (typeof r.id !== 'string' || typeof r.label !== 'string' || typeof r.createdAt !== 'number') {
    return null;
  }
  // Kanonische Feldreihenfolge (Byte-Stabilität des Roundtrips): weight VOR
  // doneAt — der Builder prägt weight vor dem Abschluss-Zeitstempel.
  const task: JamTask = { id: r.id, label: r.label, createdAt: r.createdAt };
  if (r.weight === 'big' || r.weight === 'small') task.weight = r.weight; // @req REQ-GJ-47
  if (typeof r.doneAt === 'number') task.doneAt = r.doneAt;
  if (typeof r.dueTs === 'number') task.dueTs = r.dueTs;
  if (typeof r.groupId === 'string') task.groupId = r.groupId;
  return task;
}

function reviveTasks(raw: unknown): JamTask[] {
  const arr = Array.isArray(raw) ? raw : [];
  return arr.map(reviveTask).filter((t): t is JamTask => t !== null);
}

function reviveStars(raw: unknown): SavedStar[] {
  const arr = Array.isArray(raw) ? raw : [];
  const stars: SavedStar[] = [];
  for (const s of arr) {
    if (typeof s !== 'object' || s === null) continue;
    const sv = s as Partial<SavedStar>;
    if (typeof sv.id !== 'string' || typeof sv.taskId !== 'string' || typeof sv.litAt !== 'number') continue;
    stars.push({
      id: sv.id,
      taskId: sv.taskId,
      label: typeof sv.label === 'string' ? sv.label : '',
      azDeg: typeof sv.azDeg === 'number' ? sv.azDeg : 0,
      alt01: typeof sv.alt01 === 'number' ? sv.alt01 : 0.5,
      litAt: sv.litAt,
      hueShift: typeof sv.hueShift === 'number' ? sv.hueShift : 0,
    });
  }
  return stars;
}

function reviveUpgrades(raw: unknown): JamSave['upgrades'] {
  const u = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<JamSave['upgrades']>;
  return {
    eggs: intNum(u.eggs, 0),
    tether: intNum(u.tether, 0),
    mirror: intNum(u.mirror, 0),
  };
}

function reviveSettings(raw: unknown): JamSave['settings'] {
  if (typeof raw !== 'object' || raw === null) return {};
  const s = raw as JamSave['settings'];
  return {
    ...(typeof s.sense === 'string' ? { sense: s.sense as Sense } : {}),
    ...(typeof s.muted === 'boolean' ? { muted: s.muted } : {}),
  };
}

function reviveFocus(raw: unknown, fbNow: number): JamSave['focus'] {
  const f = raw as { taskId?: unknown; startedAtEpoch?: unknown } | null | undefined;
  if (f && typeof f.taskId === 'string') {
    return { taskId: f.taskId, startedAtEpoch: num(f.startedAtEpoch, fbNow) };
  }
  return null;
}

/** v1-Wiederbelebung (Identiktaet des Alpha-Formats, unbekannte Felder weg). */
function reviveSaveV1(raw: unknown, fbNow: number): JamSave | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Partial<JamSave>;
  if (r.v !== 1) return null;
  if (typeof r.photons !== 'number' || typeof r.sparks !== 'number') return null;
  return {
    v: 1,
    createdAt: num(r.createdAt, fbNow),
    lastSeenAt: num(r.lastSeenAt, fbNow),
    photons: r.photons,
    sparks: r.sparks,
    lifetimePhotons: num(r.lifetimePhotons, r.photons),
    tasksDoneCount: intNum(r.tasksDoneCount, 0),
    tasks: reviveTasks(r.tasks),
    stars: reviveStars(r.stars),
    upgrades: reviveUpgrades(r.upgrades),
    ignitionStage: intNum(r.ignitionStage, 0),
    focus: reviveFocus(r.focus, fbNow),
    onboardingBeat: intNum(r.onboardingBeat, 1),
    settings: reviveSettings(r.settings),
    reserved: { otherGuardiansOnline: 0 },
  };
}

// --- v2-Revival (defensiv, unbekannte Felder werden ignoriert) ---------------

function reviveChunks(raw: unknown): OrbitChunk[] {
  const arr = Array.isArray(raw) ? raw : [];
  const out: OrbitChunk[] = [];
  for (const c of arr) {
    if (typeof c !== 'object' || c === null) continue;
    const cv = c as Partial<OrbitChunk>;
    if (typeof cv.id !== 'string' || typeof cv.taskId !== 'string') continue;
    const p = (cv.pos ?? {}) as Partial<OrbitChunk['pos']>;
    out.push({
      id: cv.id,
      taskId: cv.taskId,
      pos: {
        angleDeg: num(p.angleDeg, 0),
        radius01: Math.min(1, Math.max(0, num(p.radius01, 0.6))),
        spinDir: p.spinDir === -1 ? -1 : 1,
      },
      spawnedAtMs: num(cv.spawnedAtMs, 0),
      ageMinutes: num(cv.ageMinutes, 0),
      zone: cv.zone === 'silent' ? 'silent' : 'visible',
    });
  }
  return out;
}

function reviveQuestSteps(raw: unknown): QuestStep[] {
  const arr = Array.isArray(raw) ? raw : [];
  const out: QuestStep[] = [];
  for (const s of arr) {
    if (typeof s !== 'object' || s === null) continue;
    const sv = s as Partial<QuestStep>;
    if (typeof sv.id !== 'string' || typeof sv.title !== 'string') continue;
    out.push({
      id: sv.id,
      title: sv.title,
      targetParts: Math.max(1, intNum(sv.targetParts, 1)),
      investedParts: Math.max(0, intNum(sv.investedParts, 0)),
      namedAtMs: num(sv.namedAtMs, 0),
      done: bool(sv.done, false),
      doneAtMs: typeof sv.doneAtMs === 'number' ? sv.doneAtMs : null,
    });
  }
  return out;
}

function reviveQuest(raw: unknown): MainQuestState {
  const q = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<MainQuestState>;
  return {
    goalTitle: typeof q.goalTitle === 'string' ? q.goalTitle : null,
    totalParts: Math.max(0, intNum(q.totalParts, 0)),
    steps: reviveQuestSteps(q.steps),
    contributedTotal: Math.max(0, intNum(q.contributedTotal, 0)),
    completedAtMs: typeof q.completedAtMs === 'number' ? q.completedAtMs : null,
    seq: intNum(q.seq, 0),
  };
}

const MODULE_IDS: readonly ModuleId[] = ['werkstatt', 'greenhouse', 'antenna', 'habitat', 'labor'];
const MODULE_STATES: readonly StationModuleStatus[] = ['docking', 'building', 'docked'];

function reviveStations(raw: unknown): JamSaveV2['iter2']['stations'] {
  const s = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<
    JamSaveV2['iter2']['stations']
  >;
  const installed: StationModule[] = [];
  const arr = Array.isArray(s.installed) ? s.installed : [];
  for (const m of arr) {
    if (typeof m !== 'object' || m === null) continue;
    const mv = m as Partial<StationModule>;
    if (typeof mv.id !== 'string' || !MODULE_IDS.includes(mv.moduleId as ModuleId)) continue;
    installed.push({
      id: mv.id,
      moduleId: mv.moduleId as ModuleId,
      state: MODULE_STATES.includes(mv.state as StationModuleStatus)
        ? (mv.state as StationModuleStatus)
        : 'building',
      buildRemainingTicks: Math.max(0, intNum(mv.buildRemainingTicks, 0)),
      purchasedAtMs: num(mv.purchasedAtMs, 0),
    });
  }
  const counts: Array<[ModuleId, number]> = [];
  if (Array.isArray(s.dockedCounts)) {
    for (const pair of s.dockedCounts) {
      if (Array.isArray(pair) && pair.length >= 2 && MODULE_IDS.includes(pair[0] as ModuleId)) {
        counts.push([pair[0] as ModuleId, Math.max(0, intNum(pair[1], 0))]);
      }
    }
  }
  return { seq: intNum(s.seq, 0), installed, dockedCounts: counts };
}

const CREW_PHASES: readonly CrewPhase[] = ['emerge', 'outbound', 'working', 'return', 'linger'];

function reviveCrew(raw: unknown): JamSaveV2['iter2']['crew'] {
  const c = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<
    JamSaveV2['iter2']['crew']
  >;
  const members: CrewMember[] = [];
  const arr = Array.isArray(c.members) ? c.members : [];
  for (const m of arr) {
    if (typeof m !== 'object' || m === null) continue;
    const mv = m as Partial<CrewMember>;
    if (typeof mv.id !== 'number' || typeof mv.name !== 'string') continue;
    members.push({
      id: mv.id,
      name: mv.name,
      phase: CREW_PHASES.includes(mv.phase as CrewPhase) ? (mv.phase as CrewPhase) : 'linger',
      phaseSince: num(mv.phaseSince, 0),
      phaseUntil: num(mv.phaseUntil, 0),
      lastWanderAtMs: num(mv.lastWanderAtMs, 0),
      // @req REQ-GJ-31 — Legacy-Mitglieder ohne Ankerfeld deterministisch nachgefüllt.
      workAnchorId:
        typeof mv.workAnchorId === 'string' && isKnownWorkAnchor(mv.workAnchorId)
          ? mv.workAnchorId
          : workAnchorForMemberId(mv.id),
    });
  }
  return { seq: intNum(c.seq, 0), members };
}

function reviveOutcome(v: unknown): ExpeditionOutcome {
  return v === 'find' ? 'find' : 'empty';
}

/** @req REQ-GJ-32 — Relikt-Identitaet wohgeformt uebernehmen oder hash-basiert nachfuellen. */
function reviveRelic(
  raw: unknown,
  sourceId: string,
  rank: RelicRank | null,
): RelicIdentity | null {
  if (typeof raw === 'object' && raw !== null) {
    const rv = raw as Partial<RelicIdentity>;
    if (
      typeof rv.id === 'string' &&
      typeof rv.name === 'string' &&
      typeof rv.originLine === 'string' &&
      (rv.glowTier === 1 || rv.glowTier === 2 || rv.glowTier === 3)
    ) {
      return { id: rv.id, name: rv.name, originLine: rv.originLine, glowTier: rv.glowTier };
    }
  }
  // Legacy ohne Feld (oder kaputt): deterministische Nachfuellung, KEIN Reroll.
  return backfillRelicIdentity(sourceId, rank);
}

function reviveFlight(raw: unknown): ExpeditionFlight | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const f = raw as Partial<ExpeditionFlight>;
  if (typeof f.id !== 'string') return null;
  const rank = f.relicRank === 1 || f.relicRank === 2 || f.relicRank === 3 ? f.relicRank : null;
  return {
    id: f.id,
    launchedAtMs: num(f.launchedAtMs, 0),
    baseDurationMs: Math.max(0, num(f.baseDurationMs, 0)),
    plannedReturnMs: num(f.plannedReturnMs, 0),
    launchCostPaid: Math.max(0, num(f.launchCostPaid, 0)),
    chanceAtLaunch: Math.min(1, Math.max(0, num(f.chanceAtLaunch, 0))),
    outcome: reviveOutcome(f.outcome),
    relicRank: rank,
    relic: reviveRelic(f.relic, f.id, rank),
  };
}

function reviveGallery(raw: unknown): GalleryEntry[] {
  const arr = Array.isArray(raw) ? raw : [];
  const out: GalleryEntry[] = [];
  for (const e of arr) {
    if (typeof e !== 'object' || e === null) continue;
    const ev = e as Partial<GalleryEntry>;
    if (typeof ev.id !== 'string' || typeof ev.flightId !== 'string') continue;
    const rank = ev.relicRank === 1 || ev.relicRank === 2 || ev.relicRank === 3 ? ev.relicRank : null;
    out.push({
      id: ev.id,
      flightId: ev.flightId,
      launchedAtMs: num(ev.launchedAtMs, 0),
      returnedAtMs: num(ev.returnedAtMs, 0),
      outcome: reviveOutcome(ev.outcome),
      chanceAtLaunch: Math.min(1, Math.max(0, num(ev.chanceAtLaunch, 0))),
      relicRank: rank,
      rewardParts: Math.max(0, num(ev.rewardParts, 0)),
      claimed: bool(ev.claimed, false),
      claimedAtMs: typeof ev.claimedAtMs === 'number' ? ev.claimedAtMs : null,
      relic: reviveRelic(ev.relic, ev.id, rank),
    });
  }
  return out;
}

function reviveExpeditions(raw: unknown): JamSaveV2['iter2']['expeditions'] {
  const e = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<
    JamSaveV2['iter2']['expeditions']
  >;
  return {
    seq: intNum(e.seq, 0),
    active: reviveFlight(e.active),
    gallery: reviveGallery(e.gallery),
  };
}

const COUPON_TIERS: readonly string[] = ['schlicht', 'glaenzend', 'golden'];

function reviveCoupons(raw: unknown): Coupon[] {
  const arr = Array.isArray(raw) ? raw : [];
  const out: Coupon[] = [];
  for (const c of arr) {
    if (typeof c !== 'object' || c === null) continue;
    const cv = c as Partial<Coupon>;
    if (typeof cv.id !== 'string') continue;
    out.push({
      id: cv.id,
      tier: COUPON_TIERS.includes(str(cv.tier, '')) ? (cv.tier as Coupon['tier']) : 'schlicht',
      title: str(cv.title, ''),
      forgedAtMs: num(cv.forgedAtMs, 0),
      grantedFree: bool(cv.grantedFree, false),
      redeemedAtMs: typeof cv.redeemedAtMs === 'number' ? cv.redeemedAtMs : null,
    });
  }
  return out;
}

const LD_KINDS: readonly LightDayAdjustment['kind'][] = ['moduleTicks', 'flightReturn', 'blitzWindow'];

function reviveLightDay(raw: unknown): JamSaveV2['iter2']['lightDay'] {
  const l = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<
    JamSaveV2['iter2']['lightDay']
  >;
  const ledger: LightDayAdjustment[] = [];
  const arr = Array.isArray(l.ledger) ? l.ledger : [];
  for (const a of arr) {
    if (typeof a !== 'object' || a === null) continue;
    const av = a as Partial<LightDayAdjustment>;
    if (typeof av.refId !== 'string' || !LD_KINDS.includes(av.kind as LightDayAdjustment['kind'])) continue;
    ledger.push({
      kind: av.kind as LightDayAdjustment['kind'],
      refId: av.refId,
      originalValue: num(av.originalValue, 0),
    });
  }
  return { active: bool(l.active, false), ledger };
}

function reviveIter2(raw: unknown): JamSaveV2['iter2'] {
  const it = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<JamSaveV2['iter2']>;
  const d = (typeof it.debris === 'object' && it.debris !== null ? it.debris : {}) as Partial<
    JamSaveV2['iter2']['debris']
  >;
  const statsRaw = (d.stats ?? {}) as Partial<JamSaveV2['iter2']['debris']['stats']>;
  const rngRaw = (typeof it.rng === 'object' && it.rng !== null ? it.rng : {}) as Partial<
    JamSaveV2['iter2']['rng']
  >;
  return {
    debris: {
      seq: intNum(d.seq, 0),
      chunks: reviveChunks(d.chunks),
      stats: {
        totalSpawned: intNum(statsRaw.totalSpawned, 0),
        visibleCount: intNum(statsRaw.visibleCount, 0),
        silentSurplus: intNum(statsRaw.silentSurplus, 0),
        collectedCount: intNum(statsRaw.collectedCount, 0),
      },
    },
    quest: reviveQuest(it.quest),
    stations: reviveStations(it.stations),
    crew: reviveCrew(it.crew),
    expeditions: reviveExpeditions(it.expeditions),
    forge: (() => {
      const f = (typeof it.forge === 'object' && it.forge !== null ? it.forge : {}) as Partial<
        JamSaveV2['iter2']['forge']
      >;
      return { seq: intNum(f.seq, 0), coupons: reviveCoupons(f.coupons) };
    })(),
    lightDay: reviveLightDay(it.lightDay),
    rng: {
      seed: intNum(rngRaw.seed, 1) >>> 0 || 1,
      draws: Math.max(0, intNum(rngRaw.draws, 0)),
    },
  };
}

/** @req REQ-GJ-36 — Bodenfund wohlgeformt übernehmen oder still verwerfen. */
function reviveGroundFind(raw: unknown): GroundFind | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const gv = raw as Partial<GroundFind>;
  if (
    typeof gv.id !== 'string' ||
    typeof gv.foundById !== 'number' ||
    typeof gv.createdAt !== 'number'
  ) {
    return null;
  }
  const find: GroundFind = {
    id: gv.id,
    foundById: Math.max(0, Math.trunc(gv.foundById)),
    createdAt: gv.createdAt,
  };
  if (typeof gv.x === 'number') find.x = gv.x;
  return find;
}

/**
 * @req REQ-GJ-34..40 — Weltgedächtnis ADDITIV wiederbeleben: fehlende Felder
 * erhalten Werksdefaults, KEIN Versionsbump; der Writer bleibt v2 und der
 * Roundtrip bleibt byte-stabil (deterministische Feldreihenfolge).
 */
function reviveWorld(raw: unknown): WorldMemorySave {
  const w = (typeof raw === 'object' && raw !== null ? raw : {}) as Partial<WorldMemorySave>;
  const finds: GroundFind[] = [];
  const findList = Array.isArray(w.groundFinds) ? w.groundFinds : [];
  for (const f of findList) {
    const revived = reviveGroundFind(f);
    if (revived) finds.push(revived);
  }
  const wear: Array<[string, number]> = [];
  if (Array.isArray(w.wear)) {
    for (const pair of w.wear) {
      if (Array.isArray(pair) && pair.length >= 2 && typeof pair[0] === 'string') {
        wear.push([pair[0], Math.max(0, intNum(pair[1], 0))]);
      }
    }
  }
  return {
    patina: Math.max(0, intNum(w.patina, 0)),
    groundFinds: finds,
    wear,
    saturation: Math.min(1, Math.max(0, num(w.saturation, 0))),
    chainFiredDateKey: typeof w.chainFiredDateKey === 'string' ? w.chainFiredDateKey : null,
    meteorAnnouncedDateKey:
      typeof w.meteorAnnouncedDateKey === 'string' ? w.meteorAnnouncedDateKey : null,
    findSeq: Math.max(0, intNum(w.findSeq, 0)),
  };
}

/** v2/v3-Wiederbelebung — konstruktiv vergisst sie alle unbekannten Felder. */
function reviveSaveV2(raw: unknown, fbNow: number): JamSaveV2 | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Partial<JamSaveV2>;
  // @req REQ-GJ-47..54 — Reader akzeptieren v2 (Iteration 5, lädt unverändert
  // inkl. Durchbruchszähler) UND v3 (aktueller Writer).
  if (r.v !== SAVE_VERSION_ITER2 && r.v !== SAVE_VERSION_ITER6) return null;
  if (typeof r.photons !== 'number' || typeof r.sparks !== 'number') return null;
  const foundingRaw = (typeof r.founding === 'object' && r.founding !== null ? r.founding : {}) as Partial<
    JamSaveV2['founding']
  >;
  const plaques = Array.isArray(foundingRaw.plaques) ? foundingRaw.plaques : [];
  return {
    v: SAVE_VERSION_ITER6,
    createdAt: num(r.createdAt, fbNow),
    lastSeenAt: num(r.lastSeenAt, fbNow),
    photons: r.photons,
    sparks: r.sparks,
    lifetimePhotons: num(r.lifetimePhotons, r.photons),
    tasksDoneCount: intNum(r.tasksDoneCount, 0),
    tasks: reviveTasks(r.tasks),
    stars: reviveStars(r.stars),
    upgrades: reviveUpgrades(r.upgrades),
    ignitionStage: intNum(r.ignitionStage, 0),
    focus: reviveFocus(r.focus, fbNow),
    onboardingBeat: intNum(r.onboardingBeat, 1),
    settings: reviveSettings(r.settings),
    reserved: { otherGuardiansOnline: 0 },
    parts: Math.max(0, num(r.parts, 0)),
    lifetimeParts: Math.max(0, num(r.lifetimeParts, 0)),
    founding: {
      plaques: plaques
        .filter((p): p is { stars: number; labels: string[]; createdAtMs: number } =>
          typeof p === 'object' && p !== null && typeof (p as { stars?: unknown }).stars === 'number')
        .map((p) => ({
          stars: Math.max(0, intNum(p.stars, 0)),
          labels: Array.isArray(p.labels) ? p.labels.filter((l): l is string => typeof l === 'string') : [],
          createdAtMs: num(p.createdAtMs, fbNow),
        })),
    },
    iter2: reviveIter2(r.iter2),
    world: reviveWorld(r.world), // @req REQ-GJ-34..40 — additive Defaults
    // @req REQ-GJ-41..46 — additive Werkstatt-Sektion (fehlend = Werksdefaults,
    // Baselinestart 0; historische Abschlüsse zählen bewusst nicht).
    werkstatt: normalizeWerkstattSection(r.werkstatt),
    // @req REQ-GJ-47..54 — additive Ausbau-Sektion; fehlt sie GANZ (Alt-Save
    // Iter 5), erbt der Mute-Schalter den alten settings.muted-Stand.
    ausbau: normalizeAusbauSection(r.ausbau, r.settings?.muted === true),
  };
}

/**
 * Migration v1 -> aktuelle Version (Writer v3 ab Iteration 6): Funken +
 * Photonen 1:1 (verlustfrei, exakte Addition) in das Bauteile-Konto; GEZUENDETE
 * Sterne werden als Gruendungs-Plakette vereinnahmt (nichts verworfen);
 * Leichter-Tag-Flag ergaenzt (inaktiv); alle Meta-Loop-Zustaende beginnen leer;
 * der RNG-Same wird deterministisch aus Alt-Kontextdaten abgeleitet. Die alten
 * Konten bleiben zusaetzlich lesbar — der Alpha-Pfad funktioniert unverändert
 * weiter. // @req REQ-GJ-29, REQ-GJ-47..54
 */
export function migrateLegacyToV2(legacy: JamSave): JamSaveV2 {
  const parts = legacy.sparks + legacy.photons;
  const plaque = {
    stars: legacy.stars.length,
    labels: legacy.stars.map((s) => s.label),
    createdAtMs: legacy.lastSeenAt,
  };
  const seed = (hashString(`${legacy.createdAt}:${legacy.lastSeenAt}:${legacy.stars.length}`) >>> 0) || 1;
  return {
    v: SAVE_VERSION_ITER6,
    createdAt: legacy.createdAt,
    lastSeenAt: legacy.lastSeenAt,
    photons: legacy.photons,
    sparks: legacy.sparks,
    lifetimePhotons: legacy.lifetimePhotons,
    tasksDoneCount: legacy.tasksDoneCount,
    tasks: legacy.tasks,
    stars: legacy.stars,
    upgrades: legacy.upgrades,
    ignitionStage: legacy.ignitionStage,
    focus: legacy.focus,
    onboardingBeat: legacy.onboardingBeat,
    settings: legacy.settings,
    reserved: { otherGuardiansOnline: 0 },
    parts,
    lifetimeParts: legacy.lifetimePhotons + legacy.sparks,
    founding: { plaques: legacy.stars.length > 0 ? [plaque] : [] },
    iter2: {
      debris: { seq: 0, chunks: [], stats: { totalSpawned: 0, visibleCount: 0, silentSurplus: 0, collectedCount: 0 } },
      quest: { goalTitle: null, totalParts: 0, steps: [], contributedTotal: 0, completedAtMs: null, seq: 0 },
      stations: { seq: 0, installed: [], dockedCounts: [] },
      crew: { seq: 0, members: [] },
      expeditions: { seq: 0, active: null, gallery: [] },
      forge: { seq: 0, coupons: [] },
      lightDay: { active: false, ledger: [] },
      rng: { seed, draws: 0 },
    },
    world: reviveWorld(undefined), // @req REQ-GJ-34..40 — Werksdefaults
    // @req REQ-GJ-41..46 — Werkstatt beginnt STILL bei Baseline 0 (Alt-Saves
    // erleben die einmalige Durchbruchs-Inszenierung selbst).
    werkstatt: normalizeWerkstattSection(undefined),
    // @req REQ-GJ-47..54 — Ausbau werksneu; der alte Mute-Schalter wandert
    // ehrenvoll in die neue Sektion (Ton-Verhalten bleibt fuehlbar identisch).
    ausbau: normalizeAusbauSection(undefined, legacy.settings?.muted === true),
  };
}

/** Dispatch: beliebige Rohstruktur -> normalisiertes v2-Save oder null. */
export function normalizeLoaded(raw: unknown, fbNow: number): JamSaveV2 | null {
  if (typeof raw === 'object' && raw !== null && (raw as { v?: unknown }).v === 1) {
    const legacy = reviveSaveV1(raw, fbNow);
    return legacy ? migrateLegacyToV2(legacy) : null;
  }
  return reviveSaveV2(raw, fbNow);
}

/**
 * Laedt den Save. Strategie: Hauptkey → bei Korruption vorherigen Stand ins
 * Backup sichern und Backup lesen → sonst null (Werkneu, ohne Schuldspruch).
 * Geliefert wird IMMER das normalisierte v2-Layout (Migration inklusive).
 */
export function loadSave(storage: StorageLike | null, opts: LoadOptions = {}): JamSaveV2 | null {
  if (!storage) return null;
  const fbNow = opts.now ?? Date.now();
  let mainRaw: string | null = null;
  try {
    mainRaw = storage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
  if (mainRaw !== null) {
    try {
      const parsed = normalizeLoaded(JSON.parse(mainRaw) as unknown, fbNow);
      if (parsed) return parsed;
    } catch {
      /* Korruption — unten Backup versuchen */
    }
    try {
      storage.setItem(SAVE_BACKUP_KEY, mainRaw);
    } catch {
      /* Backup misslungen — weiter mit Backup-Lesung */
    }
  }
  try {
    const bakRaw = storage.getItem(SAVE_BACKUP_KEY);
    if (bakRaw !== null) {
      const parsed = normalizeLoaded(JSON.parse(bakRaw) as unknown, fbNow);
      if (parsed) return parsed;
    }
  } catch {
    /* auch Backup unbrauchbar */
  }
  return null;
}

export function saveSave(storage: StorageLike | null, save: JamSaveV2): boolean {
  if (!storage) return false;
  try {
    const prev = storage.getItem(SAVE_KEY);
    if (prev !== null) storage.setItem(SAVE_BACKUP_KEY, prev);
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}
