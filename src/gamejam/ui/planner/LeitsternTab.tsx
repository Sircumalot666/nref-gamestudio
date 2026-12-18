// LeitsternTab — der Grossziel-Tab des Planers (Phase 4B, W1/W2-Darstellung):
// aktiver Leitstern mit Titelmkopf, optionalem rein informativen Zieldatum
// (ruhiges Violett, NIEMALS sanktionierend — NREF-Fristenregel), wachsendem
// Missions-Bauwerk (MissionSvg), Etappen-Leiste mit hervorgehobener aktueller
// Etappe, Aufgaben-Zuordnung zu OFFENEN Etappen, bewusstem 1-Klick-"Etappe
// abschliessen" (wirft die transparente Etappen-Kiste), straffreiem Pausieren
// in den Hangar (eingefrorener Fortschritt, Wiederaufnahme verlustfrei) und
// dem Archiv der verewigten Leitsterne. Anlegen laeuft ueber den gemeinsamen
// Overlay-Pfad des Planers (bewusster Hangar-Wechsel sichtbar, kein stiller
// Ruck). // @req REQ-GJ-87, REQ-GJ-88

import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Link2,
  Package,
  Pause,
  Play,
  Plus,
  Star,
  Unlink2,
} from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import { selectGoalCrateOnPad, selectGoalCrateQueueLength } from '../../state/useVentureSnapshot.ts';
import type { GrandGoal, GrandGoalStage, TaskItem, VentureState } from '../../engine/ventureTypes.ts';
import { grandGoal as ggParams } from '../../config/jamParameters.ts';
import { MissionSvg } from './MissionSvg.tsx';

const MATERIAL_LABELS: Record<string, string> = {
  kupferspule: 'Kupferspule',
  messingRitzel: 'Messingritzels',
  quarzKern: 'Quarzkern',
};

function fmtInt(n: number): string {
  return Math.trunc(n).toString(); // Engine liefert ganzzahlig — nur formatieren
}

function fmtDate(ms: number): string {
  return new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(ms);
}

const btnGhost =
  'flex items-center gap-1.5 rounded-md border border-[rgba(148,163,184,0.12)] px-2.5 py-1.5 text-xs text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]';
const btnAccent =
  'flex items-center gap-1.5 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] px-2.5 py-1.5 text-xs font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.2)]';

export interface LeitsternTabProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  /** Oeffnet den gemeinsamen Anlege-Overlay (optional mit vorbefuelltem Titel, z. B. aus einem Funken). */
  onCreateRequest: (presetTitle: string | null) => void;
  onCelebrate: (kind: 'sub' | 'complete') => void;
}

export function LeitsternTab({ state, actions, gate, onCreateRequest, onCelebrate }: LeitsternTabProps) {
  const instant = gate.transitionMs === 0;
  const warm = gate.floatStyle !== 'static';

  const active = state.grandGoals.find((g) => g.status === 'active') ?? null; // @req REQ-GJ-87
  const hangar = state.grandGoals.filter((g) => g.status === 'hangar'); // @req REQ-GJ-87
  const archive = state.grandGoals.filter((g) => g.status === 'completed'); // @req REQ-GJ-88
  const crateOnPad = selectGoalCrateOnPad(state); // @req REQ-GJ-88
  const crateQueue = selectGoalCrateQueueLength(state); // @req REQ-GJ-88

  const firstOpenIdx = active ? active.stages.findIndex((s) => !s.done) : -1;
  const [pickedIdx, setPickedIdx] = useState<number | null>(null);
  const currentIdx =
    pickedIdx !== null && active?.stages[pickedIdx] !== undefined && !active.stages[pickedIdx].done
      ? pickedIdx
      : firstOpenIdx;
  const [note, setNote] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const assignableCandidates = useMemo(() => {
    if (!active) return [] as TaskItem[];
    return state.tasks.filter(
      (t) => t.status !== 'done' && (t.grandGoalId == null || t.grandGoalId === '' || t.grandGoalId === active.id),
    ); // @req REQ-GJ-87
  }, [state.tasks, active]);

  if (!active) {
    return (
      <div className="flex flex-col gap-4" data-testid="leitstern-empty">
        <p className="pt-6 text-center text-sm text-[#94A3B8]">
          Kein aktiver Leitstern. Ein großes Ziel wartet darauf, in Etappen gegliedert zu werden.
        </p>
        <button type="button" data-testid="goal-create-open" onClick={() => onCreateRequest(null)} className={btnAccent}>
          <Plus size={14} aria-hidden="true" />
          Leitstern anlegen
        </button>
        {(hangar.length > 0 || archive.length > 0) && (
          <ListsBlock hangar={hangar} archive={archive} onResume={(id) => actions.resumeGrandGoal(id)} instant={instant} />
        )}
      </div>
    );
  }

  const doneCount = active.stages.filter((s) => s.done).length;
  const stage = currentIdx >= 0 ? active.stages[currentIdx] : null;
  const stagePos = currentIdx >= 0 ? currentIdx : 0;
  const assigned = stage
    ? state.tasks.filter((t) => t.grandGoalId === active.id && t.stageId === stage.id && t.status !== 'done')
    : [];

  const refuse = (text: string | null | undefined) => {
    if (text) setNote(text);
  };

  const handleCompleteStage = () => {
    if (!stage) return;
    const outcome = actions.completeStage(active.id, stage.id); // @req REQ-GJ-88
    if (outcome.refusal) {
      refuse(outcome.refusal.text);
      return;
    }
    setNote(null);
    onCelebrate('complete');
    if (outcome.finalized) {
      setNote(`${active.title}: vollständig durchgezogen.`);
    }
  };

  const handleAssign = (taskId: string) => {
    if (!stage) return;
    const outcome = actions.assignTaskStage(taskId, active.id, stage.id); // @req REQ-GJ-87
    if (outcome.refusal) refuse(outcome.refusal.text);
    else setNote(null);
  };

  const handleUnassign = (taskId: string) => {
    const outcome = actions.assignTaskStage(taskId, null, null); // @req REQ-GJ-87
    if (outcome.refusal) refuse(outcome.refusal.text);
  };

  return (
    <div className="flex flex-col gap-4 pb-2">
      {/* Kopf: Titel, Zieldatum, Missions-Bauwerk */}
      <section data-testid="goal-active-head" aria-label={`Aktiver Leitstern: ${active.title}`}>
        <div className="flex items-start gap-2">
          <Star size={16} className="mt-0.5 shrink-0 text-[#38BDF8]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-semibold text-[#F1F5F9]">{active.title}</h3>
            {active.targetDateMs !== null && (
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#A78BFA]">
                <Calendar size={11} aria-hidden="true" />
                Zieldatum {fmtDate(active.targetDateMs)} — rein informativ
              </p>
            )}
            <p className="mt-1 text-[11px] tabular-nums text-[#94A3B8]">
              {fmtInt(doneCount)}/{fmtInt(active.stages.length)} Etappen
            </p>
          </div>
          {/* @req REQ-GJ-87 — Missions-Bauwerk wächst je abgeschlossener Etappe */}
          <MissionSvg
            stagesTotal={active.stages.length}
            stagesDone={doneCount}
            gate={gate}
            className="h-24 w-40 shrink-0"
          />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="goal-pause"
            onClick={() => {
              const outcome = actions.pauseGrandGoal(active.id); // @req REQ-GJ-87
              if (outcome.refusal) refuse(outcome.refusal.text);
            }}
            className={btnGhost}
          >
            <Pause size={13} aria-hidden="true" />
            In den Hangar
          </button>
          <span className="text-[11px] text-[#94A3B8]">Pausieren friert den Fortschritt ein — nichts verfällt.</span>
        </div>
      </section>

      {/* Etappen-Leiste */}
      <section aria-label="Etappen">
        <div className="flex flex-wrap gap-1.5">
          {active.stages.map((s, idx) => {
            const isActive = idx === currentIdx;
            return (
              <button
                key={s.id}
                type="button"
                data-testid={`goal-stage-pill-${idx}`}
                onClick={() => setPickedIdx(idx)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px]',
                  instant ? 'transition-none' : 'transition-colors duration-200',
                  s.done
                    ? warm
                      ? 'border-[rgba(245,158,11,0.4)] bg-[rgba(245,158,11,0.1)] text-[#F59E0B]'
                      : 'border-[rgba(148,163,184,0.25)] bg-transparent text-[#CBD5E1]'
                    : isActive
                      ? 'border-[rgba(56,189,248,0.55)] bg-[rgba(56,189,248,0.14)] text-[#38BDF8]'
                      : 'border-[rgba(167,139,250,0.3)] text-[#A78BFA]',
                )}
              >
                {s.done ? <Check size={11} aria-hidden="true" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
                <span className="max-w-[110px] truncate">{s.title}</span>
              </button>
            );
          })}
        </div>

        {/* Detail der gewählten offenen Etappe */}
        {stage && (
          <div className="mt-3">
            <div className="flex items-baseline justify-between gap-2">
              <h4 className="min-w-0 truncate text-sm font-medium text-[#F1F5F9]">
                <span className="mr-1.5 tabular-nums text-[#94A3B8]">{fmtInt(stagePos + 1)}.</span>
                {stage.title}
              </h4>
              <button type="button" data-testid={`goal-stage-complete-${stagePos}`} onClick={handleCompleteStage} className={btnAccent}>
                <Package size={13} aria-hidden="true" />
                Etappe abschliessen
              </button>
            </div>
            {/* NREF-Transparenz: feste Kistenwerte + Klartext-Quote VOR dem Oeffnen */}
            <p className="mt-1 text-[11px] leading-snug text-[#94A3B8]">
              Etappen-Kiste: {fmtInt(ggParams.stageCrateParts)} Bauteile · {fmtInt(ggParams.stageCrateStardust)} Sternenstaub ·{' '}
              {fmtInt(ggParams.stageCrateMaterialCount)} Material (je 1/3:{' '}
              {ggParams.stageCrateMaterialPool.map((m) => MATERIAL_LABELS[m] ?? m).join(', ')})
            </p>

            {/* Zuordnung offener Aufgaben */}
            <div className="mt-2">
              {assigned.length > 0 && (
                <ul className="mb-1.5 flex flex-col gap-1">
                  {assigned.map((t) => (
                    <li key={t.id} className="flex items-center gap-1.5 text-xs text-[#F1F5F9]">
                      <Link2 size={11} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate">{t.title}</span>
                      <button
                        type="button"
                        data-testid={`goal-unassign-${t.id}`}
                        aria-label={`Zuordnung lösen: ${t.title}`}
                        onClick={() => handleUnassign(t.id)}
                        className={cn(btnGhost, '!px-1.5 !py-1')}
                      >
                        <Unlink2 size={12} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {pickerOpen ? (
                <div className="flex items-center gap-1.5">
                  <select
                    data-testid={`goal-assign-select-${stagePos}`}
                    defaultValue=""
                    onChange={(e) => {
                      const id = e.target.value;
                      setPickerOpen(false);
                      if (id !== '') handleAssign(id);
                    }}
                    className="min-w-0 flex-1 rounded-md border border-[rgba(148,163,184,0.18)] bg-[#0B0F17]/60 px-2 py-1.5 text-xs text-[#F1F5F9] outline-none focus:border-[#38BDF8]"
                  >
                    <option value="" disabled>
                      Aufgabe wählen...
                    </option>
                    {assignableCandidates
                      .filter((t) => !(t.grandGoalId === active.id && t.stageId === stage.id))
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                  </select>
                  <button type="button" onClick={() => setPickerOpen(false)} className={btnGhost}>
                    Abbrechen
                  </button>
                </div>
              ) : (
                <button type="button" data-testid={`goal-assign-add-${stagePos}`} onClick={() => setPickerOpen(true)} className={btnGhost}>
                  <Link2 size={12} aria-hidden="true" />
                  Aufgabe zuordnen
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Etappen-Kiste auf der Rampe / im Warteraum */}
      {(crateOnPad !== null || crateQueue > 0) && (
        <section aria-label="Etappen-Kisten" className="flex items-center gap-2 text-xs text-[#94A3B8]">
          <Package size={13} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
          {crateOnPad !== null ? (
            <>
              <span>Etappen-Kiste bereit auf der Rampe.</span>
              <button
                type="button"
                data-testid="goal-crate-open"
                onClick={() => {
                  const outcome = actions.openGoalCrate(); // @req REQ-GJ-88
                  if (outcome.booked !== null) onCelebrate('complete');
                }}
                className={btnAccent}
              >
                Öffnen
              </button>
            </>
          ) : (
            <span>{fmtInt(crateQueue)} Etappen-Kiste(n) warten ordentlich hinter der aktuellen.</span>
          )}
        </section>
      )}

      {note !== null && (
        <p role="status" className="text-xs leading-snug text-[#A78BFA]">
          {note}
        </p>
      )}

      <Divider />
      <ListsBlock hangar={hangar} archive={archive} onResume={(id) => actions.resumeGrandGoal(id)} instant={instant} />
    </div>
  );
}

function Divider() {
  return <hr className="border-0 border-t border-[rgba(148,163,184,0.12)]" />;
}

function ListsBlock(props: {
  hangar: GrandGoal[];
  archive: GrandGoal[];
  onResume: (goalId: string) => void;
  instant: boolean;
}) {
  const { hangar, archive, onResume, instant } = props;
  if (hangar.length === 0 && archive.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      {hangar.length > 0 && (
        <section aria-label="Hangar">
          <h4 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">Hangar</h4>
          <ul data-testid="goal-hangar-list" className="flex flex-col gap-1.5">
            {hangar.map((g) => {
              const done = g.stages.filter((s: GrandGoalStage) => s.done).length;
              return (
                <li key={g.id} className="flex items-center gap-2 text-xs">
                  <span className="min-w-0 flex-1 truncate text-[#F1F5F9]">{g.title}</span>
                  <span className="shrink-0 tabular-nums text-[#94A3B8]">
                    {fmtInt(done)}/{fmtInt(g.stages.length)}
                  </span>
                  <button
                    type="button"
                    data-testid={`goal-resume-${g.id}`}
                    onClick={() => onResume(g.id)}
                    className={cn(btnGhost, '!py-1', instant ? 'transition-none' : 'transition-colors duration-200')}
                  >
                    <Play size={12} aria-hidden="true" />
                    Fortsetzen
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {archive.length > 0 && (
        <section aria-label="Archiv">
          <h4 className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">Archiv</h4>
          <ul data-testid="goal-archive-list" className="flex flex-col gap-1.5">
            {archive.map((g) => (
              <li key={g.id} className="flex items-center gap-2 text-xs">
                <Star size={12} className="shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[#F1F5F9]">{g.title}</span>
                <span className="shrink-0 text-[#94A3B8]">{g.completedAtMs !== null ? fmtDate(g.completedAtMs) : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
