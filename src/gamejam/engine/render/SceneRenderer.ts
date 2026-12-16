// SceneRenderer — Layer-Orchestrierung des AUSSENPOSTEN-Dioramas, Letterbox
// 1600x900, DPR-Cap 2, Screenshake und Clip auf die virtuelle Buehne.
// Alt-Layer (Mountain/Dome/Core) sind build-seitig eliminiert; die Szene
// komponiert Station + Orbit + Juice hinter dem zentralen senseGate.

import { VIEW_H, VIEW_W, GW_COLORS, filmGrain } from '../../config/jamParameters.ts';
import type { RenderState, SimView } from '../simTypes.ts';
import { StationLayer } from './layers/StationLayer.ts';
import { DebrisOrbitLayer } from './layers/DebrisOrbitLayer.ts';
import { TractorBeamLayer } from './layers/TractorBeamLayer.ts';
import { GrowSiteLayer } from './layers/GrowSiteLayer.ts';
import { ExpeditionArcLayer } from './layers/ExpeditionArcLayer.ts';
import { DisplayCaseLayer } from './layers/DisplayCaseLayer.ts';
import { ForgeGlowLayer } from './layers/ForgeGlowLayer.ts';
import { TransportLayer } from './layers/TransportLayer.ts';
import { AnchorUiLayer } from './layers/AnchorUiLayer.ts';
import { NameplateLayer } from './layers/NameplateLayer.ts';
import { SkyTheatreLayer } from './layers/SkyTheatreLayer.ts';
import { PatinaLayer } from './layers/PatinaLayer.ts';
import { CrewBodyLayer } from './layers/CrewBodyLayer.ts';

export class SceneRenderer {
  private station = new StationLayer();
  private debris = new DebrisOrbitLayer();
  private tractor = new TractorBeamLayer();
  private growSite = new GrowSiteLayer();
  private expArc = new ExpeditionArcLayer();
  private displayCase = new DisplayCaseLayer();
  private forgeGlow = new ForgeGlowLayer();
  private transport = new TransportLayer();
  private anchors = new AnchorUiLayer();
  private nameplates = new NameplateLayer();
  // --- Iteration 4, K2: Verkoerperung + Atmosphaere (REQ-GJ-34/35/37/40) ---
  private skyTheatre = new SkyTheatreLayer();
  private patina = new PatinaLayer();
  private crewBodies = new CrewBodyLayer();
  private deepVig: CanvasGradient | null = null;
  private grainTile: HTMLCanvasElement | null = null;
  private grainPattern: CanvasPattern | null = null;
  private grainDpr = 0;
  private view: SimView = { scale: 1, ox: 0, oy: 0, w: VIEW_W, h: VIEW_H };
  private dpr = 1;

  layout(view: SimView, dpr: number): void {
    this.view = view;
    this.dpr = dpr;
  }

  render(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const { view, dpr } = this;

    // Balken/Grundflaeche im Geraetetraum.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = GW_COLORS.bgVoid;
    ctx.fillRect(0, 0, Math.ceil(view.w * dpr), Math.ceil(view.h * dpr));

    // Screenshake (Betrag je Reiz-Modus, im Renderer gedampft).
    const mag = rs.shakeMag;
    const shx = mag > 0 ? Math.sin(rs.nowMs / 24) * mag : 0;
    const shy = mag > 0 ? Math.cos(rs.nowMs / 31) * mag * 0.6 : 0;

    ctx.setTransform(
      dpr * view.scale,
      0,
      0,
      dpr * view.scale,
      dpr * (view.ox + shx * view.scale),
      dpr * (view.oy + shy * view.scale),
    );

    ctx.save();
    ctx.beginPath();
    ctx.rect(shx > 0 ? -shx : 0, 0, VIEW_W, VIEW_H);
    ctx.clip();

    this.debris.drawBehind(ctx, rs);
    this.skyTheatre.draw(ctx, rs); // @req REQ-GJ-40 — Himmel hinter allem
    this.station.draw(ctx, rs);
    this.patina.draw(ctx, rs); // @req REQ-GJ-34 — goldene Patina auf dem Rumpf
    this.growSite.draw(ctx, rs);
    this.forgeGlow.draw(ctx, rs);
    this.expArc.draw(ctx, rs);
    this.debris.drawFront(ctx, rs);
    this.tractor.draw(ctx, rs);
    this.displayCase.draw(ctx, rs);
    this.transport.draw(ctx, rs);
    this.crewBodies.draw(ctx, rs); // @req REQ-GJ-35 — Koerper vor Mobiliar
    rs.pool.draw(ctx, rs.nowMs, {
      accent: GW_COLORS.accent,
      reward: GW_COLORS.reward,
      textSecondary: GW_COLORS.textSecondary,
    });
    this.anchors.draw(ctx, rs);
    this.nameplates.draw(ctx, rs); // @req REQ-GJ-31 — Schilder ueber der Szene
    this.deepVignette(ctx); // @req REQ-GJ-37 — sichtbar ausgezogene Vignette

    ctx.restore();

    this.drawFilmGrain(ctx, dpr); // @req REQ-GJ-37 — statisch, DPR-fest, einmal gerechnet

    if (rs.debugVisible) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.font = '12px ui-monospace, monospace';
      ctx.fillStyle = GW_COLORS.textSecondary;
      ctx.textAlign = 'left';
      const lines = [
        `fps ${rs.fps}`,
        `sterne ${rs.stars.length} · brocken ${rs.chunks.length} · drohnen ${rs.drones.length}`,
        `stufe ${rs.ignitionStage} · kombostufe ${rs.comboStep}`,
      ];
      lines.forEach((line, i) => ctx.fillText(line, 12 * dpr, (18 + i * 16) * dpr));
    }
  }

  /** Radiale Abdunklung an den Raendern — Chiaroscuro-Rahmen, statisch. */
  private deepVignette(ctx: CanvasRenderingContext2D): void {
    if (!this.deepVig) {
      const g = ctx.createRadialGradient(
        VIEW_W / 2,
        VIEW_H / 2,
        VIEW_H * 0.36,
        VIEW_W / 2,
        VIEW_H / 2,
        VIEW_H * 0.94,
      );
      g.addColorStop(0, 'rgba(6, 9, 15, 0)');
      g.addColorStop(1, 'rgba(6, 9, 15, 0.5)');
      this.deepVig = g;
    }
    ctx.fillStyle = this.deepVig;
    ctx.fillRect(-40, -40, VIEW_W + 80, VIEW_H + 80);
  }

  /**
   * Filmkorn: Kachel EINMAL vorgerechnet (je DPR), dann als Muster gelegt —
   * statisch in allen Reiz-Modi, DPR-fest, keine Pro-Frame-Allokation.
   */
  private drawFilmGrain(ctx: CanvasRenderingContext2D, dpr: number): void {
    if (typeof document === 'undefined') return; // exotic environments defensively skippen
    if (this.grainDpr !== dpr || !this.grainTile || !this.grainPattern) {
      const size = Math.ceil(filmGrain.tileCssPx * dpr);
      const tile = document.createElement('canvas');
      tile.width = size;
      tile.height = size;
      const tctx = tile.getContext('2d');
      if (!tctx) return;
      const img = tctx.createImageData(size, size);
      const data = img.data;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 118 + Math.floor(Math.random() * 74);
        data[i] = lum;
        data[i + 1] = lum;
        data[i + 2] = lum;
        data[i + 3] = Math.random() < 0.5 ? 14 : 0;
      }
      tctx.putImageData(img, 0, 0);
      const pattern = ctx.createPattern(tile, 'repeat');
      if (!pattern) return;
      this.grainTile = tile;
      this.grainPattern = pattern;
      this.grainDpr = dpr;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = filmGrain.alpha;
    ctx.fillStyle = this.grainPattern;
    ctx.fillRect(0, 0, Math.ceil(this.view.w * dpr), Math.ceil(this.view.h * dpr));
    ctx.globalAlpha = 1;
  }
}
