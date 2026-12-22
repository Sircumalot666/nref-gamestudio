// SchmiedeDrawer — die Schmiede (Phase 3, W1+W2+W8): Materiallager mit fuenf
// Bestaenden, ZWEI Werkbank-Sockel (Drag-and-Drop via HTML5 UND vollwertige
// Klick-/Tastatur-Kette — Sockel antippen oeffnet die Materialauswahl, ein
// gefuellter Sockel raeumt sich per Antippen wieder ab), kompaktes Rezept-
// buch mit Klick-zum-Befuellen, Schmieden-Knopf dessen Fehlwege ausschliess-
// lich die vom Store gelieferten Okafor-Hinweise sprechen (freundlich, kein
// Rot), dazu das Ausruestungs-Rack (GENAU 4 Plaetze: Drag UND Klick-Menue
// mit Ersetzen/Zuruecklegen) und der Live-Block „Aktive Boni“ ausschliess-
// lich aus derived.ts (Math.floor, keine Klammer-Badges). Sensory-Matrix:
// calm komplett statisch und still; balanced 0,25-s-Uengaenge; vivid dezente
// Salienz (Floating-XP, Funkenpuls via JamRoot-Rueckruf). // @req REQ-GJ-71,
// REQ-GJ-72, REQ-GJ-78

import { useEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  BatteryCharging,
  Cog,
  Focus,
  Hammer,
  Hourglass,
  Lock,
  Magnet,
  Plus,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Triangle,
  X,
  type LucideIcon,
} from 'lucide-react';
import { DrawerShell } from '../shell/DrawerShell.tsx';
import { FloatDelta, type FloatDeltaEvent } from '../planner/FloatDelta.tsx';
import { MATERIAL_ICONS } from '../expedition/CrateCeremony.tsx';
import { cn } from '../cn.ts';
import type { SenseGate } from '../../engine/render/senseGate.ts';
import { usableModuleSlots, type EquipOutcome, type ForgeAttemptResult } from '../../engine/venture/forge.ts';
import { hasSoftFloorAccess } from '../../engine/venture/expeditions.ts'; // @req REQ-GJ-65
import { deriveBonuses } from '../../engine/venture/derived.ts';
import {
  forge as forgeParams,
  materials as materialConfigs,
  modules as moduleConfigs,
} from '../../config/jamParameters.ts';
import {
  MODULE_SLOTS_TOTAL,
  normalEquippedModules,
  type MaterialId,
  type ModuleId,
} from '../../engine/ventureTypes.ts';
import { useVentureSnapshot } from '../../state/useVentureSnapshot.ts';
import {
  FORGE_MATERIAL_ORDER,
  canCoverDemand,
  findRecipeForPair,
  missingDemandText,
  netAvailability,
  recipeConsumption,
  statRows,
  tierDisplayPartsCost,
  tierNeedLevel,
  tierWord,
} from './forgeLogic.ts';

export interface SchmiedeDrawerProps {
  open: boolean;
  onClose: () => void;
  gate: SenseGate;
  /** Erfolgsmoment: warmer Cue + vivid-Funkenpuls (verdrahtet in JamRoot). */
  onForgeSuccess?: (outcome: ForgeAttemptResult) => void;
  /** Fehlrezept/Tier/Mangel: dezenter Hinweis-Ton, kein Alarm (verdrahtet in JamRoot). */
  onForgeRejected?: () => void;
  /** Einrichten/Tausch/Zuruecklegen: weicher Bestaetigungs-Cue (verdrahtet in JamRoot). */
  onEquipApplied?: () => void;
}

type NoticeKind = 'info' | 'quiet' | 'success';

interface Notice {
  kind: NoticeKind;
  text: string;
}

/** Nuedchterne Lucide-Icons der acht Module (keine Emojis). */
const MODULE_ICONS: Record<ModuleId, LucideIcon> = {
  kupferRegler: SlidersHorizontal,
  messingGetriebe: Cog,
  resonanzSpule: Activity,
  quarzSpeicher: BatteryCharging,
  magnetGreifer: Magnet,
  sternenPrisma: Triangle,
  aetherFokus: Focus,
  chronoKern: Hourglass,
};

const CARD_CLASS =
  'rounded-lg border border-[rgba(148,163,184,0.12)] bg-[#121826]/80 backdrop-blur-sm';
const HEAD_CLASS = 'text-[11px] font-medium uppercase tracking-[0.14em] text-[#94A3B8]';
const DROP_PAYLOAD_PREFIX_MATERIAL = 'material:';
const DROP_PAYLOAD_PREFIX_MODULE = 'module:';

function equipFailureText(reason: EquipOutcome['reason']): string {
  switch (reason) {
    case 'duplicate':
      return 'Das Modul arbeitet schon an einem anderen Platz.';
    case 'notOwned':
      return 'Davon liegt keines mehr im Lager.';
    case 'slotLocked':
      return 'Dieser Platz ist noch geschlossen.';
    default:
      return 'Hier geht es gerade nicht weiter — ganz ohne Verlust.';
  }
}

export function SchmiedeDrawer({
  open,
  onClose,
  gate,
  onForgeSuccess,
  onForgeRejected,
  onEquipApplied,
}: SchmiedeDrawerProps) {
  const { state, actions } = useVentureSnapshot();
  const instant = gate.transitionMs === 0;

  const [sockets, setSockets] = useState<[MaterialId | null, MaterialId | null]>([null, null]);
  const [pickerSocket, setPickerSocket] = useState<0 | 1 | null>(null);
  const [rackPanel, setRackPanel] = useState<number | null>(null);
  const [armedModule, setArmedModule] = useState<ModuleId | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [floatEvent, setFloatEvent] = useState<FloatDeltaEvent | null>(null);
  const [flash, setFlash] = useState(0);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const floatSeq = useRef(0);
  const panelRef = useRef<HTMLDivElement | null>(null);

  // Geschlossener Drawer raeumt transiente Auswahl still ab (neuer Blick, neue Wahl).
  useEffect(() => {
    if (!open) {
      setPickerSocket(null);
      setRackPanel(null);
      setArmedModule(null);
      setNotice(null);
      setFloatEvent(null);
      setDragOver(null);
    }
  }, [open]);

  // Erfolgs-Salienz: kurzer Bernsteinsaum am Knopf, nie in calm.
  useEffect(() => {
    if (flash === 0) return undefined;
    const timer = window.setTimeout(() => setFlash(0), 700);
    return () => window.clearTimeout(timer);
  }, [flash]);

  const workbenchLevel = state.stations.workbench.level;
  const usableSlots = usableModuleSlots(state);
  const lighterDay = state.lighterDay;
  const parts = state.resources.parts;
  const rack = normalEquippedModules(state);
  const boni = useMemo(() => deriveBonuses(state), [state]);

  const equippedElsewhere = useMemo(() => {
    const ids = new Set<ModuleId>();
    for (const moduleId of rack) {
      if (moduleId !== null) ids.add(moduleId);
    }
    for (const slot of state.modules) {
      if (slot.moduleId !== null) ids.add(slot.moduleId);
    }
    return ids;
  }, [rack, state.modules]);

  const socketUsage = useMemo(() => {
    const usage: Partial<Record<MaterialId, number>> = {};
    for (const materialId of sockets) {
      if (materialId !== null) usage[materialId] = (usage[materialId] ?? 0) + 1;
    }
    return usage;
  }, [sockets]);

  const materialSelectable = (materialId: MaterialId, targetSocket: 0 | 1): boolean => {
    const otherSocket = sockets[targetSocket === 0 ? 1 : 0];
    const reservedElsewhere = socketUsage[materialId] ?? 0;
    const reservedHere = otherSocket === materialId ? 1 : 0;
    return (state.inventory[materialId] ?? 0) - (reservedElsewhere - reservedHere) > 0;
  };

  const pairedModule =
    sockets[0] !== null && sockets[1] !== null ? findRecipeForPair(sockets[0], sockets[1]) : null;
  const pairedTier = pairedModule === null ? 0 : tierNeedLevel(pairedModule);
  const pairedTierOpen = pairedModule !== null && workbenchLevel >= pairedTier;
  const pairedCost = pairedModule === null ? 0 : tierDisplayPartsCost(pairedTier, lighterDay);
  const pairedDemand = pairedModule === null ? {} : recipeConsumption(pairedModule);
  const pairedMatsReady = pairedModule !== null && canCoverDemand(state.inventory, pairedDemand);

  // Esc-Kaskade (wie im Planer): erst Auswahlpanels, dann Aufnahme, dann Drawer.
  const handleClose = () => {
    if (pickerSocket !== null) {
      setPickerSocket(null);
      return;
    }
    if (rackPanel !== null) {
      setRackPanel(null);
      return;
    }
    if (armedModule !== null) {
      setArmedModule(null);
      return;
    }
    onClose();
  };

  const placeMaterial = (socketIdx: 0 | 1, materialId: MaterialId) => {
    setSockets((previous) => {
      const next: [MaterialId | null, MaterialId | null] = [previous[0], previous[1]];
      next[socketIdx] = materialId;
      return next;
    });
    setPickerSocket(null);
  };

  const clearSocket = (socketIdx: 0 | 1) => {
    setSockets((previous) => {
      const next: [MaterialId | null, MaterialId | null] = [previous[0], previous[1]];
      next[socketIdx] = null;
      return next;
    });
  };

  const fillFromChip = (materialId: MaterialId) => {
    const target = sockets[0] === null ? 0 : sockets[1] === null ? 1 : null;
    if (target === null) {
      setNotice({ kind: 'quiet', text: 'Beide Sockel sind besetzt — raeume erst einen ab.' });
      return;
    }
    if (!materialSelectable(materialId, target)) {
      setNotice({
        kind: 'quiet',
        text: `Von ${materialConfigs[materialId].name} liegt keines mehr bereit.`,
      });
      return;
    }
    placeMaterial(target, materialId);
  };

  const autoFillRecipe = (moduleId: ModuleId) => {
    const tier = tierNeedLevel(moduleId);
    if (workbenchLevel < tier) {
      setNotice({
        kind: 'quiet',
        text: `Die Werkbank braucht Stufe ${tier} fuer dieses Stueck.`,
      });
      return;
    }
    const demand = recipeConsumption(moduleId);
    if (!canCoverDemand(state.inventory, demand)) {
      const missing = missingDemandText(state.inventory, demand);
      setNotice({ kind: 'quiet', text: missing ?? 'Die Zutaten reichen noch nicht quite.' });
      return;
    }
    const picks: MaterialId[] = [];
    for (const [materialId, amount] of Object.entries(demand) as Array<[MaterialId, number]>) {
      for (let i = 0; i < amount; i += 1) picks.push(materialId);
    }
    setSockets([picks[0] ?? null, picks[1] ?? null]);
    setPickerSocket(null);
    setNotice({ kind: 'info', text: `${moduleConfigs[moduleId].name} eingesetzt.` });
  };

  const toggleArm = (moduleId: ModuleId) => {
    if (armedModule === moduleId) {
      setArmedModule(null);
      return;
    }
    if (netAvailability(state, moduleId) < 1) {
      setNotice({ kind: 'quiet', text: 'Davon liegt keines mehr im Lager.' });
      return;
    }
    setArmedModule(moduleId);
    setRackPanel(null);
    setNotice({ kind: 'info', text: `${moduleConfigs[moduleId].name} aufgenommen — Platz waehlen.` });
  };

  const tryEquip = (slotIdx: number, moduleId: ModuleId) => {
    const outcome = actions.equipModule(slotIdx, moduleId); // @req REQ-GJ-72
    if (outcome.applied) {
      setArmedModule(null);
      setRackPanel(null);
      onEquipApplied?.();
      setNotice({
        kind: 'success',
        text:
          outcome.swappedOff === null
            ? `${moduleConfigs[moduleId].name} eingeruestet.`
            : `${moduleConfigs[moduleId].name} tauscht mit ${moduleConfigs[outcome.swappedOff].name}.`,
      });
      return;
    }
    setNotice({ kind: 'quiet', text: equipFailureText(outcome.reason) });
  };

  const layBack = (slotIdx: number) => {
    const occupant = rack[slotIdx] ?? null;
    const outcome = actions.unequipModule(slotIdx); // @req REQ-GJ-72
    if (outcome.applied) {
      setRackPanel(null);
      onEquipApplied?.();
      setNotice({
        kind: 'success',
        text: occupant === null ? '' : `${moduleConfigs[occupant].name} zurueck im Lager.`,
      });
      return;
    }
    setNotice({ kind: 'quiet', text: equipFailureText(outcome.reason) });
  };

  const doCraft = () => {
    if (sockets[0] === null || sockets[1] === null) return;
    const result = actions.craftModule(sockets[0], sockets[1]); // @req REQ-GJ-71
    if (result.forged && result.moduleId !== null) {
      setSockets([null, null]);
      setNotice({
        kind: 'success',
        text: `Geschmiedet: ${moduleConfigs[result.moduleId].name}. +${result.gainedXp} XP, ${result.paidParts} Bauteile.`,
      });
      floatSeq.current += 1;
      setFloatEvent({ id: floatSeq.current, text: `+${result.gainedXp} XP` });
      if (!instant) setFlash((n) => n + 1);
      onForgeSuccess?.(result);
      return;
    }
    setNotice({ kind: 'quiet', text: result.hint }); // Okafor-Satz aus dem Store
    onForgeRejected?.();
  };

  const onDropIntoSocket = (socketIdx: 0 | 1) => (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(null);
    const payload = event.dataTransfer.getData('text/plain');
    if (!payload.startsWith(DROP_PAYLOAD_PREFIX_MATERIAL)) return;
    const materialId = payload.slice(DROP_PAYLOAD_PREFIX_MATERIAL.length) as MaterialId;
    if (!FORGE_MATERIAL_ORDER.includes(materialId)) return;
    if (!materialSelectable(materialId, socketIdx)) {
      setNotice({
        kind: 'quiet',
        text: `Von ${materialConfigs[materialId].name} liegt keines mehr bereit.`,
      });
      return;
    }
    placeMaterial(socketIdx, materialId);
  };

  const onDropIntoSlot = (slotIdx: number) => (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(null);
    if (slotIdx >= usableSlots) {
      setNotice({ kind: 'quiet', text: 'Dieser Platz ist noch geschlossen.' });
      return;
    }
    const payload = event.dataTransfer.getData('text/plain');
    if (!payload.startsWith(DROP_PAYLOAD_PREFIX_MODULE)) return;
    const moduleId = payload.slice(DROP_PAYLOAD_PREFIX_MODULE.length) as ModuleId;
    if (!(moduleId in moduleConfigs)) return;
    tryEquip(slotIdx, moduleId);
  };

  const ownedChips = useMemo(() => {
    return (Object.keys(moduleConfigs) as ModuleId[])
      .filter((moduleId) => (state.modulesOwned[moduleId] ?? 0) > 0)
      .sort((a, b) => tierNeedLevel(a) - tierNeedLevel(b));
  }, [state.modulesOwned]);

  const hoverable = instant ? 'transition-none' : 'transition-colors duration-200';

  // P2: niedrigste gesperrte Rezept-Stufe (null = alles offen) steuert den
  // einzigen Kurzhinweis im Rezeptbuch — disabled ohne Erklaerung soll es
  // im Drawer nicht geben. // @req REQ-GJ-71
  const lowestLockedTier = ([1, 3, 5] as const).find((tier) => workbenchLevel < tier) ?? null;

  const socketTile = (socketIdx: 0 | 1) => {
    const materialId = sockets[socketIdx];
    const filled = materialId !== null;
    const Icon = filled ? MATERIAL_ICONS[materialId] : Plus;
    return (
      <div
        key={`socket-${socketIdx}`}
        data-testid={`forge-socket-${socketIdx}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(`socket-${socketIdx}`);
        }}
        onDragLeave={() => setDragOver((current) => (current === `socket-${socketIdx}` ? null : current))}
        onDrop={onDropIntoSocket(socketIdx)}
      >
        <button
          type="button"
          aria-label={
            filled
              ? `Sockel ${socketIdx + 1}: ${materialConfigs[materialId].name} — antippen zum Abraeumen`
              : `Sockel ${socketIdx + 1}: leer — antippen zur Materialauswahl`
          }
          onClick={() => (filled ? clearSocket(socketIdx) : setPickerSocket(socketIdx))}
          className={cn(
            'flex h-20 w-full flex-col items-center justify-center gap-1 rounded-lg border bg-[#121826]/60 text-center',
            filled
              ? 'border-[rgba(56,189,248,0.4)]'
              : 'border-dashed border-[rgba(148,163,184,0.3)]',
            dragOver === `socket-${socketIdx}` && 'ring-1 ring-[#38BDF8]',
            hoverable,
            'hover:border-[rgba(56,189,248,0.5)]',
          )}
        >
          <Icon
            size={filled ? 20 : 16}
            className={filled ? 'text-[#38BDF8]' : 'text-[#94A3B8]'}
            aria-hidden="true"
          />
          <span className={cn('text-xs', filled ? 'text-[#F1F5F9]' : 'text-[#94A3B8]')}>
            {filled ? materialConfigs[materialId].name : 'Waehlen'}
          </span>
        </button>
      </div>
    );
  };

  const previewLine = (() => {
    if (sockets[0] === null || sockets[1] === null) {
      return 'Zwei Materialien einsetzen — Reihenfolge frei.';
    }
    if (pairedModule === null) {
      return 'Ohne Vorlage im Rezeptbuch — kombinieren kostet nichts.';
    }
    const gateClause = pairedTierOpen ? '' : ` · Werkbank Stufe ${pairedTier} noetig`;
    return `${moduleConfigs[pairedModule].name} · ${tierWord(pairedTier)} · ${pairedCost} Bauteile${gateClause}`;
  })();

  const craftDisabled = sockets[0] === null || sockets[1] === null;
  const craftRewardPending = pairedModule !== null && pairedTierOpen && pairedMatsReady && parts >= pairedCost;

  const rackTile = (slotIdx: number) => {
    const locked = slotIdx >= usableSlots;
    const occupant = rack[slotIdx] ?? null;
    const OccupantIcon = occupant === null ? null : MODULE_ICONS[occupant];
    return (
      <div
        key={`slot-${slotIdx}`}
        data-testid={`forge-slot-${slotIdx}`}
        onDragOver={(event) => {
          if (locked) return;
          event.preventDefault();
          setDragOver(`slot-${slotIdx}`);
        }}
        onDragLeave={() => setDragOver((current) => (current === `slot-${slotIdx}` ? null : current))}
        onDrop={onDropIntoSlot(slotIdx)}
      >
        <button
          type="button"
          aria-label={
            locked
              ? `Platz ${slotIdx + 1}: geschlossen`
              : occupant === null
                ? armedModule !== null
                  ? `Platz ${slotIdx + 1}: leer — ${moduleConfigs[armedModule].name} ablegen`
                  : `Platz ${slotIdx + 1}: leer — antippen zur Modulauswahl`
                : `Platz ${slotIdx + 1}: ${moduleConfigs[occupant].name} — antippen zum Tauchen oder Ersetzen`
          }
          onClick={() => {
            if (locked) {
              setNotice({ kind: 'quiet', text: `Platz ${slotIdx + 1} oeffnet sich spaeter.` });
              return;
            }
            if (armedModule !== null && occupant === null) {
              tryEquip(slotIdx, armedModule);
              return;
            }
            setArmedModule(null);
            setRackPanel((current) => (current === slotIdx ? null : slotIdx));
          }}
          disabled={locked}
          className={cn(
            'flex h-16 w-full flex-col items-center justify-center gap-0.5 rounded-lg border px-1 text-center',
            locked
              ? 'cursor-default border-[rgba(148,163,184,0.12)] bg-transparent opacity-40'
              : occupant === null
                ? 'border-dashed border-[rgba(148,163,184,0.3)] bg-[#121826]/60'
                : 'border-[rgba(56,189,248,0.35)] bg-[#121826]/80',
            dragOver === `slot-${slotIdx}` && 'ring-1 ring-[#38BDF8]',
            armedModule !== null && !locked && occupant === null && 'ring-1 ring-[rgba(56,189,248,0.6)]',
            !locked && hoverable,
            !locked && 'hover:border-[rgba(56,189,248,0.5)]',
          )}
        >
          {locked ? (
            <Lock size={14} className="text-[#94A3B8]" aria-hidden="true" />
          ) : occupant === null ? (
            <>
              <Plus size={14} className="text-[#94A3B8]" aria-hidden="true" />
              <span className="text-[10px] leading-none text-[#94A3B8]">Leer</span>
            </>
          ) : (
            <>
              {OccupantIcon !== null && (
                <OccupantIcon size={16} className="text-[#38BDF8]" aria-hidden="true" />
              )}
              <span className="w-full truncate text-[10px] leading-tight text-[#F1F5F9]">
                {moduleConfigs[occupant].name}
              </span>
            </>
          )}
        </button>
      </div>
    );
  };

  const rackCandidates = (_slotIdx: number): ModuleId[] => {
    return (Object.keys(moduleConfigs) as ModuleId[]).filter(
      (moduleId) => netAvailability(state, moduleId) > 0 && !equippedElsewhere.has(moduleId),
    );
  };

  return (
    <DrawerShell open={open} onClose={handleClose} title="Schmiede" instant={instant}>
      {/* Ruhiger Orientierungs-Satz unter dem Titel. // @req REQ-GJ-121 */}
      <p className="text-sm leading-snug text-[#94A3B8]">
        Kombiniere Expeditions-Materialien zu Modulen mit festen Werkstatt-Boni.
      </p>
      <div className="flex flex-col gap-4">
        {/* Materiallager */}
        <section aria-label="Materiallager" className={CARD_CLASS} data-testid="forge-inventory">
          <h3 className={cn(HEAD_CLASS, 'px-3 pt-3')}>Materiallager</h3>
          <div className="grid grid-cols-5 gap-1.5 p-3">
            {FORGE_MATERIAL_ORDER.map((materialId) => {
              const Icon = MATERIAL_ICONS[materialId];
              const stock = state.inventory[materialId] ?? 0;
              const canGrab = stock > 0;
              const usableAsShortcut =
                stock > 0 && (sockets[0] === null || sockets[1] === null)
                  ? materialSelectable(materialId, sockets[0] === null ? 0 : 1)
                  : false;
              return (
                <button
                  key={materialId}
                  type="button"
                  data-testid={`forge-palette-${materialId}`}
                  draggable={canGrab}
                  onDragStart={(event) => {
                    event.dataTransfer.setData('text/plain', `${DROP_PAYLOAD_PREFIX_MATERIAL}${materialId}`);
                    event.dataTransfer.effectAllowed = 'move';
                  }}
                  aria-disabled={!usableAsShortcut}
                  title={`${materialConfigs[materialId].name}: ${stock} im Lager`}
                  onClick={() => {
                    if (!usableAsShortcut) {
                      setNotice({
                        kind: 'quiet',
                        text: `Von ${materialConfigs[materialId].name} liegt keines mehr bereit.`,
                      });
                      return;
                    }
                    fillFromChip(materialId);
                  }}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-md border border-[rgba(148,163,184,0.12)] bg-[#121826]/60 px-1 py-2',
                    canGrab
                      ? 'cursor-grab hover:border-[rgba(56,189,248,0.5)]'
                      : 'cursor-default opacity-50',
                    hoverable,
                  )}
                >
                  <Icon size={16} className="text-[#A78BFA]" aria-hidden="true" />
                  <span className="w-full truncate text-center text-[9px] leading-none text-[#94A3B8]">
                    {materialConfigs[materialId].name}
                  </span>
                  <span className="text-xs tabular-nums text-[#F1F5F9]">{stock}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Werkbank-Sockel */}
        <section aria-label="Werkbank-Sockel">
          <div className="grid grid-cols-2 gap-2">{[socketTile(0), socketTile(1)]}</div>
          <p data-testid="forge-preview" className="mt-2 text-[11px] text-[#94A3B8]">
            {previewLine}
          </p>
          <AnimatePresence>
            {pickerSocket !== null && (
              <motion.div
                key="socket-picker"
                ref={panelRef}
                tabIndex={-1}
                className={cn(CARD_CLASS, 'mt-2 p-2')}
                initial={instant ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: instant ? 1 : 0, y: instant ? 0 : 6 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <span className="text-[11px] text-[#94A3B8]">Sockel {pickerSocket + 1} fuellen</span>
                  <button
                    type="button"
                    aria-label="Auswahl schliessen"
                    onClick={() => setPickerSocket(null)}
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-md text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                      hoverable,
                    )}
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {FORGE_MATERIAL_ORDER.map((materialId) => {
                    const Icon = MATERIAL_ICONS[materialId];
                    const selectable = materialSelectable(materialId, pickerSocket);
                    return (
                      <button
                        key={materialId}
                        type="button"
                        disabled={!selectable}
                        onClick={() => placeMaterial(pickerSocket, materialId)}
                        title={`${materialConfigs[materialId].name}: ${state.inventory[materialId] ?? 0} im Lager`}
                        className={cn(
                          'flex flex-col items-center gap-1 rounded-md border border-[rgba(148,163,184,0.12)] bg-[#121826]/60 px-1 py-2',
                          selectable
                            ? 'hover:border-[rgba(56,189,248,0.5)]'
                            : 'cursor-default opacity-40',
                          hoverable,
                        )}
                      >
                        <Icon size={14} className="text-[#A78BFA]" aria-hidden="true" />
                        <span className="text-xs tabular-nums text-[#F1F5F9]">
                          {state.inventory[materialId] ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Schmieden */}
        <div className="relative">
          <motion.button
            type="button"
            data-testid="forge-craft"
            onClick={doCraft}
            disabled={craftDisabled}
            whileTap={instant || craftDisabled ? undefined : { scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className={cn(
              'flex h-11 w-full items-center justify-center gap-2 rounded-md border text-sm font-medium',
              craftDisabled
                ? 'cursor-default border-[rgba(148,163,184,0.12)] bg-transparent text-[#94A3B8]'
                : craftRewardPending
                  ? 'border-[rgba(245,158,11,0.45)] bg-[rgba(245,158,11,0.12)] text-[#F59E0B] hover:bg-[rgba(245,158,11,0.18)]'
                  : 'border-[rgba(56,189,248,0.45)] bg-[rgba(56,189,248,0.12)] text-[#38BDF8] hover:bg-[rgba(56,189,248,0.18)]',
              flash > 0 && 'ring-1 ring-[#F59E0B]',
              hoverable,
            )}
          >
            <Hammer size={15} aria-hidden="true" />
            Schmieden
          </motion.button>
          {floatEvent !== null && (
            <FloatDelta event={floatEvent} gate={gate} testid="forge-float" className="-top-2 right-3" />
          )}
          <div
            data-testid="forge-status"
            aria-live="polite"
            className={cn(
              'mt-2 min-h-[2.5rem] rounded-md px-3 py-2 text-xs leading-relaxed',
              notice === null && 'bg-transparent text-transparent',
              notice?.kind === 'quiet' && 'bg-[rgba(167,139,250,0.08)] text-[#A78BFA]',
              notice?.kind === 'info' && 'bg-[rgba(148,163,184,0.08)] text-[#94A3B8]',
              notice?.kind === 'success' && 'bg-[rgba(245,158,11,0.08)] text-[#F1F5F9]',
            )}
          >
            {notice === null ? ' ' : notice.kind === 'success' && !gate.salience ? (
              <span className="text-[#94A3B8]">{notice.text}</span>
            ) : (
              notice.text
            )}
          </div>
        </div>

        {/* Rezeptbuch */}
        <section aria-label="Rezeptbuch" data-testid="forge-cookbook" className={CARD_CLASS}>
          <h3 className={cn(HEAD_CLASS, 'px-3 pt-3')}>Rezeptbuch</h3>
          <div className="flex flex-col p-2 pt-1.5">
            {[1, 3, 5].map((tier) => (
              <div key={tier} className={cn(tier > 1 && 'mt-2 border-t border-[rgba(148,163,184,0.08)] pt-2')}>
                <p className="px-1 pb-1 text-[10px] uppercase tracking-[0.12em] text-[#94A3B8]">
                  {tierWord(tier)} · Werkbank Stufe {tier}
                </p>
                {(Object.keys(moduleConfigs) as ModuleId[])
                  .filter((moduleId) => forgeParams.tierByModule[moduleId] === tier)
                  .map((moduleId) => {
                    const cfg = moduleConfigs[moduleId];
                    const open = workbenchLevel >= tier;
                    const demand = recipeConsumption(moduleId);
                    const coverable = canCoverDemand(state.inventory, demand);
                    const cost = tierDisplayPartsCost(tier, lighterDay);
                    const IngredientIcon = MATERIAL_ICONS[cfg.recipe[0]];
                    const SecondIcon = MATERIAL_ICONS[cfg.recipe[1]];
                    const doubled = cfg.recipe[0] === cfg.recipe[1];
                    return (
                      <button
                        key={moduleId}
                        type="button"
                        data-testid={`forge-cook-${moduleId}`}
                        disabled={!open}
                        title={
                          open
                            ? `${cfg.name} auf den Sockeln einsetzen`
                            : `Werkbank Stufe ${tier} noetig`
                        }
                        onClick={() => autoFillRecipe(moduleId)}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-md px-1.5 py-1.5 text-left',
                          open ? 'hover:bg-[rgba(148,163,184,0.06)]' : 'cursor-default opacity-45',
                          hoverable,
                        )}
                      >
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-xs font-medium text-[#F1F5F9]">{cfg.name}</span>
                          <span className="truncate text-[10px] text-[#94A3B8]">{cfg.effect}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1" aria-hidden="true">
                          <IngredientIcon size={12} className="text-[#A78BFA]" />
                          <span className="text-[10px] tabular-nums text-[#94A3B8]">
                            {doubled ? 2 : 1}
                          </span>
                          {!doubled && (
                            <>
                              <SecondIcon size={12} className="ml-0.5 text-[#A78BFA]" />
                              <span className="text-[10px] tabular-nums text-[#94A3B8]">1</span>
                            </>
                          )}
                        </span>
                        <span
                          className={cn(
                            'shrink-0 text-right text-[10px] tabular-nums',
                            // Grenzwall: kaufnahe Rolls (>= preis - softFloorDelta)
                            // beruhigen die Kante statt Alarm-Violett. // @req REQ-GJ-65
                            (coverable && parts >= cost) || hasSoftFloorAccess(parts, cost)
                              ? 'text-[#94A3B8]'
                              : 'text-[#A78BFA]',
                          )}
                        >
                          {cost}
                        </span>
                        {!open && <Lock size={11} className="shrink-0 text-[#94A3B8]" aria-hidden="true" />}
                      </button>
                    );
                  })}
              </div>
            ))}
            {/* P2: Kurzhinweis NUR solange Rezepte wegen der Werkbank-Stufe
                gesperrt sind — imperativ-kurz, kein Lehrtext. */}
            {lowestLockedTier !== null && (
              <p
                data-testid="forge-cookbook-hint"
                className="mt-2 px-1 text-[10px] leading-snug text-[#A78BFA]"
              >
                Hebe die Werkbank auf Stufe {lowestLockedTier}, um dieses Rezept zu schmieden.
              </p>
            )}
          </div>
        </section>

        {/* Ausruestung */}
        <section aria-label="Ausruestung">
          <div className="mb-1.5 flex items-baseline justify-between">
            <h3 className={HEAD_CLASS}>Ausruestung</h3>
            <span className="text-[10px] text-[#94A3B8]">
              {rack.filter((moduleId) => moduleId !== null).length} von {usableSlots} besetzt
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">{Array.from({ length: MODULE_SLOTS_TOTAL }, (_, i) => rackTile(i))}</div>
          <AnimatePresence>
            {rackPanel !== null && (
              <motion.div
                key={`rack-panel-${rackPanel}`}
                ref={panelRef}
                tabIndex={-1}
                className={cn(CARD_CLASS, 'mt-2 p-2')}
                initial={instant ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: instant ? 1 : 0, y: instant ? 0 : 6 }}
                transition={{ duration: 0.2, ease: 'easeOut' }}
              >
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <span className="text-[11px] text-[#94A3B8]">
                    Platz {rackPanel + 1}
                    {(rack[rackPanel] ?? null) !== null ? ' — tauschen oder ablegen' : ' — einsetzen'}
                  </span>
                  <button
                    type="button"
                    aria-label="Menue schliessen"
                    onClick={() => setRackPanel(null)}
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-md text-[#94A3B8] hover:bg-[rgba(148,163,184,0.08)] hover:text-[#F1F5F9]',
                      hoverable,
                    )}
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                </div>
                {(rack[rackPanel] ?? null) !== null && (
                  <button
                    type="button"
                    data-testid={`forge-slot-unequip-${rackPanel}`}
                    onClick={() => layBack(rackPanel)}
                    className={cn(
                      'mb-1.5 flex h-8 w-full items-center gap-2 rounded-md border border-[rgba(148,163,184,0.12)] px-2 text-xs text-[#F1F5F9] hover:bg-[rgba(148,163,184,0.06)]',
                      hoverable,
                    )}
                  >
                    <RotateCcw size={12} className="text-[#94A3B8]" aria-hidden="true" />
                    Zurueck ins Lager
                  </button>
                )}
                <p className="mb-1 px-1 text-[10px] uppercase tracking-[0.12em] text-[#94A3B8]">
                  {(rack[rackPanel] ?? null) !== null ? 'Ersetzen durch' : 'Einsetzen'}
                </p>
                <div className="flex flex-col gap-1">
                  {rackCandidates(rackPanel).filter((moduleId) => equippedElsewhere.has(moduleId) === false).length === 0 && (
                    <p className="px-1 py-1 text-[11px] text-[#94A3B8]">
                      Kein Modul im Lager — erst schmieden.
                    </p>
                  )}
                  {rackCandidates(rackPanel)
                    .filter((moduleId) => !equippedElsewhere.has(moduleId))
                    .map((moduleId) => {
                      const Icon = MODULE_ICONS[moduleId];
                      return (
                        <button
                          key={moduleId}
                          type="button"
                          data-testid={`forge-slot-equip-${rackPanel}-${moduleId}`}
                          onClick={() => tryEquip(rackPanel, moduleId)}
                          className={cn(
                            'flex h-9 items-center gap-2 rounded-md border border-[rgba(148,163,184,0.12)] px-2 text-left hover:bg-[rgba(148,163,184,0.06)]',
                            hoverable,
                          )}
                        >
                          <Icon size={14} className="shrink-0 text-[#38BDF8]" aria-hidden="true" />
                          <span className="min-w-0 flex-1 truncate text-xs text-[#F1F5F9]">
                            {moduleConfigs[moduleId].name}
                          </span>
                          <span className="shrink-0 text-[10px] text-[#94A3B8]">
                            {moduleConfigs[moduleId].effect}
                          </span>
                          <Repeat size={11} className="shrink-0 text-[#94A3B8]" aria-hidden="true" />
                        </button>
                      );
                    })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {ownedChips.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Modullager">
              {ownedChips.map((moduleId) => {
                const Icon = MODULE_ICONS[moduleId];
                const available = netAvailability(state, moduleId) > 0;
                const armed = armedModule === moduleId;
                return (
                  <button
                    key={moduleId}
                    type="button"
                    data-testid={`forge-owned-${moduleId}`}
                    draggable={available}
                    onDragStart={(event) => {
                      event.dataTransfer.setData('text/plain', `${DROP_PAYLOAD_PREFIX_MODULE}${moduleId}`);
                      event.dataTransfer.effectAllowed = 'move';
                    }}
                    aria-disabled={!available}
                    title={`${moduleConfigs[moduleId].name}: ${state.modulesOwned[moduleId] ?? 0} geschmiedet`}
                    onClick={() => (available ? toggleArm(moduleId) : setNotice({ kind: 'quiet', text: 'Das Modul arbeitet bereits an einem Platz.' }))}
                    className={cn(
                      'flex items-center gap-1.5 rounded-md border px-2 py-1.5',
                      available
                        ? 'border-[rgba(148,163,184,0.12)] bg-[#121826]/60 cursor-grab hover:border-[rgba(56,189,248,0.5)]'
                        : 'cursor-default border-[rgba(148,163,184,0.08)] opacity-50',
                      armed && 'ring-1 ring-[#38BDF8]',
                      hoverable,
                    )}
                  >
                    <Icon size={13} className="text-[#38BDF8]" aria-hidden="true" />
                    <span className="text-[10px] text-[#F1F5F9]">{moduleConfigs[moduleId].name}</span>
                    <span className="text-[10px] tabular-nums text-[#94A3B8]">
                      {state.modulesOwned[moduleId] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Aktive Boni (Live-Statistik, ausschliesslich derived.ts) */}
        <section aria-label="Aktive Boni" data-testid="forge-stats" className={CARD_CLASS}>
          <h3 className={cn(HEAD_CLASS, 'px-3 pt-3')}>Aktive Boni</h3>
          <ul className="divide-y divide-[rgba(148,163,184,0.08)] px-3 pb-2 pt-1">
            {statRows(boni).map((row) => (
              <li
                key={row.id}
                data-testid={`forge-stat-${row.id}`}
                title={row.title}
                className="flex items-center justify-between py-1.5"
              >
                <span className="text-xs text-[#94A3B8]">{row.label}</span>
                <span className="text-sm tabular-nums text-[#F1F5F9]">{row.value}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </DrawerShell>
  );
}
