// BreakdownDialog — die Zerlege-Werkbank (Phase 4B, W5-Darstellung): drei
// Leitfragen (Fertig-Kriterium / kleinster 5-Minuten-Handgriff / nächste
// 2 Schritte) erzeugen eine verknüpfte Kleiner-Schritt-Kette; zusätzliche
// Schritte sind bis zur Kappe ergänzbar (freundlicher Hinweis, keine harte
// Fehlerprosa). Der permanente Hinweis erinnert daran, dass nur die ersten
// drei Schritte im Heute-Fokus erscheinen — der Rest ruht verdeckt und
// verliert niemals etwas. // @req REQ-GJ-91, REQ-GJ-92

import { useRef, useState, type ChangeEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Info, Plus, Scissors, X } from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { BreakdownAnswers } from '../../engine/venture/breakdown.ts';
import { breakdown as bdParams } from '../../config/jamParameters.ts';

export interface BreakdownSubmitPayload {
  answers: BreakdownAnswers;
  extraTitles: string[];
}

export interface BreakdownSubmitResult {
  accepted: boolean;
  refusalText: string | null;
}

export interface BreakdownDialogProps {
  /** Woher stammt die Zerlegung — für den Untertitel (Brocken oder Funke). */
  sourceKind: 'task' | 'spark';
  sourceTitle: string;
  gate: SenseGate;
  onSubmit: (payload: BreakdownSubmitPayload) => BreakdownSubmitResult;
  onClose: () => void;
}

const INPUT_CLASS =
  'w-full resize-none rounded-md border border-[rgba(148,163,184,0.18)] bg-[#0B0F17]/60 px-2.5 py-2 text-sm text-[#F1F5F9] outline-none placeholder:text-[#64748B] focus:border-[#38BDF8]';

export function BreakdownDialog({ sourceKind, sourceTitle, gate, onSubmit, onClose }: BreakdownDialogProps) {
  const instant = gate.transitionMs === 0;
  const [qDone, setQDone] = useState('');
  const [qFirst, setQFirst] = useState('');
  const [qNext, setQNext] = useState('');
  const [extras, setExtras] = useState<string[]>([]);
  const [extraDraft, setExtraDraft] = useState('');
  const [refusal, setRefusal] = useState<string | null>(null);
  const firstFieldRef = useRef<HTMLTextAreaElement | null>(null);

  const parsedNext = qNext
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .slice(0, 2);
  const baseSteps = 1 + parsedNext.length; // erster Handgriff + nächste Schritte
  const totalSteps = baseSteps + extras.length;
  const atCap = totalSteps >= bdParams.maxStepsPerChain; // @req REQ-GJ-91

  const addExtra = () => {
    const title = extraDraft.trim();
    if (title.length === 0 || atCap) return;
    setExtras((prev) => [...prev, title]);
    setExtraDraft('');
  };

  const confirm = () => {
    if (qDone.trim().length === 0 || qFirst.trim().length === 0) return;
    const result = onSubmit({
      answers: {
        doneCriterion: qDone.trim(),
        firstStepTitle: qFirst.trim(),
        nextStepTitles: parsedNext,
      },
      extraTitles: extras,
    });
    if (result.accepted) {
      onClose();
      return;
    }
    setRefusal(result.refusalText ?? 'Das wollte so nicht gelingen.');
  };

  const onAnyKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  };

  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <section
      data-testid="dialog-breakdown"
      aria-label="Zerlege-Werkbank"
      onKeyDown={onAnyKeyDown}
      className="flex flex-col gap-3"
    >
      <div className="flex items-center gap-2">
        <Scissors size={15} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[#F1F5F9]">Zerlege-Werkbank</h3>
          <p className="truncate text-[11px] text-[#94A3B8]">
            {sourceKind === 'task' ? 'Grösserer Brocken' : 'Geparkter Funke'}: {sourceTitle}
          </p>
        </div>
        <button
          type="button"
          data-testid="bd-cancel"
          aria-label="Werkbank verlassen"
          onClick={onClose}
          className={cn(
            'ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
            instant ? 'transition-none' : 'transition-colors duration-200',
          )}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <label className="block">
        <span className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Woran erkennst du, dass es fertig ist?</span>
        <textarea
          ref={firstFieldRef}
          data-testid="bd-q-done"
          rows={2}
          maxLength={160}
          value={qDone}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setQDone(e.target.value)}
          placeholder="Ein klares Finish-Zeichen, ein Satz ..."
          className={INPUT_CLASS}
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Was ist der kleinste erste 5-Minuten-Handgriff?</span>
        <input
          data-testid="bd-q-first"
          type="text"
          maxLength={120}
          value={qFirst}
          onChange={(e) => setQFirst(e.target.value)}
          placeholder="Winzig genug, um einfach anzufangen"
          className={INPUT_CLASS.replace('resize-none ', '')}
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-[11px] font-medium text-[#94A3B8]">Was sind die nächsten 2 Schritte danach?</span>
        <textarea
          data-testid="bd-q-next"
          rows={2}
          maxLength={240}
          value={qNext}
          onChange={(e) => setQNext(e.target.value)}
          placeholder={'Eine Zeile je Schritt (optional)'}
          className={INPUT_CLASS}
        />
      </label>

      {/* Optionale Ergänzung bis zur Kappengrenze — freundlich, ohne Drama */}
      {!atCap ? (
        <div className="flex items-center gap-1.5">
          <input
            data-testid="bd-extra-input"
            type="text"
            maxLength={120}
            value={extraDraft}
            onChange={(e) => setExtraDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addExtra();
              }
            }}
            placeholder="Weiteren Schritt ergänzen (optional)"
            className="min-w-0 flex-1 rounded-md border border-[rgba(148,163,184,0.18)] bg-[#0B0F17]/60 px-2.5 py-1.5 text-xs text-[#F1F5F9] outline-none placeholder:text-[#64748B] focus:border-[#38BDF8]"
          />
          <button
            type="button"
            data-testid="bd-extra-add"
            aria-label="Schritt ergänzen"
            onClick={addExtra}
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[rgba(148,163,184,0.12)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
              instant ? 'transition-none' : 'transition-colors duration-200',
            )}
          >
            <Plus size={14} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <p className="text-[11px] text-[#A78BFA]">
          Die Kette trägt nun {bdParams.maxStepsPerChain} Schritte — mehr braucht kein guter Anfang.
        </p>
      )}

      {extras.length > 0 && (
        <ul className="flex flex-col gap-1">
          {extras.map((title, idx) => (
            <li key={`${title}-${idx}`} className="flex items-center gap-1.5 text-xs text-[#F1F5F9]">
              <span className="tabular-nums text-[#94A3B8]">{baseSteps + idx + 1}.</span>
              <span className="min-w-0 flex-1 truncate">{title}</span>
              <button
                type="button"
                aria-label={`Schritt entfernen: ${title}`}
                onClick={() => setExtras((prev) => prev.filter((_, i) => i !== idx))}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#94A3B8] hover:text-[#F1F5F9]"
              >
                <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p
        data-testid="bd-hint-visible3"
        className="flex items-start gap-1.5 text-[11px] leading-snug text-[#94A3B8]"
      >
        <Info size={12} className="mt-0.5 shrink-0 text-[#A78BFA]" aria-hidden="true" />
        Nur die nächsten 3 Schritte erscheinen im Fokus — der Rest ruht geduldig und rückt nach jedem Häkchen nach.
      </p>

      {refusal !== null && (
        <p role="alert" className="text-xs leading-snug text-[#A78BFA]">
          {refusal}
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-md border border-[rgba(148,163,184,0.12)] px-3 py-1.5 text-xs text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]">
          Später
        </button>
        <button
          type="button"
          data-testid="bd-confirm"
          onClick={confirm}
          disabled={qDone.trim().length === 0 || qFirst.trim().length === 0}
          className={cn(
            'flex items-center gap-1.5 rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] px-3 py-1.5 text-xs font-medium text-[#38BDF8] hover:bg-[rgba(56,189,248,0.2)]',
            instant ? 'transition-none' : 'transition-colors duration-200',
            (qDone.trim().length === 0 || qFirst.trim().length === 0) && 'cursor-not-allowed opacity-40',
          )}
        >
          Kette anlegen
        </button>
      </div>
    </section>
  );
}
