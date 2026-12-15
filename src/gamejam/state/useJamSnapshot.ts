// React-Bruecke: Engine-Ticks → gedrosselte Snapshots (<= 4 Hz), keine
// Re-Renders pro Frame (Dual-Layer-Prinzip, ITERATIONS.md §3.1).

import { useEffect, useState } from 'react';
import type { JamEngine } from '../engine/JamEngine.ts';
import type { JamSnapshot } from '../engine/simTypes.ts';

export function useJamSnapshot(engine: JamEngine): JamSnapshot {
  const [snap, setSnap] = useState<JamSnapshot>(() => engine.getSnapshot());
  useEffect(() => {
    setSnap(engine.getSnapshot());
    return engine.subscribe(setSnap);
  }, [engine]);
  return snap;
}
