// SceneRenderer — Layer-Orchestrierung des AUSSENPOSTEN-Dioramas, Letterbox
// 1600x900, DPR-Cap 2, Screenshake und Clip auf die virtuelle Buehne.
// Alt-Layer (Mountain/Dome/Core) sind build-seitig eliminiert; die Szene
// komponiert Station + Orbit + Juice hinter dem zentralen senseGate.

import { VIEW_H, VIEW_W, GW_COLORS } from '../../config/jamParameters.ts';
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
    this.station.draw(ctx, rs);
    this.growSite.draw(ctx, rs);
    this.forgeGlow.draw(ctx, rs);
    this.expArc.draw(ctx, rs);
    this.debris.drawFront(ctx, rs);
    this.tractor.draw(ctx, rs);
    this.displayCase.draw(ctx, rs);
    this.transport.draw(ctx, rs);
    rs.pool.draw(ctx, rs.nowMs, {
      accent: GW_COLORS.accent,
      reward: GW_COLORS.reward,
      textSecondary: GW_COLORS.textSecondary,
    });
    this.anchors.draw(ctx, rs);
    this.nameplates.draw(ctx, rs); // @req REQ-GJ-31 — Schilder ueber der Szene

    ctx.restore();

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
}
