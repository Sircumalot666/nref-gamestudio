// CrewBodyLayer — Crew-Koerper als reine Pfadfiguren (Iteration 4, K2a):
// Kopf + Torso + Gliedmassen aus einfachen Pfadformen, exakt ZWEI Posen —
// 'werkeln' (leicht gebeugt am stabilen Anker, gedeckelter Mikro-Hub) und
// 'schlendern' (aufrecht in Gang-Bewegung zwischen Anker und Pausenzone).
// Positionen ausschliesslich aus workAnchors.stagePoints und den TATSAECHLI-
// CHEN wander-Phasen aus crewLife (phaseSince/phaseUntil — kein Fake-Takt).
// Hauttoene bewusst neutral im Slate-Spektrum (keine Ethnie-Kodierung).
// Namensschilder bleiben bei NameplateLayer; Figuren treten leicht versetzt.
// // @req REQ-GJ-35

import {
  crewFigure,
  groundFindVisual,
  groundFindSpot,
  station,
  workAnchors,
} from '../../../config/jamParameters.ts';
import { hashInt } from '../../rng.ts';
import { senseGate } from '../senseGate.ts';
import type { CrewMember, RenderState } from '../../simTypes.ts';

const TAU = Math.PI * 2;
const CF = crewFigure;

type PoseCategory = 'werkeln' | 'weg' | 'stehen';

interface Look {
  skin: string;
  suit: string;
  trim: string;
  phase0: number;
}

interface MoveState {
  cat: PoseCategory;
  switchAt: number;
  leanPrev: number;
  leanCur: number;
  armPrev: number;
  armCur: number;
}

interface OccRun {
  stamp: number;
  count: number;
}

const DEG = Math.PI / 180;

function easeSmooth(u: number): number {
  const t = u < 0 ? 0 : u > 1 ? 1 : u;
  return t * t * (3 - 2 * t);
}

function categoryOf(phase: CrewMember['phase']): PoseCategory {
  if (phase === 'working') return 'werkeln';
  if (phase === 'outbound' || phase === 'return') return 'weg';
  return 'stehen';
}

export class CrewBodyLayer {
  private frameStamp = 0;
  private runs = new Map<string, OccRun>();
  private looks = new Map<number, Look>();
  private moves = new Map<number, MoveState>();

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const gate = senseGate(rs.sense);
    const crew = rs.crew;
    if (!crew || crew.length === 0) return;

    this.frameStamp++;

    this.drawGroundFinds(ctx, rs, gate); // @req REQ-GJ-36 — Steine unter den Figuren

    for (let i = 0; i < crew.length; i++) {
      const m = crew[i];
      if (!m) continue;
      const pts = workAnchors.stagePoints as Record<string, { x: number; y: number }>;
      const pt = pts[m.workAnchorId] ?? pts[workAnchors.fallback];
      if (!pt) continue;

      const occ = this.claimOccupancy(m.workAnchorId);
      const fan = occ === 0 ? 0 : (occ % 2 === 1 ? 1 : -1) * Math.ceil(occ / 2) * CF.fanGapPx;
      const rest = this.restSpotFor(m.id);
      const look = this.lookFor(m.id);
      const cat = categoryOf(m.phase);

      // Pausenzone-Seitenpark (identische Versatzregeln wie am Anker).
      const restX = rest.x + CF.sideOffsetPx + fan;
      const restY = rest.y + CF.footDropPx;
      const anchorX = pt.x + CF.sideOffsetPx + fan;
      const anchorY = pt.y + CF.footDropPx;

      let baseX = restX;
      let baseY = restY;
      let heading = Math.sign(station.cx - rest.x) || 1;
      let walking = false;
      let stride = 0;

      if (cat === 'werkeln') {
        baseX = anchorX;
        baseY = anchorY;
        heading = pt.x <= station.cx ? 1 : -1; // Blick zur Arbeitsflaeche
      } else if (cat === 'weg') {
        const toAnchor = m.phase === 'outbound';
        const fromX = toAnchor ? restX : anchorX;
        const fromY = toAnchor ? restY : anchorY;
        const toX = toAnchor ? anchorX : restX;
        const toY = toAnchor ? anchorY : restY;
        heading = Math.sign(toX - fromX) || 1;
        if (gate.crewPose === 'static-hold') {
          // calm: eingefrorene Zielhaltung (null Bewegung, Pixel-Diff-sicher).
          baseX = toX;
          baseY = toY;
        } else {
          const dur = Math.max(1, m.phaseUntil - m.phaseSince);
          const e = easeSmooth((rs.nowMs - m.phaseSince) / dur);
          const mx = (fromX + toX) / 2;
          const my = Math.min(fromY, toY) - CF.curveLiftPx;
          const inv = 1 - e;
          baseX = inv * inv * fromX + 2 * inv * e * mx + e * e * toX;
          baseY = inv * inv * fromY + 2 * inv * e * my + e * e * toY;
          const dist = Math.hypot(toX - fromX, toY - fromY);
          const turns = Math.min(CF.strideTurnsMax, Math.max(CF.strideTurnsMin, dist / 90));
          stride = e * turns * TAU;
          walking = true;
        }
      }

      const mv = this.moveStateFor(m.id, cat, rs.nowMs);
      const bt =
        gate.transitionMs > 0 ? Math.min(1, (rs.nowMs - mv.switchAt) / gate.transitionMs) : 1;
      const lean = mv.leanPrev + (mv.leanCur - mv.leanPrev) * easeSmooth(bt);
      const armMix = mv.armPrev + (mv.armCur - mv.armPrev) * easeSmooth(bt);

      this.figure(ctx, look, baseX, baseY, heading, {
        walking,
        stride,
        lean,
        armMix,
        cat,
        poseMode: gate.crewPose,
        nowMs: rs.nowMs,
      });
    }
  }

  // ------------------------------------------------------------ Interna -----

  /**
   * K3: Bodenfinde als statische Steine (alle Modi identisch, keine Bewegung)
   * plus Hover-Ring — bernstein in balanced/vivid, neutral-slate in calm,
   * IMMER statisch (kein Puls). Hitbox >= 44 CSS-Pixel wirksam; dieselbe
   * geometrische Quelle (groundFindSpot) bedient auch den Tap-Pfad. // @req REQ-GJ-36
   */
  private drawGroundFinds(
    ctx: CanvasRenderingContext2D,
    rs: RenderState,
    gate: ReturnType<typeof senseGate>,
  ): void {
    const finds = rs.groundFinds;
    if (!finds || finds.length === 0) return;
    const GV = groundFindVisual;
    const pv = rs.pointerV;
    for (const f of finds) {
      if (!f) continue;
      const s = groundFindSpot(f.id);
      const hovered = !!pv && Math.hypot(pv.x - s.x, pv.y - s.y) <= GV.hitRadiusPx;

      // Stein: flache Scheibe mit dezentem Rim — statisch in allen Modi.
      ctx.fillStyle = GV.fill;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, GV.stoneRx, GV.stoneRy, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = GV.rim;
      ctx.lineWidth = 1;
      ctx.stroke();

      // Dezenter Warmfleck nur dort, wo Salienz erlaubt ist (statisch).
      if (gate.salience) {
        ctx.fillStyle = `rgba(245, 158, 11, ${GV.fleckAlpha})`;
        ctx.beginPath();
        ctx.arc(s.x + 1.5, s.y - 1.2, 1.4, 0, TAU);
        ctx.fill();
      }

      if (hovered) {
        ctx.strokeStyle = gate.salience ? GV.ringWarm : GV.ringCalm;
        ctx.lineWidth = GV.ringWidthPx;
        ctx.beginPath();
        ctx.arc(s.x, s.y, GV.hitRadiusPx, 0, TAU);
        ctx.stroke();
      }
    }
  }

  private claimOccupancy(anchorId: string): number {
    let run = this.runs.get(anchorId);
    if (!run || run.stamp !== this.frameStamp) {
      if (this.runs.size > 32) this.pruneRuns();
      run = { stamp: this.frameStamp, count: 0 };
      this.runs.set(anchorId, run);
    }
    return run.count++;
  }

  private pruneRuns(): void {
    for (const [k, r] of this.runs) {
      if (r.stamp !== this.frameStamp) this.runs.delete(k);
    }
  }

  private restSpotFor(id: number): { x: number; y: number } {
    const spots = CF.restSpots;
    return spots[Math.floor(hashInt(id, 303) * spots.length) % spots.length] ?? spots[0]!;
  }

  private lookFor(id: number): Look {
    let look = this.looks.get(id);
    if (!look) {
      if (this.looks.size > 96) this.pruneLooks();
      const skin = CF.skins[Math.floor(hashInt(id, 101) * CF.skins.length) % CF.skins.length]!;
      const suit = CF.suits[Math.floor(hashInt(id, 202) * CF.suits.length) % CF.suits.length]!;
      look = {
        skin,
        suit,
        trim: 'rgba(148, 163, 184, 0.4)',
        phase0: hashInt(id, 404) * TAU,
      };
      this.looks.set(id, look);
    }
    return look;
  }

  private pruneLooks(): void {
    let removed = 0;
    const target = Math.floor(this.looks.size / 2);
    for (const k of this.looks.keys()) {
      if (removed++ >= target) break;
      this.looks.delete(k);
    }
  }

  private moveStateFor(id: number, cat: PoseCategory, nowMs: number): MoveState {
    let mv = this.moves.get(id);
    if (!mv) {
      if (this.moves.size > 96) this.pruneMoves();
      mv = { cat, switchAt: nowMs, leanPrev: 0, leanCur: 0, armPrev: -1, armCur: -1 };
      this.moves.set(id, mv);
    }
    if (mv.cat !== cat) {
      mv.leanPrev = mv.leanCur;
      mv.armPrev = mv.armCur;
      mv.cat = cat;
      mv.switchAt = nowMs;
    }
    if (cat === 'werkeln') {
      mv.leanCur = CF.leanWorkingDeg;
      mv.armCur = 1;
    } else if (cat === 'weg') {
      mv.leanCur = 0;
      mv.armCur = 0;
    } else {
      mv.leanCur = 0;
      mv.armCur = -1;
    }
    return mv;
  }

  private pruneMoves(): void {
    let removed = 0;
    const target = Math.floor(this.moves.size / 2);
    for (const k of this.moves.keys()) {
      if (removed++ >= target) break;
      this.moves.delete(k);
    }
  }

  private figure(
    ctx: CanvasRenderingContext2D,
    look: Look,
    x: number,
    y: number,
    heading: number,
    o: {
      walking: boolean;
      stride: number;
      lean: number;
      armMix: number;
      cat: PoseCategory;
      poseMode: 'static-hold' | 'soft-loop' | 'alive';
      nowMs: number;
    },
  ): void {
    const alive = o.poseMode === 'alive';
    const soft = o.poseMode === 'soft-loop';

    // Stand-Sway (nur vivid, mikro) und Geh-Bob (hart begrenzt).
    const sway = o.cat === 'stehen' && alive ? Math.sin(o.nowMs / CF.swayPeriodMs + look.phase0) * 0.02 : 0;
    const bob = o.walking
      ? Math.abs(Math.sin(o.stride)) * (alive ? 1.6 : soft ? 0.8 : 0)
      : 0;

    ctx.save();
    ctx.translate(x, y - bob);
    ctx.scale(heading, 1);

    // Beine — gepflanzt ausserhalb der Oberkoerper-Neigung.
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    if (o.walking) {
      const spread = Math.sin(o.stride) * 5;
      const liftA = Math.max(0, Math.cos(o.stride)) * 2;
      const liftB = Math.max(0, -Math.cos(o.stride)) * 2;
      ctx.beginPath();
      ctx.moveTo(0, -CF.legLen);
      ctx.lineTo(spread, -liftA);
      ctx.moveTo(0, -CF.legLen);
      ctx.lineTo(-spread, -liftB);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -CF.legLen);
      ctx.lineTo(3.2, 0);
      ctx.moveTo(0, -CF.legLen);
      ctx.lineTo(-3.2, 0);
      ctx.stroke();
    }

    // Oberkoerpergruppe (Neigung um die Huefte).
    ctx.save();
    ctx.translate(0, -CF.legLen);
    ctx.rotate(o.lean * DEG + sway);
    ctx.translate(0, CF.legLen);

    const topY = -(CF.legLen + CF.torsoH);
    ctx.fillStyle = look.suit;
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-CF.torsoW / 2, topY, CF.torsoW, CF.torsoH + 1.5, 4.5);
    ctx.fill();
    ctx.stroke();

    const shoulderY = topY + 3.5;
    ctx.lineWidth = 2.2;
    if (o.cat === 'werkeln') {
      // Beugt sich vor: beide Arme Richtung Arbeitsflaeche, dezenter Hub.
      const hub = alive
        ? Math.sin(o.nowMs / CF.elbowBobPeriodMs + look.phase0) * 1.3
        : soft
          ? Math.sin(o.nowMs / CF.elbowBobPeriodMs) * 0.6
          : 0;
      for (const s of [1, -1]) {
        const sx = s > 0 ? CF.torsoW / 2 - 1 : -CF.torsoW / 2 + 1;
        const ex = sx + 5;
        const ey = shoulderY + 6 - hub;
        const hx = sx + 9.5;
        const hy = shoulderY + 9.5 - hub * 0.5;
        ctx.beginPath();
        ctx.moveTo(sx, shoulderY);
        ctx.quadraticCurveTo(ex, ey, hx, hy);
        ctx.stroke();
        ctx.fillStyle = look.skin;
        ctx.beginPath();
        ctx.arc(hx, hy, 1.6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = look.suit;
      }
    } else {
      // Pendel im Gang (vivider fluessig, balanced sanft) bzw. ruhiges Hangen.
      const amp = o.walking
        ? alive
          ? CF.armSwingLivePx
          : soft
            ? CF.armSwingSoftPx
            : 0
        : 0;
      const swing = Math.sin(o.stride) * amp;
      const hang = o.armMix < -0.5 ? 8 : 6;
      for (const s of [1, -1]) {
        const sx = s > 0 ? CF.torsoW / 2 - 0.5 : -CF.torsoW / 2 + 0.5;
        const hx = sx + s * 1.5 + (o.walking ? s * swing : 0);
        const hy = shoulderY + hang;
        ctx.beginPath();
        ctx.moveTo(sx, shoulderY);
        ctx.quadraticCurveTo(sx + s * 1.5, shoulderY + hang * 0.55, hx, hy);
        ctx.stroke();
        ctx.fillStyle = look.skin;
        ctx.beginPath();
        ctx.arc(hx, hy, 1.6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = look.suit;
      }
    }

    // Kopf (neutral, ohne Gesichtszuege — stilisierte Figur).
    ctx.fillStyle = look.skin;
    ctx.strokeStyle = look.trim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(1.2, topY - CF.headR + 0.5, CF.headR, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    ctx.lineCap = 'butt';
  }
}
