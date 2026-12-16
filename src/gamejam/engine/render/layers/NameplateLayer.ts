// NameplateLayer — diegetische Mini-Namensschilder an den stabilen
// Arbeitsplatz-Ankern der Crew (REQ-GJ-31, Auflage 3). DAUERHAFT sichtbar in
// jedem Reiz-Modus (kein Ein/Ausblenden als Zustand — nur das EINMALige
// Erscheinen in balanced/vivid faded weich ein). Werkel-Marker (dezent cyan)
// nur in Bewegungsmodi; calm bleibt vollkommen still und leicht gedaempft.
// Positionen ausschliesslich aus workAnchors.stagePoints (jamParameters).
// // @req REQ-GJ-31

import {
  GW_COLORS,
  nameplate,
  workAnchors,
} from '../../../config/jamParameters.ts';
import { senseGate } from '../senseGate.ts';
import type { RenderState } from '../../simTypes.ts';

const TAU = Math.PI * 2;

interface AnchorRun {
  stamp: number;
  count: number;
}

export class NameplateLayer {
  private frameStamp = 0;
  private runs = new Map<string, AnchorRun>();
  private firstSeen = new Map<number, number>();

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const gate = senseGate(rs.sense);
    const crew = rs.crew;
    if (!crew || crew.length === 0) return;

    this.frameStamp++;
    const np = nameplate;
    ctx.font = `600 ${np.fontPx}px ui-sans-serif, system-ui, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < crew.length; i++) {
      const m = crew[i];
      if (!m) continue;
      const pt =
        (workAnchors.stagePoints as Record<string, { x: number; y: number }>)[m.workAnchorId] ??
        (workAnchors.stagePoints as Record<string, { x: number; y: number }>)[workAnchors.fallback];
      if (!pt) continue;

      // Deterministischer Stapel-Slot je Anker (gleicher Rahmen, naechster Frame resettet).
      let run = this.runs.get(m.workAnchorId);
      if (!run || run.stamp !== this.frameStamp) {
        if (this.runs.size > 32) this.pruneRuns();
        run = { stamp: this.frameStamp, count: 0 };
        this.runs.set(m.workAnchorId, run);
      }
      const occ = run.count++;

      let appear = 1;
      if (gate.nameplates !== 'static-muted') {
        let seen = this.firstSeen.get(m.id);
        if (seen === undefined) {
          if (this.firstSeen.size > 96) this.pruneSeen();
          seen = rs.nowMs;
          this.firstSeen.set(m.id, seen);
        }
        const dt = rs.nowMs - seen;
        if (dt < np.fadeInMs) appear = dt / np.fadeInMs;
      }

      const bob =
        gate.nameplates === 'breathing'
          ? Math.sin((rs.nowMs / np.bobPeriodMs) * TAU) * np.bobAmplitudePx
          : 0;

      const tw = ctx.measureText(m.name).width;
      const w = tw + np.padX * 2;
      const x = pt.x - w / 2 + (occ >= np.stackMax ? np.stackDy : 0);
      const y = pt.y - np.leaderLen - np.height - occ * np.stackDy + bob;

      ctx.globalAlpha = appear * (gate.nameplates === 'static-muted' ? np.calmFillAlpha : 1);

      // Halteleine zum Ankerpunkt (klein, ruhig).
      ctx.strokeStyle = GW_COLORS.hairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x, pt.y - np.leaderLen);
      ctx.stroke();

      // Platte: Card-Token + Hairline-Rand (kein Glas-Overkill).
      ctx.fillStyle = GW_COLORS.card;
      ctx.strokeStyle = GW_COLORS.hairline;
      ctx.beginPath();
      ctx.roundRect(x, y, w, np.height, np.radius);
      ctx.fill();
      ctx.stroke();

      // Name: Primaertext, klar lesbar.
      ctx.fillStyle = GW_COLORS.textPrimary;
      ctx.fillText(m.name, x + np.padX, y + np.height / 2 + 0.5);

      // Werkel-Marker: dezent, nur arbeitend, nie in calm.
      if (gate.nameplates !== 'static-muted' && m.phase === 'working') {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.8)';
        ctx.beginPath();
        ctx.arc(x + w - np.markerDotR - 3, y + np.height / 2, np.markerDotR, 0, TAU);
        ctx.fill();
      }

      ctx.globalAlpha = 1;
    }

    // Text-Zustand restaurieren (Layers teilen sich einen Context-Zustand).
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
  }

  private pruneRuns(): void {
    for (const [k, r] of this.runs) {
      if (r.stamp !== this.frameStamp) this.runs.delete(k);
    }
  }

  private pruneSeen(): void {
    // Aelteste Haelfte entfernen (Mitglieder verschwinden praktisch nie; Guard gegen Leak).
    let removed = 0;
    const target = Math.floor(this.firstSeen.size / 2);
    for (const k of this.firstSeen.keys()) {
      if (removed++ >= target) break;
      this.firstSeen.delete(k);
    }
  }
}
