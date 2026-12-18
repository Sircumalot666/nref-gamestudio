// expeditions — Expeditions-Domain W3 (Phase 2): Preconditions mit
// typisierten, freundlichen Ablehnungsgruenden (deutsche Klartexte als
// DATEN, kein UI-Code), Launch-Tick (Zellenabzug + Zeitstempel in EINEM
// Commit), reine Zeitstempel-Ankunft (arriveIfDue, idempotent) und die
// atomare Kisten-Oeffnung (openCrate). Der Flug ist NICHT abbruchbar:
// kein Refund, kein Verdampfen (LEKTION P4) — ein Reload mitten im Flug
// aendert die Zeitstempel nicht. openCrate bucht ALLE Kanaele in EINER
// Transaktion: Loot-Roll deterministisch aus Save-Seed (lastSeenMs) und
// journalisiertem crateSeq, Bauteile/Materialien/Sternenstaub aus der
// bestehenden Sektortabelle, Relikt aus dem Restpool ohne Duplikat
// (Erschoepfung => Bauteile-Fallback), cratesOpened++ , ch2-Grant-
// Materialisierung. Faktoren bleiben intern Float; die EINE Rundungs-
// stelle jedes Kanals sitzt an der Buchungsgrenze (LEKTION P3).
// KEIN Vorab-Spoiler: Flug- und Kisten-Zustand tragen KEINE Belohnungs-
// daten nach aussen — die Beute entsteht ERST hier. // @req REQ-GJ-65

import {
  loot,
  relicHomeSector,
  relics as relicConfigs,
  sectors as sectorConfigs,
} from '../../config/jamParameters.ts';
import type {
  MaterialId,
  RelicId,
  SectorId,
  VentureState,
} from '../ventureTypes.ts';
import { deriveBonuses } from './derived.ts';
import { costWithLightDay, evaluateChapters } from './chapters.ts';
import { hashInt } from './hash.ts';

/** Millisekunden je Sekunde — mathematische Einheit, kein Schwellenwert. */
const MS_PER_SECOND = 1000;
/** Vergleichs-Granularitaet der Chancen: 1/10 000 Einheiten. */
const CHANCE_UNITS = 10_000;
/** Prozent je Ganzzahl-Einheit (100 % = 10 000 Einheiten von 10 000). */
const PERCENT_UNITS = 100;
/** Voller Prozensatz (obere Chance-Grenze, Cap des Kompass-Zuschlags). */
const PERCENT_FULL = 100;

/** Typisierter, freundlicher Ablehnungsgrund — Klartext als Daten. // @req REQ-GJ-65 */
export type ExpeditionDenial =
  | {
      kind: 'dockLevel';
      sectorName: string;
      requiredDockLevel: number;
      dockLevel: number;
      text: string;
    }
  | { kind: 'cells'; cost: number; available: number; text: string }
  | { kind: 'flightRunning'; remainingMs: number; text: string }
  | { kind: 'crateReady'; text: string }
  | { kind: 'unknownSector'; sectorId: string; text: string };

/** Ergebnis des Start-Versuchs (Ablehnung aendert den Zustand NICHT). // @req REQ-GJ-65 */
export interface StartExpeditionOutcome {
  state: VentureState;
  started: boolean;
  denials: readonly ExpeditionDenial[];
  paidCells: number;
  etaMs: number | null;
}

/** Ergebnis der Ankunfts-Verarbeitung (idempotent). // @req REQ-GJ-65 */
export interface ArrivalOutcome {
  state: VentureState;
  arrived: boolean;
}

/** Kisten-Inhalt der OEffnung — NUR nach openCrate verfuegbar. // @req REQ-GJ-65 */
export interface CrateLoot {
  parts: number; // @req REQ-GJ-65
  materials: Partial<Record<MaterialId, number>>; // @req REQ-GJ-65
  stardust: number; // @req REQ-GJ-65
  relic: RelicId | null; // @req REQ-GJ-65
}

/** Ergebnis der Kisten-OEffnung (Doppel-OEffnen = No-Op). // @req REQ-GJ-65 */
export interface OpenCrateOutcome {
  state: VentureState;
  opened: boolean;
  loot: CrateLoot | null;
}

/**
 * Preconditions des Expeditions-Starts: Dock-Stufe (Sektortabelle via
 * deriveBonuses.sectorUnlocks), Energiezellen gegen die via
 * costWithLightDay halbierten Kosten (Leichter Tag), laufender Flug,
 * belegtes Kisten-Pad (exakt EINE Kiste je Werkstatt — LEKTION
 * cratePadBusy). Rueckgabe: alle zutreffenden Ablehnungsgruende als
 * typisierte Daten mit freundlichem Klartext. // @req REQ-GJ-65
 */
export function getStartDenials(
  state: VentureState,
  sectorId: SectorId,
  nowMs: number,
): readonly ExpeditionDenial[] {
  const sector = sectorConfigs.find((s) => s.id === sectorId) ?? null;
  const denials: ExpeditionDenial[] = [];
  if (sector === null) {
    denials.push({
      kind: 'unknownSector',
      sectorId,
      text: 'Dieser Sektor ist in der Werkstatt-Kartei nicht verzeichnet.',
    });
    return denials;
  }
  const boni = deriveBonuses(state);
  if (!boni.sectorUnlocks[sectorId]) {
    denials.push({
      kind: 'dockLevel',
      sectorName: sector.name,
      requiredDockLevel: sector.dockLevel,
      dockLevel: state.stations.droneDock.level,
      text: `Für ${sector.name} braucht die Drohne das Dock auf Stufe ${sector.dockLevel}. Deins ist erst Stufe ${state.stations.droneDock.level} — die Werkstatt wächst in Ruhe mit dir.`,
    });
  }
  const cost = costWithLightDay(sector.cells, state.lighterDay);
  if (state.resources.cells < cost) {
    denials.push({
      kind: 'cells',
      cost,
      available: state.resources.cells,
      text: `Energiezellen: ${state.resources.cells} von ${cost} vorhanden. Erledigte Aufgaben füllen den Vorrat sanft auf.`,
    });
  }
  const expedition = state.expedition;
  if (expedition.status === 'away') {
    denials.push({
      kind: 'flightRunning',
      remainingMs: expedition.etaMs === null ? 0 : Math.max(0, expedition.etaMs - nowMs),
      text: 'Die Drohne ist noch unterwegs. Sie kehrt von selbst zurück — kein Grund zur Eile.',
    });
  }
  if (expedition.status === 'crateReady') {
    denials.push({
      kind: 'crateReady',
      text: 'Auf der Landeplattform wartet noch eine Fundkiste. Öffne sie zuerst — das Pad nimmt genau eine Kiste auf.',
    });
  }
  return denials;
}

/**
 * Startet die Expedition: Zellenabzug und Zeitstempel-Setzung im EINEN
 * Commit (Launch-Tick). Effektives etaMs = Start + Basis-Flugzeit ·
 * flightTimeFactor (deriveBonuses); die EINE Rundungsstelle des Zeitkanals
 * sitzt an der eta-Buchungsgrenze (floor). Bei jeder Ablehnung: No-Op mit
 * typisierten Gruenden. // @req REQ-GJ-65
 */
export function startExpedition(
  state: VentureState,
  sectorId: SectorId,
  nowMs: number,
): StartExpeditionOutcome {
  const sector = sectorConfigs.find((s) => s.id === sectorId) ?? null;
  const denials = getStartDenials(state, sectorId, nowMs);
  if (denials.length > 0 || sector === null) {
    return { state, started: false, denials, paidCells: 0, etaMs: null };
  }
  const cost = costWithLightDay(sector.cells, state.lighterDay);
  const boni = deriveBonuses(state);
  const etaMs = nowMs + Math.floor(sector.durationSec * MS_PER_SECOND * boni.flightTimeFactor);
  // Launch-Tick: Zellenabzug + Zeitstempel in EINEM Commit — kein
  // Zwischenstand, kein Refund, kein Verdampfen (LEKTION P4).
  const next: VentureState = {
    ...state,
    resources: { ...state.resources, cells: state.resources.cells - cost },
    expedition: {
      status: 'away',
      sectorId,
      launchedAtMs: nowMs,
      etaMs,
      crateSeq: state.expedition.crateSeq,
    },
  };
  return { state: next, started: true, denials: [], paidCells: cost, etaMs };
}

/**
 * Ankunft: eta erreicht (im Tick- oder Load-Pfad) => Drohne landet und
 * platziert die Fundkiste auf dem Pad ('crateReady'), Evidenz exakt einmal
 * (expeditionsCompleted + Sektor je einmal in sectorsFlown). Idempotent:
// schon gelandete oder freie Expedition => No-Op. // @req REQ-GJ-65
 */
export function arriveIfDue(state: VentureState, nowMs: number): ArrivalOutcome {
  const expedition = state.expedition;
  if (
    expedition.status !== 'away' ||
    expedition.etaMs === null ||
    expedition.sectorId === null ||
    nowMs < expedition.etaMs
  ) {
    return { state, arrived: false };
  }
  const sectorId = expedition.sectorId;
  const sectorsFlown = state.chapterEvidence.sectorsFlown.includes(sectorId)
    ? state.chapterEvidence.sectorsFlown
    : [...state.chapterEvidence.sectorsFlown, sectorId];
  const next: VentureState = {
    ...state,
    expedition: { ...expedition, status: 'crateReady' },
    chapterEvidence: {
      ...state.chapterEvidence,
      expeditionsCompleted: state.chapterEvidence.expeditionsCompleted + 1,
      sectorsFlown,
    },
  };
  return { state: next, arrived: true };
}

/**
 * Loot-Journal: deterministischer Ziehungs-Strom aus Save-Seed (lastSeenMs)
 * und journalisierter Ziehungs-Nummer (crateSeq). Journal-Reihenfolge ist
 * Vertrag: [0] Bauteil-Basisziehung, [1..n] Material-Chancen in Tabellen-
// ordnung, ggf. Sternenstaub-Basisziehung, Relikt-Chance, dann Relikt-
 * Auswahl bzw. Bauteil-Fallback-Ziehung. Gleicher Stand + gleicher Seq =>
 * gleiche Beute (reproduzierbar, LEKTION P4). // @req REQ-GJ-65
 */
function lootJournal(seedMs: number, seq: number): () => number {
  const seed = `${seedMs}:${seq}`; // @req REQ-GJ-65
  let step = 0;
  return () => {
    const value = hashInt(`${seed}:${step}`); // @req REQ-GJ-65
    step += 1;
    return value;
  };
}

/** Ziehung im inklusiven ganzzahligen Intervall [min..max]. // @req REQ-GJ-65 */
function spanDraw(journal: () => number, span: readonly [number, number]): number {
  return span[0] + (journal() % (span[1] - span[0] + 1)); // @req REQ-GJ-65
}

/** Prozent-Treffer mit 1/10 000-Granularitaet (EINE Vergleichsgrenze). */
function percentHit(journal: () => number, pct: number): boolean {
  const threshold = Math.round(pct * PERCENT_UNITS); // @req REQ-GJ-65
  return journal() % CHANCE_UNITS < threshold; // @req REQ-GJ-65
}

/**
 * Kaufmoeglichkeits-Grenzwall der Expeditions-Oekonomie (Rescue-Pass):
 * ein Kisten-Roll traegt eine Teile-frische Kaufmoeglichkeit, wenn er die
 * Preiskante minus softFloorDelta erreicht. Ausschliesslich Prüf-SIGNAL —
 * die eigentlichen Buchungen (Kosten, Ertraege) bleiben bitidentisch;
 * kein Zuschuss, keine Nachzahlung. // @req REQ-GJ-65
 */
export function hasSoftFloorAccess(roll: number, price: number): boolean {
  return roll >= price - loot.softFloorDelta; // @req REQ-GJ-65
}

/**
 * OEffnet die Fundkiste ATOMAR: Loot-Roll (deterministisch aus Save-Seed +
 * Seq — die Beute entsteht ERST hier, KEIN Vorab-Spoiler), Bauteile aus der
 * Sektorspanne gefaltet mit expeditionLootFactor und totalYieldFactor
 * ("Phase 2 falten", derived.ts), Material-Chancen je Eintrag unabhaengig,
 * Sternenstaub gefaltet mit stardustFactor und totalYieldFactor, Relikt aus
 * Sektor-Chance plus rareChanceBonus — Restpool ohne Duplikat, erschoepfter
 * Pool => Bauteile-Fallback (zusaetzliche Ziehung aus der Bauteil-Spanne
 * des Sektors, bewusst keine neuen Parameter). cratesOpened++, crateSeq++,
 * Pad frei ('idle'), ch2-Evidenz ("Erster Flug": Expedition abgeschlossen
 * + Kiste geoefnet) mit Grant-Materialisierung — ALLES in EINER Transaktion
 * (LEKTION P3). Doppel-OEffnen ist No-Op. // @req REQ-GJ-65
 */
export function openCrate(state: VentureState, nowMs: number): OpenCrateOutcome {
  const expedition = state.expedition;
  if (expedition.status !== 'crateReady' || expedition.sectorId === null) {
    return { state, opened: false, loot: null };
  }
  const sector = sectorConfigs.find((s) => s.id === expedition.sectorId) ?? null;
  if (sector === null) {
    return { state, opened: false, loot: null };
  }
  const boni = deriveBonuses(state);
  const journal = lootJournal(state.lastSeenMs, expedition.crateSeq);

  // Bauteile: Basisziehung aus der Sektorspanne, Faltung mit Loot-Faktor
  // und Gesamt-Ertrag — EINE Rundungsstelle an der Buchungsgrenze.
  const baseParts = spanDraw(journal, sector.parts);
  let parts = Math.floor(baseParts * boni.expeditionLootFactor * boni.totalYieldFactor);

  // Materialien: je Tabellen-Eintrag eine unabhaengige Chance (Menge 1);
  // der Kupfer-Kompass erhoeht die Chancen additiv um Prozentpunkte
  // (derived-Kanal materialChanceBonusPct, Cap 100 % — W3/W5).
  const materials: Partial<Record<MaterialId, number>> = {};
  for (const drop of sector.materials) {
    const chancePct = Math.min(PERCENT_FULL, drop.chancePct + boni.materialChanceBonusPct); // @req REQ-GJ-75
    if (percentHit(journal, chancePct)) {
      materials[drop.material] = 1;
    }
  }

  // Sternenstaub: Basisziehung aus der Sektorspanne (null = kein Kanal,
  // keine Journal-Position), Faltung mit Staub- und Gesamt-Faktor.
  const stardust =
    sector.stardust === null
      ? 0
      : Math.floor(spanDraw(journal, sector.stardust) * boni.stardustFactor * boni.totalYieldFactor);

  // Relikt: Chance aus der Tabelle plus rareChanceBonus; AFFINITAETS-DRAW
  // (W5, additive Verfeinerung der Phase-2-Mathe): bei einem Treffen wird
  // bevorzugt uniform aus den unerworbenen Relikten des HERKUNFTS-Sektors
  // der Kiste gezogen (relicHomeSector); ist dieser Teilpool leer, aus dem
  // RESTPOOL (alle unerworbenen, nichthonorarischen Relikte); ist der
  // gesamte Pool leer => Bauteile-Fallback (Konvention unveraendert, Mi-
  // nimum der Spannen bleibt). Das Ehren-Relikt taucht in KEINEM Pool auf
  // (honorary). Determinismus bleibt beim Seq-Journal — die Ziehungs-
  // Positionen und ihre Reihenfolge sind unveraendert.
  // // @req REQ-GJ-75
  let relic: RelicId | null = null;
  let fallbackParts = 0;
  const relicChancePct = sector.relicChancePct + boni.rareChanceBonus * PERCENT_UNITS;
  if (percentHit(journal, relicChancePct)) {
    const owned = new Set(state.relics);
    const restPool = (Object.keys(relicConfigs) as RelicId[]).filter(
      (id): id is Exclude<RelicId, 'ehrenRelikt'> =>
        !relicConfigs[id].honorary && !owned.has(id), // @req REQ-GJ-75
    );
    const homePool = restPool.filter((id) => relicHomeSector[id] === sector.id); // @req REQ-GJ-75
    const pool = homePool.length > 0 ? homePool : restPool; // @req REQ-GJ-75
    if (pool.length > 0) {
      relic = pool[journal() % pool.length];
    } else {
      fallbackParts = Math.floor(
        spanDraw(journal, sector.parts) * boni.expeditionLootFactor * boni.totalYieldFactor,
      );
    }
  }
  parts += fallbackParts;

  // ATOMARE Verbuchung: alle Kanaele in EINEM neuen Zustand — Ressourcen,
  // Inventar, Reliktenregal, Evidenz, Journal-Zaehler, Pad-Freigabe.
  const inventory = { ...state.inventory };
  for (const [materialId, amount] of Object.entries(materials)) {
    inventory[materialId as MaterialId] += amount;
  }
  const next: VentureState = {
    ...state,
    resources: {
      ...state.resources,
      parts: state.resources.parts + parts,
      stardust: state.resources.stardust + stardust,
    },
    inventory,
    relics: relic === null ? state.relics : [...state.relics, relic],
    chapterEvidence: {
      ...state.chapterEvidence,
      cratesOpened: state.chapterEvidence.cratesOpened + 1,
    },
    expedition: {
      status: 'idle',
      sectorId: null,
      launchedAtMs: null,
      etaMs: null,
      crateSeq: expedition.crateSeq + 1,
    },
  };
  // Kapitel 2 "Erster Flug": Evidenz pruefen, Grant-Spool anlegen und
  // Materialien sofort materialisieren — atomar in dieser Transaktion.
  const evaluated = evaluateChapters(next, nowMs);
  return {
    state: evaluated,
    opened: true,
    loot: { parts, materials, stardust, relic },
  };
}
