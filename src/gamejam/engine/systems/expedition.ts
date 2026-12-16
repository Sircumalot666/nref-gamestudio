// Expeditionen: Ein Drohnenausflug mit VOR dem Start ausgewürfelter, danach
// UNVERÄNDERlicher Fundchance (Auflage 8: Expeditions-Ruhe — kein Popup, kein
// Push, keine Nachfrage; die Galerie listet Fund UND Leerlauf gleichrangig und
// dauerhaft). Der Fund wartet unbegrenzt (rewardHoldForever) — es existiert
// strukturell KEINE Verfalls- oder Abräumroutine. Würfel läuft ausschließlich
// über den seedbaren RNG (rng.ts); das Engine-Journal zählt jeden Zug.
// // @req REQ-GJ-25

import { expedition, relicIdentity } from '../../config/jamParameters.ts';
import type {
  ExpeditionFlight,
  ExpeditionOutcome,
  ExpeditionState,
  GalleryEntry,
  RelicIdentity,
  RelicRank,
} from '../simTypes.ts';
import { hashInt, hashString, type Rng } from '../rng.ts';

export type { ExpeditionState };

export function createExpeditionState(): ExpeditionState {
  return { seq: 0, active: null, gallery: [] };
}

function clampPick<T>(list: readonly T[], fraction: number): T {
  const clamped = Math.min(1, Math.max(0, fraction));
  const idx = Math.min(list.length - 1, Math.floor(clamped * list.length));
  return list[idx] as T;
}

/**
 * Muenzt die Relikt-Identitaet GENAU EINMAL bei der Fangzeit (Startwurf) —
 * Name/Ort ziehen ueber den SEEDBARREN RNG (journalisiert), das Glueh-Wesen
 * ist rein kosmetisch und lehnt sich an den Rang an (keine Extra-Ziehung,
 * Chancen/Werte bleiben unberuehrt). // @req REQ-GJ-32
 */
export function mintRelicIdentity(seq: number, rank: RelicRank, rng: Rng): RelicIdentity {
  return {
    id: `rel-${seq}`,
    name: clampPick(relicIdentity.names, rng()),
    originLine: clampPick(relicIdentity.origins, rng()),
    glowTier: rank,
  };
}

/**
 * LEGACY-Nachfuellung: identische Frage, aber OHNE RNG-Zug — deterministisch
 * hash-basiert aus der Quelldatei (Galery-/Flug-Id). Niemals Reroll: gleiche
 * Id liefern fuer immer dieselbe Identitaet. // @req REQ-GJ-32
 */
export function backfillRelicIdentity(sourceId: string, rank: RelicRank | null): RelicIdentity | null {
  if (rank === null) return null;
  const h = hashString(sourceId);
  return {
    id: `rel-h${(h >>> 0).toString(36)}`,
    name: clampPick(relicIdentity.names, hashInt(h, 11)),
    originLine: clampPick(relicIdentity.origins, hashInt(h, 29)),
    glowTier: rank,
  };
}

/** Gewürfelte Flugdauer in GANZEN Minuten, einschließlich beider Bereichsenden. */
export function rollDurationMinutes(rng: Rng): number {
  const [lo, hi] = expedition.durationRangeMin;
  const low = Math.max(1, Math.floor(Math.min(lo, hi)));
  const high = Math.max(low, Math.floor(Math.max(lo, hi)));
  const span = high - low + 1;
  return low + Math.floor(rng() * span);
}

/** Einmalwürfel: Fund oder Leerlauf — danach wird nie erneut gewürfelt. */
export function rollOutcome(rng: Rng): ExpeditionOutcome {
  return rng() < expedition.relicChanceBase ? 'find' : 'empty';
}

/** Relikt-Rang 1..3 (Schlicht/Schimmer/Gold) — Wertstaffel laut Parametertabelle. */
export function rollRelicRank(rng: Rng): RelicRank {
  const r = rng();
  return r < 1 / 3 ? 1 : r < 2 / 3 ? 2 : 3;
}

/** Bauteile-Wert eines Relikt-Rangs (0 für ungültige Eingaben, defensiv). */
export function relicValueFor(rank: RelicRank): number {
  const table = expedition.relicValues;
  const idx = Math.min(table.length - 1, Math.max(0, rank - 1));
  return table[idx] ?? 0;
}

export interface BeginExpeditionArgs {
  nowMs: number;
  rng: Rng;
  /** Dauerfaktor zum Startzeitpunkt (1 = normal; lightDay.halfFactor im Leichten Tag). */
  durationScale: number;
  launchCostPaid: number;
}

/**
 * Startet EINEN Flug — Ablehnung (null), solange bereits einer unterwegs ist.
 * Chance, Outcome und Rang werden HIER genau einmal gewürfelt und danach von
 * keinem Codepfad der Codebasis überschrieben (nur lesend gelesen).
 */
export function beginExpedition(
  state: ExpeditionState,
  args: BeginExpeditionArgs,
): ExpeditionFlight | null {
  if (state.active !== null) return null;
  state.seq++;
  const baseDurationMs = rollDurationMinutes(args.rng) * 60000;
  const outcome = rollOutcome(args.rng);
  const rank = outcome === 'find' ? rollRelicRank(args.rng) : 1;
  const scale = Math.min(1, Math.max(0.05, args.durationScale));
  const flight: ExpeditionFlight = {
    id: `expo-${state.seq}`,
    launchedAtMs: args.nowMs,
    baseDurationMs,
    plannedReturnMs: args.nowMs + Math.max(1000, Math.ceil(baseDurationMs * scale)),
    launchCostPaid: args.launchCostPaid,
    chanceAtLaunch: expedition.relicChanceBase,
    outcome,
    relicRank: outcome === 'find' ? rank : null,
    // @req REQ-GJ-32 — Identitaet FAHRPT bei der Fangzeit; Leerlauf bleibt namenlos.
    relic: outcome === 'find' ? mintRelicIdentity(state.seq, rank, args.rng) : null,
  };
  state.active = flight;
  return flight;
}

/**
 * Landet der fällige Rückkehrer: verschiebt den Flug in die Galerie (chronolo-
 * gisch, Outcome-unabhaengig gleichrangig). Der Eintrag bleibt bis zur
 * Anspruchsnahme schreibbar (das Claim-Stempel braucht zwei Felder), danach
 * wird er eingefroren — Geschichte veraendert sich nie rueckwirkend.
 */
export function finishDueFlight(state: ExpeditionState, nowMs: number): GalleryEntry | null {
  const flight = state.active;
  if (!flight || nowMs < flight.plannedReturnMs) return null;
  const entry: GalleryEntry = {
    id: `gal-${state.seq}`,
    flightId: flight.id,
    launchedAtMs: flight.launchedAtMs,
    returnedAtMs: flight.plannedReturnMs,
    outcome: flight.outcome,
    chanceAtLaunch: flight.chanceAtLaunch,
    relicRank: flight.relicRank,
    rewardParts: flight.outcome === 'find' ? relicValueFor(flight.relicRank ?? 1) : 0,
    claimed: false,
    claimedAtMs: null,
    // @req REQ-GJ-32 — Identitaet friert mit dem Eintrag ein (kopiert, nie neu gewürfelt).
    relic: flight.relic ?? null,
  };
  state.active = null;
  state.gallery.push(entry);
  return entry;
}

export interface ClaimResult {
  galleryId: string;
  rewardParts: number;
  waitedMs: number;
}

/**
 * Anspruchsnahme: jederzeit möglich, unabhängig davon, wie lange der Fund
 * bereits wartet. Stempelt den Eintrag und friert ihn DANACH endgültig ein.
 * Zweite Ansprache auf denselben Eintrag: null.
 */
export function claimReward(
  state: ExpeditionState,
  galleryId: string,
  nowMs: number,
): ClaimResult | null {
  const entry = state.gallery.find((e) => e.id === galleryId);
  if (!entry || entry.claimed) return null;
  const thawed = entry as GalleryEntry;
  thawed.claimed = true;
  thawed.claimedAtMs = nowMs;
  Object.freeze(thawed);
  return {
    galleryId: entry.id,
    rewardParts: entry.rewardParts,
    waitedMs: Math.max(0, nowMs - entry.returnedAtMs),
  };
}

