// DomeLayer — Himmel, rotierende Sternenkuppel, ungezuentlte Gravur-Slots,
// gezuendete permanente Sterne mit Flare, Aurora ab Stufe 1, Zweistring ab 2.

import { DOME, GW_COLORS, SENSE_PROFILES } from '../../../config/jamParameters.ts';
import { pointForSlot, slotForIndex } from '../../systems/starPlacement.ts';
import type { RenderState } from '../../simTypes.ts';

export class DomeLayer {
  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    this.sky(ctx, rs);
    this.aurora(ctx, rs);
    this.domeRim(ctx, rs);
    this.slots(ctx, rs);
    this.stars(ctx, rs);
  }

  private sky(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const g = ctx.createLinearGradient(0, 0, 0, 760);
    g.addColorStop(0, '#070B14');
    g.addColorStop(0.55, '#0B0F17');
    g.addColorStop(1, '#0E1523');
    ctx.fillStyle = g;
    ctx.fillRect(-40, -40, 1680, 820);

    // Zenit-Glimmen, ab Stufe 2 kraeftiger.
    const zen = ctx.createRadialGradient(DOME.cx, 40, 10, DOME.cx, 40, 620);
    const strength = rs.ignitionStage >= 2 ? 0.16 : rs.ignitionStage >= 1 ? 0.1 : 0.06;
    zen.addColorStop(0, `rgba(56, 189, 248, ${strength})`);
    zen.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = zen;
    ctx.fillRect(-40, -40, 1680, 500);
  }

  private aurora(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    if (rs.ignitionStage < 1) return;
    const prof = SENSE_PROFILES[rs.sense];
    const t = rs.nowMs;
    for (let band = 0; band < 2; band++) {
      const phase = prof.bgSpeed === 0 ? band * 2.1 : (t / 9000) * (band + 1) + band * 2.1;
      const alpha = band === 0 ? 0.1 : 0.06;
      ctx.beginPath();
      for (let x = -40; x <= 1680; x += 60) {
        const y = 120 + band * 46 + Math.sin(x / 260 + phase) * 26 + Math.cos(x / 520 + phase * 0.7) * 14;
        if (x === -40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(167, 139, 250, ${alpha})`;
      ctx.lineWidth = 26;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.6})`;
      ctx.lineWidth = 10;
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  private domeRim(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(DOME.cx, DOME.cy, DOME.rx, DOME.ry, 0, Math.PI * 1.02, Math.PI * 1.98);
    ctx.stroke();
    if (rs.ignitionStage >= 2) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.beginPath();
      ctx.ellipse(DOME.cx, DOME.cy + 26, DOME.rx * 1.04, DOME.ry * 0.94, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
  }

  /** Kommende Slots als haarfeine Gravur — Neugier, kein Druck. */
  private slots(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const start = rs.stars.length;
    for (let i = start; i < start + 8; i++) {
      const slot = slotForIndex(i);
      const pt = pointForSlot(slot, rs.rotDeg, Math.min(1, start / 40));
      const fade = 0.16 - (i - start) * 0.016;
      ctx.strokeStyle = `rgba(148, 163, 184, ${Math.max(0.03, fade)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private stars(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const prof = SENSE_PROFILES[rs.sense];
    rs.stars.forEach((star, i) => {
      const flare = star.flareUntil !== undefined && rs.nowMs < star.flareUntil;
      const ft = flare ? 1 - (rs.nowMs - (star.flareUntil ?? 0) + 700) / 700 : 0;
      // Geburts-Schimmer: frische Sterne atmen kurz nach (8 s), dann ruhig.
      const age = rs.nowMs - star.litAt;
      const birth = age < 8000 ? (1 - age / 8000) * (0.5 + 0.5 * Math.sin(rs.nowMs / 170)) : 0;
      let glow = 0.85;
      if (prof.twinkleShare > 0 && (prof.twinkleShare >= 1 || i % 3 === 0)) {
        glow = 0.72 + 0.28 * Math.sin(rs.nowMs * 0.0022 + i * 1.7);
      }
      const hue = 190 + star.hueShift;
      const r = flare ? 7.5 : 4.6;

      if (birth > 0.02) {
        const bh = ctx.createRadialGradient(star.rx, star.ry, 0, star.rx, star.ry, r * (5 + birth * 4));
        bh.addColorStop(0, `hsla(${hue}, 95%, 85%, ${0.4 * birth})`);
        bh.addColorStop(1, 'hsla(200, 90%, 70%, 0)');
        ctx.fillStyle = bh;
        ctx.beginPath();
        ctx.arc(star.rx, star.ry, r * (5 + birth * 4), 0, Math.PI * 2);
        ctx.fill();
      }

      const halo = ctx.createRadialGradient(star.rx, star.ry, 0, star.rx, star.ry, r * 4.2);
      halo.addColorStop(0, `hsla(${hue}, 90%, 72%, ${(0.5 + (flare ? 0.45 * Math.max(0, ft) : 0)) * glow})`);
      halo.addColorStop(1, 'hsla(200, 90%, 70%, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(star.rx, star.ry, r * 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `hsla(${hue}, 95%, ${flare ? 88 : 80}%, ${Math.min(1, 0.9 + (flare ? 0.1 : 0))})`;
      ctx.beginPath();
      ctx.arc(star.rx, star.ry, r, 0, Math.PI * 2);
      ctx.fill();

      if (flare) {
        ctx.strokeStyle = `rgba(241, 245, 249, ${0.7 * Math.max(0, ft)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(star.rx - 16, star.ry);
        ctx.lineTo(star.rx + 16, star.ry);
        ctx.moveTo(star.rx, star.ry - 16);
        ctx.lineTo(star.rx, star.ry + 16);
        ctx.stroke();
      }
    });
    void GW_COLORS;
  }
}
