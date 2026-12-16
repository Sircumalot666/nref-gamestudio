// ExpeditionChooser — Spot „Landeplattform": DREI Ziele; gesperrte klar
// deaktiviert MIT Grund in Worten; VOR Start NREF-Transparenz (Klartext-
// Quote der Fundkiste mit exakter Prozentzahl), Kosten 1 Ladung sichtbar;
// sieben typisierte Ablehnungsgruende als freundliche Ein-Zeiler.
// // @req REQ-GJ-49, REQ-GJ-50

import { BatteryCharging, Info, Lock, Orbit, Satellite, Snowflake } from 'lucide-react';
import type { SenseGate } from '../../../engine/render/senseGate.ts';
import { OverlayShell } from './OverlayShell.tsx';
import { ABLEHNUNGS_SATZ } from './relictCopy.ts';

/** Ikone je Ziel NACH fester droneOps-Reihenfolge (typo-immun gegen IDs). */
const ZIEL_ICONS_NACH_INDEX = [Orbit, Satellite, Snowflake] as const;

const zielIcon = (index: number) => ZIEL_ICONS_NACH_INDEX[index % ZIEL_ICONS_NACH_INDEX.length];

export interface ChooserTarget {
  id: string;
  label: string;
  flightTimeMs: number;
  unlocked: boolean;
}

export interface ExpeditionChooserProps {
  open: boolean;
  onClose: () => void;
  gate: SenseGate;
  targets: ReadonlyArray<ChooserTarget>;
  cargoCharges: number;
  cargoCapacity: number;
  quotaPercent: number;
  bonusSpan: readonly [number, number];
  status: 'idle' | 'away' | 'crateReady';
  blockedReason: string | null;
  onLaunch: (targetId: string) => void;
}

/** Freundliche Ein-Zeiler je Ablehnungsgrund (Maschinenname -> Satz). */
export function ablehnungsSatz(reason: string): string {
  return ABLEHNUNGS_SATZ[reason] ?? 'Jetzt geht es gerade nicht — bald wieder.';
}

export function ExpeditionChooser({
  open,
  onClose,
  gate,
  targets,
  cargoCharges,
  cargoCapacity,
  quotaPercent,
  bonusSpan,
  status,
  blockedReason,
  onLaunch,
}: ExpeditionChooserProps) {
  const generalBlock: string | null =
    status === 'away' ? 'alreadyAway' : status === 'crateReady' ? 'cratePadBusy' : blockedReason;
  const minutes = (ms: number) => Math.max(1, Math.round(ms / 60000));

  return (
    <OverlayShell open={open} onClose={onClose} gate={gate} title="Landeplattform — Wohin fliegen?">
      {/* NREF-Transparenz: Klartext-Quote VOR jedem Start (exakte Prozentzahl). */}
      <div className="mb-4 rounded-xl border border-[rgba(148,163,184,0.12)] bg-white/[0.03] p-3">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#94A3B8]">
          <Info size={12} aria-hidden />
          Was die Fundkiste bringen kann
        </p>
        <p className="mt-1.5 text-sm leading-snug text-[#F1F5F9]">
          Etwa die Hälfte Bauteile für dein Projekt, sonst ein Relikt.
        </p>
        <p className="mt-1 text-xs text-[#94A3B8]">
          {quotaPercent}&nbsp;% Bauteile · {100 - quotaPercent}&nbsp;% Relikt · Bonus{' '}
          {bonusSpan[0]}–{bonusSpan[1]} Bauteile
        </p>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#CBD5E1]">
          <BatteryCharging size={13} aria-hidden style={{ color: '#F59E0B' }} />
          Kostet 1 Ladung — im Lager: {cargoCharges} von {cargoCapacity}
        </p>
      </div>

      {generalBlock && (
        <p role="status" className="mb-3 rounded-xl border border-[rgba(167,139,250,0.25)] bg-[#A78BFA]/[0.08] px-3 py-2 text-xs text-[#CBD5E1]">
          {ablehnungsSatz(generalBlock)}
        </p>
      )}

      <ul className="flex flex-col divide-y divide-[rgba(148,163,184,0.10)]">
        {targets.map((t, zi) => {
          const Icon = zielIcon(zi);
          const launchBarred = !t.unlocked || generalBlock !== null || cargoCharges < 1;
          const reason = !t.unlocked
            ? ABLEHNUNGS_SATZ.targetLocked
            : cargoCharges < 1
              ? ABLEHNUNGS_SATZ.noCharge
              : generalBlock
                ? ablehnungsSatz(generalBlock)
                : null;
          return (
            <li key={t.id} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[rgba(148,163,184,0.2)] bg-white/[0.03]"
                style={{ opacity: t.unlocked ? 1 : 0.45 }}
              >
                <Icon size={16} style={{ color: t.unlocked ? '#38BDF8' : '#64748B' }} />
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={`truncate text-sm font-medium leading-tight ${t.unlocked ? 'text-[#F1F5F9]' : 'text-[#94A3B8]'}`}
                >
                  {t.label}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#94A3B8]">
                  {t.unlocked ? (
                    <>Flugzeit rund {minutes(t.flightTimeMs)} Minuten</>
                  ) : (
                    <>
                      <Lock size={11} aria-hidden />
                      Braucht den fertigen Funktisch
                    </>
                  )}
                </p>
                {!t.unlocked && (
                  <p className="mt-1 text-[11px] leading-snug text-[#A78BFA]">{ABLEHNUNGS_SATZ.targetLocked}</p>
                )}
              </div>
              <button
                type="button"
                disabled={launchBarred}
                title={reason ?? `Zur ${t.label} losschicken`}
                aria-label={`Expedition zur ${t.label} starten`}
                onClick={() => onLaunch(t.id)}
                className="shrink-0 rounded-lg border border-[#38BDF8]/50 bg-[#122032]/90 px-2.5 py-1.5 text-[11px] text-[#F1F5F9] transition-colors duration-200 hover:border-[#38BDF8] hover:bg-[#1A2234] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38BDF8] disabled:pointer-events-none disabled:opacity-35"
              >
                Losschicken
              </button>
            </li>
          );
        })}
      </ul>
    </OverlayShell>
  );
}
