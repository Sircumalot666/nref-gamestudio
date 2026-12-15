// @req REQ-FOK-02
//
// Pure TypeScript Fokussitzungs-Engine (Sprint 3). KEIN React, KEIN echtes Timing:
// Zeit wird injiziert (now in Millisekunden), damit Unit-Tests deterministisch sind.
// NREF [KA]: Ablenkungsschild sitzungsweise freiwillig; treffsichere Schaetzung bekommt
// einen separaten Bonus; Ueberschreiten loest NIEMALS Punktabzug oder Sanktion aus.

import {
  ESTIMATION_ACCURACY_BONUS_POINTS,
  ESTIMATION_TOLERANCE_PERCENT,
} from '../config/designParameters.ts';

export type SessionStatus = 'running' | 'ended';

export interface FocusSessionState {
  id: string;
  estimatedMinutes: number;
  startedAt: number;
  shieldActive: boolean;
  status: SessionStatus;
  endedAt: number | null;
}

export interface SessionEvaluation {
  sessionId: string;
  estimatedMinutes: number;
  actualMinutes: number;
  deltaMinutes: number;
  tolerancePercent: number;
  estimateAccurate: boolean;
  bonusPoints: number;
  penalized: false;
}

// ---------------------------------------------------------------------------
// Sitzungs-Lebenszyklus
// ---------------------------------------------------------------------------

export function startFocusSession(opts: {
  estimatedMinutes: number;
  shieldActive: boolean;
  now: number;
}): FocusSessionState {
  return {
    id: `sess_${opts.now.toString(36)}`,
    estimatedMinutes: Math.max(1, opts.estimatedMinutes),
    startedAt: opts.now,
    shieldActive: opts.shieldActive,
    status: 'running',
    endedAt: null,
  };
}

/** @req REQ-FOK-02 — Schild sitzungsweise freiwillig (hin und rueck). */
export function toggleShield(session: FocusSessionState): FocusSessionState {
  if (session.status !== 'running') return session;
  return { ...session, shieldActive: !session.shieldActive };
}

export function endFocusSession(
  session: FocusSessionState,
  now: number,
): FocusSessionState {
  if (session.status === 'ended') return session;
  return { ...session, status: 'ended', endedAt: Math.max(session.startedAt, now) };
}

export function elapsedMinutes(session: FocusSessionState, now: number): number {
  const end = session.status === 'ended' && session.endedAt ? session.endedAt : now;
  return Math.max(0, (end - session.startedAt) / 60000);
}

// ---------------------------------------------------------------------------
// Schaetzgenauigkeit (Bonus ja; Strafe niemals)
// ---------------------------------------------------------------------------

/**
 * @req REQ-FOK-02 — Reine Auswertung ohne Sanktion:
 * - Innerhalb Toleranzband -> Schaetzbonus (additiv).
 * - Ausserhalb (auch starke UEberschreitung) -> kein Bonus, aber IMMER `penalized: false`
 *   und niemals negative Punkte. Rueckgabe dient allein der ruhigen Anzeige.
 */
export function evaluateSession(
  session: FocusSessionState,
  now: number,
): SessionEvaluation {
  const actual = elapsedMinutes(session, now);
  const delta = actual - session.estimatedMinutes;
  const tolerance = Math.max(
    0,
    (ESTIMATION_TOLERANCE_PERCENT / 100) * session.estimatedMinutes,
  );
  const accurate = Math.abs(delta) <= tolerance;
  return {
    sessionId: session.id,
    estimatedMinutes: session.estimatedMinutes,
    actualMinutes: actual,
    deltaMinutes: delta,
    tolerancePercent: ESTIMATION_TOLERANCE_PERCENT,
    estimateAccurate: accurate,
    bonusPoints: accurate ? ESTIMATION_ACCURACY_BONUS_POINTS : 0,
    penalized: false,
  };
}
