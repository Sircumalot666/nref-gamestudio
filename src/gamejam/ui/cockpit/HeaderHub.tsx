// HeaderHub — EINE ruhige Kopfreihe des Cockpits (Phase 7, W3 /
// STRUKTURENTFERNUNG): Leitstern-Balken, Last-, Zeit- und Puffer-Chips,
// die bedingt sichtbaren Live-Sprungpunkte sowie Rueckblick, geschuetzter
// Neustart (KLARTEXT) und der primaere Weg zur Werkstatt — alles in einer
// Zeile, ohne Panel-in-Panel-Kasten, ohne Emojis, ohne Icon-Raetsel.
// Alle sichtbaren Zahlen sind Math.floor-Ganzzahlen; calm bleibt
// vollkommen statisch. // @req REQ-GJ-109, REQ-GJ-116, REQ-GJ-117

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BatteryCharging,
  Compass,
  FlaskConical,
  Gauge,
  Hammer,
  History,
  Package,
  Radar,
  RotateCcw,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import type { VentureStoreActions } from '../../state/useVentureSnapshot.ts';
import type { VentureState } from '../../engine/ventureTypes.ts';
import {
  hasClaimableConstruction,
  selectBufferCharges,
  selectCrateReady,
  selectDayLoad,
  selectExpedition,
  selectGoalChip,
  selectResourceBundle,
} from '../../state/useVentureSnapshot.ts';
import { researchNodes } from '../../config/jamParameters.ts';
import { researchDependencies } from '../../config/jamParameters.ts';
import { cadence as cadenceParams, pacing, timeblocks } from '../../config/jamParameters.ts';
import { effectiveEstimateMin } from '../../engine/venture/schedule.ts';
import { resolveNowMs, todayKeyOf } from '../../engine/venture/tempo.ts';
import { ResetDialog } from './ResetDialog.tsx';
import type { CockpitDrawerKind, CockpitViewName } from './CockpitView.tsx';

/** Props des HeaderHubs — alle Wege laufen ueber die uebergebenen Nahte. */
export interface HeaderHubProps {
  state: VentureState;
  actions: VentureStoreActions;
  gate: SenseGate;
  onViewChange: (view: CockpitViewName) => void;
  onOpenDrawer: (kind: CockpitDrawerKind) => void;
  /** Oeffnet den Leitstern-Dialog (GoalModal). // @req REQ-GJ-116 */
  onRequestGoalModal: () => void;
  /** Oeffnet den Rueckblick-Dialog (RecapModal). // @req REQ-GJ-117 */
  onRequestRecapModal: () => void;
}

/** Wirkt heute ein Einloesen? (Leicht- oder Ruhe-Modus des heutigen Tags). */
function bufferEligible(state: VentureState, todayIso: string): boolean {
  const mode = state.dayConfigs[todayIso]?.mode; // @req REQ-GJ-85 — Domäne bewacht den Rest
  return mode === 'leicht' || mode === 'ruhe' || state.lighterDay === true;
}

/** Gebuchte, auf Viertelstunden quantisierte Minuten des heutigen Tags. */
function bookedQuantMinutes(state: VentureState, todayIso: string): number {
  const gran = Math.max(1, Math.floor(timeblocks.slotGranularityMin)); // @req REQ-GJ-109
  let sum = 0;
  for (const task of state.tasks) {
    if (task.scheduledDate !== todayIso) continue;
    if (task.status === 'done') continue;
    const est = Math.max(0, Math.floor(effectiveEstimateMin(task)));
    sum += Math.max(gran, Math.floor(est / gran) * gran);
  }
  return Math.floor(sum);
}

/** Existiert mindestens ein DEPS-offener, unbezahlter UND bezahlbarer Knoten? */
function researchOfferOpen(state: VentureState): boolean {
  const bundle = selectResourceBundle(state); // @req REQ-GJ-74 — Ressourcen via Selektor
  for (const node of researchNodes) {
    if (state.research[node.id]?.unlocked === true) continue;
    const deps = researchDependencies[node.id] ?? [];
    if (!deps.every((depId) => state.research[depId]?.unlocked === true)) continue;
    if (bundle.stardust >= node.stardust && bundle.parts >= node.parts) return true;
  }
  return false;
}

export default function HeaderHub(props: HeaderHubProps) {
  const { state, actions, gate, onViewChange, onOpenDrawer, onRequestGoalModal, onRequestRecapModal } = props;
  const instant = gate.transitionMs === 0; // calm: alles statisch // @req REQ-GJ-109
  const press = instant ? 'transition-none' : 'transition-all duration-[250ms]';

  const todayIso = todayKeyOf(resolveNowMs(state)); // @req REQ-GJ-106 — Bridge gewinnt
  const dayLoad = selectDayLoad(state, todayIso); // @req REQ-GJ-80
  const bufferCharges = selectBufferCharges(state); // @req REQ-GJ-85
  const goalChip = selectGoalChip(state); // @req REQ-GJ-87
  const crateReady = selectCrateReady(state); // @req REQ-GJ-65
  const constructionReady = hasClaimableConstruction(state); // @req REQ-GJ-105
  const expeditionAway = selectExpedition(state, resolveNowMs(state)).status === 'away'; // @req REQ-GJ-65
  const researchOpen = researchOfferOpen(state); // @req REQ-GJ-74
  const activeRun = state.activeRun ?? null; // @req REQ-GJ-103

  // Minuten-nahe Anzeige: ein stiller 30-s-ReRender haelt Restzeiten
  // ehrlich, ohne Animation (Information, keine Stimulation).
  const [, setClockBeat] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setClockBeat((beat) => beat + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Run-Phasen-Impuls: nur bei Phasenwechsel EIN kurzes Aufhellen
  // (balanced/vivid); calm hat keinen Impuls, nie Pulsieren, nie Rot.
  const runElapsedMs = activeRun === null ? 0 : Math.max(0, resolveNowMs(state) - activeRun.startedAtMs);
  const runRemainingMin =
    activeRun === null
      ? 0
      : Math.max(0, Math.floor(activeRun.plannedMinutes - Math.floor(runElapsedMs / 60_000))); // ganzzahlig
  const runPhaseTotal = activeRun === null ? 1 : Math.max(1, Math.floor(activeRun.plannedMinutes / 5) || 1);
  const runPhaseIndex = activeRun === null ? 0 : Math.min(runPhaseTotal, Math.floor(Math.floor(runElapsedMs / 60_000) / 5));
  const prevPhaseRef = useRef<number>(runPhaseIndex);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    if (prevPhaseRef.current === runPhaseIndex) return undefined;
    prevPhaseRef.current = runPhaseIndex;
    if (instant) return undefined; // calm: komplett statisch
    setFlash(true);
    const timer = window.setTimeout(() => setFlash(false), 250);
    return () => window.clearTimeout(timer);
  }, [runPhaseIndex, instant]);

  const [resetOpen, setResetOpen] = useState(false);

  const gotoWorkshop = (drawer: CockpitDrawerKind | null): void => {
    if (drawer !== null) onOpenDrawer(drawer); // @req REQ-GJ-109 — Weg + Fach zusammen
    onViewChange('workshop');
  };

  const chipClass = cn(
    'inline-flex min-h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[rgba(148,163,184,0.12)] bg-[#121826]/60 px-2 text-[11px] text-[#94A3B8]',
  );

  const jumpClass = cn(
    'inline-flex min-h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2 text-[11px] font-medium',
    'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
    'border-[rgba(56,189,248,0.35)] bg-[rgba(56,189,248,0.10)] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]',
    press,
  );

  const sideBtnClass = cn(
    'flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[rgba(148,163,184,0.12)] px-2 text-[11px] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
    'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
    press,
  );

  const jumps: Array<{ id: string; label: string; icon: ReactNode; go: () => void }> = [];
  if (crateReady) {
    jumps.push({
      id: 'jump-crate-ready',
      label: 'Kiste bereit',
      icon: <Package size={12} aria-hidden="true" />,
      go: () => gotoWorkshop('expeditions'),
    });
  }
  if (constructionReady) {
    jumps.push({
      id: 'jump-construction-ready',
      label: 'Ausbau fertig — Abnehmen',
      icon: <Hammer size={12} aria-hidden="true" />,
      go: () => gotoWorkshop(null), // Drawer ZU — Abhol-Anker wartet auf der Buehne
    });
  }
  if (expeditionAway) {
    const restMin = Math.max(0, Math.floor(selectExpedition(state, resolveNowMs(state)).restzeitMs / 60_000));
    jumps.push({
      id: 'jump-expedition-running',
      label: `Expedition läuft · ${restMin} min`,
      icon: <Radar size={12} aria-hidden="true" />,
      go: () => gotoWorkshop('expeditions'),
    });
  }
  if (researchOpen) {
    jumps.push({
      id: 'jump-research-open',
      label: 'Forschung offen',
      icon: <FlaskConical size={12} aria-hidden="true" />,
      go: () => gotoWorkshop('research'),
    });
  }

  const redeemEnabled = bufferEligible(state, todayIso) && bufferCharges > 0; // @req REQ-GJ-85

  return (
    <header
      data-testid="cockpit-header"
      className="flex items-center gap-2 overflow-x-auto whitespace-nowrap rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/70 px-3 py-2"
    >
      {/* Leitstern-Balken: ganz links, oeffnet den Leitstern-Dialog. */}
      <button
        type="button"
        data-testid="cockpit-goal-bar"
        aria-haspopup="dialog"
        aria-label={
          goalChip === null
            ? 'Leitstern setzen — Dialog öffnen'
            : `Leitstern ${goalChip.title}, Etappe ${Math.floor(goalChip.done)} von ${Math.floor(goalChip.total)} — Dialog öffnen`
        }
        onClick={onRequestGoalModal} // @req REQ-GJ-116
        className={cn(
          'flex h-7 min-w-[9rem] max-w-[20rem] flex-1 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 text-[11px]',
          goalChip === null
            ? 'border-dashed border-[rgba(148,163,184,0.3)] text-[#94A3B8] hover:bg-[rgba(148,163,184,0.06)]'
            : 'border-[rgba(56,189,248,0.35)] bg-[rgba(56,189,248,0.10)] text-[#F1F5F9] hover:bg-[rgba(56,189,248,0.16)]',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
          press,
        )}
      >
        <Compass size={12} aria-hidden="true" className={cn('shrink-0', goalChip === null ? 'text-[#94A3B8]' : 'text-[#38BDF8]')} />
        {goalChip === null ? (
          <span>+ Leitstern setzen</span>
        ) : (
          <>
            <span className="min-w-0 truncate">{goalChip.title}</span>
            <span className="shrink-0 tabular-nums text-[#94A3B8]">
              Etappe {Math.floor(goalChip.done)}/{Math.floor(goalChip.total)}
            </span>
          </>
        )}
      </button>

      {/* Zahl-Chips: Ganzzahlen, ruhig, beschriftet statt raetselig. */}
      <span className={chipClass} title="Heutige Tageslast gegenüber der Tagesgrenze">
        <Gauge size={12} aria-hidden="true" className="shrink-0 text-[rgba(148,163,184,0.7)]" />
        <span>Last</span>
        <span className="tabular-nums text-[#F1F5F9]">{Math.floor(dayLoad.load)}</span>
        <span>/</span>
        <span>{Math.floor(dayLoad.limit)}</span>
      </span>
      <span className={chipClass} title={`Gebuchte Minuten gegenüber dem Tages-Deckel (${Math.floor(pacing.dailyFullYieldMinutes)})`}>
        <Timer size={12} aria-hidden="true" className="shrink-0 text-[rgba(148,163,184,0.7)]" />
        <span>Zeit</span>
        <span className="tabular-nums text-[#F1F5F9]">{bookedQuantMinutes(state, todayIso)}</span>
        <span>/</span>
        <span>{Math.floor(pacing.dailyFullYieldMinutes)}</span>
        <span>Min.</span>
      </span>
      <span className={chipClass} title={`Puffer-Zellen (Cap ${Math.floor(cadenceParams.bufferCell.cap)})`}>
        <BatteryCharging size={12} aria-hidden="true" className="shrink-0 text-[rgba(148,163,184,0.7)]" />
        <span>Puffer</span>
        <span className="tabular-nums text-[#F1F5F9]">{Math.floor(bufferCharges)}</span>
        <span>/</span>
        <span>{Math.floor(cadenceParams.bufferCell.cap)}</span>
        <button
          type="button"
          data-testid="cockpit-redeem-buffer"
          disabled={!redeemEnabled}
          onClick={() => actions.redeemBuffer()} // @req REQ-GJ-85 — Action wiederverwendet
          className={cn(
            'ml-1 flex h-5 items-center rounded border px-1.5 text-[10px]',
            redeemEnabled
              ? 'border-[rgba(56,189,248,0.35)] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.12)]'
              : 'cursor-not-allowed border-[rgba(148,163,184,0.12)] text-[rgba(148,163,184,0.4)]',
            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
            press,
          )}
        >
          Einlösen
        </button>
      </span>

      {/* Live-Sprungpunkte: unverändert konditional, immer mit Wortlabel. */}
      {jumps.map((jump) => (
        <button key={jump.id} type="button" data-testid={jump.id} onClick={jump.go} className={jumpClass}>
          {jump.icon}
          {jump.label}
        </button>
      ))}
      {activeRun !== null && (
        <button
          type="button"
          data-testid="jump-run-active"
          title="Laufender Mission-Run — Weiter zur Werkstatt"
          onClick={() => gotoWorkshop(null)} // Drawers zu // @req REQ-GJ-103
          className={cn(
            'inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[rgba(167,139,250,0.45)] px-2 text-[11px] font-medium text-[#A78BFA]',
            flash ? 'bg-[rgba(167,139,250,0.28)]' : 'bg-[rgba(167,139,250,0.10)]',
            'hover:bg-[rgba(167,139,250,0.18)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#A78BFA]',
            press,
          )}
        >
          <span
            aria-hidden="true"
            className={cn('h-1.5 w-1.5 rounded-full bg-[#A78BFA]', instant && 'opacity-70')}
          />
          <span className="tabular-nums">läuft noch ~{runRemainingMin} min</span>
        </button>
      )}

      {/* Rechter Cluster: Rueckblick, KLARTEXT-Neustart, Werkstatt-Weg. */}
      <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-2">
        <button
          type="button"
          data-testid="cockpit-recap-btn"
          aria-haspopup="dialog"
          onClick={onRequestRecapModal} // @req REQ-GJ-117
          className={sideBtnClass}
        >
          <History size={12} aria-hidden="true" />
          Rueckblick
        </button>
        <button
          type="button"
          data-testid="cockpit-reset"
          title="Neustart (Spielstand zurücksetzen)"
          aria-haspopup="dialog"
          onClick={() => setResetOpen(true)} // @req REQ-GJ-113 — geschützt per Dialog
          className={sideBtnClass}
        >
          <RotateCcw size={12} aria-hidden="true" />
          Neustart
        </button>
        <button
          type="button"
          data-testid="go-workshop"
          onClick={() => onViewChange('workshop')} // @req REQ-GJ-109
          className={cn(
            'flex h-7 shrink-0 items-center whitespace-nowrap rounded-md border border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.14)] px-2.5 text-[11px] font-semibold text-[#38BDF8] hover:bg-[rgba(56,189,248,0.22)]',
            'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#38BDF8]',
            press,
          )}
        >
          <TrendingUp size={12} aria-hidden="true" />
          Zur Werkstatt
        </button>
      </div>

      <ResetDialog
        open={resetOpen}
        gate={gate}
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          actions.resetVenture(); // @req REQ-GJ-113 — kompletter Neuanfang
          setResetOpen(false);
        }}
      />
    </header>
  );
}
