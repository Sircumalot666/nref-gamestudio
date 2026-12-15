// @req REQ-ERF-03
import { useState } from 'react';
import { PenLine, HardDriveDownload, Check } from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';

// game=true (full-Modus): knappe Spiel-Sprache ohne Erlaeuterungs-Prosa.
// game=false (thesis): exakt die bisherige Formulierung (v1.0 unveraendert).
export function EvidenceField({ game = false }: { game?: boolean }) {
  const { visibleStep, recordEvidence } = useSensory();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');

  const hasProof = !!visibleStep?.evidenceNote;

  if (!visibleStep) return null;

  return (
    <div className="mt-4" data-testid="evidence-field">
      {!open && (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setDraft(visibleStep.evidenceNote ?? '');
          }}
          className="inline-flex items-center gap-1.5 text-[11px] tracking-wide text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
        >
          <PenLine className="h-3 w-3" strokeWidth={2} />
          {hasProof ? 'Beleg bearbeiten' : game ? 'Beleg notieren' : 'Beleg notieren (freiwillig)'}
        </button>
      )}

      {open && (
        <div className="rounded-xl border border-[rgba(148,163,184,0.16)] bg-[#1A2234]/60 p-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            maxLength={280}
            data-testid="evidence-input"
            placeholder="Worann erkennst du spaeter, dass das erledigt ist?"
            className="w-full resize-none bg-transparent text-[13px] leading-relaxed text-[#F1F5F9] placeholder:text-[#94A3B8] focus:outline-none"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1 text-[10px] text-[#94A3B8]">
              <HardDriveDownload className="h-3 w-3" strokeWidth={2} />
              {game
                ? 'Missions-Log · rein lokal'
                : 'Persönliches Missions-Log · Lokal gespeichert, freiwillig (ohne Punkteeinfluss).'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full px-2.5 py-1 text-[11px] text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
              >
                Später
              </button>
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={() => {
                  recordEvidence(draft);
                  setOpen(false);
                }}
                data-testid="evidence-save"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8] px-3 py-1.5 text-[11px] font-semibold text-[#0B0F17] transition-transform active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Check className="h-3 w-3" strokeWidth={2.5} />
                Speichern
              </button>
            </div>
          </div>
        </div>
      )}

      {!open && hasProof && (
        <p className="mt-1 text-[11px] text-[#7DD3FC]" data-testid="evidence-status">
          Im Missions-Log vermerkt — rein lokal.
        </p>
      )}
    </div>
  );
}
