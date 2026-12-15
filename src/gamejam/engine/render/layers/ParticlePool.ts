// Vorallozierter Partikel-/Float-Pool mit hartem Limit je Reiz-Modus.
// `calm` erzeugt gar keine bewegten Partikel (statischer Flair-Swap).

export type ParticleShape = 'spark' | 'ember' | 'dust';

export interface ParticleSlot {
  alive: boolean;
  shape: ParticleShape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  ttl: number;
  size: number;
  drag: number;
}

export interface FloatSlot {
  alive: boolean;
  text: string;
  x: number;
  y: number;
  born: number;
  ttl: number;
  tone: 'reward' | 'info';
  style: 'static' | 'rise' | 'bounce';
}

export class ParticlePool {
  readonly particles: ParticleSlot[];
  readonly floats: FloatSlot[];

  constructor(private cap: number) {
    this.particles = Array.from({ length: cap }, () => ({
      alive: false,
      shape: 'spark' as ParticleShape,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      born: 0,
      ttl: 0,
      size: 1,
      drag: 0.9,
    }));
    this.floats = Array.from({ length: 12 }, () => ({
      alive: false,
      text: '',
      x: 0,
      y: 0,
      born: 0,
      ttl: 0,
      tone: 'reward' as const,
      style: 'rise' as const,
    }));
  }

  setCap(cap: number): void {
    this.cap = cap;
  }

  spawn(shape: ParticleShape, x: number, y: number, now: number, opts: { ttl?: number; speed?: number; size?: number; dirDeg?: number; spreadDeg?: number }): void {
    if (this.cap <= 0) return;
    const slot = this.particles.find((p) => !p.alive);
    if (!slot) return;
    const spd = opts.speed ?? 60;
    const dir = ((opts.dirDeg ?? -90) + ((opts.spreadDeg ?? 30) * (Math.random() * 2 - 1))) * (Math.PI / 180);
    slot.alive = true;
    slot.shape = shape;
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(dir) * spd * (0.5 + Math.random() * 0.8);
    slot.vy = Math.sin(dir) * spd * (0.5 + Math.random() * 0.8);
    slot.born = now;
    slot.ttl = opts.ttl ?? 700;
    slot.size = opts.size ?? 2;
    slot.drag = shape === 'dust' ? 0.86 : 0.94;
  }

  spawnFloat(text: string, x: number, y: number, now: number, tone: 'reward' | 'info', style: 'static' | 'rise' | 'bounce'): void {
    const slot = this.floats.find((f) => !f.alive) ?? this.floats[0];
    slot.alive = true;
    slot.text = text;
    slot.x = x;
    slot.y = y;
    slot.born = now;
    slot.ttl = style === 'static' ? 2600 : 1400;
    slot.tone = tone;
    slot.style = style;
  }

  update(now: number, dtSec: number, motionAllowed: boolean): void {
    for (const p of this.particles) {
      if (!p.alive) continue;
      if (now - p.born >= p.ttl) {
        p.alive = false;
        continue;
      }
      if (motionAllowed) {
        p.x += p.vx * dtSec;
        p.y += p.vy * dtSec;
        const d = Math.pow(p.drag, dtSec * 60);
        p.vx *= d;
        p.vy *= d;
      }
    }
    for (const f of this.floats) {
      if (!f.alive) continue;
      if (now - f.born >= f.ttl) {
        f.alive = false;
      } else if (motionAllowed && f.style !== 'static') {
        const t = (now - f.born) / f.ttl;
        if (f.style === 'rise') {
          f.y -= 26 * dtSec;
        } else {
          f.y -= 34 * dtSec * (1 - t) * (t < 0.35 ? 1.6 : 0.6);
        }
      }
    }
  }

  clear(): void {
    for (const p of this.particles) p.alive = false;
    for (const f of this.floats) f.alive = false;
  }

  draw(ctx: CanvasRenderingContext2D, now: number, palette: { accent: string; reward: string; textSecondary: string }): void {
    for (const p of this.particles) {
      if (!p.alive) continue;
      const t = (now - p.born) / p.ttl;
      const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = p.shape === 'ember' ? palette.reward : palette.accent;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = '600 15px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const f of this.floats) {
      if (!f.alive) continue;
      const t = (now - f.born) / f.ttl;
      const alpha = f.style === 'static' ? (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3) : 1 - t;
      const dip = f.style === 'bounce' && t < 0.3 ? Math.sin((t / 0.3) * Math.PI) * 6 : 0;
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.fillStyle = f.tone === 'reward' ? palette.reward : palette.textSecondary;
      ctx.fillText(f.text, f.x, f.y - dip);
    }
    ctx.globalAlpha = 1;
  }
}
