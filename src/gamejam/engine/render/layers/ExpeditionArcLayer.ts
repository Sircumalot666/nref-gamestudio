// ExpeditionArcLayer — sichtbarer Flugbogen zum Bildrand-Tor und zurück.
// Chance/Dauer sind Engine-fix (REQ-GJ-25); der Layer zeigt nur den Weg und
// eine leuchtende Countdown-Spur. Rückkunft wartet STILL (Parkposition +
// sanftes Settle-Ripple in Bewegungs-Modi) — niemals ein Popup.
// Seit Iteration 3 zudem die Andock-Feier (REQ-GJ-33): EINMALIG pro
// `arrival`-Datensatz ein 1-s-Lichtimpuls entlang der Hullkontur (kein
// Partikelsturm) plus Banner mit dem fertigen Satz aus dem Engine-Kit.
// // @req REQ-GJ-25 REQ-GJ-33

import {
  GW_COLORS,
  dockCelebration,
  expeditionPath,
  station,
} from '../../../config/jamParameters.ts';
import { senseGate } from '../senseGate.ts';
import type { RenderState } from '../../simTypes.ts';

const TAU = Math.PI * 2;
const BEZ_SCRATCH = { x: 0, y: 0 };

export class ExpeditionArcLayer {
  private hadActive = false;
  private settleUntil = 0;
  // Andock-Feier-Memo: seltenes Event, daher sind kleine Memos unkritisch;
  // heiße Pfade (jeden Frame) bleiben allokationsfrei.
  private lastRecordId: string | null = null;
  private trailBuilt = false;
  private trail = new Float64Array(0); // x,y Paare entlang der Hullkontur
  private bannerLines: string[] = ['', ''];
  private bannerLineCount = 0;

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const gate = senseGate(rs.sense);
    const ep = expeditionPath;
    const active = rs.expedition.active;
    const mx = (ep.padX + ep.gateX) / 2;
    const my = Math.min(ep.padY, ep.gateY) - ep.apexLift;

    // Pfad: gestrichelter Bogen (ruhig sichtbar, auch ohne Flug).
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(ep.padX, ep.padY);
    ctx.quadraticCurveTo(mx, my, ep.gateX, ep.gateY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pad-Markierung + Tor-Silhouette.
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ep.padX, ep.padY, 16, 6, 0, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ep.gateX, ep.gateY, 9, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.beginPath();
    ctx.moveTo(ep.gateX - 14, ep.gateY);
    ctx.lineTo(ep.gateX + 14, ep.gateY);
    ctx.stroke();

    if (rs.arrival && rs.arrival.recordId !== this.lastRecordId) {
      this.lastRecordId = rs.arrival.recordId;
      this.prepareBanner(ctx, rs.arrival.greeting);
    }
    if (rs.arrival) this.celebrateDock(ctx, rs, gate, rs.arrival);

    if (active) {
      this.hadActive = true;
      const span = Math.max(1, active.plannedReturnMs - active.launchedAtMs);
      const p = Math.max(0, Math.min(1, (rs.nowMs - active.launchedAtMs) / span));
      const tt = p < 0.5 ? p * 2 : (1 - p) * 2; // raus und wieder zurück
      const e = tt * tt * (3 - 2 * tt);

      if (gate.motion) {
        // Nachzieh-Spur (Ghostpunkte) + Countdown-Ticks vor dem Schiff.
        const ghosts = gate.particles >= 2 ? 5 : 3;
        for (let k = 1; k <= ghosts; k++) {
          const gt = Math.max(0, e - k * 0.045);
          const gp = this.bez(gt, ep, mx, my);
          ctx.fillStyle = `rgba(56, 189, 248, ${(0.3 - k * 0.05).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(gp.x, gp.y, ep.shipR * (1 - k * 0.12), 0, TAU);
          ctx.fill();
        }
        const remainMin = Math.max(0, Math.ceil((active.plannedReturnMs - rs.nowMs) / 60000));
        const ticks = Math.min(ep.minuteTicksMax, remainMin);
        for (let k = 0; k < ticks; k++) {
          const kt = Math.min(1, e + 0.08 + (k / Math.max(1, ticks)) * (1 - e) * 0.9);
          const kp = this.bez(kt, ep, mx, my);
          ctx.fillStyle = 'rgba(245, 158, 11, 0.55)';
          ctx.fillRect(kp.x - 1.5, kp.y - 1.5, 3, 3);
        }
        const sp = this.bez(e, ep, mx, my);
        ctx.fillStyle = GW_COLORS.accent;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, ep.shipR, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
        ctx.beginPath();
        ctx.arc(sp.x - 1.4, sp.y - 1.4, 1.4, 0, TAU);
        ctx.fill();
      } else {
        // calm: Schiff bleibt am Pad; Fortschritt als RUHIGER Wert.
        const remainMin = Math.max(0, Math.ceil((active.plannedReturnMs - rs.nowMs) / 60000));
        ctx.fillStyle = GW_COLORS.accent;
        ctx.beginPath();
        ctx.arc(ep.padX, ep.padY - 8, ep.shipR, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
        ctx.font = '11px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${remainMin}m`, ep.padX + 22, ep.padY - 4);
      }
    } else {
      // Rückkehr-Settle: EIN Ripple, danach Parkposition — still warten.
      if (this.hadActive) {
        this.hadActive = false;
        if (gate.motion) this.settleUntil = rs.nowMs + expeditionPath.settleMs;
      }
      if (gate.motion && rs.nowMs < this.settleUntil) {
        const p = 1 - (this.settleUntil - rs.nowMs) / expeditionPath.settleMs;
        ctx.strokeStyle = `rgba(56, 189, 248, ${(0.5 * (1 - p)).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ep.padX, ep.padY, 6 + p * 22, 0, TAU);
        ctx.stroke();
      }
      // Gelandetes Schiff wartet unbegrenzt (Stillstand, kein Bobbing).
      ctx.fillStyle = 'rgba(56, 189, 248, 0.8)';
      ctx.beginPath();
      ctx.arc(ep.padX, ep.padY - 8, ep.shipR, 0, TAU);
      ctx.fill();
      if (rs.expedition.gallery.length > 0) {
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ep.padX, ep.padY - 8, ep.shipR + 5, 0, TAU);
        ctx.stroke();
      }
    }
  }

  /**
   * Quadratic-Bezier-Punkt OHNE Allokation: schreibt in den gemeinsamen
   * Scratch (BEZ_SCRATCH) — Verbrauch nur unmittelbar nach dem Aufruf.
   */
  private bez(
    t: number,
    ep: typeof expeditionPath,
    mx: number,
    my: number,
  ): { x: number; y: number } {
    const inv = 1 - t;
    BEZ_SCRATCH.x = inv * inv * ep.padX + 2 * inv * t * mx + t * t * ep.gateX;
    BEZ_SCRATCH.y = inv * inv * ep.padY + 2 * inv * t * my + t * t * ep.gateY;
    return BEZ_SCRATCH;
  }

  // ----------------------------------------------------- Andock-Feier --------

  /**
   * Hullkontur als Punktpolylinie — EINMALIG träge berechnet (geschlossene
   * Kurve, identische Primitive wie StationLayer.hull). Danach reine Lese-
   * zugriffe im Impuls-Pfad.
   */
  private ensureTrail(): void {
    if (this.trailBuilt) return;
    this.trailBuilt = true;
    const n = dockCelebration.trailSamplePts;
    this.trail = new Float64Array(n * 2);
    const { cx, cy, hullRx, hullTopY, hullBottomY } = station;
    let curPt = 0;
    const emit = (x: number, y: number): void => {
      if (curPt >= n) return;
      const o = curPt * 2;
      this.trail[o] = x;
      this.trail[o + 1] = y;
      curPt++;
    };
    const quad = (
      ax: number, ay: number, qx: number, qy: number, bx: number, by: number, f: number,
    ): void => {
      const iv = 1 - f;
      emit(iv * iv * ax + 2 * iv * f * qx + f * f * bx, iv * iv * ay + 2 * iv * f * qy + f * f * by);
    };
    const per = Math.floor(n / 5);
    for (let f = 0; f < per; f++)
      quad(cx - hullRx, cy, cx - hullRx, hullTopY, cx - hullRx * 0.55, hullTopY, f / per);
    for (let f = 0; f < per; f++)
      emit(cx - hullRx * 0.55 + f * hullRx * 1.1, hullTopY);
    for (let f = 0; f < per; f++)
      quad(cx + hullRx * 0.55, hullTopY, cx + hullRx, hullTopY, cx + hullRx, cy, f / per);
    for (let f = 0; f < per; f++)
      emit(cx + hullRx - f * hullRx * 0.18, cy + f * (hullBottomY - cy));
    for (; curPt < n; curPt++) {
      const f = (curPt - per * 4) / Math.max(1, n - per * 4);
      quad(cx + hullRx * 0.82, hullBottomY, cx, hullBottomY + 26, cx - hullRx * 0.82, hullBottomY, f);
    }
  }

  /** Banner-Zeilen vorbereiten (nur bei neuem recordId — seltenes Event). */
  private prepareBanner(ctx: CanvasRenderingContext2D, greeting: string): void {
    const dc = dockCelebration;
    const maxL = Math.max(1, Math.min(dc.bannerMaxLines, 4));
    while (this.bannerLines.length < maxL) this.bannerLines.push('');
    for (let i = 0; i < this.bannerLines.length; i++) this.bannerLines[i] = '';

    ctx.font = '600 13px ui-sans-serif, system-ui, sans-serif';
    const words = greeting.split(' ');
    let li = 0;
    for (let wi = 0; wi < words.length; wi++) {
      const word = words[wi] ?? '';
      const cand = this.bannerLines[li] ? `${this.bannerLines[li]} ${word}` : word;
      const overflow = ctx.measureText(cand).width > dc.bannerMaxWidth;
      if (overflow && this.bannerLines[li]) {
        li++;
        if (li >= maxL) {
          // Kappe: letzte Zeile mit Auslassungspunkten schliessen.
          const last = maxL - 1;
          const prev = this.bannerLines[last] ?? '';
          this.bannerLines[last] = `${prev.trimEnd()}…`;
          break;
        }
        this.bannerLines[li] = word;
      } else {
        this.bannerLines[li] = cand;
      }
    }
    this.bannerLineCount = li + 1;
  }

  /**
   * Feier selbst: 1-s-Lichtimpuls entlang der Hull (Bewegungsmodi: Linear-
   * Travel; calm: statischer Bernsteinrahmen, kein Travel) + Banner mit dem
   * Ankunftssatz, maximal 3 s, dann still weg. Kein Partikelsturm.
   */
  private celebrateDock(
    ctx: CanvasRenderingContext2D,
    rs: RenderState,
    gate: ReturnType<typeof senseGate>,
    arrival: NonNullable<RenderState['arrival']>,
  ): void {
    const dc = dockCelebration;
    const age = rs.nowMs - arrival.atMs;
    if (age < 0 || age > dc.bannerTtlMs) return;

    // --- Lichtimpuls entlang der Hull -------------------------------------
    if (age <= dc.impulseMs) {
      this.ensureTrail();
      const p = Math.max(0, Math.min(1, age / dc.impulseMs));
      const amp = Math.sin(p * Math.PI); // sanft an- und ausgeschwollen
      if (gate.dockImpulse === 'travel-flash' && gate.motion) {
        const n = dc.trailSamplePts;
        const head = dc.trailHeadLen * n;
        const tp = p * n;
        ctx.strokeStyle = `rgba(245, 158, 11, ${(0.75 * amp).toFixed(3)})`;
        ctx.lineWidth = 3;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        const startBack = Math.max(0, tp - head);
        for (let i = Math.floor(startBack); i <= Math.floor(tp) && i < n; i++) {
          const x = this.trail[i * 2] ?? 0;
          const y = this.trail[i * 2 + 1] ?? 0;
          if (i === Math.floor(startBack)) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const hi = Math.min(n - 1, Math.floor(tp));
        ctx.fillStyle = `rgba(245, 158, 11, ${(0.5 * amp).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(this.trail[hi * 2] ?? 0, this.trail[hi * 2 + 1] ?? 0, 5, 0, TAU);
        ctx.fill();
      } else {
        // calm: statischer Rahmen — ganze Kontur einmal bernstein getönt,
        // Intensitaet klingt LINEAR ab (bewegungslos, trotzdem feierlich).
        const n = dc.trailSamplePts;
        ctx.strokeStyle = `rgba(245, 158, 11, ${(0.55 * (1 - p)).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const x = this.trail[i * 2] ?? 0;
          const y = this.trail[i * 2 + 1] ?? 0;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }

    // --- Banner (fertiger Satz aus dem Engine-Kit) --------------------------
    if (this.bannerLineCount > 0) {
      const bw = dc.bannerMaxWidth + 32;
      const lh = 20;
      const bh = this.bannerLineCount * lh + 22;
      const bx = station.cx - bw / 2;
      const by = station.hullTopY - 96 - bh;
      ctx.fillStyle = GW_COLORS.elevated;
      ctx.strokeStyle = GW_COLORS.hairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 9);
      ctx.fill();
      ctx.stroke();
      // Bernstein-Notch: knapper Feier-Akzent (echter Abschluss).
      ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
      ctx.fillRect(station.cx - 14, by + bh - 4, 28, 2);
      ctx.fillStyle = GW_COLORS.textPrimary;
      ctx.font = '600 13px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      for (let li = 0; li < this.bannerLineCount; li++) {
        ctx.fillText(this.bannerLines[li] ?? '', station.cx, by + 20 + li * lh);
      }
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
    }
  }
}
