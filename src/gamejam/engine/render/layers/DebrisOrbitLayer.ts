// DebrisOrbitLayer — Schrottorbit aus ECHTEN Tasks (Gedanken-born). Zwei
// Durchgaenge (hinter/vor der Station) fuer Tiefe. Nah-Gluehen waechst
// AUSSCHLISSLICH mit dem Alter des einzelnen Brockens (forgetGlowHeat),
// nie mit der Haufengroesse; die stille Silhouetten-Zone bleibt unbelebbar
// und unklickbar; Ueberlauf existiert strukturell nicht im Feld (Deckel).
// // @req REQ-GJ-20

import { GW_COLORS, orbit } from '../../../config/jamParameters.ts';
import { forgetGlowHeat } from '../../systems/debrisField.ts';
import { effectiveChunkAngle, isBehind, projectChunk } from '../orbitProjector.ts';
import { senseGate } from '../senseGate.ts';
import type { RenderState } from '../../simTypes.ts';

const TAU = Math.PI * 2;
const HEAT_FROM = { r: 167, g: 139, b: 250 }; // sanfter Hinweis #A78BFA
const HEAT_TO = { r: 245, g: 158, b: 11 }; // Bernsteinsalienz

export class DebrisOrbitLayer {
  /** Bahnlinie + stille Zone (immer hinter der Station). */
  drawBehind(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(orbit.cx, orbit.cy, orbit.rx, orbit.ry, 0, 0, TAU);
    ctx.stroke();
    this.pass(ctx, rs, true);
  }

  /** Vordere Bahnhaelfte + Auswahl-Markierung (nach der Station). */
  drawFront(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    this.pass(ctx, rs, false);
    this.selection(ctx, rs);
  }

  private pass(ctx: CanvasRenderingContext2D, rs: RenderState, behind: boolean): void {
    const gate = senseGate(rs.sense);
    const chunks = rs.chunks;
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (!c) continue;
      const ang = effectiveChunkAngle(c.pos.angleDeg, c.pos.spinDir, rs.rotDeg);
      const rad = (ang % 360) * (Math.PI / 180);
      const cosv = Math.cos(rad);
      if (isBehind(cosv) !== behind) continue;
      const pt = projectChunk(ang, c.pos.radius01);
      const r = orbit.chunkR * pt.depth * (0.8 + 0.4 * (1 - c.pos.radius01));

      if (c.zone === 'silent') {
        // Stille Reserve: reine Silhouette, kein Gluehen, keine Interaktion.
        ctx.fillStyle = `rgba(13, 20, 32, ${orbit.silentAlpha})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, TAU);
        ctx.fill();
        continue;
      }

      // Basisbrocken (zwei versetzte Kreise = unregelmassige Silhouette).
      ctx.fillStyle = '#1A2234';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(pt.x - r * 0.4, pt.y + r * 0.3, r * 0.7, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, TAU);
      ctx.stroke();

      // Nah-Gluehen: altersgetriebene Violett->Bernstein-Rampe.
      const heat = forgetGlowHeat(c, rs.nowMs);
      if (heat > 0.02) {
        const t = Math.min(1, heat);
        const cr = Math.round(HEAT_FROM.r + (HEAT_TO.r - HEAT_FROM.r) * t);
        const cg = Math.round(HEAT_FROM.g + (HEAT_TO.g - HEAT_FROM.g) * t);
        const cb = Math.round(HEAT_FROM.b + (HEAT_TO.b - HEAT_FROM.b) * t);
        const pulse = gate.motion && gate.salience ? 0.85 + 0.15 * Math.sin(rs.nowMs / 520 + i) : 1;
        const a = orbit.glowMaxAlpha * heat * pulse * pt.depth * 0.8;
        const rg = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * orbit.glowRadiusMul);
        rg.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${a.toFixed(3)})`);
        rg.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * orbit.glowRadiusMul, 0, TAU);
        ctx.fill();
      }
    }
  }

  /** Auswahl = Fokus desselben Gedankens (Vorbereitung Paket C) — kein Ertrag. */
  private selection(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const sel = rs.selectedChunkId;
    if (!sel) return;
    const chunks = rs.chunks;
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (!c || c.id !== sel || c.zone === 'silent') continue;
      const ang = effectiveChunkAngle(c.pos.angleDeg, c.pos.spinDir, rs.rotDeg);
      const pt = projectChunk(ang, c.pos.radius01);
      const gate = senseGate(rs.sense);
      ctx.strokeStyle = GW_COLORS.accent;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      if (gate.motion) ctx.lineDashOffset = -rs.nowMs / 90;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, orbit.chunkR * pt.depth + 9, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      // dezenter Zeiger Richtung HUD-Ecke (Kooperationsnaht zu Paket C).
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x + (pt.x > orbit.cx ? 26 : -26), pt.y - 18);
      ctx.stroke();
      break;
    }
  }
}
