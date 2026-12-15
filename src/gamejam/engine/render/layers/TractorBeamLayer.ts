// TractorBeamLayer — Zerlege-Sequenz beim EINSAMMELN (chunkCollected): Strahl,
// Zersplittern in 6-10 Bauteilepartikel, Flug zum Lagerraum, Stationspuls,
// Floating-Zahl. Gesamtdauer vivid/balanced < 1 s (TRACTOR_SEQUENCE_VIVID_MS).
// calm: KEINE Partikel, KEINE Bewegung — nur Linienwechsel + statischer Wert.
// Partikelquelle ist ausschliesslich der vorhandene ParticlePool.
// // @req REQ-GJ-20 REQ-GJ-21

import { TRACTOR_SEQUENCE_VIVID_MS, station, tractor } from '../../../config/jamParameters.ts';
import { projectChunk } from '../orbitProjector.ts';
import { senseGate } from '../senseGate.ts';
import type { RenderState } from '../../simTypes.ts';

const TAU = Math.PI * 2;

interface RunState {
  seq: number;
  startMs: number;
  sx: number;
  sy: number;
  amount: number;
  shards: number;
  spawnedSplit: boolean;
  spawnedFloat: boolean;
}

export class TractorBeamLayer {
  private seenSeq = -1;
  private run: RunState | null = null;

  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    const fx = rs.collectFx;
    if (fx && fx.seq !== this.seenSeq) {
      this.begin(fx.seq, fx.atMs, fx.angleDeg, fx.radius01, fx.amount, rs);
      this.seenSeq = fx.seq;
    }
    const run = this.run;
    if (!run) return;
    const gate = senseGate(rs.sense);
    const el = rs.nowMs - run.startMs;

    if (gate.particles === 0) {
      this.calmMarker(ctx, rs, run, el);
      if (el >= tractor.calmMarkerMs) this.run = null;
      return;
    }

    const rich = gate.particles >= 2;
    const depot = station.depotMouth;

    // Phase 1: Traktorstrahl (Linie vom Lagerraum zum Brocken).
    if (el < tractor.beamMs) {
      const p = el / tractor.beamMs;
      const a = (1 - p) * (rich ? 0.85 : 0.55);
      const grad = ctx.createLinearGradient(depot.x, depot.y, run.sx, run.sy);
      grad.addColorStop(0, `rgba(56, 189, 248, ${a.toFixed(3)})`);
      grad.addColorStop(1, `rgba(241, 245, 249, ${(a * 0.9).toFixed(3)})`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = tractor.beamWidth * (0.5 + p);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(depot.x, depot.y);
      ctx.lineTo(run.sx, run.sy);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }

    // Phase 2: Zersplittern — 6..10 Bauteilepartikel Richtung Lager (Pool!).
    if (el >= tractor.beamMs && !run.spawnedSplit) {
      run.spawnedSplit = true;
      const dx = depot.x - run.sx;
      const dy = depot.y - run.sy;
      const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
      for (let i = 0; i < run.shards; i++) {
        rs.pool.spawn('spark', run.sx, run.sy, rs.nowMs, {
          speed: tractor.shardSpeed * (rich ? 1 : 0.7),
          size: rich ? 2.6 : 2,
          ttl: tractor.flightMs + 120,
          dirDeg: deg,
          spreadDeg: 26,
        });
      }
    }

    // Phase 3: Landung — Pulsring am Lagerraum + Floating-Zahl.
    const settleStart = tractor.beamMs + tractor.splitMs + tractor.flightMs;
    if (el >= settleStart && !run.spawnedFloat) {
      run.spawnedFloat = true;
      rs.pool.spawnFloat(`+${run.amount}`, depot.x, depot.y - 26, rs.nowMs, 'reward', gate.floatStyle);
    }
    if (el >= settleStart && el < settleStart + tractor.settleMs) {
      const p = (el - settleStart) / tractor.settleMs;
      ctx.strokeStyle = `rgba(245, 158, 11, ${(0.5 * (1 - p)).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(depot.x, depot.y, 6 + p * 24, 0, TAU);
      ctx.stroke();
    }

    if (el >= TRACTOR_SEQUENCE_VIVID_MS) this.run = null;
  }

  private begin(
    seq: number,
    atMs: number,
    angleDeg: number,
    radius01: number,
    amount: number,
    rs: RenderState,
  ): void {
    const gate = senseGate(rs.sense);
    const pt = projectChunk(angleDeg, radius01);
    const shards = gate.particles >= 2 ? tractor.shardsMax : tractor.shardsMin;
    this.run = {
      seq,
      startMs: atMs,
      sx: pt.x,
      sy: pt.y,
      amount,
      shards,
      spawnedSplit: false,
      spawnedFloat: false,
    };
  }

  /** calm: statischer Linienwechsel + ruhiger Wertmarker (kein Partikel). */
  private calmMarker(ctx: CanvasRenderingContext2D, rs: RenderState, run: RunState, el: number): void {
    const depot = station.depotMouth;
    const p = Math.min(1, el / tractor.calmMarkerMs);
    const a = p < 0.75 ? 0.5 : 0.5 * (1 - (p - 0.75) / 0.25);
    ctx.strokeStyle = `rgba(56, 189, 248, ${a.toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(run.sx, run.sy);
    ctx.lineTo(depot.x, depot.y);
    ctx.stroke();
    if (!run.spawnedFloat) {
      run.spawnedFloat = true;
      rs.pool.spawnFloat(
        `+${run.amount}`,
        (run.sx + depot.x) / 2,
        (run.sy + depot.y) / 2,
        rs.nowMs,
        'info',
        'static',
      );
    }
  }
}
