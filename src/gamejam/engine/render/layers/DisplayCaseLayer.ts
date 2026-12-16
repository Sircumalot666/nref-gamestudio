// DisplayCaseLayer — beleuchtete Vitrine unten rechts: Galerie-Eintraege
// (Fund UND Leerlauf gleichrangig), Gruendungs-Plaketten der Migration,
// unentdeckte Plaetze als Umriss-Silhouetten. Relikte glimmen INDIVIDUELL
// nach Rang (Schlicht/Schimmer/Gold — Goldschimmer nur vivid, dezent);
// unabgeholte Funds pulsieren sanft Bernstein (calm: statischer Rahmen).
// Die Fundchance jedes Eintrags bleibt dauerhaft ablesbar (%-Microprint).
// // @req REQ-GJ-25 REQ-GJ-29

import { GW_COLORS, displayCase } from '../../../config/jamParameters.ts';
import { senseGate } from '../senseGate.ts';
import type { GalleryEntry, RenderState } from '../../simTypes.ts';

const TAU = Math.PI * 2;

export class DisplayCaseLayer {
  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const gate = senseGate(rs.sense);
    const dc = displayCase;

    // Gehaeuse: Karte + Hairline + Glasdiagonale (statisch).
    ctx.fillStyle = GW_COLORS.card;
    ctx.strokeStyle = GW_COLORS.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(dc.x, dc.y, dc.w, dc.h, 10);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.beginPath();
    ctx.moveTo(dc.x + dc.w * 0.16, dc.y + 6);
    ctx.lineTo(dc.x + dc.w * 0.34, dc.y + dc.h - 6);
    ctx.stroke();

    // Lichtleiste oben: weicher Falllicht-Keil (statisch, sehr niedrig).
    const strip = ctx.createLinearGradient(0, dc.y, 0, dc.y + dc.h * 0.55);
    strip.addColorStop(0, 'rgba(241, 245, 249, 0.10)');
    strip.addColorStop(1, 'rgba(241, 245, 249, 0)');
    ctx.fillStyle = strip;
    ctx.fillRect(dc.x + 8, dc.y + 4, dc.w - 16, dc.h * 0.55);

    const cells = dc.cols * dc.rows;
    const cellW = (dc.w - 24) / dc.cols;
    const cellH = (dc.h - 34) / dc.rows;

    // Plakettenzellen links: Migrierte Sterne als Gravur-Punkte.
    const plaq = rs.plaques;
    for (let pi = 0; pi < dc.plaqueCells; pi++) {
      const cxp = dc.x + 12 + (pi % dc.cols) * cellW + cellW / 2;
      const cyp = dc.y + 20 + Math.floor(pi / dc.cols) * cellH + cellH / 2;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cxp, cyp, Math.min(cellW, cellH) * 0.26, 0, TAU);
      ctx.stroke();
      const p = plaq[pi];
      const pips = p ? Math.min(8, p.stars) : 0;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      for (let k = 0; k < pips; k++) {
        const aa = (k / Math.max(1, pips)) * TAU - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(cxp + Math.cos(aa) * 7, cyp + Math.sin(aa) * 7, 1.3, 0, TAU);
        ctx.fill();
      }
    }

    // Galeriezellen: chronologisches Ende passt in den Rest-Raster.
    const galCells = cells - dc.plaqueCells;
    const gal = rs.expedition.gallery;
    const start = Math.max(0, gal.length - galCells);
    for (let ci = 0; ci < galCells; ci++) {
      const slot = dc.plaqueCells + ci;
      const col = slot % dc.cols;
      const row = Math.floor(slot / dc.cols);
      const ccx = dc.x + 12 + col * cellW + cellW / 2;
      const ccy = dc.y + 20 + row * cellH + cellH / 2;
      const entry: GalleryEntry | undefined = gal[start + ci];

      if (!entry) {
        // Unentdeckt: Haarlinien-Umriss (Neugier ohne Druck).
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.setLineDash([3, 4]);
        ctx.beginPath();
        ctx.moveTo(ccx - 8, ccy + 6);
        ctx.lineTo(ccx, ccy - 8);
        ctx.lineTo(ccx + 8, ccy + 6);
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
        continue;
      }

      if (entry.outcome === 'empty') {
         // Leerlauf: gleichrangiges Kiesel-Silhouette (kein Mindermal).
        ctx.fillStyle = 'rgba(148, 163, 184, 0.3)';
        ctx.beginPath();
        ctx.ellipse(ccx, ccy, 9, 6, 0.3, 0, TAU);
        ctx.fill();
      } else {
        this.relic(ctx, rs, gate, entry, ccx, ccy);
      }

      // Dauerhafte Chance-Angabe (%) — Transparenz auch in der Vitrine.
      ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.font = '9px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(entry.chanceAtLaunch * 100)}%`, ccx, ccy + 16);
    }
  }

  private relic(
    ctx: CanvasRenderingContext2D,
    rs: RenderState,
    gate: ReturnType<typeof senseGate>,
    entry: GalleryEntry,
    x: number,
    y: number,
  ): void {
    const rank = entry.relicRank ?? 1;
    const s = 7 + rank * 1.6;

    // Glueh-Wesen (REQ-GJ-32): Profil aus relic.glowTier (1 kuehle Kerze,
    // 2 warme Lampe, 3 Bernstein-Halo — AMBER NUR hier legitim). Legacy-
    // Eintraege ohne Identitaet fallen deterministisch auf den Rang zurueck.
    const tier = entry.relic ? entry.relic.glowTier : (rank as 1 | 2 | 3);
    const glowCol =
      tier === 1 ? '148, 163, 184' : '245, 158, 11';
    const glowA = tier === 1 ? 0.26 : tier === 2 ? 0.4 : 0.55;

    // Reiz-Matrix: 0 statisch | 1 sanftes Glimmen | 2 dezent lebendig.
    const breathe =
      gate.relicGlow === 0
        ? 1
        : gate.relicGlow === 1
          ? 0.9 + 0.1 * Math.sin(rs.nowMs / 900 + tier)
          : 0.85 + 0.15 * Math.sin(rs.nowMs / 640 + tier);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, s * 2.4);
    rg.addColorStop(0, `rgba(${glowCol}, ${(glowA * breathe).toFixed(3)})`);
    rg.addColorStop(1, `rgba(${glowCol}, 0)`);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, s * 2.4, 0, TAU);
    ctx.fill();

    // Edelstein-Koerper (Rhombus).
    ctx.fillStyle = tier === 1 ? 'rgba(224, 242, 254, 0.9)' : 'rgba(253, 230, 138, 0.92)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.lineTo(x + s * 0.8, y);
    ctx.lineTo(x, y + s);
    ctx.lineTo(x - s * 0.8, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Halo-Schimmer: wandernde Spiegellinie NUR vivider Stufe (dezent).
    if (gate.relicGlow >= 2 && tier === 3) {
      const t = (rs.nowMs % 2600) / 2600;
      const hx = x - s + t * s * 2;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.lineTo(x + s * 0.8, y);
      ctx.lineTo(x, y + s);
      ctx.lineTo(x - s * 0.8, y);
      ctx.closePath();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx - 2, y - s);
      ctx.lineTo(hx + 2, y + s);
      ctx.stroke();
      ctx.restore();
    }

    // Unabgeholt: sanfter Bernsteinton (Aufmerksamkeit, kein Druck);
    // calm zeigt einen statisch hellen Rahmen statt Puls.
    if (!entry.claimed) {
      const a = gate.motion ? 0.45 + 0.3 * Math.sin(rs.nowMs / 700) : 0.75;
      ctx.strokeStyle = `rgba(245, 158, 11, ${a.toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y, s + 5, 0, TAU);
      ctx.stroke();
    }

    // Herkunfts-Zeile als Mini-Caption unterm Podest (<= 40 Zeichen, sonst
    // Auslassungspunkte). KEINE Rang-Nummern, keine Zaehler — nur Identitaet.
    const origin = entry.relic ? entry.relic.originLine : '';
    if (origin) {
      const cap =
        origin.length > displayCase.captionMaxChars
          ? `${origin.slice(0, displayCase.captionMaxChars - 1)}…`
          : origin;
      ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
      ctx.font = '8.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(cap, x, y + 27);
    }
  }
}
