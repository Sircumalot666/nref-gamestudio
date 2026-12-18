// GoalCreatePane — Anlege-Formular des Leitsterns (Phase 4B, W1-Darstellung):
// Titel, 4-6 frei benennbare Etappenfelder (gegen stagesMin/stagesMax
// validiert, freundliche Ablehnung ausserhalb), optionales ZILDATUM rein
// informativ (ruhiges Violett, nie sanktionierend — NREF-Fristenregel).
// Bei bereits aktivem Leitstern wird der BEWUSSTE Wechsel angezeigt
// („Aktiven Leitstern in den Hangar legen und diesen starten") — kein
// stiller Ruck, keine Strafe. Vorbefuellung aus einem Funken moeglich
// (sparkToGoal-Pfad). // @req REQ-GJ-87, REQ-GJ-89

import { useState } from 'react';
import { Calendar, Minus, Plus, Star } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { grandGoal as ggParams } from '../../config/jamParameters.ts';

export interface GoalCreateSubmitPayload {
  title: string;
  stageTitles: string[];
  targetDateMs: number | null;
}

export interface GoalCreateSubmitResult {
  accepted: boolean;
  refusalText: string | null;
}

export interface GoalCreatePaneProps {
  gate: SenseGate;
  /** Vorbefuellter Titel (z. B. aus einem geparkten Funken). */
  presetTitle: string | null;
  /** Existiert bereits ein aktiver Leitstern? Dann zeigen wir den bewussten Wechsel. */
  hasActiveGoal: boolean;
  activeGoalTitle: string | null;
  onSubmit: (payload: GoalCreateSubmitPayload) => GoalCreateSubmitResult;
  onClose: () => void;
}

const INPUT_CLASS =
  'w-full rounded-md border border-[rgba(148,163,184,0.18)] bg-[#0B0F17]/60 px-2.5 py-1.5 text-sm text-[#F1F5F9] outline-none placeholder:text-[#64748B] focus:border-[#38BDF8]';

export function GoalCreatePane({
  gate,
  presetTitle,
  hasActiveGoal,
  activeGoalTitle,
  onSubmit,
  onClose,
}: GoalCreatePaneProps) {
  const instant = gate.transitionMs === 0;
  const [title, setTitle] = useState(presetTitle ?? '');
  const [stages, setStages] = useState<string[]>(() =>
    Array.from({ length: ggParams.stagesMin }, () => ''), // @req REQ-GJ-87 — Start mit 4 Etappenfeldern
  );
  const [dateRaw, setDateRaw] = useState('');
  const [refusal, setRefusal] = useState<string | null>(null);

  const min = ggParams.stagesMin; // @req REQ-GJ-87
  const max = ggParams.stagesMax; // @req REQ-GJ-87

  const addStage = () => {
    if (stages.length >= max) return;
    setStages((prev) => [...prev, '']);
  };
  const removeStage = () => {
    if (stages.length <= min) return;
    setStages((prev) => prev.slice(0, -1));
  };

  const filledTitles = stages.map((s) => s.trim()).filter((s) => s.length > 0);

  const submit = () => {
    if (title.trim().length === 0) return;
    if (filledTitles.length < min || filledTitles.length > max) {
      setRefusal(`Etappen brauchen ${min} bis ${max} Namen — gerne füllen wir gemeinsam auf.`);
      return;
    }
    let targetDateMs: number | null = null;
    if (dateRaw !== '') {
      const [yyyy, mm, dd] = dateRaw.split('-').map((part) => Number.parseInt(part, 10));
      if (Number.isFinite(yyyy) && Number.isFinite(mm) && Number.isFinite(dd)) {
        targetDateMs = new Date(yyyy, (mm ?? 1) - 1, dd ?? 1).getTime();
      }
    }
    const result = onSubmit({ title: title.trim(), stageTitles: filledTitles, targetDateMs });
    if (result.accepted) {
      onClose();
      return;
    }
    setRefusal(result.refusalText ?? 'Da wollte etwas nicht passen.');
  };

  return (
    <section data-testid="dialog-goal-create" aria-label="Leitstern anlegen" className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Star size={15} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
        <h3 className="text-sm font-semibold text-[#F1F5F9]">Leitstern anlegen</h3>
        <button
          type="button"
          data-testid="goal-create-cancel"
          aria-label="Abbrechen"
          onClick={onClose}
          className={cn(
            'ml-auto rounded-md border border-[rgba(148,163,184,0.12)] px-2.5 py-1 text-xs text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          Abbrechen
        </button>
      </div>

      {hasActiveGoal && (
        <p className="rounded-md border border-[rgba(167,139,250,0.3)] bg-[rgba(167,139,250,0.08)] px-2.5 py-2 text-[11px] leading-snug text-[#A78BFA]">
          Aktiven Leitstern{activeGoalTitle !== null ? ` (${activeGoalTitle})` : ''} in den Hangar legen und diesen starten —
          der Fortschritt bleibt eingefroren und unangetastet.
        </p>
      )}

      <label className="block">
        <span className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Titel</span>
        <input
          data-testid="goal-create-title"
          type="text"
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Worauf richtet sich dein Blick?"
          className={INPUT_CLASS}
        />
      </label>

      <fieldset className="border-0 p-0">
        <legend className="mb-1 flex w-full items-center justify-between text-[11px] font-medium text-[#94A3B8]">
          <span>
            Etappen ({stages.length} von {min}–{max})
          </span>
          <span className="flex items-center gap-1">
            <button
              type="button"
              data-testid="goal-stage-remove"
              aria-label="Etappe entfernen"
              disabled={stages.length <= min}
              onClick={removeStage}
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                stages.length <= min && 'cursor-not-allowed opacity-40',
                instant ? 'transition-none' : 'transition-colors duration-200',
              )}
            >
              <Minus size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="goal-stage-add"
              aria-label="Etappe ergänzen"
              disabled={stages.length >= max}
              onClick={addStage}
              className={cn(
                'flex h-6 w-6 items-center justify-center rounded border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                stages.length >= max && 'cursor-not-allowed opacity-40',
                instant ? 'transition-none' : 'transition-colors duration-200',
              )}
            >
              <Plus size={12} aria-hidden="true" />
            </button>
          </span>
        </legend>
        <div className="flex flex-col gap-1.5">
          {stages.map((value, idx) => (
            <input
              key={idx}
              data-testid={`goal-stage-input-${idx}`}
              type="text"
              maxLength={60}
              value={value}
              onChange={(e) =>
                setStages((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
              }
              placeholder={`Etappe ${idx + 1}`}
              className={INPUT_CLASS}
            />
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="mb-1 flex items-center gap-1 text-[11px] font-medium text-[#A78BFA]">
          <Calendar size={11} aria-hidden="true" />
          Zieldatum (optional, rein informativ)
        </span>
        <input
          data-testid="goal-create-date"
          type="date"
          value={dateRaw}
          onChange={(e) => setDateRaw(e.target.value)}
          className={cn(INPUT_CLASS, '[color-scheme:dark]')}
        />
      </label>

      {refusal !== null && (
        <p role="alert" className="text-xs leading-snug text-[#A78BFA]">
          {refusal}
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          data-testid="goal-create-submit"
          onClick={submit}
          disabled={title.trim().length === 0}
          className={cn(
            'flex items-center gap-1.5 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] px-3 py-1.5 text-xs font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.2)]',
            instant ? 'transition-none' : 'transition-colors duration-200',
            title.trim().length === 0 && 'cursor-not-allowed opacity-40',
          )}
        >
          <Star size={13} aria-hidden="true" />
          Leitstern starten
        </button>
      </div>
    </section>
  );
}
