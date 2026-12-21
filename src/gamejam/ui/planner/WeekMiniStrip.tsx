// WeekMiniStrip — kompaktes Zeitband im Kopfbereich jeder Woche-Tag-Zeile
// (Phase 5A, UI-5): eine 28 px hohe Bahn auf der 06:00-22:00-Achse (Bounds
// und Raster NUR aus config.jamParameters.timeblocks gelesen), auf der die
// zeitgeordneten Bloecke des Tages als kleine Segmente an RELATIVER Posi-
// tion sitzen — linker Rand anteilig zur Startminute, Breite anteilig zur
// effektiven Dauer (effectiveEstimateMin, REQ-GJ-94). Farbe einheitlich
// kuehlen Cyans (#38BDF8) mit Transparenz; einfacher Overlap-Umgang: spaetere
// Ueberlapper wandern simpel 1 px nach unten (Lane-Zaehler, kein Layout-
// Drama). Der ganze Streifen ist EIN Knopf, der den Tag fuer die darunter
// haengende geteilten TimelineRail auswaehlt (WeekGrid reicht onSelect);
// innere Segmente sind rein dekorativ (aria-hidden). Predicate deckungsgleich
// mit TimelineRail (offen, taggleich, Startminute gesetzt, nicht ruhend).
// Calm bleibt voellig statisch; balanced/vivid ruecken Position sanft nach
// (250 ms). Keine 5B-Elemente (kein Start-Knopf). // @req REQ-GJ-95

import type { CSSProperties } from 'react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { timeblocks } from '../../config/jamParameters.ts';
import { effectiveEstimateMin } from '../../engine/venture/schedule.ts';
import type { TaskItem } from '../../engine/ventureTypes.ts';

export interface WeekMiniStripProps {
  /** ISO-dayKey der Zeile (= scheduledDate). // @req REQ-GJ-95 */
  iso: string;
  /** Bereits taggefilterte Aufgaben; zeitgeordnete Bloecke werden hier rausgesiebt. */
  tasks: ReadonlyArray<TaskItem>;
  gate: SenseGate;
  /** Dieser Tag zeigt aktuell die geteilte Rail (Akzentrahmen). */
  selected: boolean;
  /** Klick waehlt den Tag fuer die Rail (bestehende Auswahllogik des Tabs). */
  onSelect: () => void;
}

/** HH:MM-Label einer Tagesminute (ganzzahlig, null-gepolstert). */
function hhmm(totalMinute: number): string {
  const safe = Math.max(0, Math.floor(totalMinute)); // ganzzahlig // @req REQ-GJ-95
  const hour = Math.floor(safe / 60);
  const minute = safe % 60;
  return `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
}

interface PositionedSegment {
  taskId: string;
  title: string;
  leftPct: number; // ganzzahlige Prozentposition // @req REQ-GJ-95
  widthPct: number; // ganzzahlige Prozentbreite // @req REQ-GJ-95
  laneOffsetPx: number; // simplen 1-px-Versatz je Ueberlapper // @req REQ-GJ-95
  startTime: number; // angezeigt HH:MM
  durationMin: number; // ganzzahlig // @req REQ-GJ-94
}

/**
 * Relative Lage eines Blocks auf der Tagesachse: Start geclampt in die
 * Bounds, Ende hart an 22:00 beschnitten, alles ganzzahlig in Prozent.
 * Rein praesentativ — die Engine kennt und klampt die wahre Lage ohnehin.
 * // @req REQ-GJ-95
 */
function layOutSegments(tasks: ReadonlyArray<TaskItem>): PositionedSegment[] {
  const dayStart = Math.floor(timeblocks.dayStartMinute); // 06:00 // @req REQ-GJ-95
  const dayEnd = Math.floor(timeblocks.dayEndMinute); // 22:00 // @req REQ-GJ-95
  const span = Math.max(1, dayEnd - dayStart); // ganzzahlige Spanne // @req REQ-GJ-95
  const timed = tasks
    .filter(
      (task) =>
        task.status !== 'done' && // @req REQ-GJ-95
        task.startMinute !== null &&
        task.startMinute !== undefined && // @req REQ-GJ-95
        !(task.chainLink !== null && task.chainLink !== undefined && task.chainLink.resting),
    )
    .slice()
    .sort((a, b) => {
      const startDiff = (a.startMinute ?? dayStart) - (b.startMinute ?? dayStart); // @req REQ-GJ-95
      if (startDiff !== 0) return startDiff;
      return a.id.localeCompare(b.id); // deterministische Feinordnung
    });

  const laneEnds: number[] = []; // Endminute je belegter Lane // @req REQ-GJ-95
  return timed.map((task) => {
    const duration = Math.max(1, Math.floor(effectiveEstimateMin(task))); // ganzzahlig // @req REQ-GJ-94
    const rawStart = Math.floor(task.startMinute ?? dayStart); // gefiltert: gesetzt // @req REQ-GJ-95
    const start = Math.min(Math.max(rawStart, dayStart), dayEnd);
    const end = Math.min(start + duration, dayEnd); // Achsen-Clip // @req REQ-GJ-95
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start); // niedrigste freie Lane
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else {
      laneEnds[lane] = end;
    }
    const leftPct = Math.round(((start - dayStart) / span) * 100); // ganzzahlig // @req REQ-GJ-95
    const rawWidthPct = Math.round(((end - start) / span) * 100); // ganzzahlig // @req REQ-GJ-95
    const widthPct = Math.max(2, Math.min(rawWidthPct, 100 - leftPct)); // sichtbares Minimum, kein Rundungs-Ueberlauf
    return {
      taskId: task.id,
      title: task.title,
      leftPct,
      widthPct,
      laneOffsetPx: lane, // 1 px je Tiefe // @req REQ-GJ-95
      startTime: start,
      durationMin: duration,
    };
  });
}

export function WeekMiniStrip({ iso, tasks, gate, selected, onSelect }: WeekMiniStripProps) {
  const instant = gate.transitionMs === 0; // calm: alles statisch // @req REQ-GJ-95
  const segments = layOutSegments(tasks);

  return (
    <button
      type="button"
      data-testid={`wk-strip-${iso}`}
      aria-label={
        segments.length === 0
          ? `Zeitstrahl dieses Tags zeigen`
          : `Zeitstrahl dieses Tags zeigen — ${segments.length} geplante Bloecke`
      }
      title="Diesen Tag im Zeitstrahl unten zeigen"
      onClick={onSelect}
      className={cn(
        'relative block h-7 w-full overflow-hidden rounded-md border',
        selected
          ? 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.04)]'
          : 'border-[rgba(148,163,184,0.12)] bg-[#0B0F17]/40 hover:border-[rgba(148,163,184,0.28)]',
        instant ? 'transition-none' : 'transition-colors duration-[250ms]',
      )}
    >
      {/* Dekorative Innenwelt: Track + Segmente, zugänglich nur ueber den Knopf. */}
      <span aria-hidden="true" className="absolute inset-0">
        {segments.map((seg) => {
          const style: CSSProperties = {
            left: `${seg.leftPct}%`,
            width: `${seg.widthPct}%`,
            top: 8 + seg.laneOffsetPx, // Grundlinie + 1 px je Ueberlapper // @req REQ-GJ-95
            height: 12,
            backgroundColor: 'rgba(56,189,248,0.35)', // #38BDF8 mit Transparenz // @req REQ-GJ-95
          };
          return (
            <span
              key={seg.taskId}
              data-testid={`wk-seg-${seg.taskId}`}
              title={`${hhmm(seg.startTime)} · ${seg.title} · ${seg.durationMin} Min`}
              className={cn(
                'absolute rounded-sm border border-[rgba(56,189,248,0.4)]',
                instant ? 'transition-none' : 'transition-[left,width,top] duration-[250ms]',
              )}
              style={style}
            />
          );
        })}
      </span>
    </button>
  );
}
