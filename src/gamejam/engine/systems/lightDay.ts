// „Leichter Tag": ein Zustand, der SOFORT nur die offenen Kosten/Dauern der
// Whitelist halbiert (Modul-Bauphasen/-Preise, Expeditionsstarts/-dauern,
// Blitz-Fenster). Verdientes bleibt strukturell unberührt — Bauteile, gedockte
// Module, Galerie-Relikte und Gutscheine haben keinen Pfad hierher. Beim
// Deaktivieren werden die erfassten Originalwerte still exakt zurückgeschrieben
// (Einzelführungs-Ledger, keine Rundungsdrift). // @req REQ-GJ-27

import { lightDay } from '../../config/jamParameters.ts';
import type { LightDayAdjustment, LightDayScope, LightDayState } from '../simTypes.ts';

export type { LightDayScope, LightDayState };

export function createLightDayState(): LightDayState {
  return { active: false, ledger: [] };
}

export function isActive(state: LightDayState): boolean {
  return state.active;
}

/** Wirksamer Faktor für einen Scope — 1 außerhalb der Whitelist/inaktiv. */
export function factorFor(state: LightDayState, scope: LightDayScope): number {
  if (!state.active) return 1;
  return lightDay.scopeWhitelist.includes(scope) ? lightDay.halfFactor : 1;
}

/** Gekürzter Preis: nie unter 1 (keine Nullstellung von Preisen). */
export function scaledCost(state: LightDayState, scope: LightDayScope, value: number): number {
  const f = factorFor(state, scope);
  return Math.max(1, Math.ceil(value * f));
}

/** Gekürzte Bauphasen: mindestens 1 sichtbare Phase bleibt erhalten. */
export function scaledTicks(state: LightDayState, scope: LightDayScope, ticks: number): number {
  const f = factorFor(state, scope);
  return Math.max(1, Math.round(ticks * f));
}

/** Gekürzte Dauer in ms: minimal 1 ms, kaufmännisch nach oben gerundet. */
export function scaledDurationMs(
  state: LightDayState,
  scope: LightDayScope,
  ms: number,
): number {
  const f = factorFor(state, scope);
  return Math.max(1, Math.ceil(ms * f));
}

/** Erfasst einen offenen Posten zur späteren stillen Wiederherstellung. */
export function captureAdjustment(state: LightDayState, adj: LightDayAdjustment): void {
  state.ledger.push(adj);
}

/** Entfernt die Einzelführung eines Postens, der inzwischen abgeschlossen ist. */
export function dropAdjustment(
  state: LightDayState,
  kind: LightDayAdjustment['kind'],
  refId: string,
): void {
  const idx = state.ledger.findIndex((a) => a.kind === kind && a.refId === refId);
  if (idx >= 0) state.ledger.splice(idx, 1);
}

/**
 * Nimmt das gesamte Ledger entgegen (Deaktivierung): Der Rufer schreibt die
 * Originalwerte zurück; anschließend ist das Ledger leer. Reihenfolge bleibt
 * stabil — deterministische Wiederherstellung.
 */
export function takeAdjustmentsForRestore(state: LightDayState): LightDayAdjustment[] {
  const out = state.ledger.slice();
  state.ledger.length = 0;
  return out;
}
