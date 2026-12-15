// ForgeGlowLayer — kalte Werkbank, die mit der ERSTEN Hauptziel-Definition
// entzuendet wird und danach als dauerhafte Glut weiterbrennt. Gezappte
// Gutscheine legen Banklampen nach (Historie bleibt). Der Amboss-Anker ist
// die Zielflaeche der Hammer-Stampf-Zeremonie aus Paket C.
// // @req REQ-GJ-26

import { GW_COLORS, forgeSlab } from '../../../config/jamParameters.ts';
import { breatheScale } from '../../systems/coreMood.ts';
import { senseGate } from '../senseGate.ts';
import type { RenderState } from '../../simTypes.ts';

const TAU = Math.PI * 2;

export class ForgeGlowLayer {
  private sparkCarry = 0;
  private lastNow = 0;

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const gate = senseGate(rs.sense);
    const fs = forgeSlab;
    const lit = rs.quest.goalTitle !== null;

    // Platte + Hobelkante.
    ctx.fillStyle = GW_COLORS.card;
    ctx.strokeStyle = GW_COLORS.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(fs.x, fs.y, fs.w, fs.h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.beginPath();
    ctx.moveTo(fs.x + 10, fs.y + 30);
    ctx.lineTo(fs.x + fs.w - 10, fs.y + 30);
    ctx.stroke();

    // Amboss-Silhouette (Anker fuer Paket-C-Zeremonie).
    const ax = fs.x + fs.w * 0.5;
    const ay = fs.y + 58;
    ctx.fillStyle = GW_COLORS.elevated;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.beginPath();
    ctx.moveTo(ax - 26, ay);
    ctx.lineTo(ax + 26, ay);
    ctx.lineTo(ax + 18, ay + 9);
    ctx.lineTo(ax - 18, ay + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(ax - 5, ay + 9, 10, 16);
    ctx.strokeRect(ax - 5, ay + 9, 10, 16);

    // Glutbett: kalt dunkel bis zur Entzuendung, dann warm atemend.
    const bedY = fs.y + fs.h - 26;
    for (let i = 0; i < fs.emberCount; i++) {
      const ex = fs.x + 26 + i * ((fs.w - 52) / Math.max(1, fs.emberCount - 1));
      if (!lit) {
        ctx.fillStyle = 'rgba(13, 20, 32, 0.9)';
        ctx.beginPath();
        ctx.ellipse(ex, bedY, 8, 4, 0, 0, TAU);
        ctx.fill();
        continue;
      }
      const breathe = gate.motion
        ? breatheScale(rs.nowMs + i * 430, fs.breathPeriodMs, 0.22)
        : 1;
      const a = 0.35 + 0.45 * (breathe - 1 + 0.5) ;
      const eg = ctx.createRadialGradient(ex, bedY, 0, ex, bedY, 14 * breathe);
      eg.addColorStop(0, `rgba(245, 158, 11, ${Math.min(0.8, a).toFixed(3)})`);
      eg.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, bedY, 14 * breathe, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 53, 15, 0.9)';
      ctx.beginPath();
      ctx.ellipse(ex, bedY, 6, 3.2, 0, 0, TAU);
      ctx.fill();
    }

    // Vivid: vereinzelte Glutfunken (ausschliesslich via ParticlePool).
    if (lit && gate.particles >= 2) {
      const dtSec = this.lastNow === 0 ? 0 : Math.max(0, Math.min(0.1, (rs.nowMs - this.lastNow) / 1000));
      this.sparkCarry += dtSec * forgeSlab.sparkCarryPerSec;
      while (this.sparkCarry >= 1) {
        this.sparkCarry -= 1;
        const jx = (Math.random() * 2 - 1) * fs.w * 0.3;
        rs.pool.spawn('ember', fs.x + fs.w / 2 + jx, bedY - 4, rs.nowMs, {
          speed: 34,
          size: 1.8,
          ttl: 900,
          dirDeg: -90,
          spreadDeg: 16,
        });
      }
    }
    this.lastNow = rs.nowMs;

    // Banklampen: eine lampe je gezapeltem Gutschein (Historie zaehlt mit).
    const lamps = Math.min(6, rs.coupons.length);
    for (let i = 0; i < 6; i++) {
      const lx = fs.x + 16 + i * ((fs.w - 32) / 5);
      const on = i < lamps;
      ctx.fillStyle = on ? 'rgba(245, 158, 11, 0.75)' : 'rgba(148, 163, 184, 0.18)';
      ctx.beginPath();
      ctx.moveTo(lx - 4, fs.y + 20);
      ctx.lineTo(lx + 4, fs.y + 20);
      ctx.lineTo(lx, fs.y + 13);
      ctx.closePath();
      ctx.fill();
    }
  }
}
