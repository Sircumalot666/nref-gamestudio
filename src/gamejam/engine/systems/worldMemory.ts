// Weltgedächtnis-Engine (Iteration 4, K1): Patina, Wear, Bodenfinde,
// Licht-Stufen, Sättigung, Erst-Zündungs-Fenster und Himmelstempo — die Welt
// erzählt ihren eigenen Stand, ohne jemals zu mahnen. Append-only Ledger
// (Patina/Wear besitzen STRUKTURELL keinen Verminderungs- oder Reset-Pfad),
// reine Ableitungen für Licht und Himmel, Gaben ohne Countdown und Verlust.
// Alle Schwellenwerte ausschließlich in config/jamParameters.ts (Band `world`).
// @req REQ-GJ-34..40

import { world } from '../../config/jamParameters.ts';
import { hashInt, hashString } from '../rng.ts';
import type {
  GroundFind,
  LightStage,
  ModuleId,
  SkyPhase,
  WorldMemoryState,
} from '../simTypes.ts';

const WANDER_UNIT_MS = 60_000; // eine Schlenderminute (Einheit, kein Schwellwert)
const DAY_MS = 86_400_000; // ein virtueller Kalendertag (Einheit)
const HOUR_MS = 3_600_000; // eine Stunde (Einheit)

/** Frisches Weltgedächtnis — alles still auf Null, nichts vorgeprägt. */
export function createWorldMemory(): WorldMemoryState {
  return {
    patina: 0,
    groundFinds: [],
    wear: {},
    saturation: 0,
    chainFiredDateKey: null,
    meteorAnnouncedDateKey: null,
    findSeq: 0,
    wanderAccMs: 0,
    lightStageCache: 'grund',
  };
}

// --- Patina-Ledger (REQ-GJ-34) ---------------------------------------------------
// Überschichten-Modell: Stufen 0–5, jede Stufe ist eine Summenschwelle. Es
// existiert keine Verfall-, Lösch- oder Reset-API — „Pflege“ ist nur Zuwachs.

/** Stufe aus der Patinasumme (monoton, nie fallend). */
export function patinaLevelFor(patina: number): number {
  let level = 0;
  for (const threshold of world.patina.thresholds) {
    if (patina >= threshold) level++;
  }
  return level;
}

/**
 * Einzigartiger Schreibpfad der Patina: positive Ganzzahl, sonst null.
 * Ungültige Mengen hinterlassen keine Spur — der Ledger kennt nur Zuwachs.
 */
export function addPatina(
  state: WorldMemoryState,
  amount: number,
): { total: number; level: number } | null {
  if (!Number.isInteger(amount) || amount <= 0) return null;
  state.patina += amount;
  return { total: state.patina, level: patinaLevelFor(state.patina) };
}

// --- Wear-Stufen (REQ-GJ-35) ------------------------------------------------------
// Nutzungszähler aus Zeit + Besetzung (nie Output): Tick-Zuwachs je gedocktem
// Modul, typ-aggregiert. Kosmetisch — WEAR sperrt nie, was GOLD verspricht.

/** Stufe 0–3 aus den Tick-Grenzen. */
export function wearLevelFor(ticksUsed: number): number {
  let level = 0;
  for (const bound of world.wear.levelBounds) {
    if (ticksUsed >= bound) level++;
  }
  return Math.min(3, level);
}

/** Tick-Zuwachs verbuchen; liefert die (ggf. neue) Stufe. */
export function noteModuleTicks(
  state: WorldMemoryState,
  moduleId: ModuleId,
  ticks: number,
): number {
  const current = state.wear[moduleId] ?? 0;
  state.wear[moduleId] = current + Math.max(0, ticks);
  return wearLevelFor(state.wear[moduleId] ?? 0);
}

/** Bequeme Stufen-Lesehilfe je Modul. */
export function wearLevelOf(state: WorldMemoryState, moduleId: ModuleId): number {
  return wearLevelFor(state.wear[moduleId] ?? 0);
}

// --- Fund-Pickups (REQ-GJ-36) -------------------------------------------------------
// Ein Schlendern-Ereignis kann (deterministisch, selten, seedjournaled) einen
// Bodenfund erzeugen: gratis, kein Anspruch, kein Bedarf, verfällt nie.

/** Deterministischer Uniform-Wert je Fund-Slot (Same + Slotnummer). */
export function spawnUniformFor(slot: number, seed: number): number {
  return hashInt(Math.imul(slot + 1, 2654435761) ^ (seed >>> 0), 77);
}

export interface WanderScanArgs {
  /** Mitglieder in echter Schlenderphase (Ids für die Finder-Auslosung). */
  walkerIds: readonly number[];
  dtMs: number;
  /** Engine-RNG-Same als Journal-Anker (Determinismus über Sessions hinweg). */
  seed: number;
  nowMs: number;
}

/**
 * Akkumuliert Schlenderminuten; JEDE volle Minute würfelt still einen Fund.
 * Slots werden unabhängig vom Ergebnis verzehrt (fortlaufende Nummern), die
 * Fund-Id bleibt dadurch für immer reproduzierbar. Rückgabe: neue Funds.
 */
export function accumulateWander(
  state: WorldMemoryState,
  args: WanderScanArgs,
): GroundFind[] {
  const walkers = args.walkerIds.length;
  if (walkers > 0) state.wanderAccMs += Math.max(0, args.dtMs) * walkers;
  const spawned: GroundFind[] = [];
  while (state.wanderAccMs >= WANDER_UNIT_MS) {
    state.wanderAccMs -= WANDER_UNIT_MS;
    const slot = state.findSeq;
    state.findSeq += 1;
    if (spawnUniformFor(slot, args.seed) >= world.groundFind.chancePerWanderMinute) continue;
    const pickerIndex = Math.min(walkers - 1, Math.floor(hashInt(slot, 31) * walkers));
    spawned.push({
      id: `gf-${slot}`,
      foundById: args.walkerIds[pickerIndex] ?? 0,
      createdAt: args.nowMs,
    });
  }
  return spawned;
}

/** Aufheben als reine Geste: Fund wechselt heraus, sonst geschieht nichts. */
export function pickGroundFind(state: WorldMemoryState, findId: string): GroundFind | null {
  const idx = state.groundFinds.findIndex((f) => f.id === findId);
  if (idx < 0) return null;
  const [taken] = state.groundFinds.splice(idx, 1);
  return taken ?? null;
}

// --- Licht-Stufen (REQ-GJ-37) --------------------------------------------------------
// Reine Ableitung aus bestehenden Engine-Zuständen — kein eigener Takt, kein
// Puls, keine Dauerbewegung. Stufen: grund / zeremonie / heimkehr.

export interface LightStageInput {
  couponForgeable: boolean; // Coupon schmiedbar (bestehender Zustand)
  blitzOpen: boolean; // Blitz-Fenster offen (bestehender Zustand)
  homecomingImminent: boolean; // Expedition kurz vor Rückkehr
}

/** Stufen-Ableitung mit Priorität zeremonie > heimkehr > grund. */
export function deriveLightStage(input: LightStageInput): LightStage {
  if (input.blitzOpen || input.couponForgeable) return 'zeremonie';
  if (input.homecomingImminent) return 'heimkehr';
  return 'grund';
}

/** Heimkehr-Fenster: wahr, sobald die Rückkehr im Fenster liegt (auch knapp überfällig). */
export function homecomingImminent(plannedReturnMs: number | null, nowMs: number): boolean {
  if (plannedReturnMs === null) return false;
  return plannedReturnMs - nowMs <= world.light.homecomingWindowMin * 60_000;
}

/**
 * Sättigungs-Dämpfung (REQ-GJ-38): ab der Kappe kippt die Inszenierungs-Stufe
 * still Richtung Grundruhe — weicher Selbst-Stopp OHNE Nag, Sperre oder
 * Lohnminderung. Informative Stufen (heimkehr) bleiben lesbar.
 */
export function effectiveLightStage(stage: LightStage, saturation: number): LightStage {
  if (stage === 'zeremonie' && saturation >= world.saturation.cap) return 'grund';
  return stage;
}

// --- Sättigungs-Kaskade (REQ-GJ-38) ----------------------------------------------------

/** Inszenierungs-Nutzung (Erst-Zündung, Pickup) erhöht die Sättigung, geklemmt. */
export function addAmbientWeight(state: WorldMemoryState): void {
  state.saturation = Math.min(
    world.saturation.cap,
    Math.max(0, state.saturation) + world.saturation.risePerEvent,
  );
}

/** Grundruhe lässt die Sättigung langsam verhallen — Boden 0, nie negativ. */
export function relaxSaturation(state: WorldMemoryState, dtMs: number): void {
  const hours = Math.max(0, dtMs) / HOUR_MS;
  state.saturation = Math.max(0, state.saturation - world.saturation.decayPerHour * hours);
}

// --- Erst-Zündungs-Fenster (REQ-GJ-39) ---------------------------------------------------
// Höchstens EINE Voll-Choreo je KALENDERTAG (aus der Sim-Uhr, nicht Echtzeit),
// scharf erst ab Dämmerung; der Tageswechsel resettet still. Nachtarbeit zahlt
// vollen Lohn ohne zweite Kette.

/** Kalendertag-Schlüssel aus der Sim-Uhr (UTC-Tagesbucket). */
export function dateKeyOf(nowMs: number): string {
  return new Date(dayStartMs(nowMs)).toISOString().slice(0, 10);
}

/** Beginn des virtuellen Kalendertags (UTC-Mitternacht der Sim-Uhr). */
export function dayStartMs(nowMs: number): number {
  return Math.floor(nowMs / DAY_MS) * DAY_MS;
}

/** Scharfstellung: erst ab Dämmerung (Offset nach Tagesbeginn). */
export function chainArmedAt(nowMs: number): boolean {
  return nowMs - dayStartMs(nowMs) >= world.chain.duskOffsetMin * 60_000;
}

/**
 * Belegt das EINE Abend-Fenster des heutigen Kalendertags — oder null.
 * Der Tageswechsel resettet implizit: ein alter Key gilt nie für heute.
 */
export function tryIgniteChain(state: WorldMemoryState, nowMs: number): string | null {
  const key = dateKeyOf(nowMs);
  if (state.chainFiredDateKey === key) return null; // heute schon — Nachtarbeit ohne zweite Kette
  if (!chainArmedAt(nowMs)) return null; // erst ab Dämmerung scharf
  state.chainFiredDateKey = key;
  return key;
}

/** Explizite Tagesrolle: veralteter Key wird still freigegeben. */
export function resetChainForNewDay(state: WorldMemoryState, nowMs: number): void {
  const key = dateKeyOf(nowMs);
  if (state.chainFiredDateKey !== null && state.chainFiredDateKey !== key) {
    state.chainFiredDateKey = null;
  }
}

/** Lesehilfe: ist die heutige Kette noch verfügbar (scharf, ungebraucht)? */
export function chainPendingToday(state: WorldMemoryState, nowMs: number): boolean {
  return state.chainFiredDateKey !== dateKeyOf(nowMs) && chainArmedAt(nowMs);
}

// --- Himmelstempo (REQ-GJ-40) -------------------------------------------------------------
// Tagesphasen aus der Sim-Uhr (Stimmungs-Anker, kein Session-Urteil) plus
// deterministischer Meteorabend: reine Gabe, Due-Flag bleibt, bis der Abend
// NATÜRLICH vorbei ist — kein Countdown, kein Verlust, kein FOMO.

/** Bruchteil des Kalendertags 0..1 aus der Sim-Uhr. */
export function dayFraction(nowMs: number): number {
  return (((nowMs % DAY_MS) + DAY_MS) % DAY_MS) / DAY_MS;
}

/** Tagesphase aus den Offset-Grenzen (morgen/tag/daemmerung/nacht). */
export function skyPhase(nowMs: number): SkyPhase {
  const frac = dayFraction(nowMs);
  const offsets = world.sky.phaseOffsets;
  if (frac < offsets.morgenEnd) return 'morgen';
  if (frac < offsets.tagEnd) return 'tag';
  if (frac < offsets.daemmerungEnd) return 'daemmerung';
  return 'nacht';
}

/** Meteorabend heute? Rein funktionales Prädikat — nie konsumierbar, nie löschbar. */
export function meteorEveningDue(dateKey: string): boolean {
  return hashString(dateKey) % Math.max(1, world.sky.meteorCycleDays) === 0;
}
