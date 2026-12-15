// ExpeditionArcLayer — sichtbarer Flugbogen zum Bildrand-Tor und zurück.
// Chance/Dauer sind Engine-fix (REQ-GJ-25); der Layer zeigt nur den Weg und
// eine leuchtende Countdown-Spur. Rückkunft wartet STILL (Parkposition +
// sanftes Settle-Ripple in Bewegungs-Modi) — niemals ein Popup.
// // @req REQ-GJ-25

import { GW_COLORS, expeditionPath } from '../../../config/jamParameters.ts';
import { senseGate } from '../senseGate.ts';
import type { RenderState } from '../../simTypes.ts';

const TAU = Math.PI * 2;
const BEZ_SCRATCH = { x: 0, y: 0 };

export class ExpeditionArcLayer {
  private hadActive = false;
  private settleUntil = 0;

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const gate = senseGate(rs.sense);
    const ep = expeditionPath;
    const active = rs.expedition.active;
    const mx = (ep.padX + ep.gateX) / 2;
    const my = Math.min(ep.padY, ep.gateY) - ep.apexLift;

    // Pfad: gestrichelter Bogen (ruhig sichtbar, auch ohne Flug).
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(ep.padX, ep.padY);
    ctx.quadraticCurveTo(mx, my, ep.gateX, ep.gateY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pad-Markierung + Tor-Silhouette.
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ep.padX, ep.padY, 16, 6, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ep.gateX, ep.gateY, 9, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.beginPath();
    ctx.moveTo(ep.gateX - 14, ep.gateY);
    ctx.lineTo(ep.gateX + 14, ep.gateY);
    ctx.stroke();

    if (active) {
      this.hadActive = true;
      const span = Math.max(1, active.plannedReturnMs - active.launchedAtMs);
      const p = Math.max(0, Math.min(1, (rs.nowMs - active.launchedAtMs) / span));
      const tt = p < 0.5 ? p * 2 : (1 - p) * 2; // raus und wieder zurück
      const e = tt * tt * (3 - 2 * tt);

      if (gate.motion) {
        // Nachzieh-Spur (Ghostpunkte) + Countdown-Ticks vor dem Schiff.
        const ghosts = gate.particles >= 2 ? 5 : 3;
        for (let k = 1; k <= ghosts; k++) {
          const gt = Math.max(0, e - k * 0.045);
          const gp = this.bez(gt, ep, mx, my);
          ctx.fillStyle = `rgba(56, 189, 248, ${(0.3 - k * 0.05).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(gp.x, gp.y, ep.shipR * (1 - k * 0.12), 0, TAU);
          ctx.fill();
        }
        const remainMin = Math.max(0, Math.ceil((active.plannedReturnMs - rs.nowMs) / 60000));
        const ticks = Math.min(ep.minuteTicksMax, remainMin);
        for (let k = 0; k < ticks; k++) {
          const kt = Math.min(1, e + 0.08 + (k / Math.max(1, ticks)) * (1 - e) * 0.9);
          const kp = this.bez(kt, ep, mx, my);
          ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
          ctx.fillRect(kp.x - 1.5, kp.y - 1.5, 3, 3);
        }
        const sp = this.bez(e, ep, mx, my);
        ctx.fillStyle = GW_COLORS.accent;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, ep.shipR, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
        ctx.beginPath();
        ctx.arc(sp.x - 1.4, sp.y - 1.4, 1.4, 0, TAU);
        ctx.fill();
      } else {
        // calm: Schiff bleibt am Pad; Fortschritt als RUHIGER Wert.
        const remainMin = Math.max(0, Math.ceil((active.plannedReturnMs - rs.nowMs) / 60000));
        ctx.fillStyle = GW_COLORS.accent;
        ctx.beginPath();
        ctx.arc(ep.padX, ep.padY - 8, ep.shipR, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
        ctx.font = '11px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${remainMin}m`, ep.padX + 22, ep.padY - 4);
      }
    } else {
      // Rückkehr-Settle: EIN Ripple, danach Parkposition — still warten.
      if (this.hadActive) {
        this.hadActive = false;
        if (gate.motion) this.settleUntil = rs.nowMs + expeditionPath.settleMs;
      }
      if (gate.motion && rs.nowMs < this.settleUntil) {
        const p = 1 - (this.settleUntil - rs.nowMs) / expeditionPath.settleMs;
        ctx.strokeStyle = `rgba(56, 189, 248, ${(0.5 * (1 - p)).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ep.padX, ep.padY, 6 + p * 22, 0, TAU);
        ctx.stroke();
      }
      // Gelandetes Schiff wartet unbegrenzt (Stillstand, kein Bobbing).
      ctx.fillStyle = 'rgba(56, 189, 248, 0.8)';
      ctx.beginPath();
      ctx.arc(ep.padX, ep.padY - 8, ep.shipR, 0, TAU);
      ctx.fill();
      if (rs.expedition.gallery.length > 0) {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ep.padX, ep.padY - 8, ep.shipR + 5, 0, TAU);
        ctx.stroke();
      }
    }
  }

  /**
   * Quadratic-Bezier-Punkt OHNE Allokation: schreibt in den gemeinsamen
   * Scratch (BEZ_SCRATCH) — Verbrauch nur unmittelbar nach dem Aufruf.
   */
  private bez(
    t: number,
    ep: typeof expeditionPath,
    mx: number,
    my: number,
  ): { x: number; y: number } {
    const inv = 1 - t;
    BEZ_SCRATCH.x = inv * inv * ep.padX + 2 * inv * t * mx + t * t * ep.gateX;
    BEZ_SCRATCH.y = inv * inv * ep.padY + 2 * inv * t * my + t * t * ep.gateY;
    return BEZ_SCRATCH;
  }
}
