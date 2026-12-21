// schedule — Zeitblock-Kalender-Domaene (Phase 5A, Staffel A): reine, test-
// bare Funktionen ohne React, ohne IO und ohne Store-Zugriff. Vier Kreise:
// (1) Einplanen — scheduleQuestBlock setzt Kalendertag und Startminute und
// ordnet jeden Wunsch sanft ins Brett-Raster ein: Abrunden aufs 30-Min-
//Raster, Untergrenze 06:00, Obergrenze dort, wo die eigene Schaetzung noch
// vor 22:00 endet; unbekannte Aufgaben kehren unveraendert zurueck (freund-
// lich, kein Wurf). (2) Nachschieben — cascadeShiftDayBlocks bewegt alle
// SPAETEREN Bloecke desselben Tags weich mit, ohne Ueberfaellig-Marke und
// ohne Strafe jedweder Art (NREF: verstrichene Fristen strafen nie). (3)
// Teilen — splitQuestBlock zerlegt eine Quest (Solo oder Gruppen-Mitglied)
// in zwei erbende Teilstuecke mit gemeinsamer splitGroupId, chronologi-
// schen Indizes und MINUTENGENAUER Summen-Invariante; die Loot-Mathe
// (splitRewardsFor) verteilt kumulativ abgerundet, sodass die Teil-Ertraege
// die Basis EXAKT treffen (kein Drift-Exploit). (4) Brett-Abholung —
// claimQuestFromBoard erzeugt aus einer Vorlage (eigene zuerst, Starter da-
// nach) eine konkrete Kalender-Instanz; der Vorlagen-Bestand bleibt unbe-
// ruehrt (Abholen veraendert die Vorlage nie). ALLE Parameter ausschlies-
// slich aus config/jamParameters.ts.
// // @req REQ-GJ-94, REQ-GJ-95, REQ-GJ-96, REQ-GJ-97, REQ-GJ-98, REQ-GJ-99

import { questBoard, timeblocks as tbParams } from '../../config/jamParameters.ts';
import type { QuestBoardTemplate, TaskItem, VentureState } from '../ventureTypes.ts';
import { hashString } from './hash.ts';

/**
 * Effektive Dauer-Schaetzung einer Aufgabe in Minuten: die gespeicherte
 * Schaetzung oder — fuer Alt-Aufgaben ganz ohne Dauer — der weiche Fallback
 * aus der Konfiguration (Angebot, kein Zwang, keine Strafe).
 * // @req REQ-GJ-94
 */
export function effectiveEstimateMin(task: Pick<TaskItem, 'estimatedMinutes'>): number {
  return task.estimatedMinutes ?? tbParams.estimateFallbackMin; // @req REQ-GJ-94
}

/**
 * Ordnungsfunktion des Brett-Rasters: Startwuensche runden ABRUNDEND aufs
 * Slot-Raster, landen mindestens am Tagesbeginn und hoechstens am spaetes-
 * ten raster-passenden Punkt, an dem die eigene Dauer noch VOR dem Tages-
 * ende abschliesst. Unaussprechliche Wuensche (vor 06:00, nach 22:00, Da-
 * uern breiter als der Tag) landen sanft am Rahmen bzw. am Morgen-Anker —
 * niemals bricht etwas raus, niemals kostet ein falscher Wunsch etwas.
 * // @req REQ-GJ-95
 */
function normalizeStartMinute(requestedMinute: number, durationMin: number): number {
  const gran = Math.max(1, Math.floor(tbParams.slotGranularityMin)); // @req REQ-GJ-95
  const earliest = Math.floor(tbParams.dayStartMinute); // @req REQ-GJ-95 (06:00)
  const latest = Math.floor(tbParams.dayEndMinute); // @req REQ-GJ-95 (22:00)
  const duration = Math.max(1, Math.ceil(Number.isFinite(durationMin) ? durationMin : 1)); // @req REQ-GJ-94
  const requested = Number.isFinite(requestedMinute) ? Math.floor(requestedMinute) : earliest; // @req REQ-GJ-95
  const snapped = Math.floor(requested / gran) * gran; // Abrunden aufs Raster // @req REQ-GJ-95
  const latestFit = Math.floor((latest - duration) / gran) * gran; // spaetester Start mit Ende <= 22:00 // @req REQ-GJ-95
  const upper = Math.max(earliest, latestFit); // Dauer-Overflow: sanfter Morgen-Anker // @req REQ-GJ-95
  return Math.min(Math.max(snapped, earliest), upper); // @req REQ-GJ-95
}

/**
 * Einplanen: setzt Kalendertag (ISO-dayKey) und Startminute einer Aufgabe
 * und ordnet die Startminute per Brett-Raster ein (Abrunden, 06:00-Unter-
 * grenze, Ende vor 22:00 bzgl. der EFFEKTIVEN Dauer samt Fallback). Alle
 * uebrigen Felder bleiben unangetastet; unbekannte Aufgaben geben den
 * Staat REFERENZIDENTISCH unveraendert zurueck (defensiv, kein Wurf).
 * // @req REQ-GJ-97
 */
export function scheduleQuestBlock(
  state: VentureState,
  taskId: string,
  dateKey: string,
  startMinute: number,
): VentureState {
  const task = state.tasks.find((candidate) => candidate.id === taskId); // @req REQ-GJ-97
  if (task === undefined) return state; // @req REQ-GJ-97 — unbekannt: null Diff
  const start = normalizeStartMinute(startMinute, effectiveEstimateMin(task)); // @req REQ-GJ-95, REQ-GJ-97
  const scheduled: TaskItem = { ...task, scheduledDate: dateKey, startMinute: start }; // @req REQ-GJ-97
  return { ...state, tasks: state.tasks.map((t) => (t.id === taskId ? scheduled : t)) }; // @req REQ-GJ-97
}

/**
 * Rest nachschieben: ALLE anderen Blocks desselben Tags mit Startminute
 * >= fromMinute wandern um deltaMinutes weich nach hinten; nach dem Schie-
 * ben klampft jeder Block erneut in seine persoenlichen Tagesgrenzen (ei-
 * gene Dauer, Ende vor 22:00) und behaelt sein Raster. Blocks ohne Star-
 * minut und fremde Tage bleiben unberuehrt; es gibt KEINE Markierung,
 * KEINE Strafe und KEINEN Verlust — verstrichene Fristen kosten hier nichts
 * (NREF-Fristenregel). Ohne betroffene Block kommt der Staat referenziden-
 * tisch zurueck.
 * // @req REQ-GJ-97
 */
export function cascadeShiftDayBlocks(
  state: VentureState,
  dateKey: string,
  fromMinute: number,
  deltaMinutes: number,
): VentureState {
  let touched = false; // @req REQ-GJ-97
  const tasks = state.tasks.map((task) => {
    if (task.scheduledDate !== dateKey) return task; // @req REQ-GJ-97 — fremde Tage ruhen
    const start = task.startMinute; // @req REQ-GJ-97
    if (start === null || start === undefined) return task; // @req REQ-GJ-97 — ohne Start kein Zug
    if (start < fromMinute) return task; // @req REQ-GJ-97 — nur GLEICHEN und spaetere
    const shifted = start + deltaMinutes; // @req REQ-GJ-97
    const settled = normalizeStartMinute(shifted, effectiveEstimateMin(task)); // @req REQ-GJ-95, REQ-GJ-97
    if (settled === start) return task; // @req REQ-GJ-97 — Clamp traf schon: null Diff
    touched = true; // @req REQ-GJ-97
    return { ...task, startMinute: settled }; // @req REQ-GJ-97 — sonstiges Feld intakt
  });
  if (!touched) return state; // @req REQ-GJ-97 — nichts bewegt: Referenz bleibt
  return { ...state, tasks }; // @req REQ-GJ-97
}

/**
 * Chronologische Ordnung von Brett-Blocks: Kalendertag aufsteigend (lexiko-
 * graphisch == chronologisch fuer ISO), innerhalb des Tags die Startminute,
 * Blocks ohne Datum wandern bewusst ans ENDE; deterministischer Feintrei-
 * ber ist die stabile Id.
 * // @req REQ-GJ-98
 */
function compareChronological(a: TaskItem, b: TaskItem): number {
  const dateA = a.scheduledDate ?? null; // @req REQ-GJ-98
  const dateB = b.scheduledDate ?? null; // @req REQ-GJ-98
  if (dateA === null && dateB !== null) return 1; // @req REQ-GJ-98 — null-Datum ans Ende
  if (dateB === null && dateA !== null) return -1; // @req REQ-GJ-98
  if (dateA !== null && dateB !== null && dateA !== dateB) {
    return dateA.localeCompare(dateB); // @req REQ-GJ-98
  }
  const startA = a.startMinute ?? Number.MAX_SAFE_INTEGER; // @req REQ-GJ-98
  const startB = b.startMinute ?? Number.MAX_SAFE_INTEGER; // @req REQ-GJ-98
  if (startA !== startB) return startA - startB; // @req REQ-GJ-98
  return a.id.localeCompare(b.id); // @req REQ-GJ-98 — deterministisch
}

/**
 * Teilen: ersetzt den Ziel-Task (Solo ODER Gruppen-Mitglied) durch zwei
 * Ersatz-Tasks, die die GRUPPEN-Lineage fortsetzen. Neue Gruppen treten
 * mit einer deterministisch geminteten Id an (hash-artige Kombination aus
 * taskId und den Split-Argumenten — reproduzierbar, testbar, kein Zufall);
 * bestehende Gruppen behalten ihre Id. Die Mitgliederliste wird (alte Kol-
 * legen minus Ziel) plus die zwei Teile, splitTotalParts zaehlt die Mitglie-
 * der NACH dem Split, splitIndex vergebt 1..N in chronologischer Reihen-
 * folge (Datum, dann Startminute; null-Datum ans Ende). JEDES Mitglied
 * haelt seinen Anteil als estimatedMinutes, splitTotalMinutes traegt die
 * SUMME aller Mitglieder-Minuten — identisch zur urspruenglichen Gesamt-
 * Schaetzung der Ursprungsgruppe (Anti-Drift-Invariante, REQ-GJ-99). Teil 1
 * erbt Datum/Startminute des Ziels, Teil 2 zieht auf secondDateKey/zweite
 * Startminute (selbes Raster wie beim Einplanen, Voreinstellung 09:00).
 * Titel: Teil 1 behaelt den Titel, Teil 2 heisst "<Titel> (Teil <Index>)".
 * Kategorie, Gewicht, Checkliste, Leitstern-Anker und Co. werden kopiert;
 * frische Ids sind "<parentId>-s<n>". Kleinteilige Splits (erstes Teil
 * oder Rest unter splitMinPartMin) sowie unbekannte Aufgaben lassen den
 * Staat unveraendert (referenzidentisch, kein Wurf).
 * // @req REQ-GJ-98, REQ-GJ-99
 */
export function splitQuestBlock(
  state: VentureState,
  taskId: string,
  firstPartMinutes: number,
  secondDateKey: string,
  secondStartMinute?: number,
): VentureState {
  const target = state.tasks.find((candidate) => candidate.id === taskId); // @req REQ-GJ-98
  if (target === undefined) return state; // @req REQ-GJ-98 — unbekannt: null Diff
  const selfTotal = effectiveEstimateMin(target); // @req REQ-GJ-94, REQ-GJ-98
  const first = Math.floor(Number.isFinite(firstPartMinutes) ? firstPartMinutes : -1); // @req REQ-GJ-98 — Ganzzahl-Disziplin
  const second = selfTotal - first; // @req REQ-GJ-98 — der Rest gehoert Teil 2
  const minPart = tbParams.splitMinPartMin; // @req REQ-GJ-98
  if (!(first >= minPart) || !(second >= minPart)) return state; // @req REQ-GJ-98 — zu kleinteilig: unveraendert
  const seed = `${taskId}|${first}|${second}|${secondDateKey}|${secondStartMinute ?? '-'}`; // @req REQ-GJ-98
  const groupId =
    typeof target.splitGroupId === 'string' && target.splitGroupId.length > 0
      ? target.splitGroupId // @req REQ-GJ-98 — bestehende Gruppe fuehrt weiter
      : `split-${hashString(seed).toString(36)}`; // @req REQ-GJ-98 — deterministisch gemintete Neu-Gruppe
  const peers = state.tasks.filter(
    (candidate) => candidate.id !== taskId && candidate.splitGroupId === groupId,
  ); // @req REQ-GJ-98 — alte Kollegen (ohne Ziel)
  const peerShare = (peer: TaskItem): number => peer.estimatedMinutes ?? effectiveEstimateMin(peer); // @req REQ-GJ-98
  const peerMinutes = peers.reduce((accumulator, peer) => accumulator + peerShare(peer), 0); // @req REQ-GJ-98
  const totalMinutes = first + second + peerMinutes; // @req REQ-GJ-99 — == Ursprungsgesamt (first+second == Ziel-Anteil)
  const secondRequested = secondStartMinute ?? tbParams.defaultStartMinute; // @req REQ-GJ-95, REQ-GJ-98
  const part1: TaskItem = {
    ...target, // erbt Datum/Startminute/Ebene/Checkliste/Leitstern-Anker/usw. // @req REQ-GJ-98
    id: `${taskId}-s1`, // @req REQ-GJ-98
    estimatedMinutes: first, // @req REQ-GJ-98
    splitGroupId: groupId, // @req REQ-GJ-98
    splitIndex: 0, // Platzhalter — chronologische Vergabe folgt unten // @req REQ-GJ-98
    splitTotalParts: peers.length + 2, // @req REQ-GJ-98
    splitTotalMinutes: totalMinutes, // @req REQ-GJ-99
  };
  const part2: TaskItem = {
    ...target, // @req REQ-GJ-98
    id: `${taskId}-s2`, // @req REQ-GJ-98
    estimatedMinutes: second, // @req REQ-GJ-98
    scheduledDate: secondDateKey, // @req REQ-GJ-98 — Teil 2 zieht auf den Folgetag (oder wohin gewuenscht)
    startMinute: normalizeStartMinute(secondRequested, second), // @req REQ-GJ-95, REQ-GJ-98
    splitGroupId: groupId, // @req REQ-GJ-98
    splitIndex: 0, // @req REQ-GJ-98
    splitTotalParts: peers.length + 2, // @req REQ-GJ-98
    splitTotalMinutes: totalMinutes, // @req REQ-GJ-99
  };
  const ordered = [...peers, part1, part2].sort(compareChronological); // @req REQ-GJ-98
  const indexById = new Map<string, number>(); // @req REQ-GJ-98
  ordered.forEach((member, position) => indexById.set(member.id, position + 1)); // @req REQ-GJ-98 — 1..N
  const finalPart1: TaskItem = {
    ...part1,
    splitIndex: indexById.get(part1.id) ?? 1, // @req REQ-GJ-98
  };
  const finalPart2: TaskItem = {
    ...part2,
    title: `${target.title} (Teil ${indexById.get(part2.id) ?? 2})`, // @req REQ-GJ-98
    splitIndex: indexById.get(part2.id) ?? 2, // @req REQ-GJ-98
  };
  const refreshedById = new Map<string, TaskItem>([
    [finalPart1.id, finalPart1], // @req REQ-GJ-98
    [finalPart2.id, finalPart2], // @req REQ-GJ-98
  ]); // @req REQ-GJ-98
  for (const peer of peers) {
    refreshedById.set(peer.id, {
      ...peer,
      estimatedMinutes: peerShare(peer), // Anteil bleibt unangetastet (explizit gesetzt) // @req REQ-GJ-98
      splitIndex: indexById.get(peer.id) ?? peer.splitIndex ?? null, // @req REQ-GJ-98 — neue Ordnung
      splitTotalParts: peers.length + 2, // @req REQ-GJ-98
      splitTotalMinutes: totalMinutes, // @req REQ-GJ-99 — Summen-Anker der ganzen Gruppe
    });
  }
  const tasks = state.tasks.flatMap((candidate) => {
    if (candidate.id === taskId) return [finalPart1, finalPart2]; // @req REQ-GJ-98 — Ziel tritt zurueck, Teile ruecken nach
    const refreshed = refreshedById.get(candidate.id); // @req REQ-GJ-98
    return [refreshed ?? candidate]; // @req REQ-GJ-98 — Fremde unberuehrt
  });
  return { ...state, tasks }; // @req REQ-GJ-98
}

/**
 * Brett-Abholung: sucht die Vorlage ZUERST unter den eigenen Brett-Zeilen
 * des Staats (fehlendes Feld = leeres eigenes Brett), DANACH unter den
 * Starter-Vorlagen der Konfiguration, und erzeugt daraus eine konkrete
 * Kalender-Instanz: Titel, Kategorie und DAUER (estimatedMinutes ist ge-
 * setzt, niemals null), Gewichts-Neutralitaet 'standard', Quell-Anker
 * sourceTemplateId und Einplanung per Brett-Raster. Der Vorlagen-Bestand
 * wird NUR LESEND beruehrt — Abholen veraendert die Vorlage nie (das Brett
 * bleibt idempotent bestehen). Unbekannte Vorlagen-Ids geben den Staat
 * unveraendert zurueck.
 * // @req REQ-GJ-96, REQ-GJ-94, REQ-GJ-95
 */
export function claimQuestFromBoard(
  state: VentureState,
  templateId: string,
  dateKey: string,
  startMinute: number,
): VentureState {
  const customs: readonly QuestBoardTemplate[] = Array.isArray(state.questBoardTemplates)
    ? state.questBoardTemplates // @req REQ-GJ-96
    : []; // @req REQ-GJ-96 — fehlendes Feld: leeres eigenes Brett
  const template =
    customs.find((candidate) => candidate.id === templateId) ?? // @req REQ-GJ-96 — eigene zuerst
    questBoard.starterTemplates.find((candidate) => candidate.id === templateId) ?? // @req REQ-GJ-96 — Starter darunter
    null; // @req REQ-GJ-96
  if (template === null) return state; // @req REQ-GJ-96 — unbekannt: null Diff
  const start = normalizeStartMinute(startMinute, template.durationMin); // @req REQ-GJ-95, REQ-GJ-96
  const occurrence = state.tasks.filter((task) => task.sourceTemplateId === templateId).length; // @req REQ-GJ-96
  const instance: TaskItem = {
    id: `brett-${templateId}-${dateKey}-${start}-${occurrence}`, // @req REQ-GJ-96 — deterministisch eindeutig (auch im Erledigt-Log)
    title: template.title, // @req REQ-GJ-96
    category: template.category, // @req REQ-GJ-96
    weight: 'standard', // Neutralitaet wie vorgefunden // @req REQ-GJ-96
    status: 'focus', // @req REQ-GJ-96
    checklist: [], // @req REQ-GJ-96
    routine: false, // @req REQ-GJ-96 — Abholen ist bewusst KEIN Serienzwang
    createdAtMs: state.lastSeenMs, // Persistenz-Stempel statt Wanduhr (Pure-Modul) // @req REQ-GJ-96
    doneAtMs: null, // @req REQ-GJ-96
    estimatedMinutes: template.durationMin, // GESETZT, niemals null // @req REQ-GJ-94, REQ-GJ-96
    scheduledDate: dateKey, // @req REQ-GJ-96
    startMinute: start, // @req REQ-GJ-95, REQ-GJ-96
    sourceTemplateId: templateId, // @req REQ-GJ-96
  };
  return { ...state, tasks: [...state.tasks, instance] }; // @req REQ-GJ-96 — Vorlagen unangetastet
}

/**
 * Split-Loot-Mathe: KUMULATIVE-FLOOR-Verteilung der Basisbelohnung propor-
 * tional zu den Teildauern. Laufend summierte Skalenprodukte (exakt ganzzah-
 * lig, weit unter 2^53) werden je Stufe gedowngraded; der Anteil ist die
 * Differenz der kumulierten Floors. Damit ergibt die Summe der Anteile IM-
 * MER exakt die Basis — kein Rundungsdrift, kein Exploit-Reservekonto.
 * Entartete Eingaben (leer, null Minuten, endlose/basis-negative Betraege)
 * verteilen friedlich null.
 * // @req REQ-GJ-99
 */
export function splitRewardsFor(partMinutes: number[], baseReward: number): number[] {
  const parts = partMinutes.map((value) =>
    Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0,
  ); // @req REQ-GJ-99
  const total = parts.reduce((accumulator, value) => accumulator + value, 0); // @req REQ-GJ-99
  if (parts.length === 0 || total <= 0 || !Number.isFinite(baseReward) || baseReward < 0) {
    return parts.map(() => 0); // @req REQ-GJ-99 — friedliche Nullverteilung
  }
  const rewards: number[] = []; // @req REQ-GJ-99
  let scaledRunning = 0; // @req REQ-GJ-99 — ganzzahlig exakt
  let previousCumulative = 0; // @req REQ-GJ-99
  for (const part of parts) {
    scaledRunning += part * baseReward; // @req REQ-GJ-99
    const cumulative = Math.floor(scaledRunning / total); // @req REQ-GJ-99 — kumulativer Floor
    rewards.push(cumulative - previousCumulative); // @req REQ-GJ-99 — Anteil = Floor-Differenz
    previousCumulative = cumulative; // @req REQ-GJ-99
  }
  return rewards; // @req REQ-GJ-99 — Summe == baseReward EXAKT
}
