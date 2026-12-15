// GrowSiteLayer — die Hauptziel-Baustelle wächst sichtbar mit echtem Fortschritt:
// Vermessungsstäbe (leer) → Fundament → Gerüst je Beitrag → fertige Stütze je
// abgeschlossenem Schritt. Wachstumsmetriken kommen ausschliesslich aus
// selectQuest-Daten (steps done, invested/target); kein Deko-Fortschritt.
// // @req REQ-GJ-22

import { GW_COLORS, growSite } from '../../../config/jamParameters.ts';
import { senseGate } from '../senseGate.ts';
import type { RenderState } from '../../simTypes.ts';

const TAU = Math.PI * 2;

export class GrowSiteLayer {
  private lastFrac = -1;
  private sweepUntil = 0;

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const gate = senseGate(rs.sense);
    const q = rs.quest;
    const hasGoal = q.goalTitle !== null;
    const frac = q.totalParts > 0 ? Math.min(1, q.contributedTotal / q.totalParts) : 0;
    if (frac > this.lastFrac) {
      this.lastFrac = frac;
      if (gate.motion) this.sweepUntil = rs.nowMs + growSite.craneSwingMs;
    }

    const { x, y, w, h, poleCount, poleGapX } = growSite;

    // Bodenplatte (erschient mit Zieldefinition, dichtet mit Fortschritt ab).
    const platA = hasGoal ? 0.35 + 0.4 * frac : 0;
    if (platA > 0) {
      ctx.fillStyle = `rgba(18, 24, 38, ${platA.toFixed(3)})`;
      ctx.strokeStyle = GW_COLORS.hairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x, y + h - 34, w, 34, 6);
      ctx.fill();
      ctx.stroke();
    }

    // Vermessungsstäbe: immer da, sobald EIN Ziel benannt wurde.
    if (hasGoal) {
      ctx.strokeStyle = `rgba(148, 163, 184, ${growSite.stakeAlpha + 0.25 * frac})`;
      ctx.lineWidth = 1.6;
      for (let i = 0; i < poleCount; i++) {
        const px = x + 18 + i * poleGapX;
        const grown = i < Math.round(frac * poleCount);
        const hh = grown ? 74 : 26;
        ctx.beginPath();
        ctx.moveTo(px, y + h - 34);
        ctx.lineTo(px, y + h - 34 - hh);
        ctx.stroke();
        if (grown) {
          // fertige Stütze: Querriegel + Cyan-Kappe (Fortschrittsfarbe).
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
          ctx.beginPath();
          ctx.moveTo(px - 8, y + h - 34 - hh + 10);
          ctx.lineTo(px + 8, y + h - 34 - hh + 10);
          ctx.stroke();
          ctx.fillStyle = GW_COLORS.accent;
          ctx.beginPath();
          ctx.arc(px, y + h - 34 - hh, 2.4, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = `rgba(148, 163, 184, ${growSite.stakeAlpha + 0.25 * frac})`;
        }
      }

      // Halb fertige Schritte: wachsende Querstreben je invested/target.
      let sx = 0;
      for (const step of q.steps) {
        if (step.targetParts <= 0) continue;
        const sp = Math.min(1, step.investedParts / step.targetParts);
        if (sp <= 0 || step.done) continue;
        const bx = x + 10 + (sx % 3) * 70;
        const by = y + h - 60 - (sx / 3) * 26;
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 52 * sp, by);
        ctx.stroke();
        sx++;
      }
    } else {
      // Vor der Benennung: stille Markierungen (Neugier, keine Aufforderung).
      ctx.strokeStyle = `rgba(148, 163, 184, ${growSite.stakeAlpha * 0.6})`;
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        const px = x + 40 + i * 80;
        ctx.beginPath();
        ctx.moveTo(px, y + h - 34);
        ctx.lineTo(px, y + h - 52);
        ctx.stroke();
      }
    }

    // Kranlicht: Cyan-Sweep nach aktivem Wachstum, sonst ruhiges Grau;
    // nach Abschluss: stete bernsteinfarbene Lampe (Salienz-Modi pulsiert).
    const lampX = x + w - 22;
    const lampY = y + 16;
    if (q.completedAtMs !== null) {
      const pulse = gate.salience && gate.motion ? 0.6 + 0.3 * Math.sin(rs.nowMs / 420) : 0.75;
      ctx.fillStyle = `rgba(245, 158, 11, ${pulse.toFixed(2)})`;
    } else if (rs.nowMs < this.sweepUntil) {
      const sw = gate.motion ? 0.5 + 0.4 * Math.sin(((this.sweepUntil - rs.nowMs) / growSite.craneSwingMs) * TAU) : 0.7;
      ctx.fillStyle = `rgba(56, 189, 248, ${sw.toFixed(2)})`;
    } else {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
    }
    ctx.beginPath();
    ctx.arc(lampX, lampY, 4, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(lampX, y + h - 34);
    ctx.lineTo(lampX, lampY);
    ctx.stroke();
  }
}
