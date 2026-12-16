// PatinaLayer — goldenes Patina-Overlay (Iteration 4, K2c): warmes, GEDAEMPF-
// TES Bernstein auf Rumpfkanten, Deckplatte und Andockringen, direkt aus der
// monotone Patina-Stufe des Weltgedaechtnisses (nur echte Abschlueesse, nie
// Rueckgang). Kontrast-Reserve: die volle Reward-Salienz (#F59E0B) bleibt
// der Belohnung vorbehalten — der Zeremonien-Peak bleibt die hellste warme
// Stelle. Beleuchtung ist keine Animation: statisch in ALLEN Modi lesbar;
// nur vivid traegt ein sehr dezentes, kontinuierliches Gleissen (kein Puls).
// // @req REQ-GJ-34

import {
  patinaVeil,
  station,
} from '../../../config/jamParameters.ts';
import { senseGate } from '../senseGate.ts';
import type { RenderState } from '../../simTypes.ts';

const TAU = Math.PI * 2;
const PV = patinaVeil;

export class PatinaLayer {
  private deckGrad: CanvasGradient | null = null;
  private lastLevel = -1;
  private changeAt = 0;

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const gate = senseGate(rs.sense);
    const lvlRaw = rs.worldView?.patinaLevel ?? 0;
    const lvl = Math.max(0, Math.min(PV.edgeAlphas.length - 1, Math.floor(lvlRaw)));
    if (lvl <= 0) {
      this.lastLevel = lvl;
      return;
    }
    if (lvl !== this.lastLevel) {
      this.changeAt = rs.nowMs;
      this.lastLevel = lvl;
    }
    const appear =
      gate.patinaGlow === 'still'
        ? 1
        : Math.min(1, Math.max(0, (rs.nowMs - this.changeAt) / 250));

    const { cx, cy, hullRx, hullTopY, hullBottomY } = station;
    const edgeA = (PV.edgeAlphas[lvl] ?? 0) * appear;
    const deckA = (PV.deckAlphas[lvl] ?? 0) * appear;
    const ringA = (PV.ringAlphas[lvl] ?? 0) * appear;
    if (edgeA <= 0 && deckA <= 0 && ringA <= 0) return;

    // Deckplatte: warmer Hauch (liegt UNTER den spaeteren Interaktionslayern).
    if (!this.deckGrad) {
      const g = ctx.createLinearGradient(0, hullTopY, 0, hullBottomY);
      g.addColorStop(0, `rgba(${PV.tint}, 1)`);
      g.addColorStop(1, `rgba(${PV.tint}, 0.25)`);
      this.deckGrad = g;
    }
    ctx.globalAlpha = deckA;
    ctx.fillStyle = this.deckGrad;
    ctx.fillRect(cx - hullRx * 0.62, hullTopY + 14, hullRx * 1.24, 34);
    ctx.globalAlpha = 1;

    // Rumpfkante: bernsteinener Saum (Kontur bleibt dunkel lesbar).
    ctx.strokeStyle = `rgba(${PV.tint}, ${edgeA.toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - hullRx, cy);
    ctx.quadraticCurveTo(cx - hullRx, hullTopY, cx - hullRx * 0.55, hullTopY);
    ctx.lineTo(cx + hullRx * 0.55, hullTopY);
    ctx.quadraticCurveTo(cx + hullRx, hullTopY, cx + hullRx, cy);
    ctx.lineTo(cx + hullRx * 0.82, hullBottomY);
    ctx.quadraticCurveTo(cx, hullBottomY + 26, cx - hullRx * 0.82, hullBottomY);
    ctx.closePath();
    ctx.stroke();

    // Andockringe: Patina legt sich um jede feste Verbindung.
    const mods = rs.modulesInstalled;
    const lim = Math.min(mods.length, station.maxDrawableModules);
    for (let i = 0; i < lim; i++) {
      const m = mods[i];
      if (!m || m.state !== 'docked') continue;
      const ang = ((station.padAnglesDeg[i % station.padAnglesDeg.length] ?? 0) * Math.PI) / 180;
      const dy = -Math.floor(i / station.padAnglesDeg.length) * 16;
      const px = station.cx + Math.cos(ang) * station.padDist;
      const py = station.cy + Math.sin(ang) * station.padDist * 0.62 + dy;
      ctx.strokeStyle = `rgba(${PV.tint}, ${ringA.toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(px, py, station.padRingRX - 4, station.padRingRY - 3, ang * 0.35, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(px, py, station.padRingRX - 1, station.padRingRY, ang * 0.35, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // vivid: einziges Bewegungsanteil — langsames Gleissen entlang des Decks
    // (kontinuierliche Drift, kein Puls; calm/balanced vollkommen statisch).
    if (gate.patinaGlow === 'rich' && PV.sheenAlphaVivid > 0) {
      const period = PV.sheenPeriodMs;
      const dashLen = 46;
      const gapLen = 520;
      const cycle = dashLen + gapLen;
      const offset = -((((rs.nowMs % period) / period) * cycle) % cycle);
      ctx.save();
      ctx.setLineDash([dashLen, gapLen]);
      ctx.lineDashOffset = offset;
      ctx.strokeStyle = `rgba(${PV.tint}, ${PV.sheenAlphaVivid.toFixed(3)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - hullRx * 0.62, hullTopY + 14);
      ctx.lineTo(cx + hullRx * 0.62, hullTopY + 14);
      ctx.stroke();
      ctx.restore();
    }
  }
}
