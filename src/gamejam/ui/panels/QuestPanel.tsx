// C2 · Hauptziel-Panel: EIN selbst gewaehltes Ziel, Schritte selbst benannt,
// Fortschritt als gesetzte Bausteine, Umplanen bewahrt Eingebautes.
// // @req REQ-GJ-22

import { useEffect, useState } from 'react';
import { Check, Landmark, Pencil, Trash2 } from 'lucide-react';
import type { QuestStep } from '../../engine/simTypes.ts';
import type { ActionReceipt } from '../../engine/JamEngine.ts';
import { Btn, FIELD_INPUT, HeadRow, PanelCard } from './shell.tsx';
import { cn } from '../cn.ts';

interface QuestSlice {
  goalTitle: string | null;
  totalParts: number;
  contributedTotal: number;
  completedAtMs: number | null;
  steps: QuestStep[];
}

const SIZE_CHOICES = [12, 24, 48];

function Brickyard({ filled, total, cap = 30 }: { filled: number; total: number; cap?: number }) {
  const shown = Math.min(cap, Math.max(total, filled));
  const cells = Array.from({ length: shown }, (_, i) => i < filled);
  return (
    <div className="flex flex-wrap items-center gap-1" aria-label={`${filled} von ${total} Bausteinen gesetzt`}>
      {cells.map((on, i) => (
        <span
          key={i}
          className={cn(
            'h-2.5 w-2.5 rounded-[3px] border gw-ease',
            on ? 'border-[#38BDF8] bg-[#38BDF8]/80' : 'border-[rgba(148,163,184,0.25)] bg-transparent',
          )}
        />
      ))}
      {shown < filled && <span className="text-[10px] text-[#94A3B8]">+{filled - shown}</span>}
    </div>
  );
}

export function QuestPanel({
  quest,
  onDefine,
  onNameStep,
  onRemap,
  onDrop,
  onContribute,
  className,
}: {
  quest: QuestSlice;
  onDefine: (title: string, totalParts: number) => boolean;
  onNameStep: (title: string, targetParts: number) => boolean;
  onRemap: (stepId: string, title: string, targetParts: number) => boolean;
  onDrop: (stepId: string) => boolean;
  onContribute: (stepId: string, amount: number) => ActionReceipt;
  className?: string;
}) {
  const [goalDraft, setGoalDraft] = useState('');
  const [goalSize, setGoalSize] = useState(24);
  const [draft, setDraft] = useState('');
  const [draftSize, setDraftSize] = useState(4);
  const [editing, setEditing] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSize, setEditSize] = useState(4);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (note === null) return undefined;
    const t = window.setTimeout(() => setNote(null), 2200);
    return () => window.clearTimeout(t);
  }, [note]);

  const slotsFree = quest.steps.filter((s) => !s.done).length < 5;
  const current = quest.steps.find((s) => !s.done) ?? null;
  const finished = quest.completedAtMs !== null;

  const submitGoal = () => {
    const t = goalDraft.trim();
    if (!t) return;
    if (onDefine(t, goalSize)) {
      setGoalDraft('');
      setNote('Baustelle steht.');
    }
  };

  const submitStep = () => {
    const t = draft.trim();
    if (!t) return;
    if (onNameStep(t, Math.max(1, draftSize))) {
      setDraft('');
      setNote('Schritt benannt.');
    }
  };

  const saveEdit = (step: QuestStep) => {
    const t = editTitle.trim();
    if (!t) return;
    if (onRemap(step.id, t, Math.max(step.investedParts + 1, editSize))) {
      setEditing(null);
      setNote('Umgeplant — Eingebautes blieb.');
    }
  };

  return (
    <PanelCard label="Hauptziel" className={className}>
      <HeadRow
        title="Hauptziel"
        right={<Landmark size={14} aria-hidden className="text-[#38BDF8]" />}
      />

      {!quest.goalTitle && !finished && (
        <div className="space-y-2">
          <input
            className={FIELD_INPUT}
            value={goalDraft}
            maxLength={60}
            placeholder="Wie heißt dein großes Ziel?"
            aria-label="Hauptziel benennen"
            onChange={(e) => setGoalDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submitGoal()}
          />
          <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Groesse der Baustelle">
            {SIZE_CHOICES.map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={goalSize === n}
                onClick={() => setGoalSize(n)}
                className={cn(
                  'min-h-[44px] flex-1 rounded-xl border px-2 text-xs font-medium gw-ease focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]',
                  goalSize === n
                    ? 'border-[#38BDF8]/60 bg-[#122032]/90 text-[#F1F5F9]'
                    : 'border-[rgba(148,163,184,0.12)] bg-white/5 text-[#94A3B8] hover:bg-white/10',
                )}
              >
                {n} Bauteile
              </button>
            ))}
          </div>
          <Btn variant="primary" className="w-full" onClick={submitGoal} disabled={goalDraft.trim().length === 0}>
            Baustelle errichten
          </Btn>
        </div>
      )}

      {quest.goalTitle && (
        <>
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-semibold text-[#F1F5F9]" title={quest.goalTitle}>
              {quest.goalTitle}
            </span>
            <span className="shrink-0 text-xs tabular-nums text-[#94A3B8]">
              {quest.contributedTotal}/{quest.totalParts}
            </span>
          </div>
          <div className="mt-2">
            <Brickyard filled={quest.contributedTotal} total={quest.totalParts} />
          </div>

          {finished ? (
            <p className="mt-3 flex items-center gap-1.5 text-sm text-[#F59E0B]">
              <Check size={15} aria-hidden /> Angedockt — Gutschein liegt in der Tasche.
            </p>
          ) : (
            <>
              <ul className="mt-3 space-y-1.5">
                {[...quest.steps].reverse().map((s) => {
                  const isCurrent = current?.id === s.id;
                  const remain = Math.max(0, s.targetParts - s.investedParts);
                  if (editing === s.id) {
                    return (
                      <li key={s.id} className="rounded-xl bg-white/5 px-2 py-2">
                        <input
                          className={FIELD_INPUT}
                          value={editTitle}
                          maxLength={60}
                          aria-label="Schritt umformulieren"
                          onChange={(e) => setEditTitle(e.target.value)}
                        />
                        <div className="mt-1.5 flex items-center gap-2">
                          <input
                            className={cn(FIELD_INPUT, 'w-20')}
                            value={editSize}
                            inputMode="numeric"
                            aria-label="Umfang in Bausteinen"
                            onChange={(e) => setEditSize(Number(e.target.value.replace(/[^0-9]/g, '')) || 0)}
                          />
                          <Btn size="sm" variant="primary" onClick={() => saveEdit(s)}>
                            Übernehmen
                          </Btn>
                          <Btn size="sm" variant="ghost" onClick={() => setEditing(null)}>
                            Behalten
                          </Btn>
                        </div>
                        <p className="mt-1.5 text-[11px] text-[#94A3B8]">
                          Eingebaute {s.investedParts} Teile bleiben erhalten.
                        </p>
                      </li>
                    );
                  }
                  return (
                    <li
                      key={s.id}
                      className={cn(
                        'flex items-center gap-2 rounded-xl px-2 py-1.5 gw-ease',
                        isCurrent ? 'bg-[#122032]/70' : 'opacity-70',
                      )}
                    >
                      <span
                        className={cn(
                          'grid h-6 w-6 shrink-0 place-items-center rounded-full border',
                          s.done ? 'border-[#38BDF8] bg-[#38BDF8]/20 text-[#38BDF8]' : 'border-[rgba(148,163,184,0.3)] text-transparent',
                        )}
                      >
                        <Check size={13} aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className={cn('truncate text-xs', isCurrent ? 'font-semibold text-[#F1F5F9]' : 'text-[#CBD5E1]')}>
                          {s.title}
                        </div>
                        {!s.done && (
                          <div className="text-[10px] tabular-nums text-[#94A3B8]">
                            {s.investedParts}/{s.targetParts} Bauteile
                          </div>
                        )}
                      </div>
                      {!s.done && (
                        <>
                          <Btn
                            size="sm"
                            variant="ghost"
                            aria-label={`Ein Baustein fuer "${s.title}" einsetzen`}
                            onClick={() => {
                              const r = onContribute(s.id, 1);
                              setNote(r.ok ? 'Teil eingesetzt.' : (r.reason ?? 'Nicht möglich'));
                            }}
                          >
                            +1
                          </Btn>
                          <Btn
                            size="sm"
                            variant="ghost"
                            aria-label={`Rest fuer "${s.title}" einsetzen`}
                            onClick={() => {
                              const r = onContribute(s.id, remain);
                              setNote(r.ok ? 'Teile eingesetzt.' : (r.reason ?? 'Nicht möglich'));
                            }}
                          >
                            Rest
                          </Btn>
                          <button
                            type="button"
                            aria-label={`Schritt "${s.title}" umplanen`}
                            onClick={() => {
                              setEditing(s.id);
                              setEditTitle(s.title);
                              setEditSize(s.targetParts);
                            }}
                            className="grid h-[44px] w-[44px] place-items-center rounded-xl text-[#94A3B8] gw-ease hover:bg-white/10 hover:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
                          >
                            <Pencil size={14} aria-hidden />
                          </button>
                          <button
                            type="button"
                            aria-label={`Schritt "${s.title}" verwerfen`}
                            onClick={() => onDrop(s.id)}
                            className="grid h-[44px] w-[44px] place-items-center rounded-xl text-[#94A3B8] gw-ease hover:bg-white/10 hover:text-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8]"
                          >
                            <Trash2 size={14} aria-hidden />
                          </button>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>

              {slotsFree ? (
                <div className="mt-3 space-y-2 border-t border-[rgba(148,163,184,0.12)] pt-2.5">
                  <input
                    className={FIELD_INPUT}
                    value={draft}
                    maxLength={60}
                    placeholder="Nächsten Schritt benennen"
                    aria-label="Nächsten Schritt benennen"
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && submitStep()}
                  />
                  <div className="flex items-center gap-2">
                    <input
                      className={cn(FIELD_INPUT, 'w-24')}
                      value={draftSize}
                      inputMode="numeric"
                      aria-label="Umfang des Schritts in Bausteinen"
                      onChange={(e) => setDraftSize(Number(e.target.value.replace(/[^0-9]/g, '')) || 0)}
                    />
                    <Btn size="sm" variant="primary" onClick={submitStep} disabled={draft.trim().length === 0}>
                      Benennen
                    </Btn>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-[11px] text-[#94A3B8]">Fünf Schritte laufen — einer wird fertig, dann passt der nächste.</p>
              )}
            </>
          )}
        </>
      )}

      {note && (
        <p className="mt-2 text-[11px] text-[#94A3B8]" role="status">
          {note}
        </p>
      )}
    </PanelCard>
  );
}
