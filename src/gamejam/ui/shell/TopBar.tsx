// TopBar — einzeilige Status-Leiste des Shells (max. 52 px Hoehe):
// Bauteile mit ehrlicher +X/min-Rate, Energiezellen, Sternenstaub, Rang mit
// duennem XP-Balken, aktuelles Kapitel, Leichter-Tag-Schalter, Reiz-Modus-
// Segmente und der EINE zentrale Audio-Mute-Button. Ruhige Glas-Optik ohne
// Eigen-Animation; Uebergangszeiten folgen dem Reiz-Modus (calm = sofort).
// // @req REQ-GJ-59

import { Award, Cog, Coins, Compass, Flag, Gem, Layers, Library, Sparkles, Star, Sun, Volume2, VolumeX, Zap } from 'lucide-react';
import { cn } from '../cn.ts';
import type { ChapterProgressData } from '../../engine/venture/chapters.ts';
import type { Sense } from '../../engine/ventureTypes.ts';
import type { CockpitViewName } from '../cockpit/CockpitView.tsx';

const SENSE_SEGMENTS: ReadonlyArray<{ value: Sense; label: string }> = [
  { value: 'calm', label: 'Ruhig' },
  { value: 'balanced', label: 'Normal' },
  { value: 'vivid', label: 'Lebhaft' },
];

/** Ganzzahl-Anzeige: Selektoren liefern Integer, defensiv nochmal floor. */
function fmt(value: number): string {
  return Math.floor(value).toLocaleString('de-DE');
}

/**
 * Kapitel-Fortschritt als EINE Klartext-Zeile (W7, reine Funktion):
 * ch1/ch2 als „X von N Schritte" (Sing/Plural bewusst), ch3-5 ehrlich als
 * „Phase 3" markiert — kein Fake-Fortschritt, keine Attrappe.
 * // @req REQ-GJ-69
 */
export function chapterProgressText(data: ChapterProgressData): string {
  if (data.phase3) return 'Phase 3'; // @req REQ-GJ-69
  const stepWord = (data.totalSteps ?? 1) === 1 ? 'Schritt' : 'Schritte'; // @req REQ-GJ-69
  return `${Math.floor(data.steps ?? 0)} von ${Math.floor(data.totalSteps ?? 0)} ${stepWord}`; // @req REQ-GJ-69
}

export interface TopBarProps {
  parts: number;
  ratePerMin: number;
  cells: number;
  stardust: number;
  rank: number;
  xp: number;
  xpForNext: number;
  /** Live-Kapitel-Fortschritt (W7): null = alle Kapitel erreicht. // @req REQ-GJ-69 */
  chapterProgress: ChapterProgressData | null;
  /** Dezenter Leitstern-Fortschritts-Chip („2/5“), null ohne aktiven Leitstern. // @req REQ-GJ-87 */
  goalChip: { done: number; total: number; title: string } | null;
  lighterDay: boolean;
  onToggleLighterDay: () => void;
  sense: Sense;
  onSenseChange: (sense: Sense) => void;
  muted: boolean;
  onToggleMute: () => void;
  /** calm: keine CSS-Uebergangszeiten am Chrom (Sensory-Disziplin). */
  instant: boolean;
  /** Aktive Hauptansicht (Phase 6 UI-1): Cockpit, Werkstatt oder Spiel. // @req REQ-GJ-108, REQ-TCG-06 */
  activeView: CockpitViewName;
  onViewChange: (view: CockpitViewName) => void;
  /** Aether-Chronik-Chrome (Stufe 1). // @req REQ-TCG-06 */
  marks: number;
  dust: number;
  sealRing: { intoCycle: number; everyNPacks: number };
  collection: { unique: number; total: number };
  /** Werkstatt-Oekonomie-Chips sichtbar (Cockpit/Werkstatt) oder ausgeblendet (Spiel). // @req REQ-TCG-06 */
  economyVisible: boolean;
}

export function TopBar(props: TopBarProps) {
  const hover = props.instant ? 'transition-none' : 'transition-colors duration-200';
  const xpRatio =
    props.xpForNext > 0 ? Math.min(1, Math.max(0, props.xp / props.xpForNext)) : 0;
  const progress = props.chapterProgress;
  const chapterLabel =
    progress === null
      ? 'Alle Kapitel erreicht'
      : `Kapitel ${fmt(progress.active)} · ${progress.title} · ${chapterProgressText(progress)}`;

  return (
    <header
      data-testid="venture-topbar"
      className="relative z-20 flex h-[52px] shrink-0 items-center gap-2 overflow-hidden border-b border-[rgba(148,163,184,0.12)] bg-[#121826]/80 px-3 backdrop-blur-md sm:gap-3 sm:px-4"
    >
      {/* Aether-Chronik-Chrome (IMMER sichtbar, 52-px-Budget): Marken, Staub,
          Siegelring, Sammlung. // @req REQ-TCG-06 */}
      <span
        data-testid="venture-tcg-marks"
        title="Marken — verdient durch echte Quest-Zeit im Cockpit"
        aria-label="Marken — verdient durch echte Quest-Zeit im Cockpit"
        className="flex items-center gap-1.5 whitespace-nowrap text-[#F1F5F9]"
      >
        <Coins size={14} className="shrink-0 text-[#F59E0B]" aria-hidden="true" />
        <span className="text-xs font-medium tabular-nums">{fmt(props.marks)}</span>
      </span>
      <span
        data-testid="venture-tcg-dust"
        title="Staub — Schmelze von Ueberkopien, Crafting im Haendler"
        aria-label="Staub — Schmelze von Ueberkopien, Crafting im Haendler"
        className="flex items-center gap-1.5 whitespace-nowrap text-[#F1F5F9]"
      >
        <Gem size={14} className="shrink-0 text-[#A78BFA]" aria-hidden="true" />
        <span className="text-xs font-medium tabular-nums">{fmt(props.dust)}</span>
      </span>
      <span
        data-testid="venture-tcg-sealring"
        title={`Siegelring — ${fmt(props.sealRing.intoCycle)} von ${fmt(props.sealRing.everyNPacks)} Packs bis zur Wildcard`}
        aria-label={`Siegelring — ${fmt(props.sealRing.intoCycle)} von ${fmt(props.sealRing.everyNPacks)} Packs bis zur Wildcard`}
        className="flex items-center gap-1 whitespace-nowrap text-[#94A3B8]"
      >
        <span className="text-[11px] tabular-nums">{fmt(props.sealRing.intoCycle)}/{fmt(props.sealRing.everyNPacks)}</span>
      </span>
      <span
        data-testid="venture-tcg-collection"
        title={`Sammlung — ${fmt(props.collection.unique)} von ${fmt(props.collection.total)} Karten`}
        aria-label={`Sammlung — ${fmt(props.collection.unique)} von ${fmt(props.collection.total)} Karten`}
        className="flex items-center gap-1 whitespace-nowrap text-[#94A3B8]"
      >
        <Library size={13} className="shrink-0" aria-hidden="true" />
        <span className="text-[11px] tabular-nums">{fmt(props.collection.unique)}/{fmt(props.collection.total)}</span>
      </span>

      <span className="hidden h-5 w-px shrink-0 bg-[rgba(148,163,184,0.12)] sm:block" aria-hidden="true" />

      {/* Werkstatt-Oekonomie (Cockpit/Werkstatt sichtbar, Spiel ausgeblendet). // @req REQ-TCG-06 */}
      {props.economyVisible && (
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <span
            data-testid="venture-parts"
            title="Bauteile — Hauptwaehrung fuer Ausbau und Schmiede"
            aria-label="Bauteile — Hauptwaehrung fuer Ausbau und Schmiede"
            className="flex items-center gap-1.5 whitespace-nowrap text-[#F1F5F9]"
          >
            <Cog size={14} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
            <span className="text-xs font-medium tabular-nums">{fmt(props.parts)}</span>
            <span data-testid="venture-rate" className="text-[11px] tabular-nums text-[#94A3B8]">
              +{fmt(props.ratePerMin)}/min
            </span>
          </span>
          <span
            data-testid="venture-cells"
            title="Energiezellen — Treibstoff fuer Drohnen-Expeditionen und Schmiede"
            aria-label="Energiezellen — Treibstoff fuer Drohnen-Expeditionen und Schmiede"
            className="flex items-center gap-1.5 whitespace-nowrap text-[#F1F5F9]"
          >
            <Zap size={14} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
            <span className="text-xs font-medium tabular-nums">{fmt(props.cells)}</span>
          </span>
          <span
            data-testid="venture-stardust"
            title="Sternenstaub — Forschungswaehrung aus Expeditionen, Kisten und Signalen"
            aria-label="Sternenstaub — Forschungswaehrung aus Expeditionen, Kisten und Signalen"
            className="flex items-center gap-1.5 whitespace-nowrap text-[#F1F5F9]"
          >
            <Sparkles size={14} className="shrink-0 text-[#A78BFA]" aria-hidden="true" />
            <span className="text-xs font-medium tabular-nums">{fmt(props.stardust)}</span>
          </span>
          {/* Leitstern-Chip: dezenter Fortschritt, ganzzahlig, ohne Hoehenbruch. // @req REQ-GJ-87 */}
          {props.goalChip !== null && (
            <span
              data-testid="topbar-goal-chip"
              title={`Leitstern: ${props.goalChip.title}`}
              className="flex shrink-0 items-center gap-1 rounded-full border border-[rgba(56,189,248,0.35)] bg-[rgba(56,189,248,0.08)] px-1.5 py-0.5"
            >
              <Star size={11} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
              <span className="whitespace-nowrap text-[10px] font-medium tabular-nums text-[#94A3B8]">
                {Math.floor(props.goalChip.done)}/{Math.floor(props.goalChip.total)}
              </span>
            </span>
          )}
        </div>
      )}

      {props.economyVisible && (
        <div className="hidden min-w-0 items-center gap-2 sm:flex">
          <span
            data-testid="venture-rank"
            title="Werkstatt-Rang — +5% Bauteil-Ertrag pro Rang"
            aria-label="Werkstatt-Rang — +5% Bauteil-Ertrag pro Rang"
            className="flex items-center gap-1.5 whitespace-nowrap text-[#F1F5F9]"
          >
            <Award size={14} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
            <span className="text-xs font-medium tabular-nums">{fmt(props.rank)}</span>
          </span>
          <span
            data-testid="venture-xp-bar"
            role="progressbar"
            aria-label="XP bis zum naechsten Rang"
            aria-valuemin={0}
            aria-valuenow={Math.floor(props.xp)}
            aria-valuemax={Math.floor(props.xpForNext)}
            className="block h-1 w-16 shrink-0 overflow-hidden rounded-full bg-[rgba(148,163,184,0.15)]"
          >
            <span
              className="block h-full rounded-full bg-[#38BDF8]"
              style={{ width: `${Math.round(xpRatio * 100)}%` }}
            />
          </span>
          <span
            data-testid="venture-xp"
            title="XP — zaehlt zum naechsten Werkstatt-Rang (+5% Bauteil-Ertrag je Rang)"
            aria-label="XP — zaehlt zum naechsten Werkstatt-Rang (+5% Bauteil-Ertrag je Rang)"
            className="whitespace-nowrap text-[10px] tabular-nums text-[#94A3B8]"
          >
            {fmt(props.xp)} / {fmt(props.xpForNext)} XP
          </span>
        </div>
      )}

      <span className="hidden h-5 w-px shrink-0 bg-[rgba(148,163,184,0.12)] lg:block" aria-hidden="true" />

      {/* P3: Genau EIN sichtbarer Kapitel-Anker je Viewport — kompakte Mini-
          Pill (Punkt+Nummer) unterhalb lg, Klartext-Zeile ab lg. // @req REQ-GJ-69 */}
      {props.economyVisible && (
        <>
          <span
            data-testid="venture-chapter-mini"
            title={chapterLabel}
            className="flex shrink-0 items-center gap-1 rounded-full border border-[rgba(148,163,184,0.12)] bg-[#121826]/60 px-1.5 py-0.5 lg:hidden"
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#38BDF8]" aria-hidden="true" />
            <span className="whitespace-nowrap text-[10px] font-medium tabular-nums text-[#94A3B8]">
              {progress === null ? 'Alle' : `K${fmt(progress.active)}`}
            </span>
          </span>

          <div
            data-testid="venture-chapter"
            className="hidden min-w-0 items-center gap-1.5 lg:flex"
          >
            <Flag size={14} className="shrink-0 text-[#94A3B8]" aria-hidden="true" />
            <span className="truncate whitespace-nowrap text-xs text-[#94A3B8]">{chapterLabel}</span>
          </div>
        </>
      )}

      <div className="min-w-0 flex-1" />

      {/* Ansichts-Umschalter (Phase 6 UI-1): ruhiges Zwei-Segment-Chrom,
          ohne Animation, aktiver Zustand nur farblich. // @req REQ-GJ-108 */}
      <div
        role="group"
        aria-label="Ansicht"
        className="flex shrink-0 items-center rounded-md border border-[rgba(148,163,184,0.12)] p-0.5"
      >
        <button
          type="button"
          data-testid="view-switch-cockpit"
          aria-pressed={props.activeView === 'cockpit'}
          title="Cockpit"
          onClick={() => props.onViewChange('cockpit')}
          className={cn(
            'whitespace-nowrap rounded px-2 py-1 text-[11px]',
            hover,
            props.activeView === 'cockpit'
              ? 'bg-[rgba(56,189,248,0.15)] text-[#38BDF8]'
              : 'text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
          )}
        >
          <Compass size={12} className="mr-1 inline align-[-2px]" aria-hidden="true" />
          <span className="hidden sm:inline">Cockpit</span>
        </button>
        <button
          type="button"
          data-testid="view-switch-workshop"
          aria-pressed={props.activeView === 'game'}
          title="Spiel — Aether-Chronik"
          onClick={() => props.onViewChange('game')}
          className={cn(
            'whitespace-nowrap rounded px-2 py-1 text-[11px]',
            hover,
            props.activeView === 'workshop'
              ? 'bg-[rgba(56,189,248,0.15)] text-[#38BDF8]'
              : 'text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
          )}
        >
          <Layers size={12} className="mr-1 inline align-[-2px]" aria-hidden="true" />
          <span className="hidden sm:inline">Spiel</span>
        </button>
      </div>

      <button
        type="button"
        data-testid="venture-toggle-lighterday"
        aria-pressed={props.lighterDay}
        aria-label={
          props.lighterDay
            ? 'Leichter Tag aktiv — halbiert heutige Spielkosten, Ertraege voll. Zum Ausschalten tippen'
            : 'Leichter Tag — halbiert heutige Spielkosten, Ertraege voll. Zum Einschalten tippen'
        }
        title={
          props.lighterDay
            ? 'Leichter Tag aktiv — halbiert heutige Spielkosten, Ertraege voll'
            : 'Leichter Tag — halbiert heutige Spielkosten, Ertraege voll'
        }
        onClick={props.onToggleLighterDay}
        className={cn(
          'flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-2',
          hover,
          props.lighterDay
            ? 'border-[rgba(245,158,11,0.45)] bg-[rgba(245,158,11,0.12)] text-[#F59E0B]'
            : 'border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
        )}
      >
        <Sun size={14} aria-hidden="true" />
        <span className="hidden text-[11px] xl:inline">Leichter Tag</span>
      </button>

      <div
        role="group"
        aria-label="Reiz-Modus — calm/balanced/vivid steuert Animationen &amp; Sounds"
        title="Reiz-Modus — calm/balanced/vivid steuert Animationen &amp; Sounds"
        className="flex shrink-0 items-center rounded-md border border-[rgba(148,163,184,0.12)] p-0.5"
      >
        {SENSE_SEGMENTS.map((segment) => {
          const active = props.sense === segment.value;
          return (
            <button
              key={segment.value}
              type="button"
              data-testid={`venture-sense-${segment.value}`}
              aria-pressed={active}
              title={`${segment.label} (${segment.value})`}
              aria-label={`Reiz-Modus ${segment.value} — ${segment.label}`}
              onClick={() => props.onSenseChange(segment.value)}
              className={cn(
                'whitespace-nowrap rounded px-2 py-1 text-[11px]',
                hover,
                active
                  ? 'bg-[rgba(56,189,248,0.15)] text-[#38BDF8]'
                  : 'text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              )}
            >
              {segment.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        data-testid="venture-audio-mute"
        aria-pressed={props.muted}
        aria-label={props.muted ? 'Ton einschalten' : 'Ton ausschalten'}
        title={props.muted ? 'Ton einschalten' : 'Ton ausschalten'}
        onClick={props.onToggleMute}
        className={cn(
          'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
          hover,
        )}
      >
        {props.muted ? (
          <VolumeX size={14} aria-hidden="true" />
        ) : (
          <Volume2 size={14} aria-hidden="true" />
        )}
      </button>
    </header>
  );
}

