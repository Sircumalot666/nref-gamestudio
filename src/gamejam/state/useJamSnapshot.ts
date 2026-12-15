// React-Bruecke: Engine-Ticks → gedrosselte Snapshots (<= 4 Hz), keine
// Re-Renders pro Frame (Dual-Layer-Prinzip, ITERATIONS.md §3.1).
// Dazu: semantische Selektoren fuer Paket B/C — bewusst OHNE Styling-Info
// (Farben, Pixel, Effektflags entscheiden die Szene allein).

import { useEffect, useState } from 'react';
import type { JamEngine } from '../engine/JamEngine.ts';
import type {
  BlitzOrder,
  Coupon,
  CrewMember,
  JamSnapshot,
  OrbitChunk,
  QuestStep,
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
