// @req REQ-ERF-03
// @req REQ-REI-01
//
// Chronik-Deck (Sprint 8): Positive-Only-Meilensteine + Spielstand-Sicherung
// als vollwertiges Deck (kein Drawer mehr). Zeitlos, ohne Streaks, ohne
// Kalenderdruck; Export/Import wie bisher validiert und deterministisch.

import { useRef, useState } from 'react';
import {
  ScrollText, Download, Upload, CircleCheck, Layers, Orbit, Zap, FileJson,
  BatteryCharging, Recycle, Gem, PackageOpen,
} from 'lucide-react';
import { useSensory } from '../../context/SensoryContext.tsx';
import type { ChronicleEntry } from '../../core/taskEngine.ts';
import { RelicVitrine } from './RelicVitrine.tsx';

const KIND_ICON = {
  step_completed: CircleCheck,
  module_upgraded: Layers,
  sector_discovered: Orbit,
  expedition_deposited: Zap,
  base_yield_collected: BatteryCharging,
  debris_salvaged: Recycle,
  reactor_duplicate: PackageOpen,
  relic_discovered: Gem,
} as const;

const KIND_COLOR = {
  step_completed: 'text-[#7DD3FC]',
  module_upgraded: 'text-[#FCD34D]',
  sector_discovered: 'text-[#C4B5FD]',
  expedition_deposited: 'text-[#FBBF24]',
  base_yield_collected: 'text-[#7DD3FC]',
  debris_salvaged: 'text-[#C4B5FD]',
  reactor_duplicate: 'text-[#FBBF24]',
  relic_discovered: 'text-[#F5B94B]',
} as const;

const IMPORT_ERRORS: Record<string, string> = {
  corrupt_json: 'Datei konnte nicht gelesen werden (beschaedigtes JSON).',
  wrong_schema: 'Schema unzustaendig — kein gueltiger NREF-Spielstand.',
  missing_state: 'Spielstand unvollstaendig (Zustandszweig fehlt).',
  invalid_shape: 'Felder haben unerwartete Typen — Import abgewiesen.',
};

export function ChronicleDeck() {
  const { chronicleEntries, exportSaveAction, importSaveAction, profile } = useSensory();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const handleExport = () => {
    const blob = new Blob([exportSaveAction()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nref-spielstand.json';
    a.click();
    URL.revokeObjectURL(url);
    setStatus({ ok: true, text: 'Spielstand gesichert (nref-spielstand.json).' });
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importSaveAction(String(reader.result ?? ''));
      setStatus(
        result.ok
          ? { ok: true, text: 'Spielstand uebernommen — alles wieder an Bord.' }
          : { ok: false, text: IMPORT_ERRORS[result.message] ?? 'Import abgewiesen.' },
      );
    };
    reader.onerror = () => setStatus({ ok: false, text: 'Lesefehler — bitte erneut versuchen.' });
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6" data-testid="chronicle-deck">
      {/* @req REQ-BEL-07 — Relikt-Vitrine: entdeckte Relikte leuchten,
          unentdeckte bleiben dunkle Silhouetten. */}
      <RelicVitrine />

      <div>
        <p className="flex items-center gap-2 text-[11px] tracking-[0.22em] text-[#94A3B8] uppercase">
          <ScrollText className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
          Sternen-Chronik
        </p>
        <p className="mt-1 text-[11px] text-[#94A3B8]">
          Zeitlose Sammlung deiner Meilensteine — ohne Kalender, ohne Streaks, nur Positiveintraege.
        </p>
      </div>

      <ul className="space-y-2" data-testid="chronicle-list">
        {chronicleEntries.length === 0 && (
          <li
            className="rounded-xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/50 p-4 text-[12px] text-[#94A3B8]"
            data-testid="chronicle-empty"
          >
            Noch still hier — dein erster Meilenstein schreibt sich von selbst hinein.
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

      <div className="rounded-2xl border border-[rgba(148,163,184,0.12)] bg-[#1A2234]/60 p-4">
        <p className="flex items-center gap-2 text-[11px] tracking-[0.2em] text-[#94A3B8] uppercase">
          <FileJson className="h-3.5 w-3.5 text-[#38BDF8]" strokeWidth={2} />
          Spielstand-Sicherung
        </p>
        <p className="mt-1.5 text-[11px] leading-snug text-[#94A3B8]">
          Voller Export (Energie, Routen, Atlas, Basis, Chronik). Der Import prueft das
          Schema und weist beschaedigte Dateien komplett ab.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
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
        <p className="mt-2 text-[10px] text-[#94A3B8]">
          {profile.mode === 'calm' ? 'Ruhige Darstellung — reduzierte Kontraste.' : 'Alles bleibt lokal gespeichert.'}
        </p>
      </div>
    </div>
  );
}
