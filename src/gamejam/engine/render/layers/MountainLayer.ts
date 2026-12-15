// MountainLayer — Parallax-Grate, ruhige Nebeldrift, Turmstumpf-Silhouette
// (Lock-Vorschrift) und ab Stufe 3 das erwachte Fernrohr.

import { ANCHOR_LANTERN, ANCHOR_TELESCOPE, ANCHOR_TOWER, GW_COLORS } from '../../../config/jamParameters.ts';
import type { RenderState } from '../../simTypes.ts';

interface Ridge {
  baseY: number;
  color: string;
  points: Array<[number, number]>;
  drift: number;
}

const RIDGES: Ridge[] = [
  {
    baseY: 720,
    color: '#10182A',
    drift: 6,
    points: [
      [-40, 760], [140, 640], [330, 700], [520, 590], [760, 660],
      [980, 560], [1180, 640], [1380, 570], [1640, 660],
    ],
  },
  {
    baseY: 780,
    color: '#0D1420',
    drift: 14,
    points: [
      [-40, 820], [120, 720], [300, 780], [470, 690], [700, 760],
      [900, 680], [1120, 750], [1330, 680], [1560, 760], [1640, 780],
    ],
  },
  {
    baseY: 860,
    color: '#0A0F19',
    drift: 26,
    points: [
      [-40, 900], [180, 820], [420, 880], [640, 800], [880, 870],
      [1100, 810], [1340, 880], [1560, 830], [1640, 900],
    ],
  },
];

export class MountainLayer {
  private clouds: Array<{ x: number; y: number; w: number; h: number; speed: number }> = [
    { x: 200, y: 150, w: 260, h: 46, speed: 4.2 },
    { x: 900, y: 110, w: 320, h: 54, speed: 3.1 },
    { x: 1350, y: 190, w: 220, h: 40, speed: 5.0 },
  ];

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const profBg = rs.sense === 'calm' ? 0 : rs.sense === 'balanced' ? 0.25 : 1;
    const t = rs.nowMs;

    this.moon(ctx, rs);

    // Talnebel (hebt sich ab Stufe 3 spuerbar).
    const fogAlpha = rs.ignitionStage >= 3 ? 0.05 : 0.12;
    const grad = ctx.createLinearGradient(0, 640, 0, 900);
    grad.addColorStop(0, `rgba(148, 163, 184, ${fogAlpha})`);
    grad.addColorStop(1, 'rgba(11, 15, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-40, 640, 1680, 260);

    // Ruehige Wolken (statisch in calm).
    ctx.fillStyle = 'rgba(148, 163, 184, 0.05)';
    for (const c of this.clouds) {
      const x = profBg === 0 ? c.x : 200 + (((c.x - 200 + (t / 1000) * c.speed * profBg) % 1800) + 1800) % 1800 - 100;
      ctx.beginPath();
      ctx.ellipse(x, c.y, c.w / 2, c.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grate von hinten nach vorne.
    for (const ridge of RIDGES) {
      ctx.fillStyle = ridge.color;
      ctx.beginPath();
      ctx.moveTo(ridge.points[0][0], ridge.points[0][1]);
      for (const [px, py] of ridge.points.slice(1)) ctx.lineTo(px, py);
      ctx.lineTo(1680, 940);
      ctx.lineTo(-40, 940);
      ctx.closePath();
      ctx.fill();
    }

    // Geländeebene vor dem Sockel.
    const groundGrad = ctx.createLinearGradient(0, 700, 0, 900);
    groundGrad.addColorStop(0, '#0E1523');
    groundGrad.addColorStop(1, GW_COLORS.bgVoid);
    ctx.fillStyle = groundGrad;
    ctx.fillRect(-40, 700, 1680, 220);

    // Warmer Horizontsaum — Ferne, nie Alarm. (statisch, calm-kompatibel)
    const rim = ctx.createLinearGradient(0, 668, 0, 706);
    rim.addColorStop(0, 'rgba(245, 158, 11, 0)');
    rim.addColorStop(0.55, 'rgba(245, 158, 11, 0.07)');
    rim.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = rim;
    ctx.fillRect(-40, 668, 1680, 38);

    this.drawTowerStub(ctx, rs);
    this.drawTelescope(ctx, rs);
    this.drawLanternMast(ctx, rs);
  }

  /** Grosser stiller Mond — erster Blick-Banker. */
  private moon(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const mx = 1190;
    const my = 132;
    const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 96);
    halo.addColorStop(0, 'rgba(226, 232, 240, 0.22)');
    halo.addColorStop(0.45, 'rgba(148, 163, 184, 0.07)');
    halo.addColorStop(1, 'rgba(148, 163, 184, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(mx, my, 96, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
    ctx.beginPath();
    ctx.arc(mx, my, 26, 0, Math.PI * 2);
    ctx.fill();
    // Mare-Andeutung
    ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.beginPath();
    ctx.arc(mx - 8, my - 6, 7, 0, Math.PI * 2);
    ctx.arc(mx + 9, my + 4, 5, 0, Math.PI * 2);
    ctx.fill();
    void rs;
  }

  /** Gesperrte Turmsilhouette — Lock-Vorschau ohne Versprechen. */
  private drawTowerStub(ctx: CanvasRenderingContext2D, _rs: RenderState): void {
    const { x, y } = ANCHOR_TOWER;
    ctx.fillStyle = '#0C1320';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 150);
    ctx.lineTo(x - 16, y);
    ctx.lineTo(x + 16, y);
    ctx.lineTo(x + 26, y + 150);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y - 4, 20, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawTelescope(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    if (rs.ignitionStage < 3) return;
    const { x, y } = ANCHOR_TELESCOPE;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.fillStyle = '#131C30';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-14, -64, 28, 128, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.arc(x - 30, y - 58, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawLanternMast(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const { x, y } = ANCHOR_LANTERN;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y + 190);
    ctx.lineTo(x, y);
    ctx.stroke();
    const lvl = rs.upgrades.tether;
    const glow = lvl > 0 ? 0.35 + Math.min(0.45, lvl * 0.09) : 0.16;
    ctx.fillStyle = `rgba(245, 158, 11, ${glow})`;
    ctx.beginPath();
    ctx.arc(x, y - 6, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 14);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 10, y + 14);
    ctx.stroke();
  }
}
