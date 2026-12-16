// Crew-Leben: Mitglieder schlendern und werkeln — REINE ATMOSPHAERE ohne
// jeglichen Beduerfnisdruck (strukturell unmöglich gemacht: weder Member- noch
// Director-Zustaende tragen Felder fuer Hunger/Moral/Forderung). Bewegungs-
// Timing folgt 1:1 der Drohnen-Pfadlogik aus droneBrain.ts (Reskin, kein
// Duplikat): identische Leg-Dauern ueber outboundMs/returnMs, Arbeitsdwell
// aus dem bestehenden Harvest-Fenster. // @req REQ-GJ-24

import { crew, workAnchors, HARVEST_MAX_MS, HARVEST_MIN_MS } from '../../config/jamParameters.ts';
import { outboundMs, returnMs } from './droneBrain.ts';
import { hashInt } from '../rng.ts';
import type { CrewArrivedEvent, CrewMember, WorkAnchorId } from '../simTypes.ts';

/** Namenspool — klein, deterministisch, ohne Schnickschnack. */
const NAME_POOL = [
  'Marlene',
  'Okafor',
  'Silvana',
  'Torben',
  'Ilse',
  'Baraka',
  'Henrike',
  'Mateo',
] as const;

export interface CrewDirector {
  seq: number;
  members: CrewMember[];
}

export function createCrewDirector(): CrewDirector {
  return { seq: 0, members: [] };
}

/** Millisekunden-Cadence zwischen zwei Schlenderrunden je Mitglied. */
export function wanderIntervalMs(): number {
  return Math.max(0, crew.wanderCadenceSec) * 1000;
}

/**
 * Werkeldauer zwischen Ankunft und Heimweg — interpoliert IM BESTEHENDEN
 * Harvest-Fenster (HARVEST_MIN_MS..HARVEST_MAX_MS); roll klemmt auf 0..1.
 */
export function workingDwellMs(roll: number): number {
  const r = Math.min(1, Math.max(0, roll));
  return HARVEST_MIN_MS + r * (HARVEST_MAX_MS - HARVEST_MIN_MS);
}

function nextName(seq: number): string {
  return NAME_POOL[(seq - 1 + NAME_POOL.length) % NAME_POOL.length] ?? 'Waechter';
}

/**
 * Anker-Vergabe bei Aufnahme (REQ-GJ-31): deterministisch ueber die NEUE
 * Reihenfolge `workAnchors.order` — Seq 1 bekommt den ersten Platz usw.; die
 * Zuweisung passiert GENAU EINMAL und wird danach von keinem Codepfad
 * angeruehrt (advanceCrewMember liest sie nur).
 */
function anchorForSeq(seq: number): WorkAnchorId {
  const order = workAnchors.order;
  const idx = (((seq - 1) % order.length) + order.length) % order.length;
  return order[idx] ?? workAnchors.fallback;
}

/**
 * LEGACY-Nachfuellung (REQ-GJ-31): Mitglieder alter Saves ohne Ankerfeld
 * bekommen deterministisch einen Platz aus der Mitglieds-Id (hash-basiert,
 * kein Reroll) — die Vergabe bleibt danach ebenso unabänderlich.
 */
export function workAnchorForMemberId(memberId: number): WorkAnchorId {
  const order = workAnchors.order;
  const idx = Math.min(order.length - 1, Math.floor(hashInt(memberId, 71) * order.length));
  return order[idx] ?? workAnchors.fallback;
}

function makeMember(seq: number, nowMs: number): CrewMember {
  // Eingleiten nutzt dasselbe Harvest-Fenster als Beruhigungszeit.
  const settle = workingDwellMs(((seq * 0.37) % 1 + 1) % 1);
  return {
    id: seq,
    name: nextName(seq),
    phase: 'emerge',
    phaseSince: nowMs,
    phaseUntil: nowMs + settle,
    lastWanderAtMs: nowMs,
    workAnchorId: anchorForSeq(seq), // @req REQ-GJ-31 — einmal, stabil, ohne Koordinaten
  };
}

/** Besetzt den Anfangsposten GENAU auf crew.rosterSize (jeweils crewArrived). */
export function populateInitialCrew(director: CrewDirector, nowMs: number): CrewArrivedEvent[] {
  const events: CrewArrivedEvent[] = [];
  while (director.members.length < Math.max(0, crew.rosterSize)) {
    const ev = admitCrewMember(director, nowMs);
    if (!ev) break; // defensiv — sollte wegen rostroSize-Schleife nie greifen
    events.push(ev);
  }
  return events;
}

/**
 * Nimmt EIN neues Mitglied auf — oberhalb rosterSize abgewiesen (null), außer
 * bei zeremoniellen Ankuenften (Dock-Zeremonie), die den Cap bewusst sprengen
 * dürfen (opt-in, reguläre Rekrutierung bleibt gedeckelt).
 * Genau ein crewArrived je tatsaechlicher Ankunft.
 */
export function admitCrewMember(
  director: CrewDirector,
  nowMs: number,
  opts: { exceedRosterCap?: boolean } = {},
): CrewArrivedEvent | null {
  if (!opts.exceedRosterCap && director.members.length >= Math.max(0, crew.rosterSize)) {
    return null;
  }
  director.seq++;
  const member = makeMember(director.seq, nowMs);
  director.members.push(member);
  return { kind: 'crewArrived', memberId: member.id, name: member.name, atMs: nowMs };
}

export interface CrewLegCtx {
  nowMs: number;
  distNorm: number; // normalisierte Wegstrecke 0..1 (Szene liefert sie)
  travelFactor: number; // Tempo-Faktor (gleiche Skala wie Drohnen; >1 = gemuetlicher)
  roll: number; // deterministische Nuance 0..1 (Laufzeit wirfelt, Tests setzen)
}

/**
 * Eine Phase weiterschalten. Timings kommen ausschliesslich aus droneBrain
 * (outboundMs/returnMs) bzw. dem Harvest-Fenster — Crew ist ein Reskin der
 * Drohnen-Pfadlogik, kein zweites Bewegungsgehirn. Cadence: eine neue
 * Schlenderrunde fruehestens wanderIntervalMs nach der letzten.
 */
export function advanceCrewMember(member: CrewMember, ctx: CrewLegCtx): void {
  if (ctx.nowMs < member.phaseUntil) return; // laufende Phase unangetastet lassen

  switch (member.phase) {
    case 'emerge': {
      // Angekommen: erst verweilen; die erste Schlenderrunde folgt mit Cadence.
      member.phase = 'linger';
      member.phaseSince = ctx.nowMs;
      member.phaseUntil = Math.max(ctx.nowMs, member.lastWanderAtMs + wanderIntervalMs());
      break;
    }
    case 'working': {
      member.phase = 'return';
      member.phaseSince = ctx.nowMs;
      member.phaseUntil = ctx.nowMs + returnMs(ctx.distNorm, ctx.travelFactor, false);
      break;
    }
    case 'outbound': {
      member.phase = 'working';
      member.phaseSince = ctx.nowMs;
      member.phaseUntil = ctx.nowMs + workingDwellMs(ctx.roll);
      break;
    }
    case 'return': {
      member.phase = 'linger';
      member.phaseSince = ctx.nowMs;
      member.phaseUntil = Math.max(ctx.nowMs, member.lastWanderAtMs + wanderIntervalMs()); // Cadence-Anker
      break;
    }
    case 'linger': {
      // Fruehestens nach der Cadence wieder hinaus — Frequenz bleibt ruhig.
      const depart = Math.max(ctx.nowMs, member.lastWanderAtMs + wanderIntervalMs());
      member.phase = 'outbound';
      member.phaseSince = depart;
      member.phaseUntil = depart + outboundMs(ctx.distNorm, ctx.travelFactor, false);
      member.lastWanderAtMs = depart;
      break;
    }
  }
}

/** Bequemheits-Lesehilfe: wer ist gerade unterwegs/arbeitsam (HUD-Zaehler). */
export function activeMembersCount(director: CrewDirector, nowMs: number): number {
  let n = 0;
  for (const m of director.members) {
    if ((m.phase === 'outbound' || m.phase === 'working' || m.phase === 'return') && nowMs < m.phaseUntil) n++;
  }
  return n;
}
