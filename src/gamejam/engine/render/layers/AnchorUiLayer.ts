// AnchorUiLayer — Bodenhaftung der diaetetischen Upgrade-Knoten, Hover-Ring
// und die Wireframe-Kreisbahn des sechsten Onboarding-Beats.

import {
  ANCHOR_HATCH,
  ANCHOR_LANTERN,
  ANCHOR_MIRROR,
} from '../../../config/jamParameters.ts';
import type { RenderState, UpgradeKind } from '../../simTypes.ts';

const NODE_POINTS: Array<{ kind: UpgradeKind; x: number; y: number }> = [
  { kind: 'eggs', x: ANCHOR_HATCH.x, y: ANCHOR_HATCH.y + 14 },
  { kind: 'tether', x: ANCHOR_LANTERN.x, y: ANCHOR_LANTERN.y + 40 },
  { kind: 'mirror', x: ANCHOR_MIRROR.x, y: ANCHOR_MIRROR.y + 30 },
];

export class AnchorUiLayer {
  draw(ctx: CanvasRenderingContext2D, rs: RenderState): void {
    // Erdungsschatten unter den Knoten.
    for (const np of NODE_POINTS) {
      const g = ctx.createRadialGradient(np.x, np.y, 0, np.x, np.y, 30);
      g.addColorStop(0, 'rgba(11, 15, 23, 0.55)');
      g.addColorStop(1, 'rgba(11, 15, 23, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(np.x, np.y + 4, 30, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hover-Ring (drehend, dezent).
    if (rs.hover) {
      const hp = NODE_POINTS.find((n) => n.kind === rs.hover);
      if (hp) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(hp.x, hp.y - 6, 26, rs.nowMs / 900, rs.nowMs / 900 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Beat 6: Drahtbahn der ersten Drohne (Silhouette, bis gekauft).
    if (rs.onboardingBeat >= 6 && rs.upgrades.eggs === 0) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.setLineDash([4, 7]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(ANCHOR_HATCH.x, ANCHOR_HATCH.y - 40, 64, 26, -0.3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}
