// CoreLayer — Sockel, atmender bio-kristalliner Herzkern, Fokusring,
// Resonanzspiegel, Schlupfloch und Leitseil.

import {
  ANCHOR_CORE,
  ANCHOR_HATCH,
  ANCHOR_LANTERN,
  ANCHOR_MIRROR,
  GW_COLORS,
  SENSE_PROFILES,
} from '../../../config/jamParameters.ts';
import { breatheScale, moodWeight } from '../../systems/coreMood.ts';
import type { RenderState } from '../../simTypes.ts';

export class CoreLayer {
  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    this.pedestal(ctx, rs);
    this.mirrorAssembly(ctx, rs);
    this.tetherLine(ctx, rs);
    this.hatchDoor(ctx, rs);
    this.crystalHeart(ctx, rs);
    this.focusRing(ctx, rs);
    this.onboardingGlyph(ctx, rs);
  }

  private pedestal(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const { x, y } = ANCHOR_CORE;
    ctx.fillStyle = '#141C2E';
    ctx.strokeStyle = GW_COLORS.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 74, y + 128);
    ctx.lineTo(x - 52, y + 34);
    ctx.lineTo(x + 52, y + 34);
    ctx.lineTo(x + 74, y + 128);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (rs.ignitionStage >= 2) {
      const runeGlow = 0.4 + 0.2 * Math.sin(rs.nowMs / 700);
      ctx.strokeStyle = `rgba(245, 158, 11, ${runeGlow})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const rx = x - 30 + i * 30;
        ctx.beginPath();
        ctx.arc(rx, y + 86, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  private crystalHeart(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const prof = SENSE_PROFILES[rs.sense];
    const period = rs.meditating ? prof.breathePeriodMs * 2.4 : prof.breathePeriodMs;
    const depth = rs.meditating ? prof.breatheDepth * 0.5 : prof.breatheDepth;
    const breathe = breatheScale(rs.nowMs, period, depth);
    const sq = Math.pow(rs.squashT, 0.7); // Overshoot-freundliche Kurvenform
    const scaleX = 1 + sq * 0.075;
    const scaleY = 1 - sq * 0.095;

    const mw = moodWeight(
      rs.lastCompletionMs === 0
        ? 'quiet'
        : rs.nowMs - rs.lastCompletionMs < 20000 || rs.ignitionStage >= 2
          ? 'glowing'
          : rs.nowMs - rs.lastCompletionMs < 90000 || rs.ignitionStage >= 1
            ? 'attentive'
            : 'quiet',
    );
    const cool = { r: 125, g: 211, b: 252 };
    const mid = { r: 56, g: 189, b: 248 };
    const warm = { r: 245, g: 158, b: 11 };
    const mix = (a: typeof cool, b: typeof cool, t: number) =>
      `rgb(${Math.round(a.r + (b.r - a.r) * t)}, ${Math.round(a.g + (b.g - a.g) * t)}, ${Math.round(a.b + (b.b - a.b) * t)})`;
    const outerCol = mw < 1 ? mix(cool, mid, mw) : mix(mid, warm, mw - 1);

    const r = ANCHOR_CORE.r * breathe;
    ctx.save();
    ctx.translate(ANCHOR_CORE.x, ANCHOR_CORE.y + ANCHOR_CORE.r * 0.9);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-ANCHOR_CORE.x, -(ANCHOR_CORE.y + ANCHOR_CORE.r * 0.9));

    // Aura
    const aura = ctx.createRadialGradient(ANCHOR_CORE.x, ANCHOR_CORE.y, r * 0.4, ANCHOR_CORE.x, ANCHOR_CORE.y, r * 2.6);
    aura.addColorStop(0, `${outerCol.replace('rgb', 'rgba').replace(')', ', 0.28)')}`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, r * 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Kristallkoerper
    const body = ctx.createRadialGradient(
      ANCHOR_CORE.x - r * 0.3,
      ANCHOR_CORE.y - r * 0.35,
      r * 0.15,
      ANCHOR_CORE.x,
      ANCHOR_CORE.y,
      r,
    );
    body.addColorStop(0, '#E0F2FE');
    body.addColorStop(0.55, outerCol);
    body.addColorStop(1, '#0C3B5E');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Adermuster (pulst im Takt der Atmung)
    ctx.strokeStyle = `rgba(241, 245, 249, ${0.2 + 0.16 * Math.sin(rs.nowMs / period * Math.PI * 2)})`;
    ctx.lineWidth = 1.4;
    for (let v = 0; v < 3; v++) {
      ctx.beginPath();
      const spin = (rs.nowMs / 6000 + v / 3) * Math.PI * 2 * (prof.bgSpeed === 0 ? 0 : 1);
      ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, r * (0.42 + v * 0.2), spin, spin + Math.PI * 0.9);
      ctx.stroke();
    }

    // Innencore-Flackern (vivid)
    if (rs.sense === 'vivid' && !rs.meditating) {
      ctx.fillStyle = `rgba(255, 255, 255, ${0.05 + 0.05 * Math.sin(rs.nowMs / 130)})`;
      ctx.beginPath();
      ctx.arc(ANCHOR_CORE.x - r * 0.25, ANCHOR_CORE.y - r * 0.3, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Spiegelnder Glanzpunkt — gibt dem Kristall Materialitaet.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(
      ANCHOR_CORE.x - r * 0.34,
      ANCHOR_CORE.y - r * 0.42,
      r * 0.16,
      r * 0.1,
      -0.7,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();

    // Meditativer Schleier (praesentativ).
    if (rs.meditating) {
      ctx.fillStyle = 'rgba(11, 15, 23, 0.35)';
      ctx.beginPath();
      ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, r * 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    // Overdrive-Corona: der Kern zeigt, dass er unter Strom steht — auch ohne
    // Drohnen lesbar (P3 der Polish-Runde).
    if (rs.nowMs < rs.overdriveUntilMs && !rs.meditating) {
      const pulse = 0.5 + 0.5 * Math.sin(rs.nowMs / 160);
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.22 + 0.18 * pulse})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, r * 1.5 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.12 + 0.1 * (1 - pulse)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, r * 1.95 - pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private focusRing(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    if (!rs.focus) return;
    const fill = (rs.focusElapsedMs / 600000) % 1;
    const rr = ANCHOR_CORE.r + 16;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = GW_COLORS.accent;
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(56, 189, 248, 0.6)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, rr, -Math.PI / 2, -Math.PI / 2 + fill * Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineCap = 'butt';
  }

  private mirrorAssembly(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const lvl = rs.upgrades.mirror;
    const { x, y } = ANCHOR_MIRROR;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y + 66);
    ctx.lineTo(x, y - 14);
    ctx.stroke();
    if (lvl > 0) {
      const open = Math.min(1, lvl / 3);
      const ang = -0.35 - open * 0.5;
      ctx.save();
      ctx.translate(x, y - 10);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-4, -34, 8, 52, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // Reflex-Halo Richtung Kern.
      const g = ctx.createLinearGradient(x, y - 20, ANCHOR_CORE.x, ANCHOR_CORE.y);
      g.addColorStop(0, `rgba(56, 189, 248, ${0.1 + lvl * 0.04})`);
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x, y - 20);
      ctx.quadraticCurveTo((x + ANCHOR_CORE.x) / 2, y - 60, ANCHOR_CORE.x, ANCHOR_CORE.y);
      ctx.stroke();
    }
  }

  private hatchDoor(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const { x, y } = ANCHOR_HATCH;
    ctx.fillStyle = '#182238';
    ctx.strokeStyle = GW_COLORS.hairline;
    ctx.beginPath();
    ctx.arc(x, y, 15, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (rs.upgrades.eggs > 0) {
      ctx.fillStyle = `rgba(56, 189, 248, ${0.3 + 0.15 * Math.sin(rs.nowMs / 500)})`;
      ctx.fillRect(x - 5, y - 6, 10, 6);
    }
  }

  private tetherLine(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    if (rs.upgrades.tether <= 0) return;
    const sag = 34;
    ctx.strokeStyle = `rgba(148, 163, 184, ${0.25 + Math.min(0.3, rs.upgrades.tether * 0.05)})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ANCHOR_HATCH.x, ANCHOR_HATCH.y - 4);
    ctx.quadraticCurveTo(
      (ANCHOR_HATCH.x + ANCHOR_LANTERN.x) / 2,
      Math.max(ANCHOR_HATCH.y, ANCHOR_LANTERN.y) + sag,
      ANCHOR_LANTERN.x,
      ANCHOR_LANTERN.y + 6,
    );
    ctx.stroke();
  }

  private onboardingGlyph(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    if (rs.onboardingBeat !== 1) return;
    const pulse = 0.5 + 0.5 * Math.sin(rs.nowMs / 600);
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.25 + pulse * 0.4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, ANCHOR_CORE.r + 26 + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = '13px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Beruehre den Kern', ANCHOR_CORE.x, ANCHOR_CORE.y + ANCHOR_CORE.r + 58);
  }
}
