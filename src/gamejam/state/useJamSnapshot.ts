// React-Bruecke: Engine-Ticks → gedrosselte Snapshots (<= 4 Hz), keine
// Re-Renders pro Frame (Dual-Layer-Prinzip, ITERATIONS.md §3.1).
// Dazu: semantische Selektoren fuer Paket B/C — bewusst OHNE Styling-Info
// (Farben, Pixel, Effektflags entscheiden die Szene allein).

import { useEffect, useRef, useState } from 'react';
import type { JamEngine } from '../engine/JamEngine.ts';
import { buildArrivalNotice } from '../engine/systems/arrivalNotices.ts';
import { hashInt, hashString } from '../engine/rng.ts';
import { dockCelebration, workAnchors } from '../config/jamParameters.ts';
import type {
  ArrivalView,
  BlitzOrder,
  Coupon,
  CrewMember,
  GalleryEntry,
  GroundFind,
  JamSnapshot,
  LightStage,
  OrbitChunk,
  QuestStep,
  SkyPhase,
  StationModule,
} from '../engine/simTypes.ts';

export function useJamSnapshot(engine: JamEngine): JamSnapshot {
  const [snap, setSnap] = useState<JamSnapshot>(() => engine.getSnapshot());
  useEffect(() => {
    setSnap(engine.getSnapshot());
    return engine.subscribe(setSnap);
  }, [engine]);
  return snap;
}

// --- Ankunfts-Verdrahtung (Iteration 3, W3) ----------------------------------

/** Panel-Sicht einer gelebten Ankunft: Satz + Herkunftsschlüssel. */
export interface ArrivalMemo {
  recordId: string;
  greeting: string;
  atMs: number;
}

/**
 * @req REQ-GJ-33 — Expeditions-Rückkehr als Ankunfts-Moment (W3): Der Hook
 * lauscht ausschliesslich auf dem BESTEHENDEN Snapshot-Strom, erkennt neue
 * Galerie-Einträge per Diff, baut über das Engine-Kit (arrivalNotices) den
 * EINEN Satz und stellt ihn der Engine als rs.arrival-Sicht zu — der 1-s-
 * Lichtimpuls (dockCelebration.impulseMs) leuchtet, danach raeumt der Hook
 * auf. Dieselbe Zeile bleibt als „Zuletzt angekommen“ im Panel stehen:
 * statisch nach dem Ereignis, kein Toast, kein Spam, kein Engine-Eingriff.
 */
export function useArrivalWire(engine: JamEngine, snapshot: JamSnapshot): ArrivalMemo | null {
  const [memo, setMemo] = useState<ArrivalMemo | null>(null);
  const primedRef = useRef(false);
  const seenRef = useRef<Set<string>>(new Set());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const gallery = snapshot.expedition.gallery;
    if (!primedRef.current) {
      // Erstkontakt: Bestand kennen lernen, ohne retroaktiv zu feiern.
      primedRef.current = true;
      for (const entry of gallery) seenRef.current.add(entry.id);
      return;
    }
    const fresh: GalleryEntry[] = gallery.filter((entry) => !seenRef.current.has(entry.id));
    if (fresh.length === 0) return;

    const crewNames = snapshot.crew.map((member) => member.name);
    let latest: ArrivalMemo | null = null;
    for (const entry of fresh) {
      seenRef.current.add(entry.id);
      // Sprecher deterministisch je Fahrt (hash-basiert, kein Reroll) —
      // derselbe Fund erzeugt fuer immer dieselbe Zeile (Kit-Konvention).
      const speaker =
        crewNames.length > 0
          ? (crewNames[Math.floor(hashInt(hashString(entry.id)) * crewNames.length)] ?? '')
          : '';
      const greeting = buildArrivalNotice({
        recordId: entry.id,
        memberName: speaker,
        relicName: entry.relic?.name ?? null,
        originPlace: entry.relic?.originLine ?? null,
        isEmpty: entry.outcome === 'empty',
      });
      const view: ArrivalView = {
        recordId: entry.id,
        moduleId: workAnchors.fallback,
        greeting,
        atMs: entry.returnedAtMs,
      };
      engine.postArrival(view);
      latest = { recordId: entry.id, greeting, atMs: entry.returnedAtMs };
    }
    if (latest) {
      setMemo(latest);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        engine.postArrival(null);
        timerRef.current = null;
      }, dockCelebration.impulseMs);
    }
  }, [engine, snapshot]);

  useEffect(
    () => () => {
      // StrictMode-Doppelmontage: Primaegel resettet, damit der zweite Lauf
      // den Bestand erneut still registriert statt nachzufeiern.
      primedRef.current = false;
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      engine.postArrival(null);
    },
    [engine],
  );

  return memo;
}

// --- Semantische Selektoren (Paket B/C-Vertrag) ------------------------------
// Jede Funktion ist rein, total und liefert NUR Fachbedeutung: Identitäten,
// Zahlen, Zustände. Keine Klasse, kein Farbwert, kein Animationshinweis.

/** Schrottorbit-Brocken (Gedanken-born, gedeckelter Sichtbarkeitsraum). */
export function selectChunks(snapshot: JamSnapshot): OrbitChunk[] {
  return snapshot.chunks;
}

/** Aktuelles Blitz-Auftragsangebot inklusive Kurvenvorschau (null = keins). */
export function selectOrders(snapshot: JamSnapshot): BlitzOrder | null {
  return snapshot.currentOrder;
}

/** Hauptziel-Baustelle: Ziel, Umfang, Bilanz, benannte Schritte. */
export function selectQuest(snapshot: JamSnapshot): {
  goalTitle: string | null;
  totalParts: number;
  contributedTotal: number;
  completedAtMs: number | null;
  steps: QuestStep[];
} {
  return snapshot.quest;
}

/** Installierte Module samt effektiv gültiger Preise (Leichttag bewusst). */
export function selectModules(snapshot: JamSnapshot): {
  installed: StationModule[];
  prices: Record<keyof JamSnapshot['modulePrices'], number>;
} {
  return { installed: snapshot.modulesInstalled, prices: snapshot.modulePrices };
}

/** Crew-Mitglieder mit Phase/Cadence-Ankern (Atmosphäre, kein Druck). */
export function selectCrew(snapshot: JamSnapshot): CrewMember[] {
  return snapshot.crew;
}

/** Expedition: laufender Flug, Galerie (Fund UND Leerlauf), Startfähigkeit. */
export function selectExpedition(snapshot: JamSnapshot): JamSnapshot['expedition'] {
  return snapshot.expedition;
}

/** Gutscheine: vollständige Historie inklusive eingelöster (bleiben erhalten). */
export function selectCoupons(snapshot: JamSnapshot): Coupon[] {
  return snapshot.coupons;
}

/** Leichter-Tag-Flag (persistiert; UI zeigt den Zustand, kein Texturzwang). */
export function selectLightDayActive(snapshot: JamSnapshot): boolean {
  return snapshot.lightDayActive;
}

/** Diskrete Session-Intensität 0..3 (frisch → dämpfend → Schwelle → gewunken). */
export function selectSessionIntensityLevel(snapshot: JamSnapshot): number {
  return snapshot.session.intensityLevel;
}

// --- Weltgedächtnis (Iteration 4, K1) — rein fachliche Ergänzungen -------------

/** Ganze Weltgedächtnis-Sicht: Patina, Wear, Funds, Sättigung, Licht, Himmel. */
export function selectWorldMemory(snapshot: JamSnapshot): JamSnapshot['world'] {
  return snapshot.world;
}

/** Aktuelle Licht-Stufe (grund/zeremonie/heimkehr) — statistisch, kein Puls. */
export function selectLightStage(snapshot: JamSnapshot): LightStage {
  return snapshot.world.lightStage;
}

/** Am Boden liegende Funds (gratis, verfallen nie). */
export function selectGroundFinds(snapshot: JamSnapshot): GroundFind[] {
  return snapshot.world.groundFinds;
}

/** Tagesphase des Himmelstempos (Stimmungs-Anker, kein Urteil). */
export function selectSkyPhase(snapshot: JamSnapshot): SkyPhase {
  return snapshot.world.skyPhase;
}

// --- Werkstatt (Iteration 5, W2) — rein fachliche Ergänzung --------------------

/**
 * DIE WERKSTATT: Raum-Phase, die EINE aktive Aufgabe, Baselines-Zähler,
 * Durchbruch-Flag und Leichter-Tag-Wirksamkeit — vollständig datenorientiert,
 * null Styling-Information (Darstellung entscheidet allein). // @req REQ-GJ-42..46
 */
export function selectWerkstatt(snapshot: JamSnapshot): JamSnapshot['werkstatt'] {
  return snapshot.werkstatt;
}

// --- Ausbau / Drohne / Kiste (Iteration 6) — rein fachliche Ergänzungen -------

/** Vier Ausbauprojekte mit Fortschritt, Fertig-Flag und Aktiv-Markierung. @req REQ-GJ-48 */
export function selectUpgrades(snapshot: JamSnapshot): JamSnapshot['ausbau']['projects'] {
  return snapshot.ausbau.projects;
}

/**
 * Drohnen-Sicht (W3): Status, Restlaufzeit, Zielkarte mit Unlock-Zustand und
 * die maschinable Start-Ablehnung. BENENNUNG: der Kurzname `selectExpedition`
 * ist seit Iteration 2 belegt (Bauteile-Fluege mit Galerie) — diese hier
 * trägt darum `selectDroneRun`, meint aber genau die Briefing-Selektorrolle.
 * // @req REQ-GJ-49
 */
export function selectDroneRun(snapshot: JamSnapshot): JamSnapshot['ausbau']['expedition'] {
  return snapshot.ausbau.expedition;
}

/** Fundkiste: anliegend? plus KLARTEXT-Quote und Bonusspanne (Transparenzpflicht). @req REQ-GJ-50 */
export function selectCrate(snapshot: JamSnapshot): {
  cratePending: boolean;
  partsChancePercent: number;
  bonusSpan: readonly [number, number];
  /**
   * Repair R1/V-1 — Sitzungs-Zaehler je Kisten-Oeffnung (Szene-Burst).
   * SCHNITTSTELLENVERTRAG: Konsum NUR bei vivid; calm bleibt still.
   */
  openedSeq: number;
} {
  return {
    cratePending: snapshot.ausbau.cratePending,
    partsChancePercent: snapshot.ausbau.crateQuotaPercent,
    bonusSpan: snapshot.ausbau.crateBonusSpan,
    openedSeq: snapshot.ausbau.crateOpenedSeq,
  };
}

/** Geborgene Relikte plus Groesse des offenen Restpools (Regal + Transparenz). @req REQ-GJ-50 */
export function selectRelicts(snapshot: JamSnapshot): {
  owned: JamSnapshot['ausbau']['relics'];
  restCount: number;
} {
  return { owned: snapshot.ausbau.relics, restCount: snapshot.ausbau.relicRestCount };
}

/** Liegt gerade ein Werkstück bereit? (Szene sammelt nach Ablauf selbst ein). @req REQ-GJ-51 */
export function selectLoosePiece(snapshot: JamSnapshot): boolean {
  return snapshot.ausbau.loosePiecePresent;
}

/** Audio-Vorreinstellung: wirksamer Mute-Zustand des EINEN Gates. @req REQ-GJ-53 */
export function selectAudioPrefs(snapshot: JamSnapshot): { audioMuted: boolean } {
  return { audioMuted: snapshot.ausbau.audioMuted };
}

/**
 * ECHTE Sternenkoordinaten (Azimut°/Höhe 0..1) aus dem Sternjournal — die
 * Dachfenster-Projektion spiegelt damit die wahrverdienten Sterne, nicht
 * länger ein Ornamentmuster. // @req REQ-GJ-48
 */
export function selectSkyStars(
  snapshot: JamSnapshot,
): ReadonlyArray<{ azDeg: number; alt01: number }> {
  return snapshot.skyStars;
}
