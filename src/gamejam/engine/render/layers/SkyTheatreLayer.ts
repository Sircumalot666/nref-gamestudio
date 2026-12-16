// SkyTheatreLayer — Himmelstheater (Iteration 4, K2e): Milchstraszenband aus
// drei geschichteten Bogenschaermen (deterministische Punktwolken), Stern-
// funken ohne Quadratpixel, Horizon-Airglow und der Meteorabend als reine
// Gabe — deterministisch ueber den Abend verteilt, OHNE Countdown und ohne
// Verlustfenster. Die Tagesphase (skyClock) steer Palette und Hoehe des
// Bands. In `calm` ist alles statisch (Metereoren einfrieren als Tableau).
// // @req REQ-GJ-40

import {
  skyTheatre,
  VIEW_H,
  VIEW_W,
} from '../../../config/jamParameters.ts';
import { hashInt, hashString, mulberry32 } from '../../rng.ts';
import { dateKeyOf, dayFraction } from '../../systems/worldMemory.ts';
import { senseGate } from '../senseGate.ts';
import type { RenderState } from '../../simTypes.ts';

const ST = skyTheatre;
const DEG = Math.PI / 180;

export class SkyTheatreLayer {
  private ribbons: Float64Array[] = [];
  private stars: Float64Array;
  private airGlowCache = new Map<string, CanvasGradient>();

  constructor() {
    const rnd = mulberry32(0x51ce7a);
    for (let k = 0; k < ST.ribbonCount; k++) {
      const arr = new Float64Array(ST.dotCountPerRibbon * 3);
      for (let i = 0; i < ST.dotCountPerRibbon; i++) {
        arr[i * 3] = rnd() * 1.16 - 0.08; // Bahnparameter 0..1 (mit Rand)
        arr[i * 3 + 1] = rnd(); // Tiefenstaffel
        arr[i * 3 + 2] = 0.8 + rnd() * 1.5; // Punktradius
      }
      this.ribbons.push(arr);
    }
    this.stars = new Float64Array(ST.starCount * 5);
    for (let i = 0; i < ST.starCount; i++) {
      this.stars[i * 5] = rnd() * VIEW_W;
      this.stars[i * 5 + 1] = rnd() * VIEW_H * 0.5;
      this.stars[i * 5 + 2] = 0.8 + rnd() * 1.1;
      this.stars[i * 5 + 3] = i % ST.twinkleEveryNth === 0 ? 1 : 0;
      this.stars[i * 5 + 4] = rnd() * 26;
    }
  }

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const gate = senseGate(rs.sense);
    const phase = rs.worldView?.skyPhase ?? 'nacht';
    const due = rs.worldView?.meteorEveningDue ?? false;
    const yc = ST.bandCenterY[phase];
    const alphaMul = ST.bandAlpha[phase];
    const dotTint = ST.dotTints[phase];
    const bbTint = ST.backboneTints[phase];
    const slope = Math.tan(ST.bandTiltDeg * DEG);

    // Bogenschaeme: je Lage eine weiche Rueckrat-Kurve plus Punktwolke.
    for (let k = 0; k < this.ribbons.length; k++) {
      const arr = this.ribbons[k]!;
      const yk = yc + k * ST.ribbonGapY;
      ctx.strokeStyle = `rgba(${bbTint}, ${(0.045 * alphaMul).toFixed(3)})`;
      ctx.lineWidth = 30;
      ctx.beginPath();
      ctx.moveTo(-60, yk - 60 * slope);
      ctx.quadraticCurveTo(VIEW_W / 2, yk + 16, VIEW_W + 60, yk + (VIEW_W + 60) * slope);
      ctx.stroke();
      ctx.strokeStyle = `rgba(${bbTint}, ${(0.07 * alphaMul).toFixed(3)})`;
      ctx.lineWidth = 12;
      ctx.stroke();

      ctx.fillStyle = `rgba(${dotTint}, 1)`;
      for (let i = 0; i < ST.dotCountPerRibbon; i++) {
        const s = arr[i * 3] ?? 0;
        const depth = arr[i * 3 + 1] ?? 0.5;
        const r = arr[i * 3 + 2] ?? 1;
        const x = s * (VIEW_W + 120) - 60;
        const y = yk + x * slope + Math.sin(s * Math.PI) * 14 - 8;
        ctx.globalAlpha = (0.1 + depth * 0.3) * alphaMul;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Sternfunkeln: vivid funkelt ein Subset sanft, balanced steht hell,
    // calm steht gedimmt — niemals Quadrate, immer runde Lichtpunkte.
    for (let i = 0; i < ST.starCount; i++) {
      const x = this.stars[i * 5] ?? 0;
      const y = this.stars[i * 5 + 1] ?? 0;
      const r = this.stars[i * 5 + 2] ?? 1;
      const tw = (this.stars[i * 5 + 3] ?? 0) === 1;
      const hue = this.stars[i * 5 + 4] ?? 0;
      let a = 0.35 + (hue / 26) * 0.35;
      if (gate.skyTheatre === 'alive' && tw) {
        a *= 0.55 + 0.45 * Math.sin(rs.nowMs * 0.0016 + i * 1.9);
      } else if (gate.skyTheatre === 'still') {
        a *= 0.55;
      }
      ctx.fillStyle = `hsla(${214 + hue}, 60%, 88%, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Horizon-Airglow: dezenter Verlaufssaum ueber dem Rumphorizont.
    this.airGlow(ctx, phase);

    if (due) this.meteors(ctx, rs, gate.meteors);
  }

  // ------------------------------------------------------------ Interna -----

  private airGlow(ctx: CanvasRenderingContext2D, phase: keyof typeof ST.airGlowAlpha): void {
    const a = ST.airGlowAlpha[phase];
    if (a <= 0) return;
    let g = this.airGlowCache.get(phase);
    if (!g) {
      g = ctx.createLinearGradient(0, ST.airGlowY - 44, 0, ST.airGlowY + 44);
      g.addColorStop(0, 'rgba(94, 234, 212, 0)');
      g.addColorStop(0.5, `rgba(94, 234, 212, ${a})`);
      g.addColorStop(1, 'rgba(94, 234, 212, 0)');
      this.airGlowCache.set(phase, g);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, ST.airGlowY - 44, VIEW_W, 88);
  }

  private meteors(
    ctx: CanvasRenderingContext2D,
    rs: RenderState,
    mode: 'frozen' | 'held' | 'streaming',
  ): void {
    const frac = dayFraction(rs.nowMs);
    const key = dateKeyOf(rs.nowMs);
    for (let i = 0; i < ST.meteorCount; i++) {
      const win = ST.meteorWindows[i];
      if (!win) continue;
      let u: number;
      let alpha: number;
      if (mode === 'frozen') {
        u = ST.meteorFrozenUFraction; // calm: eingefrorenes Tableau, kein Takt
        alpha = 0.5;
      } else {
        u = (frac - win.start) / win.span;
        if (u <= 0 || u >= 1) continue;
        alpha = mode === 'held' ? 0.7 : 1;
      }
      const seed = hashString(`${key}-${i}`);
      const dirX = hashInt(seed, 5) < 0.5 ? -1 : 1;
      const startY = 60 + hashInt(seed, 7) * 170;
      const descend = 220 + hashInt(seed, 9) * 120;
      const len = ST.meteorLenPx * (0.8 + hashInt(seed, 11) * 0.4);
      const startX = dirX > 0 ? -80 : VIEW_W + 80;
      const endX = dirX > 0 ? VIEW_W + 80 : -80;
      const hx = startX + (endX - startX) * u;
      const hy = startY + descend * u;

      ctx.strokeStyle = `rgba(241, 245, 249, ${(0.5 * alpha).toFixed(3)})`;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - dirX * len * 0.55, hy - len * 0.28);
      ctx.stroke();
      ctx.strokeStyle = `rgba(214, 197, 255, ${(0.65 * alpha).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx - dirX * len * 0.3, hy - len * 0.15);
      ctx.stroke();
      ctx.fillStyle = `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(hx, hy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineCap = 'butt';
  }
}
