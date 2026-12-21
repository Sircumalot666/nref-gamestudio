// QuestBoard — das Quest-Brett des Heute-Tabs (Phase 5A, W5 / REQ-GJ-96):
// kompakte Seitenleiste mit ALLER Vorlagen — den drei Starter-Angeboten
// (Konfiguration, unverletzlich) plus den eigenen Routinen (State, optional,
// dezentviolett markiert). Je Karte: Titel, Kategorie-Tag, ganzzahliger
// Dauer-Chip, stiller Wiederhol-Hinweis und ZWEI gleichberechtigte Wege:
// 1-Klick `Einplanen` (landet sanft auf timeblocks.defaultStartMinute) oder
// die Karte selbst als DRAG-QUELLE fuer den Zeitstrahl — Kennzeichen-Format
// application/x-ventureroutine (Payload: templateId); TimelineRail erkennt
// dieses Payload und loest dieselbe Engine-Abholung aus (Vorlage bleibt
// stets bestehen). Eigene Zeilen tragen zudem einen kleinen Entfernen-Knopf;
// Starter-Ids laufen dort ins friedliche Leere. Unten `+ Routine` oeffnet
// den RoutineDialog. Mobil (< md) ist das Brett eine einklappbare Leiste
// UEBER dem Zeitstrahl (Standard zugeklappt, aria-expanded korrekt gefuehrt);
// ab md bleibt es offen, im lg-Row rechts neben dem Rail. Anti-Dashboard:
// ruhige Karte, keine Box-in-Box-Verschachtelung, keine Emojis. Sensory-
// Matrix: calm voellig statisch, balanced/vivid sanfte 250-ms-Farbueber-
// gaenge. // @req REQ-GJ-96

import { useEffect, useState, type DragEvent as ReactDragEvent } from 'react';
import { ChevronDown, ClipboardList, GripVertical, Plus, Trash2 } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import { questBoard, timeblocks } from '../../config/jamParameters.ts';
import type { QuestBoardTemplate, TaskCategory, VentureState } from '../../engine/ventureTypes.ts';
import { RoutineDialog } from './RoutineDialog.tsx';

/**
 * Kennzeichen-Format des Brett-Dragovers (Payload = templateId). Bewusst
 * EIGENE Mime-Familie statt text/plain: der Rail-Textkanal bleibt fuer
 * Task-Ids reserviert, Routinen-Drops koennen nie verwechselt werden.
 * // @req REQ-GJ-96
 */
export const QUEST_ROUTINE_DRAG_TYPE = 'application/x-ventureroutine'; // @req REQ-GJ-96

/** Bruchstelle der Mobilitaet: unterhalb ist das Brett eingeklappt. */
const EXPAND_MEDIA_QUERY = '(min-width: 768px)'; // @req REQ-GJ-96 — mobile < md

/** Kategorie-Nuancen: dieselbe kühle Familie wie der Zeitstrahl. */
const CATEGORY_HEX: Record<TaskCategory, string> = {
  Arbeit: '#38BDF8', // kühles Cyan // @req REQ-GJ-96
  Studium: '#A78BFA', // ruhiges Violett
  Alltag: '#94A3B8', // Slate
  Projekt: '#7DD3FC', // helles Himmels-Cyan
};

export interface QuestBoardProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  /** Gewaehlter Kalendertag (ISO-dayKey) fuer die 1-Klick-Abholung. // @req REQ-GJ-96 */
  dayKey: string;
}

export function QuestBoard({ state, actions, gate, dayKey }: QuestBoardProps) {
  const instant = gate.transitionMs === 0; // calm: alles statisch // @req REQ-GJ-96

  // Einklapp-Zustand: mobil (< md) STANDARD zugeklappt, ab md dauerhaft
  // offen; Medienbruch wird live nachgefuehrt (Hin- und Ruebertritt bleibt
  // korrekt gefuehrt, aria-expanded stimmt immer). // @req REQ-GJ-96
  const [expanded, setExpanded] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia(EXPAND_MEDIA_QUERY).matches; // @req REQ-GJ-96
  });
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const query = window.matchMedia(EXPAND_MEDIA_QUERY);
    const handleChange = (event: MediaQueryListEvent): void => {
      setExpanded(event.matches); // @req REQ-GJ-96 — Bruchtritt synchron
    };
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  const [dialogOpen, setDialogOpen] = useState(false);

  // Vollständiges Angebot: Starter ZUERST (festes Config-Angebot), eigene
  // Zeilen darunter (Anlage-Reihenfolge). Fehlende/altere Staende lesen als
  // leeres eigenes Brett. // @req REQ-GJ-96
  const customs: readonly QuestBoardTemplate[] = Array.isArray(state.questBoardTemplates)
    ? state.questBoardTemplates // @req REQ-GJ-96
    : []; // @req REQ-GJ-96
  const templates: readonly QuestBoardTemplate[] = [...questBoard.starterTemplates, ...customs]; // @req REQ-GJ-96

  const planDirect = (templateId: string): void => {
    actions.claimQuestFromBoard(templateId, dayKey, timeblocks.defaultStartMinute); // @req REQ-GJ-96 — sanfter 09:00-Anker
  };

  const startTemplateDrag = (event: ReactDragEvent<HTMLElement>, templateId: string): void => {
    event.dataTransfer.setData(QUEST_ROUTINE_DRAG_TYPE, templateId); // @req REQ-GJ-96 — Kennzeichen-Payload
    // Fallback-Kanal (Phase 5A-Naht): derselbe Payload mit Praefix in
    // text/plain — Empfaenger disambiguieren ueber das Praefix, der reine
    // Task-Id-Kanal bleibt unberuehrt. // @req REQ-GJ-96
    event.dataTransfer.setData('text/plain', `quest-template:${templateId}`); // @req REQ-GJ-96
    event.dataTransfer.effectAllowed = 'copyMove'; // Rail zwingt 'move' — kompatible Schnittmenge
  };

  const handleRoutineSubmit = (input: { title: string; category: TaskCategory; durationMin: number; repeatHint: string }): void => {
    actions.addQuestBoardTemplate(input); // @req REQ-GJ-96 — Motorschicht normiert defensiv
    setDialogOpen(false);
  };

  return (
    <section
      data-testid="quest-board"
      aria-label="Quest-Brett"
      className="min-w-0 rounded-md border border-[rgba(148,163,184,0.12)] bg-[#121826] lg:w-[252px] lg:shrink-0"
    >
      {/* Kopf: stummer Titel + Zaehler; mobil zugleich der Einklapp-Knopf. */}
      <div className="flex items-center gap-1.5 px-2.5 pb-1 pt-2.5">
        <ClipboardList size={13} aria-hidden="true" className="shrink-0 text-[#94A3B8]" />
        <span className="text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">Quest-Brett</span>
        <span
          title="Vorlagen auf dem Brett"
          className="rounded border border-[rgba(148,163,184,0.12)] px-1 text-[10px] tabular-nums text-[#94A3B8]"
        >
          {templates.length} {/* ganzzahlig // @req REQ-GJ-96 */}
        </span>
        <button
          type="button"
          data-testid="qb-toggle"
          aria-expanded={expanded} // @req REQ-GJ-96 — wahrheitsgemäß gefuehrt
          aria-controls="quest-board-body"
          onClick={() => setExpanded((value) => !value)}
          className={cn(
            'ml-auto flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9] md:hidden',
            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
            instant ? 'transition-none' : 'transition-colors duration-[250ms]',
          )}
        >
          <ChevronDown
            size={13}
            aria-hidden="true"
            className={cn(instant ? '' : 'transition-transform duration-[250ms]', expanded && 'rotate-180')}
          />
        </button>
      </div>

      {/* Korpus: mobil nur bei expanded, ab md dauerhaft sichtbar. */}
      <div id="quest-board-body" className={cn(expanded ? 'block' : 'hidden', 'md:block')}>
        <ul className="flex flex-col gap-1.5 px-2.5 pb-1">
          {templates.map((template) => {
            const isCustom = !(questBoard.starterTemplates as ReadonlyArray<QuestBoardTemplate>).some(
              (starter) => starter.id === template.id,
            ); // @req REQ-GJ-96 — Starter-Angebot kennt seine eigenen Ids
            const tint = CATEGORY_HEX[template.category]; // kühle Nuance // @req REQ-GJ-96
            return (
              <li key={template.id}>
                <div
                  data-testid={`qb-card-${template.id}`}
                  draggable
                  onDragStart={(event) => startTemplateDrag(event, template.id)} // @req REQ-GJ-96 — Zugquelle
                  title="Ins Zeitstrahl-Feld ziehen oder Einplanen klicken"
                  className={cn(
                    'cursor-grab rounded-md border px-2 py-1.5',
                    isCustom
                      ? 'border-dashed border-[rgba(167,139,250,0.35)] bg-[#121826]' // dezente Eigen-Marke // @req REQ-GJ-96
                      : 'border-[rgba(148,163,184,0.12)] bg-[#121826]',
                    instant ? 'transition-none' : 'transition-colors duration-[250ms]',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-1">
                    <GripVertical size={11} aria-hidden="true" className="shrink-0 text-[rgba(148,163,184,0.55)]" />
                    <span className="min-w-0 truncate text-[11px] text-[#F1F5F9]" title={template.title}>
                      {template.title}
                    </span>
                    {isCustom && (
                      <span className="shrink-0 rounded border border-[rgba(167,139,250,0.35)] px-1 text-[9px] uppercase tracking-wide text-[#A78BFA]">
                        Eigen
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex min-w-0 items-center gap-1 pl-[17px]">
                    <span
                      className="shrink-0 rounded border px-1 text-[9px]"
                      style={{ borderColor: `${tint}55`, color: tint, backgroundColor: `${tint}14` }} // @req REQ-GJ-96
                    >
                      {template.category}
                    </span>
                    <span
                      title="Geschätzte Dauer"
                      className="shrink-0 rounded border border-[rgba(148,163,184,0.12)] px-1 text-[10px] tabular-nums text-[#94A3B8]"
                    >
                      {Math.floor(template.durationMin)} Min. {/* ganzzahlig // @req REQ-GJ-96 */}
                    </span>
                    <div className="ml-auto flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        data-testid={`qb-plan-${template.id}`}
                        aria-label={`${template.title} einplanen`}
                        title="Um 09:00 in den Zeitstrahl einplanen"
                        onClick={() => planDirect(template.id)} // @req REQ-GJ-96 — 1-Klick-Abholung
                        className={cn(
                          'flex h-5 items-center rounded border border-[rgba(56,189,248,0.35)] px-1.5 text-[10px] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.12)]',
                          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                          instant ? 'transition-none' : 'transition-colors duration-[250ms]',
                        )}
                      >
                        Einplanen
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          data-testid={`qb-remove-${template.id}`}
                          aria-label="Routine entfernen" // @req REQ-GJ-96 — vorgeschriebenes Label
                          title="Routine vom Brett nehmen (Starter bleiben)"
                          onClick={() => actions.removeQuestBoardTemplate(template.id)} // @req REQ-GJ-96
                          className={cn(
                            'flex h-5 w-5 items-center justify-center rounded text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
                            instant ? 'transition-none' : 'transition-colors duration-[250ms]',
                          )}
                        >
                          <Trash2 size={11} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-0.5 pl-[17px] text-[10px] leading-snug text-[rgba(148,163,184,0.7)]">
                    {template.repeatHint} {/* stiller Nebentext // @req REQ-GJ-96 */}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Fuß: der eine Anlage-Knopf — ruhiger Ghost, kein Alarmton. */}
        <div className="px-2.5 pb-2.5">
          <button
            type="button"
            data-testid="qb-add"
            onClick={() => setDialogOpen(true)} // @req REQ-GJ-96
            className={cn(
              'flex h-7 w-full items-center justify-center gap-1 rounded-md border border-dashed border-[rgba(148,163,184,0.25)] text-[11px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
              instant ? 'transition-none' : 'transition-colors duration-[250ms]',
            )}
          >
            <Plus size={12} aria-hidden="true" />
            Routine
          </button>
        </div>
      </div>

      <RoutineDialog
        open={dialogOpen}
        gate={gate}
        onSubmit={handleRoutineSubmit}
        onClose={() => setDialogOpen(false)}
      />
    </section>
  );
}
