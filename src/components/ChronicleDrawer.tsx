// @req REQ-ERF-03
import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ScrollText, X, Download, Upload, CircleCheck, Layers, Orbit, Zap, FileJson,
} from 'lucide-react';
import { useSensory } from '../context/SensoryContext.tsx';
import type { ChronicleEntry } from '../core/taskEngine.ts';

const KIND_ICON = {
  step_completed: CircleCheck,
  module_upgraded: Layers,
  sector_discovered: Orbit,
  expedition_deposited: Zap,
} as const;

const KIND_COLOR = {
  step_completed: 'text-[#7DD3FC]',
  module_upgraded: 'text-[#FCD34D]',
  sector_discovered: 'text-[#C4B5FD]',
  expedition_deposited: 'text-[#FBBF24]',
} as const;

const IMPORT_ERRORS: Record<string, string> = {
  corrupt_json: 'Datei konnte nicht gelesen werden (beschädigtes JSON).',
  wrong_schema: 'Schema unverträglich — kein gültiger NREF-Spielstand.',
  missing_state: 'Spielstand unvollständig (Zustandszweig fehlt).',
  invalid_shape: 'Felder haben unerwartete Typen — Import abgewiesen.',
};

export function ChronicleDrawer() {
  const {
    buildMode, chronicleOpen, closeChronicle, chronicleEntries,
    exportSaveAction, importSaveAction, profile,
  } = useSensory();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  if (buildMode !== 'full') return null;

  const handleExport = () => {
    const blob = new Blob([exportSaveAction()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nref-spielstand.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatus({ ok: true, text: 'Spielstand exportiert (nref-spielstand.json).' });
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importSaveAction(String(reader.result ?? ''));
      setStatus(
        result.ok
          ? { ok: true, text: 'Spielstand übernommen — alles wieder da.' }
          : { ok: false, text: IMPORT_ERRORS[result.message] ?? 'Import abgewiesen.' },
      );
    };
    reader.onerror = () => setStatus({ ok: false, text: 'Lesefehler — bitte erneut versuchen.' });
    reader.readAsText(file);
  };

  return (
    <AnimatePresence>
      {chronicleOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: profile.transitionDuration || 0.25 }}
          className="fixed inset-0 z-50 bg-[#0B0F17]/70 backdrop-blur-sm"
          onClick={closeChronicle}
          data-testid="chronicle-backdrop"
        >
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: profile.transitionDuration || 0.25, ease: 'easeOut' }}
            className="absolute right-0 top-0 h-full w-full max-w-md overflow-y-auto border-l border-[rgba(148,163,184,0.14)] bg-[#121826] p-6"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            data-testid="chronicle-drawer"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
                  <ScrollText className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
                  Positive-Only
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#F1F5F9]">
                  Observatoriums-Chronik
                </h2>
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Zeitlose Sammlung deiner Meilensteine — ohne Kalender, ohne Streaks.
                </p>
              </div>
              <button
                type="button"
                onClick={closeChronicle}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[rgba(148,163,184,0.2)] text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
                aria-label="Schliessen"
                data-testid="chronicle-close"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            <ul className="space-y-2" data-testid="chronicle-list">
              {chronicleEntries.length === 0 && (
                <li className="rounded-xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/50 p-4 text-[12px] text-[#94A3B8]">
                  Noch still hier — dein erster Meilenstein schreibt sich selbst herein.
                </li>
              )}
              {chronicleEntries.map((entry: ChronicleEntry) => {
                const Icon = KIND_ICON[entry.kind];
                return (
                  <li
                    key={entry.id}
                    className="flex items-center gap-3 rounded-xl border border-[rgba(148,163,184,0.10)] bg-[#1A2234]/50 px-3 py-2.5"
                    data-testid="chronicle-entry"
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${KIND_COLOR[entry.kind]}`} strokeWidth={2} />
                    <span className="truncate text-[13px] text-[#E2E8F0]">{entry.label}</span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-6 rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/60 p-4">
              <p className="flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
                <FileJson className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
                Spielstand-Sicherung
              </p>
              <p className="mt-1.5 text-[11px] leading-snug text-[#94A3B8]">
                Vollstaendiger Export (Energie, Routen, Atlas, Chronik). Import prueft das
                Schema und weist defekte Dateien vollstaendig ab.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExport}
                  data-testid="save-export"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#38BDF8] px-3 py-1.5 text-[11px] font-semibold text-[#0B0F17] transition-transform active:scale-[0.97]"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={2.25} />
                  Exportieren (.json)
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  data-testid="save-import-trigger"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(148,163,184,0.2)] px-3 py-1.5 text-[11px] font-medium text-[#94A3B8] transition-colors hover:text-[#F1F5F9]"
                >
                  <Upload className="h-3.5 w-3.5" strokeWidth={2} />
                  Importieren
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  data-testid="save-import"
                  onChange={(e) => {
                    handleFile(e.target.files?.[0]);
                    e.currentTarget.value = '';
                  }}
                />
              </div>
              {status && (
                <p
                  className={`mt-2 text-[11px] ${status.ok ? 'text-[#7DD3FC]' : 'text-[#C4B5FD]'}`}
                  data-testid="chronicle-status"
                >
                  {status.text}
                </p>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
