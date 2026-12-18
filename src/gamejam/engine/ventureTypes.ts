// ventureTypes — VentureQIDLE-Spielzustand v4: reine Typen + Frisch-Fabrik
// (Phase 1, studio/ITERATIONS.md §1 W2). KEINE Logik hier — Boni-Ableitung,
// Tick-Loop und Verbuchung folgen im Engine-Ticket. Die Fabrik liest ihre
// Startwerte ausschliesslich aus `config/jamParameters.ts`.
// // @req REQ-GJ-55, REQ-GJ-56

import {
  chapters as chapterConfigs,
  materials as materialConfigs,
  rank as rankParams,
  researchNodes,
  saveFormat,
  signalIntervalBaseMin,
  startResources,
  stationLevel,
  stations,
} from '../config/jamParameters.ts';

/** Reiz-Modus des SensoryContext (identisch zur Host-Bruecke in App.tsx). // @req REQ-GJ-56 */
export type Sense = 'calm' | 'balanced' | 'vivid';

/** Aufgabengewicht: Kleiner Schritt / Standard / Grosser Brocken. // @req REQ-GJ-55 */
export type TaskWeight = 'small' | 'standard' | 'big';

/** Aufgaben-Kategorie: Arbeit / Studium / Alltag / Projekt. // @req REQ-GJ-55 */
export type TaskCategory = 'Arbeit' | 'Studium' | 'Alltag' | 'Projekt';

/** Listen-Status einer Aufgabe: Heute im Fokus / Vorrat / Erledigt. // @req REQ-GJ-55 */
export type TaskStatus = 'focus' | 'backlog' | 'done';

/** Die vier Stationen der Werkstatt. // @req REQ-GJ-55 */
export type StationId = 'generator' | 'droneDock' | 'workbench' | 'starProjector';

/** Die vier Sektoren-Expeditionen. // @req REQ-GJ-55 */
export type SectorId = 's1' | 's2' | 's3' | 's4';

/** Die fuenf Schmiede-Materialien. // @req REQ-GJ-55 */
export type MaterialId = 'kupferspule' | 'messingRitzel' | 'quarzKern' | 'sternenglas' | 'aetherLinse';

/** Die acht schmiedbaren Module. // @req REQ-GJ-55 */
export type ModuleId =
  | 'kupferRegler'
  | 'messingGetriebe'
  | 'resonanzSpule'
  | 'quarzSpeicher'
  | 'magnetGreifer'
  | 'sternenPrisma'
  | 'aetherFokus'
  | 'chronoKern';

/** Die sechs Regal-Relikte plus Kapitel-5-Ehren-Relikt. // @req REQ-GJ-55 */
export type RelicId =
  | 'kupferKompass'
  | 'bernsteinPrisma'
  | 'pflanzenterrarium'
  | 'sternenkarte'
  | 'uhrwerk'
  | 'plaid'
  | 'ehrenRelikt';

/**
 * Raum-Phase der Werkstatt-Buehne: `coldEmergency` bis der Generator
 * Stufe 1 erreicht (Kapitel 1), danach dauerhaft `warmHome`.
 * // @req REQ-GJ-55
 */
export type WerkstattPhase = 'coldEmergency' | 'warmHome';

/** Ein Checklisten-Unterpunkt einer Aufgabe (Ertrag: checklistYield). // @req REQ-GJ-55 */
export interface ChecklistItem {
  id: string; // stabile Aufgaben-interne Id // @req REQ-GJ-55
  label: string; // Unterpunkt-Titel // @req REQ-GJ-55
  done: boolean; // abgehakt? // @req REQ-GJ-55
}

/** Eine echte Alltagsaufgabe des Planers. // @req REQ-GJ-55 */
export interface TaskItem {
  id: string; // stabile Id // @req REQ-GJ-55
  title: string; // Selbst gewaehlter Titel // @req REQ-GJ-55
  category: TaskCategory; // @req REQ-GJ-55
  weight: TaskWeight; // Ertragsgewicht // @req REQ-GJ-55
  status: TaskStatus; // focus / backlog / done // @req REQ-GJ-55
  checklist: ChecklistItem[]; // optionale Unterpunkte // @req REQ-GJ-55
  routine: boolean; // kehrt naechsten Kalendertag still in den Vorrat zurueck // @req REQ-GJ-55
  createdAtMs: number; // Anlegezeit // @req REQ-GJ-55
  doneAtMs: number | null; // chronologisches Erledigt-Log (null = offen) // @req REQ-GJ-55
}

/** Ausbaustand einer Station (0 bis 10). // @req REQ-GJ-55 */
export interface StationState {
  level: number; // @req REQ-GJ-55
}

/** Ein Werkbank-Modul-Slot (null = frei). // @req REQ-GJ-55 */
export interface ModuleSlot {
  index: number; // Slot-Nummer ab 0 // @req REQ-GJ-55
  moduleId: ModuleId | null; // geruestetes Modul oder frei // @req REQ-GJ-55
}

/**
 * Physische Groesse des Ausruestungs-Racks (Phase 3, W2): GENAU 4
 * Steckplaetze; nutzbare Slots begrenzt die effektive Freischaltung
 * (effektiveSlots = min(Cap 4, Werkbank-Schiene + Beschleuniger)).
 * // @req REQ-GJ-72
 */
export const MODULE_SLOTS_TOTAL = 4; // @req REQ-GJ-72

/** Freischaltzustand eines Forschungs-Knotens. // @req REQ-GJ-55 */
export interface ResearchNodeState {
  unlocked: boolean; // @req REQ-GJ-55
}

/** Fortschritt eines der fuenf Kapitel. // @req REQ-GJ-55 */
export interface ChapterProgress {
  chapter: number; // Kapitel-Id 1..5 // @req REQ-GJ-55
  achieved: boolean; // einmalig erreicht // @req REQ-GJ-55
  achievedAtMs: number | null; // chronologischer Nachweis // @req REQ-GJ-55
}

/** Belohnungs-Buendel (Bauteile, Zellen, Staub, XP) — Ganzzahl-Disziplin. // @req REQ-GJ-55 */
export interface ResourceBundle {
  parts: number; // @req REQ-GJ-55
  cells: number; // @req REQ-GJ-55
  stardust: number; // @req REQ-GJ-55
  xp: number; // @req REQ-GJ-55
}

/**
 * Offline-Gutschrift des Generators beim Laden (kein Verlust, nur Gabe).
 * Feldnamen gem. Engine-Deputat-Briefing W3; Phase 2 belegt den Modal-Hook.
 * // @req REQ-GJ-57
 */
export interface OfflineReport {
  cappedMs: number; // angerechnete Abwesenheit nach Cap // @req REQ-GJ-57
  partsGained: number; // gutgeschriebene Bauteile (Ganzzahl) // @req REQ-GJ-57
  productionMinutes: number; // angerechnete Produktions-Minuten (Ganzzahl) // @req REQ-GJ-57
  isCapped: boolean; // true, wenn auf Offline-Cap gestutzt // @req REQ-GJ-57
}

/**
 * Spielbeweise der Kapitel 2-5: Expeditions-, Schmiede- und Flug-Gameplay
 * (Phase 2) fuellt diese Zaehler incrementell; Phase 1 prueft sie nur
 * (Prueflogik in engine/venture/chapters.ts). // @req REQ-GJ-56
 */
export interface ChapterEvidence {
  expeditionsCompleted: number; // abgeschlossene Flüge // @req REQ-GJ-56
  cratesOpened: number; // auf der Rampe geoeffnete Kisten // @req REQ-GJ-56
  sectorsFlown: SectorId[]; // angeflogene Sektoren (je einmal) // @req REQ-GJ-56
  modulesForged: number; // geschmiedete Module // @req REQ-GJ-56
}

/**
 * Kapitel-Bonus im Spool (ab Kapitel 2): Phase 2/3 materialisiert ihn
 * (Inventory, Modul-Slots, Reliktenregal, Sektoren); Phase 1 legt nur an.
 * // @req REQ-GJ-56
 */
export interface ChapterGrant {
  chapter: number; // Kapitel 1..5 // @req REQ-GJ-56
  parts: number; // Bonus-Bauteile // @req REQ-GJ-56
  cells: number; // Bonus-Energiezellen // @req REQ-GJ-56
  stardust: number; // Bonus-Sternenstaub // @req REQ-GJ-56
  materials: Partial<Record<MaterialId, number>>; // Bonus-Materialien // @req REQ-GJ-56
  moduleSlots: number; // zusaetzliche Modul-Slots // @req REQ-GJ-56
  relic: RelicId | null; // geschenktes Relikt // @req REQ-GJ-56
  unlockSector: SectorId | null; // freigegebener Sektor // @req REQ-GJ-56
  grantedAtMs: number; // Verbuchungs-Zeitstempel // @req REQ-GJ-56
  materialized: boolean; // Phase 2/3 quittiert den Verbrauch // @req REQ-GJ-56
}

/**
 * Expeditions-Zustand der Werkstatt (Phase 2, W3): reine Zeitstempel- und
 * Pad-Domain — `idle` (frei), `away` (Flug laeuft), `crateReady` (Drohne
 * gelandet, Fundkiste wartet auf dem Pad). `crateSeq` ist der persistente
 * Zaehler des Loot-Journals (LEKTION P4): jede Kisten-Oeffnung verbraucht
 * die naechste Ziehungs-Position, deterministisch aus Save-Seed + Seq.
 * Der Zustand traegt KEINE Belohnungsdaten nach aussen (KEIN Vorab-Spoiler:
 * Beute entsteht ERST in openCrate). // @req REQ-GJ-65
 */
export interface ExpeditionsState {
  status: 'idle' | 'away' | 'crateReady'; // @req REQ-GJ-65
  sectorId: SectorId | null; // @req REQ-GJ-65
  launchedAtMs: number | null; // @req REQ-GJ-65
  etaMs: number | null; // @req REQ-GJ-65
  crateSeq: number; // @req REQ-GJ-65
}

/** Neutrale Expeditions-Fuellung: kein Flug, Journal-Zaehler bei 0. // @req REQ-GJ-65 */
export function freshExpeditionState(): ExpeditionsState {
  return { status: 'idle', sectorId: null, launchedAtMs: null, etaMs: null, crateSeq: 0 }; // @req REQ-GJ-65
}

/**
 * Startwert des AKTIVEN SIGNAL-FENSTERS (UI-B W5): Transit-Dauer des
 * Lichtblicks quer uebers Dachglas (~6 s). Startwert zum Ausprobieren —
 * bewusst EPHEMER (nicht serialisiert): Nach einem Reload plant das Laden
 * faellige Signale ohnehin frisch (Opt-in, kein Nachzug).
 * // @req REQ-GJ-67
 */
export const ACTIVE_SIGNAL_WINDOW_MS = 6000; // @req REQ-GJ-67

/**
 * Spielzustand v4 des VentureQIDLE-Neubaus. Alt-Saves (v2/v3) laden bewusst
 * neutral auf den Frischzustand — deklarierter Neubau-Start, kein Datenverlust
 * im NREF-Sinn. // @req REQ-GJ-56
 */
export interface VentureState {
  v: typeof saveFormat.version; // @req REQ-GJ-56
  tasks: TaskItem[]; // offene und erledigte Aufgaben // @req REQ-GJ-56
  stations: Record<StationId, StationState>; // Ausbaustand je Station // @req REQ-GJ-56
  resources: { parts: number; cells: number; stardust: number }; // @req REQ-GJ-56
  rank: number; // Werkstatt-Rang 1..20 // @req REQ-GJ-56
  xp: number; // XP zum naechsten Rang // @req REQ-GJ-56
  chapters: ChapterProgress[]; // fuenf Kapitel-Meilensteine // @req REQ-GJ-56
  inventory: Record<MaterialId, number>; // Materiallager // @req REQ-GJ-56
  modules: ModuleSlot[]; // aktive Werkbank-Slots // @req REQ-GJ-56
  /**
   * Schmiede-Lager besitzter Module (Phase 3, W1): Anzahl je Modul-Id.
   * Persistentes v4-Feld (E2-Verdrahtung, ventureSave): fehlende Eintraege
   * bedeuten Bestand 0; aeltere v4-Staende laden neutral mit leerm Lager.
   * // @req REQ-GJ-71
   */
  modulesOwned: Partial<Record<ModuleId, number>>; // @req REQ-GJ-71
  /**
   * Ausruestungs-Rack (Phase 3, W2): exakt MODULE_SLOTS_TOTAL Steckplaetze,
   * null = frei. Persistentes v4-Feld (E2-Verdrahtung): Laenge wird beim
   * Laden neutral auf MODULE_SLOTS_TOTAL normiert.
   * // @req REQ-GJ-72
   */
  equippedModules: (ModuleId | null)[]; // @req REQ-GJ-72
  /**
   * Abgeschlossene Forschungs-Knoten (Phase 3, W4): aufsteigende Liste der
   * Knoten-Ids 1..6; Spiegelbild zu research[..].unlocked (EINE Wahrheit,
   * zweiLesarten). Default []. // @req REQ-GJ-74
   */
  researchCompleted: number[]; // @req REQ-GJ-74
  /**
   * Persistenter Aufgaben-Zaehler der Bonus-Energiezellen (W4): monoton
   * wachsend, NIE zurueckgesetzt, ueberlebt Reload; jede mit
   * research.taskCellEvery teilbare Abschluss-Stufe zahlt
   * research.taskCellBonus Zellen. Default 0. // @req REQ-GJ-74
   */
  taskCellCycleCount: number; // @req REQ-GJ-74
  /**
   * Kapitel-Ids (1..5) mit MATERIELL gezahltem Bonus (W6): Idempotenz-Anker
   * der Kapitel-Gates — schwankende Gate-Zustaende loesen nie doppelt aus;
   * gezahlt bleibt gezahlt. Default []. // @req REQ-GJ-76
   */
  chapterBonusPaid: number[]; // @req REQ-GJ-76
  /**
   * Dismissed-Banner-Keys (W7): rang:/kapitel:-Keys, deren Banner der
   * Nutzer dauerhaft verworfen hat; dieselben Keys poppen nie erneut,
   * auch nicht nach Reload. Default []. // @req REQ-GJ-77
   */
  bannerDismissedKeys: string[]; // @req REQ-GJ-77
  relics: RelicId[]; // geborgte Relikte // @req REQ-GJ-56
  research: Record<number, ResearchNodeState>; // Knoten 1..6 // @req REQ-GJ-56
  offlineReport: OfflineReport | null; // einmaliger Willkommens-Hook // @req REQ-GJ-56
  partsAcc: number; // ganzzahliger Produktions-Akkumulator ueber 60 (W3) // @req REQ-GJ-57
  chapterEvidence: ChapterEvidence; // Phase-2-Spielbeweise der Kapitel 2-5 // @req REQ-GJ-56
  chapterGrants: ChapterGrant[]; // Bonus-Spool ab Kapitel 2 // @req REQ-GJ-56
  sensory: Sense; // gewaehlter Reiz-Modus // @req REQ-GJ-56
  muted: boolean; // zentrales Audio-Mute-Gate // @req REQ-GJ-56
  lighterDay: boolean; // Heutiger-Leichter-Tag-Zustand // @req REQ-GJ-56
  lastSeenMs: number; // letzter Persistenz-Zeitstempel // @req REQ-GJ-56
  expedition: ExpeditionsState; // Expeditions-Domain W3: Flug, Pad, Journal // @req REQ-GJ-65
  nextSignalAtMs: number; // Dachfenster-Signal-Planung W5 (Persistenz) // @req REQ-GJ-67
  /**
   * AKTIVES SIGNAL-FENSTER (UI-B W5): Startzeit des laufenden Transit-
   * Fensters (null = kein aktives Signal) und Fenstergroesse in ms. Die
   * Felder sind bewusst OPTIONAL und EPHEMER — aeltere v4-Staende laden
   * neutral (kein laufendes Fenster), die Serialisierung uebergeht sie
   * (faellige Signale plant das Laden frisch; verpasst = verpasst).
   * // @req REQ-GJ-67
   */
  activeSignalWindowMs?: number; // @req REQ-GJ-67
  activeSignalStartedAtMs?: number | null; // @req REQ-GJ-67
}

/** Frischer Werkbank-Bestand: Start-Slot-Anzahl aus der Konfiguration. // @req REQ-GJ-55 */
function freshModuleSlots(): ModuleSlot[] {
  const slotsByLevel = stations.workbench.moduleSlotsByLevel;
  const startSlots = Math.min(...Object.values(slotsByLevel));
  return Array.from({ length: startSlots }, (_, index): ModuleSlot => ({ index, moduleId: null }));
}

/**
 * Neutral-Befuellung des Schmiede-Lagers: fehlendes Feld = leeres Lager
 * (Alt-v4-Staende laden neutral, nichts verworfen). // @req REQ-GJ-71
 */
export function normalModulesOwned(
  state: Pick<VentureState, 'modulesOwned'>,
): Partial<Record<ModuleId, number>> {
  return state.modulesOwned ?? {}; // @req REQ-GJ-71
}

/**
 * Neutral-Befuellung des Ausruestungs-Racks: fehlendes/kurzes/langes Feld
 * wird exakt auf MODULE_SLOTS_TOTAL Plaetze gebracht (freie Slots = null).
 * // @req REQ-GJ-72
 */
export function normalEquippedModules(
  state: Pick<VentureState, 'equippedModules'>,
): (ModuleId | null)[] {
  const equipped = state.equippedModules ?? []; // @req REQ-GJ-72
  const padded = [...equipped.slice(0, MODULE_SLOTS_TOTAL)]; // @req REQ-GJ-72
  while (padded.length < MODULE_SLOTS_TOTAL) padded.push(null); // @req REQ-GJ-72
  return padded; // @req REQ-GJ-72
}

/**
 * Frischer v4-Startzustand — exakte Startwerte: 0 Bauteile, 3 Energiezellen,
 * 0 Sternenstaub, Rang 1, alle Stationen Stufe 0, keine Aufgaben, alle
 * Forschungs-Knoten gesperrt, keine Relikte, Ton an.
 * // @req REQ-GJ-55, REQ-GJ-56
 */
export function createFreshVentureState(nowMs: number = Date.now()): VentureState {
  const stationsState: Record<StationId, StationState> = {
    generator: { level: stationLevel.min },
    droneDock: { level: stationLevel.min },
    workbench: { level: stationLevel.min },
    starProjector: { level: stationLevel.min },
  };
  const inventory = Object.fromEntries(
    (Object.keys(materialConfigs) as MaterialId[]).map((id) => [id, 0]),
  ) as Record<MaterialId, number>;
  const research = Object.fromEntries(
    researchNodes.map((node) => [node.id, { unlocked: false }]),
  ) as Record<number, ResearchNodeState>;
  return {
    v: saveFormat.version,
    tasks: [],
    stations: stationsState,
    resources: { ...startResources },
    rank: rankParams.min,
    xp: 0,
    chapters: chapterConfigs.map((chapter): ChapterProgress => ({
      chapter: chapter.id,
      achieved: false,
      achievedAtMs: null,
    })),
    inventory,
    modules: freshModuleSlots(),
    // Phase-3-Felder (E2-verdrahtet, persistente v4-Bestaende): leeres
    // Schmiede-Lager, vollstaendig entroostetes Rack, keine Forschung,
    // Zyklus-Zaehler 0, keine gezahlten Kapitel-Boni, keine verworfenen
    // Banner. Defaults gelten identisch in ventureSave (Normalize-Befuel-
    // lung aelterer v4-Staende) — Frischzustand und Normalisierungs-Ergeb-
    // nis sind strukturgleich (RoundTrip-Symmetrie).
    modulesOwned: {}, // @req REQ-GJ-71
    equippedModules: Array.from({ length: MODULE_SLOTS_TOTAL }, (): ModuleId | null => null), // @req REQ-GJ-72
    researchCompleted: [], // @req REQ-GJ-74
    taskCellCycleCount: 0, // @req REQ-GJ-74
    chapterBonusPaid: [], // @req REQ-GJ-76
    bannerDismissedKeys: [], // @req REQ-GJ-77
    relics: [],
    research,
    offlineReport: null,
    partsAcc: 0,
    chapterEvidence: {
      expeditionsCompleted: 0,
      cratesOpened: 0,
      sectorsFlown: [],
      modulesForged: 0,
    },
    chapterGrants: [],
    sensory: 'balanced',
    muted: false,
    lighterDay: false,
    lastSeenMs: nowMs,
    expedition: freshExpeditionState(), // @req REQ-GJ-65
    // Erste Signal-Planung: Basis-Intervall ab Werkstatt-Eroeffnung — das
    // erste Licht zieht nach einer vollen Basis-Periode durchs Dachfenster.
    // Die EPHEMEREN Fenster-Felder bleiben hier bewusst ABWESEND (optional):
    // Der Store normalisiert sie beim Laden, die Serialisierung kennt sie
    // nicht — so bleibt der Frisch-Zustand serialisier-RoundTrip-stabil.
    nextSignalAtMs: nowMs + signalIntervalBaseMin * 60_000, // @req REQ-GJ-67
  };
}
