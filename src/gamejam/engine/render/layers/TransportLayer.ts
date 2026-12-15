// TransportLayer — sichtbare Logistik: Mottenregen, Zeremonien-Strahlen,
// Drohnen auf echten Bahnen mit Ladung und Trail, Schockwellen.

import { GW_COLORS, SENSE_PROFILES } from '../../../config/jamParameters.ts';
import type { DroneRT, RenderState } from '../../simTypes.ts';

export class TransportLayer {
  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    this.motes(ctx, rs);
    this.beams(ctx, rs);
    this.shocks(ctx, rs);
    this.drones(ctx, rs);
  }

  private motes(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    for (const m of rs.motes) {
      const life = (rs.nowMs - m.born) / m.ttl;
      const alpha = life < 0.15 ? life / 0.15 : 1 - Math.max(0, (life - 0.6) / 0.4);
      ctx.fillStyle = `rgba(125, 211, 252, ${0.55 * Math.max(0, Math.min(1, alpha))})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private beams(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    for (const b of rs.beams) {
      const p = Math.min(1, (rs.nowMs - b.born) / b.ttl);
      const head = Math.min(1, p * 1.45);
      const e = 1 - Math.pow(1 - head, 3);
      const hx = b.sx + (b.tx - b.sx) * e;
      const hy = b.sy + (b.ty - b.sy) * e;
      const alpha = 1 - p;
      const grad = ctx.createLinearGradient(b.sx, b.sy, hx, hy);
      grad.addColorStop(0, `rgba(56, 189, 248, ${0.85 * alpha})`);
      grad.addColorStop(1, `rgba(241, 245, 249, ${0.9 * alpha})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = b.width * (1 - p * 0.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.sx, b.sy);
      ctx.lineTo(hx, hy);
      ctx.stroke();
      ctx.fillStyle = `rgba(241, 245, 249, ${alpha})`;
      ctx.beginPath();
      ctx.arc(hx, hy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineCap = 'butt';
  }

  private shocks(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    for (const s of rs.shocks) {
      const p = Math.min(1, (rs.nowMs - s.born) / s.ttl);
      const r = s.r0 + (s.r1 - s.r0) * (1 - Math.pow(1 - p, 2));
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.5 * (1 - p)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drones(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const prof = SENSE_PROFILES[rs.sense];
    const boosted = rs.nowMs < rs.overdriveUntilMs;
    for (const d of rs.drones) {
      this.droneBody(ctx, d, rs, boosted, prof.trailLen);
    }
  }

  private droneBody(
    ctx: CanvasRenderingContext2D,
    d: DroneRT,
    rs: RenderState,
    boosted: boolean,
    trailLen: number,
  ): void {
    const emerge = d.phase === 'emerge' ? Math.min(1, (rs.nowMs - d.spawnAt) / 700) : 1;
    const scale = d.phase === 'emerge' ? 0.3 + 0.7 * (1 - Math.pow(1 - emerge, 2)) : 1;

    // Scatter-Impuls nach Overdrive-Kick (rein visuell).
    let ox = 0;
    if (d.scatterAt !== undefined) {
      const since = rs.nowMs - d.scatterAt;
      if (since >= 0 && since < 420) {
        ox = Math.sin((since / 420) * Math.PI) * 10 * (d.id % 2 === 0 ? 1 : -1);
      }
    }

    // Trail
    if (trailLen > 0 && d.trail.length >= 4) {
      ctx.beginPath();
      ctx.moveTo(d.trail[0], d.trail[1]);
      for (let i = 2; i < d.trail.length; i += 2) ctx.lineTo(d.trail[i], d.trail[i + 1]);
      ctx.strokeStyle = boosted
        ? `rgba(245, 158, 11, ${rs.sense === 'vivid' ? 0.5 : 0.3})`
        : `rgba(56, 189, 248, ${rs.sense === 'vivid' ? 0.35 : 0.22})`;
      ctx.lineWidth = rs.sense === 'vivid' ? 2.4 : 1.4;
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(d.x + ox, d.y);
    ctx.scale(scale, scale);

    // Ausrichtung entlang Bewegungsrichtung.
    let angle = 0;
    if (d.trail.length >= 4) {
      const lx = d.trail[d.trail.length - 4];
      const ly = d.trail[d.trail.length - 3];
      angle = Math.atan2(d.y - ly, d.x + ox - lx);
    } else {
      angle = Math.atan2(d.ty - d.y, d.tx - d.x);
    }
    ctx.rotate(angle);

    // Korpus: gestreckte Raute.
    if (rs.sense === 'vivid') {
      ctx.shadowColor = boosted ? 'rgba(245, 158, 11, 0.8)' : 'rgba(56, 189, 248, 0.7)';
      ctx.shadowBlur = 9;
    }
    ctx.fillStyle = boosted ? GW_COLORS.reward : GW_COLORS.accent;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-4, 3.4);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-4, -3.4);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    // Cockpit-Glimmen
    ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
    ctx.beginPath();
    ctx.arc(2.4, 0, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Sichtbare Ladung (Glaskugel-Schimmer vor dem Koerper).
    if (d.cargo > 0) {
      const cg = ctx.createRadialGradient(11, 0, 0, 11, 0, 6);
      cg.addColorStop(0, 'rgba(241, 245, 249, 0.95)');
      cg.addColorStop(1, 'rgba(125, 211, 252, 0.15)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(11, 0, 4.4 + Math.min(3, d.cargo * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
