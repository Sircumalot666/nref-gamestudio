// StationLayer — Szenerie-Swap „AUSSENPOSTEN“: warmer Raumstations-Diorama
// statt Berg/Observatorium. Enthaelt Backdrop (Weltraum-Gradient, ferne
// Planeten-Silhouetten, Sternfeld), Rumpf mit Fenstern (Waerme NUR durch
// echte Abschluesse), sanft blinkende Antenne, rotierende Positionslichter,
// Andockpads mit Modul-Wachstum (Geruest → Bau → angedockt), Herz-Sichtluke,
// Fokusring sowie die funktionalen Anker Luke/Mast/Spiegel.
// Verhalten-Gate ausschliesslich via senseGate(). // @req REQ-GJ-23 REQ-GJ-24

import {
  ANCHOR_CORE,
  ANCHOR_HATCH,
  ANCHOR_LANTERN,
  ANCHOR_MIRROR,
  bioArch,
  GW_COLORS,
  keyLightCfg,
  SENSE_PROFILES,
  VIEW_H,
  VIEW_W,
  expeditionPath,
  forgeSlab,
  modules,
  scene,
  station,
} from '../../../config/jamParameters.ts';
import { breatheScale, moodWeight } from '../../systems/coreMood.ts';
import { hashInt, hashString, mulberry32 } from '../../rng.ts';
import { senseGate } from '../senseGate.ts';
import type { RenderState, StationModule } from '../../simTypes.ts';

const TAU = Math.PI * 2;
const WINDOW_TOTAL = station.windowCols * station.windowRows;

/** Warme Fensterfarbe (Bernstein, statisch erlaubt — Animation nur mit Salienz). */
const WIN_WARM = '245, 158, 11';
const WIN_COOL = '148, 163, 184';

export class StationLayer {
  private dust: Float64Array;
  private skyGrad: CanvasGradient | null = null;
  private nebulaGrad: CanvasGradient | null = null;
  private calmAura: CanvasGradient | null = null;
  // Start-Beleuchtung (REQ-GJ-31): einmal erzeugte Verlaeufe, statisch in ALLEN Modi.
  private ceilGrad: CanvasGradient | null = null;
  private fallGrad: CanvasGradient | null = null;
  private padGrad: CanvasGradient | null = null;
  private coneGrad: CanvasGradient | null = null;
  private vigGrad: CanvasGradient | null = null;
  // --- K2-Zusaetze: Bio-Architektur-Jitter + Key-Licht-Stufen (REQ-GJ-35/37) ---
  private jitMap = new Map<string, [number, number, number]>();
  private lastKeyStage: string | null = null;
  private cerGrad: CanvasGradient | null = null;
  private hcGrad: CanvasGradient | null = null;

  constructor() {
    const rnd = mulberry32(0xaefe11);
    const n = 110;
    this.dust = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) {
      this.dust[i * 3] = rnd() * (VIEW_W + 80) - 40;
      this.dust[i * 3 + 1] = rnd() * VIEW_H * 0.78;
      this.dust[i * 3 + 2] = 0.5 + rnd() * 1.3;
    }
  }

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const gate = senseGate(rs.sense);
    this.backdrop(ctx, rs, gate);
    this.constellation(ctx, rs, gate);
    this.startAmbience(ctx); // @req REQ-GJ-31 — statisches Kaltstart-Licht
    this.hull(ctx);
    this.windows(ctx, rs, gate);
    this.antenna(ctx, rs, gate);
    this.positionLights(ctx, rs, gate);
    this.dockPads(ctx, rs, gate);
    this.keyLight(ctx, rs, gate); // @req REQ-GJ-37 — statische Licht-Stufe
    this.commDish(ctx, rs);
    this.hatchAndTether(ctx, rs);
    this.heartViewport(ctx, rs, gate);
    this.onboardingGlyph(ctx, rs);
  }

  // ---------------------------------------------------- Start-Beleuchtung -----

  /**
   * Kuehle Atelier-Ruhelage (REQ-GJ-31): Decken-Sweep, Falllicht, Landeplatz-
   * Spot, Rampenkegel und Eckenschutz — alles einmal gecachte statische
   * Verlaeufe, in jedem Reiz-Modus identisch (Beleuchtung ist keine Animation).
   * Farben strikt Tokenfamilie: Slate-weiss, Cyan-Funktionslicht, kein Violett.
   */
  private startAmbience(ctx: CanvasRenderingContext2D): void {
    const sl = scene.startLight;
    const { cx, cy, hullBottomY } = station;

    if (!this.ceilGrad) {
      const g = ctx.createRadialGradient(cx, cy - 190, 40, cx, cy - 190, sl.ceilingLiftR);
      g.addColorStop(0, `rgba(241, 245, 249, ${sl.ceilingLiftAlpha})`);
      g.addColorStop(1, 'rgba(241, 245, 249, 0)');
      this.ceilGrad = g;
    }
    ctx.fillStyle = this.ceilGrad;
    ctx.fillRect(cx - sl.ceilingLiftR, cy - 190 - sl.ceilingLiftR, sl.ceilingLiftR * 2, sl.ceilingLiftR * 2);

    if (!this.fallGrad) {
      const g = ctx.createRadialGradient(cx, hullBottomY + 8, 30, cx, hullBottomY + 8, sl.floorFallR);
      g.addColorStop(0, `rgba(148, 163, 184, ${sl.floorFallAlpha})`);
      g.addColorStop(1, 'rgba(148, 163, 184, 0)');
      this.fallGrad = g;
    }
    ctx.fillStyle = this.fallGrad;
    ctx.fillRect(cx - sl.floorFallR, hullBottomY + 8 - sl.floorFallR, sl.floorFallR * 2, sl.floorFallR * 2);

    // Bodenspitzen am Landeplatz + Laderampe (funktionale Cyan-Akzente, sparsam).
    const ep = expeditionPath;
    if (!this.padGrad) {
      const g = ctx.createRadialGradient(ep.padX, ep.padY, 4, ep.padX, ep.padY, sl.padSpotR);
      g.addColorStop(0, `rgba(56, 189, 248, ${sl.padSpotAlpha})`);
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      this.padGrad = g;
    }
    ctx.fillStyle = this.padGrad;
    ctx.beginPath();
    ctx.ellipse(ep.padX, ep.padY, sl.padSpotR, sl.padSpotR * 0.42, 0, 0, TAU);
    ctx.fill();

    if (!this.coneGrad) {
      const g = ctx.createLinearGradient(0, hullBottomY - 20, 0, station.depotMouth.y + 30);
      g.addColorStop(0, `rgba(241, 245, 249, ${sl.depotConeAlpha})`);
      g.addColorStop(1, 'rgba(241, 245, 249, 0)');
      this.coneGrad = g;
    }
    ctx.fillStyle = this.coneGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 26, hullBottomY - 20);
    ctx.lineTo(cx + 26, hullBottomY - 20);
    ctx.lineTo(station.depotMouth.x + 46, station.depotMouth.y + 24);
    ctx.lineTo(station.depotMouth.x - 46, station.depotMouth.y + 24);
    ctx.closePath();
    ctx.fill();

    // Eckenschutz: Obsidian-Ecken bleiben dunkel (Hierarchie, kein Grauschleier).
    if (!this.vigGrad) {
      const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
      g.addColorStop(0, 'rgba(7, 10, 16, 0)');
      g.addColorStop(1, `rgba(7, 10, 16, ${sl.cornerGuardAlpha})`);
      this.vigGrad = g;
    }
    ctx.fillStyle = this.vigGrad;
    ctx.fillRect(-40, -40, VIEW_W + 80, VIEW_H + 80);
  }

  // ------------------------------------------------------------ Backdrop -----

  private backdrop(ctx: CanvasRenderingContext2D, rs: RenderState, gate: ReturnType<typeof senseGate>): void {
    if (!this.skyGrad) {
      const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      g.addColorStop(0, '#070B14');
      g.addColorStop(0.55, GW_COLORS.bgDeep);
      g.addColorStop(1, '#0E1523');
      this.skyGrad = g;
    }
    ctx.fillStyle = this.skyGrad;
    ctx.fillRect(-40, -40, VIEW_W + 80, VIEW_H + 80);

    if (!this.nebulaGrad) {
      const ng = ctx.createRadialGradient(station.cx - 420, 120, 20, station.cx - 420, 120, 520);
      ng.addColorStop(0, 'rgba(167, 139, 250, 0.05)');
      ng.addColorStop(1, 'rgba(167, 139, 250, 0)');
      this.nebulaGrad = ng;
    }
    ctx.fillStyle = this.nebulaGrad;
    ctx.fillRect(-40, -40, VIEW_W + 80, 620);

    // Fern-Planeten: stille Silhouetten mit Slate-Rimlight (keine Kulisse mehr).
    this.planet(ctx, 210, 208, 132, '#0D1420', 'rgba(148, 163, 184, 0.10)', -0.5);
    this.planet(ctx, 1436, 132, 58, '#10182A', 'rgba(148, 163, 184, 0.14)', 2.4);

    // Sternfeld: statisch; nur vivid verschiebt es kaum merklich (Parallaxe).
    const drift = gate.motion ? (rs.rotDeg * 0.12) % 40 : 0;
    ctx.fillStyle = 'rgba(241, 245, 249, 0.35)';
    for (let i = 0; i < this.dust.length; i += 3) {
      const bx = this.dust[i] ?? 0;
      const x = ((bx - drift) % (VIEW_W + 80) + VIEW_W + 80) % (VIEW_W + 80) - 40;
      ctx.globalAlpha = 0.12 + ((this.dust[i + 2] ?? 1) * 0.14);
      ctx.fillRect(x, this.dust[i + 1] ?? 0, this.dust[i + 2] ?? 1, this.dust[i + 2] ?? 1);
    }
    ctx.globalAlpha = 1;
  }

  private planet(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    fill: string,
    rim: string,
    lightAngDeg: number,
  ): void {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    const la = (lightAngDeg * Math.PI) / 180;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r - 1, la - 1.1, la + 1.1);
    ctx.stroke();
  }

  /** Gezuendete Sterne wandern als stilles Lichterbogen-Konstellationsband mit. */
  private constellation(ctx: CanvasRenderingContext2D, rs: RenderState, gate: ReturnType<typeof senseGate>): void {
    const share = SENSE_PROFILES[rs.sense].twinkleShare;
    for (let i = 0; i < rs.stars.length; i++) {
      const star = rs.stars[i];
      if (!star) continue;
      const flare = star.flareUntil !== undefined && rs.nowMs < star.flareUntil;
      let glow = 0.8;
      if (share > 0 && gate.motion && (share >= 1 || i % 3 === 0)) {
        glow = 0.68 + 0.32 * Math.sin(rs.nowMs * 0.0021 + i * 1.7);
      }
      const r = flare ? 6.4 : 3.8;
      ctx.fillStyle = `hsla(${190 + star.hueShift}, 90%, 78%, ${0.85 * glow})`;
      ctx.beginPath();
      ctx.arc(star.rx, star.ry, r, 0, TAU);
      ctx.fill();
      if (flare) {
        const ft = 1 - (rs.nowMs - (star.flareUntil ?? 0) + 700) / 700;
        ctx.strokeStyle = `rgba(241, 245, 249, ${0.6 * Math.max(0, ft)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(star.rx - 13, star.ry);
        ctx.lineTo(star.rx + 13, star.ry);
        ctx.moveTo(star.rx, star.ry - 13);
        ctx.lineTo(star.rx, star.ry + 13);
        ctx.stroke();
      }
    }
  }

  // ---------------------------------------------------------------- Koerper --

  /** Geschlossene Rumpfkontur — von hull() und dem Key-Light-Clip genutzt. */
  private hullPath(ctx: CanvasRenderingContext2D): void {
    const { cx, cy, hullRx, hullTopY, hullBottomY } = station;
    ctx.beginPath();
    ctx.moveTo(cx - hullRx, cy);
    ctx.quadraticCurveTo(cx - hullRx, hullTopY, cx - hullRx * 0.55, hullTopY);
    ctx.lineTo(cx + hullRx * 0.55, hullTopY);
    ctx.quadraticCurveTo(cx + hullRx, hullTopY, cx + hullRx, cy);
    ctx.lineTo(cx + hullRx * 0.82, hullBottomY);
    ctx.quadraticCurveTo(cx, hullBottomY + 26, cx - hullRx * 0.82, hullBottomY);
    ctx.closePath();
  }

  private hull(ctx: CanvasRenderingContext2D): void {
    const { cx, cy, hullRx, hullTopY, hullBottomY } = station;
    ctx.fillStyle = GW_COLORS.card;
    ctx.strokeStyle = GW_COLORS.hairline;
    ctx.lineWidth = 1;
    this.hullPath(ctx);
    ctx.fill();
    ctx.stroke();

    // Rim-Light (REQ-GJ-31): Oberkante faengt kuehles Deckenlicht, Unterkante
    // reflektiert ganz schwach — Kontur bleibt lesbar, Flaeche bleibt matt.
    const rl = scene.startLight;
    ctx.strokeStyle = `rgba(226, 232, 240, ${rl.hullRimInnerAlpha})`;
    ctx.lineWidth = rl.hullRimLineWidth;
    ctx.beginPath();
    ctx.moveTo(cx - hullRx, cy);
    ctx.quadraticCurveTo(cx - hullRx, hullTopY, cx - hullRx * 0.55, hullTopY);
    ctx.lineTo(cx + hullRx * 0.55, hullTopY);
    ctx.quadraticCurveTo(cx + hullRx, hullTopY, cx + hullRx, cy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + hullRx * 0.82, hullBottomY);
    ctx.quadraticCurveTo(cx, hullBottomY + 26, cx - hullRx * 0.82, hullBottomY);
    ctx.stroke();

    // Raised Deck-Platte + Paneelfugen (Linientoken, keine Verlaufsdekoration).
    ctx.fillStyle = GW_COLORS.elevated;
    ctx.beginPath();
    ctx.roundRect(cx - hullRx * 0.62, hullTopY + 14, hullRx * 1.24, 34, 10);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    for (let s = 1; s <= 4; s++) {
      const gx = cx - hullRx + (hullRx * 2 * s) / 5;
      ctx.beginPath();
      ctx.moveTo(gx, hullTopY + 58);
      ctx.lineTo(gx * 0.94 + cx * 0.06, hullBottomY - 8);
      ctx.stroke();
    }

    // Unterkante-Schattenwurf (Raumtiefe ohne Boden).
    const shade = ctx.createLinearGradient(0, hullBottomY - 10, 0, hullBottomY + 34);
    shade.addColorStop(0, 'rgba(11, 15, 23, 0.5)');
    shade.addColorStop(1, 'rgba(11, 15, 23, 0)');
    ctx.fillStyle = shade;
    ctx.fillRect(cx - hullRx, hullBottomY - 10, hullRx * 2, 44);
  }

  private windows(ctx: CanvasRenderingContext2D, rs: RenderState, gate: ReturnType<typeof senseGate>): void {
    const { cx, cy, windowCols, windowGapX, windowR } = station;
    const warmCount = Math.min(WINDOW_TOTAL, rs.tasksDoneCount);
    const recent = rs.lastCompletionMs !== 0 && rs.nowMs - rs.lastCompletionMs < 20000;
    const breath = recent && gate.salience ? 0.18 + 0.14 * Math.sin(rs.nowMs / 260) : 0;
    let idx = 0;
    for (let row = 0; row < station.windowRows; row++) {
      const wy = cy + (station.windowYOff[row] ?? 0);
      for (let col = 0; col < windowCols; col++, idx++) {
        const wx = cx + (col - (windowCols - 1) / 2) * windowGapX;
        const warm = idx < warmCount;
        if (warm) {
          const a = Math.min(1, 0.55 + breath);
          ctx.fillStyle = `rgba(${WIN_WARM}, ${a.toFixed(2)})`;
        } else {
          ctx.fillStyle = `rgba(${WIN_COOL}, 0.22)`;
        }
        ctx.beginPath();
        ctx.arc(wx, wy, windowR, 0, TAU);
        ctx.fill();
        // Innenfenster-Gluehen (REQ-GJ-31): kuehle Ruhelage hinter dem Glas,
        // hebt die Basishelligkeit — statisch, unabhängig vom Reiz-Modus.
        if (!warm) {
          ctx.fillStyle = `rgba(241, 245, 249, ${(scene.startLight.windowSheenAlpha * 0.5).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(wx, wy, Math.max(1, windowR - scene.startLight.windowSheenInset), 0, TAU);
          ctx.fill();
        }
        ctx.strokeStyle = GW_COLORS.hairline;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  private antenna(ctx: CanvasRenderingContext2D, rs: RenderState, gate: ReturnType<typeof senseGate>): void {
    const ax = station.cx + station.antennaTipDX;
    const ay = station.cy + station.antennaTipDY;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax + 26, station.hullTopY + 4);
    ctx.lineTo(ax, ay);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax - 12, ay + 26);
    ctx.lineTo(ax, ay);
    ctx.lineTo(ax + 12, ay + 26);
    ctx.stroke();
    // Sanftes Blinken — in calm ein konstanter stiller Punkt.
    const blink = gate.motion ? 0.5 + 0.5 * Math.sin((rs.nowMs / station.beaconPeriodMs) * TAU) : 0.5;
    ctx.fillStyle = `rgba(56, 189, 248, ${0.3 + blink * 0.5})`;
    ctx.beginPath();
    ctx.arc(ax, ay, station.beaconR, 0, TAU);
    ctx.fill();
  }

  private positionLights(ctx: CanvasRenderingContext2D, rs: RenderState, gate: ReturnType<typeof senseGate>): void {
    const base = gate.motion ? (rs.nowMs / station.posLightPeriodMs) * TAU : 0;
    for (let i = 0; i < station.posLightCount; i++) {
      const a = base + (i / station.posLightCount) * TAU;
      const lx = station.cx + Math.cos(a) * (station.hullRx - 12);
      const ly = station.cy + Math.sin(a) * 74;
      ctx.fillStyle = i === 0 ? 'rgba(245, 158, 11, 0.8)' : 'rgba(56, 189, 248, 0.7)';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.6, 0, TAU);
      ctx.fill();
    }
  }

  // ------------------------------------------------------- Dockpads/Module ---

  private dockPads(ctx: CanvasRenderingContext2D, rs: RenderState, gate: ReturnType<typeof senseGate>): void {
    const mods = rs.modulesInstalled;
    const lim = Math.min(mods.length, station.maxDrawableModules);
    // Pads zeigen auch UNBELEGTE Steckplaetze (Versprechen ohne Druck).
    for (let p = 0; p < station.padAnglesDeg.length; p++) {
      this.padRing(ctx, p, 0, 'free', 0, gate, rs.nowMs, null, 0);
    }
    for (let i = 0; i < lim; i++) {
      const m = mods[i];
      if (!m) continue;
      const wearLv = rs.worldView?.wearLevels[m.moduleId] ?? 0;
      this.padRing(
        ctx,
        i % station.padAnglesDeg.length,
        Math.floor(i / station.padAnglesDeg.length),
        m.state,
        m.buildRemainingTicks,
        gate,
        rs.nowMs,
        m,
        wearLv,
      );
    }
  }

  private padRing(
    ctx: CanvasRenderingContext2D,
    padIndex: number,
    lap: number,
    state: 'free' | StationModule['state'],
    buildRemaining: number,
    gate: ReturnType<typeof senseGate>,
    nowMs: number,
    inst: StationModule | null,
    wearLv: number,
  ): void {
    const ang = ((station.padAnglesDeg[padIndex] ?? 0) * Math.PI) / 180;
    const dy = -lap * 16;
    let px = station.cx + Math.cos(ang) * station.padDist;
    let py = station.cy + Math.sin(ang) * station.padDist * 0.62 + dy;
    let extraRot = 0;
    if (inst) {
      const jit = this.jitterFor(inst);
      px += jit[0];
      py += jit[1];
      extraRot = jit[2];
    }
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang * 0.35 + extraRot);

    if (state === 'free') {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, station.padRingRX, station.padRingRY, 0, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    // Ring korppositionsichtig: Verbindungsausleger zur Huelle.
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, station.padRingRX, station.padRingRY, 0, 0, TAU);
    ctx.stroke();

    if (state === 'docking') {
      const pulse = gate.motion ? 0.4 + 0.3 * Math.sin(nowMs / 320) : 0.55;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, station.padRingRX + 7, station.padRingRY + 4, 0, 0, TAU);
      ctx.stroke();
    }

    if (state === 'building') {
      // Geruest: vier Stützen + Fortschrittsbogen aus Restticks.
      const total = modules.buildPhaseTicks;
      const prog = 1 - Math.max(0, Math.min(1, buildRemaining / total));
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.4;
      for (const [sx, sy] of [[-14, -12], [14, -12], [-14, 10], [14, 10]] as const) {
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, sy - 16);
        ctx.stroke();
      }
      ctx.strokeStyle = GW_COLORS.accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, station.padRingRX, station.padRingRY, 0, -Math.PI / 2, -Math.PI / 2 + prog * TAU);
      ctx.stroke();
      ctx.fillStyle = 'rgba(148, 163, 184, 0.3)';
      ctx.beginPath();
      ctx.roundRect(-16, -14, 32, 22, 4);
      ctx.fill();
    }

    if (state === 'docked') {
      // Fest verbunden: Kragen + warmes Modulfenster (permanent).
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.6)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, station.padRingRX - 4, station.padRingRY - 3, 0, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = GW_COLORS.elevated;
      ctx.beginPath();
      ctx.roundRect(-18, -16, 36, 26, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = `rgba(${WIN_WARM}, 0.6)`;
      ctx.beginPath();
      ctx.arc(0, -4, 3.4, 0, TAU);
      ctx.fill();
    }

    // Bio-Architektur (REQ-GJ-35): Nutzbiospuren wachsen MONOTON mit der
    // Wear-Stufe — Flecken, Lieblingsaufkleber, Anbauten, Ranken. Rein aus
    // Pfaden, bewusst gewackelt; in ALLEN Modi statisch eingebrannt.
    if (inst && wearLv > 0) {
      this.bioWearDecor(ctx, wearLv, hashString(`${inst.id}|${inst.moduleId}`));
    }
    ctx.restore();
  }

  /** Deterministischer Instanz-Jitter (kleiner Versatz + Rotation). */
  private jitterFor(inst: StationModule): [number, number, number] {
    let jit = this.jitMap.get(inst.id);
    if (!jit) {
      if (this.jitMap.size > 64) this.jitMap.clear();
      const seed = hashString(`${inst.id}|${inst.moduleId}`);
      jit = [
        (hashInt(seed, 11) * 2 - 1) * bioArch.jitterMaxPx,
        (hashInt(seed, 13) * 2 - 1) * bioArch.jitterMaxPx,
        (hashInt(seed, 17) * 2 - 1) * bioArch.jitterMaxRotDeg * (Math.PI / 180),
      ];
      this.jitMap.set(inst.id, jit);
    }
    return jit;
  }

  /**
   * Wear-Ornamente je Stufe (0–3): L1 Flecken, L2 Aufkleber + asymmetrischer
   * Anbau (Antenne schraeg / Rohrbogen / Lueftungsgitter), L3 Ranken + Anhäng-
   * sel. Wahl des Anbaus deterministisch aus dem Instanz-Seed.
   */
  private bioWearDecor(ctx: CanvasRenderingContext2D, level: number, seed: number): void {
    const bow = bioArch.wiggleBowPx;
    if (level >= 1) {
      // Gebrauchsspuren: zwei weiche Flecken (dunkel + hell).
      const fx = (hashInt(seed, 21) * 2 - 1) * 12;
      const fy = -6 + hashInt(seed, 23) * 12;
      ctx.fillStyle = `rgba(100, 116, 139, ${bioArch.stainAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 4.5, 2.6, hashInt(seed, 25) * 1.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = `rgba(203, 213, 225, ${(bioArch.stainAlpha * 0.6).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(fx + 7, fy + 5, 3, 1.8, 0.4, 0, TAU);
      ctx.fill();
    }
    if (level >= 2) {
      // Lieblingsaufkleber: geneigte Rhomben-Plakette.
      const sx = (hashInt(seed, 31) * 2 - 1) * 10;
      const sy = -10 + hashInt(seed, 33) * 6;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate((hashInt(seed, 35) * 2 - 1) * 0.5);
      ctx.fillStyle = `rgba(56, 189, 248, ${bioArch.stickerAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(0, -3.4);
      ctx.quadraticCurveTo(2.6, -2.2, 3.4, 0);
      ctx.quadraticCurveTo(2.2, 2.6, 0, 3.4);
      ctx.quadraticCurveTo(-2.6, 2.2, -3.4, 0);
      ctx.quadraticCurveTo(-2.2, -2.6, 0, -3.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Asymmetrischer Anbau: Variante aus dem Seed (nie symmetrisch).
      const variant = Math.floor(hashInt(seed, 37) * 3) % 3;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.6;
      if (variant === 0) {
        // Schraege Antenne mit Spitzenlicht.
        ctx.beginPath();
        ctx.moveTo(13, -12);
        ctx.quadraticCurveTo(17, -18 + bow, 21, -22);
        ctx.stroke();
        ctx.fillStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.beginPath();
        ctx.arc(21, -22, 1.6, 0, TAU);
        ctx.fill();
      } else if (variant === 1) {
        // Rohrbogen, der seitlich aus dem Modul tritt.
        ctx.beginPath();
        ctx.moveTo(-16, 4);
        ctx.quadraticCurveTo(-24 - bioArch.pipeArcR * 0.4, 2 + bow, -24, -6);
        ctx.stroke();
      } else {
        // Lueftungsgitter: drei kurze, leicht gebogene Lamellen.
        for (let v = 0; v < bioArch.ventLines; v++) {
          const gy = 2 + v * 3.4;
          ctx.beginPath();
          ctx.moveTo(8, gy);
          ctx.quadraticCurveTo(13, gy - bow, 18, gy + 0.6);
          ctx.stroke();
        }
      }
    }
    if (level >= 3) {
      // Ranken + Anhaengsel: die Biomorphie kuusst die Technik.
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
      ctx.lineWidth = 1.3;
      for (let c = 0; c < bioArch.vineCoils; c++) {
        const vx = c === 0 ? -14 : 15;
        const dir = c === 0 ? -1 : 1;
        ctx.beginPath();
        ctx.moveTo(vx, 8);
        ctx.quadraticCurveTo(vx + dir * 6, 2 - bow, vx + dir * 4, -6);
        ctx.quadraticCurveTo(vx + dir * 2, -11, vx + dir * 6, -14);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(201, 148, 74, 0.5)';
      ctx.beginPath();
      ctx.arc((hashInt(seed, 41) * 2 - 1) * 14, 10, 1.8, 0, TAU);
      ctx.fill();
    }
  }

  /**
   * Chiaroscuro-Key-Licht (REQ-GJ-37): STATISCHE Stufen statt Pulse.
   * 'zeremonie' laesst die bestehende ForgeGlow-Glut warm auf die Rumpfkante
   * fallen (gekoppelt, keine freischwebende Quelle), 'heimkehr' legt kuehlen
   * Cyan-Schein auf den Landeplatz, 'grund' belaesst die Atelier-Ruhelage.
   */
  private keyLight(ctx: CanvasRenderingContext2D, rs: RenderState, gate: ReturnType<typeof senseGate>): void {
    const stage = rs.worldView?.lightStage ?? 'grund';
    if (stage !== this.lastKeyStage) {
      this.lastKeyStage = stage;
      this.cerGrad = null;
      this.hcGrad = null;
    }
    void gate; // Stufen sind modusunabhängig statisch (Matrix: staged-fixed)

    if (stage === 'zeremonie') {
      const fx = forgeSlab.x + forgeSlab.w * 0.5;
      const fy = forgeSlab.y + forgeSlab.h - 26;
      if (!this.cerGrad) {
        const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, keyLightCfg.ceremonyReachPx);
        g.addColorStop(0, `rgba(${keyLightCfg.ceremonyTint}, ${keyLightCfg.ceremonyAlpha})`);
        g.addColorStop(1, `rgba(${keyLightCfg.ceremonyTint}, 0)`);
        this.cerGrad = g;
      }
      ctx.save();
      this.hullPath(ctx);
      ctx.clip();
      ctx.fillStyle = this.cerGrad;
      ctx.fillRect(
        station.cx - station.hullRx,
        station.hullTopY - 20,
        station.hullRx * 2,
        station.hullBottomY - station.hullTopY + 60,
      );
      // Kante faengt das Glutlicht: warmer Rim auf Ober-/Seitenkontur.
      ctx.strokeStyle = `rgba(${keyLightCfg.ceremonyTint}, ${keyLightCfg.ceremonyRimAlpha})`;
      ctx.lineWidth = 2.4;
      this.hullPath(ctx);
      ctx.stroke();
      ctx.restore();
    } else if (stage === 'heimkehr') {
      const { padX, padY } = expeditionPath;
      if (!this.hcGrad) {
        const g = ctx.createRadialGradient(padX, padY, 6, padX, padY, keyLightCfg.homecomingRxPx);
        g.addColorStop(0, `rgba(${keyLightCfg.homecomingTint}, ${keyLightCfg.homecomingAlpha})`);
        g.addColorStop(1, `rgba(${keyLightCfg.homecomingTint}, 0)`);
        this.hcGrad = g;
      }
      ctx.fillStyle = this.hcGrad;
      ctx.beginPath();
      ctx.ellipse(padX, padY, keyLightCfg.homecomingRxPx, keyLightCfg.homecomingRyPx, 0, 0, TAU);
      ctx.fill();
      // Reflexstreifen auf dem Pad (landender Gedanke, statisch).
      ctx.strokeStyle = `rgba(${keyLightCfg.homecomingTint}, ${(keyLightCfg.homecomingAlpha * 0.7).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(padX - 34, padY + 10);
      ctx.quadraticCurveTo(padX, padY + 14, padX + 34, padY + 10);
      ctx.stroke();
    }
    // 'grund': Atelier-Ruhelage (startAmbience) genuegt — kein Zusatzlicht.
  }

  // -------------------------------------------------- Funktionale Anker ------

  private commDish(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const lvl = rs.upgrades.mirror;
    const { x, y } = ANCHOR_MIRROR;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x, y + 52);
    ctx.lineTo(x, y - 10);
    ctx.stroke();
    if (lvl > 0) {
      const open = Math.min(1, lvl / 3);
      ctx.save();
      ctx.translate(x, y - 8);
      ctx.rotate(-0.4 - open * 0.45);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(0, -18, 7, 20, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private hatchAndTether(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const { x, y } = ANCHOR_HATCH;
    ctx.fillStyle = '#182238';
    ctx.strokeStyle = GW_COLORS.hairline;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, 14, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (rs.upgrades.eggs > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.fillRect(x - 5, y - 6, 10, 6);
    }
    if (rs.upgrades.tether > 0) {
      ctx.strokeStyle = `rgba(148, 163, 184, ${0.25 + Math.min(0.3, rs.upgrades.tether * 0.05)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.quadraticCurveTo((x + ANCHOR_LANTERN.x) / 2, Math.max(y, ANCHOR_LANTERN.y) + 34, ANCHOR_LANTERN.x, ANCHOR_LANTERN.y + 6);
      ctx.stroke();
    }
  }

  // -------------------------------------------------------- Herz-Sichtluke ---

  private heartViewport(ctx: CanvasRenderingContext2D, rs: RenderState, gate: ReturnType<typeof senseGate>): void {
    const prof = SENSE_PROFILES[rs.sense];
    const period = rs.meditating ? prof.breathePeriodMs * 2.4 : prof.breathePeriodMs;
    const depth = rs.meditating ? prof.breatheDepth * 0.5 : prof.breatheDepth;
    const breathe = gate.motion ? breatheScale(rs.nowMs, period, depth) : 1;
    const sq = Math.pow(rs.squashT, 0.7);
    const scaleX = 1 + sq * 0.06;
    const scaleY = 1 - sq * 0.08;

    const mw = moodWeight(
      rs.lastCompletionMs === 0
        ? 'quiet'
        : rs.nowMs - rs.lastCompletionMs < 20000 || rs.ignitionStage >= 2
          ? 'glowing'
          : rs.nowMs - rs.lastCompletionMs < 90000 || rs.ignitionStage >= 1
            ? 'attentive'
            : 'quiet',
    );
    const cool = { r: 125, g: 211, b: 252 };
    const mid = { r: 56, g: 189, b: 248 };
    const warm = { r: 245, g: 158, b: 11 };
    const mix = (a: typeof cool, b: typeof cool, t: number) =>
      `rgb(${Math.round(a.r + (b.r - a.r) * t)}, ${Math.round(a.g + (b.g - a.g) * t)}, ${Math.round(a.b + (b.b - a.b) * t)})`;
    const col = mw < 1 ? mix(cool, mid, mw) : mix(mid, warm, mw - 1);

    const r = ANCHOR_CORE.r * breathe;
    ctx.save();
    ctx.translate(ANCHOR_CORE.x, ANCHOR_CORE.y + ANCHOR_CORE.r * 0.9);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-ANCHOR_CORE.x, -(ANCHOR_CORE.y + ANCHOR_CORE.r * 0.9));

    // Rahmenluke (Raised-Ring) + Inneres Gluehen.
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, r + 7, 0, TAU);
    ctx.stroke();

    let aura = this.calmAura;
    if (aura === null || gate.motion) {
      const ag = ctx.createRadialGradient(ANCHOR_CORE.x, ANCHOR_CORE.y, r * 0.4, ANCHOR_CORE.x, ANCHOR_CORE.y, r * 2.4);
      ag.addColorStop(0, `${col.replace('rgb', 'rgba').replace(')', ', 0.26)')}`);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      if (gate.motion) aura = ag;
      else this.calmAura = ag;
    }
    if (aura) {
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, r * 2.4, 0, TAU);
      ctx.fill();
    }

    const body = ctx.createRadialGradient(
      ANCHOR_CORE.x - r * 0.3,
      ANCHOR_CORE.y - r * 0.35,
      r * 0.15,
      ANCHOR_CORE.x,
      ANCHOR_CORE.y,
      r,
    );
    body.addColorStop(0, '#E0F2FE');
    body.addColorStop(0.55, col);
    body.addColorStop(1, '#0C3B5E');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, r, 0, TAU);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.ellipse(ANCHOR_CORE.x - r * 0.32, ANCHOR_CORE.y - r * 0.4, r * 0.15, r * 0.09, -0.7, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Fokusring nur waehrend echter Bearbeitung.
    if (rs.focus) {
      const fill = (rs.focusElapsedMs / 600000) % 1;
      const rr = ANCHOR_CORE.r + 18;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, rr, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = GW_COLORS.accent;
      ctx.lineCap = 'round';
      if (gate.motion) {
        ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
        ctx.shadowBlur = 8;
      }
      ctx.beginPath();
      ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, rr, -Math.PI / 2, -Math.PI / 2 + fill * TAU);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineCap = 'butt';
    }

    // Overdrive-Corona (nur Bewegungs-Modi).
    if (gate.motion && rs.nowMs < rs.overdriveUntilMs && !rs.meditating) {
      const pulse = 0.5 + 0.5 * Math.sin(rs.nowMs / 160);
      ctx.strokeStyle = `rgba(245, 158, 11, ${0.2 + 0.16 * pulse})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, r * 1.5 + pulse * 4, 0, TAU);
      ctx.stroke();
    }
  }

  private onboardingGlyph(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    if (rs.onboardingBeat !== 1) return;
    const gate = senseGate(rs.sense);
    const pulse = gate.motion ? 0.5 + 0.5 * Math.sin(rs.nowMs / 600) : 0.5;
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.25 + pulse * 0.35})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ANCHOR_CORE.x, ANCHOR_CORE.y, ANCHOR_CORE.r + 26 + pulse * 8, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.font = '13px ui-sans-serif, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Beruehre den Kern', ANCHOR_CORE.x, ANCHOR_CORE.y + ANCHOR_CORE.r + 58);
  }
}
