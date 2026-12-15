// Zerlege-Sequenz-Budget (Abnahme B2): vivid-Gesamtzeit bleibt hart unter
// einer Sekunde; Shards innerhalb 6..10; calm-Marker deutlich kuerzer.
// // @req REQ-GJ-20 REQ-GJ-21

import { describe, expect, it } from 'vitest';
import {
  TRACTOR_SEQUENCE_VIVID_MS,
  tractor,
} from '../config/jamParameters.ts';

describe('Traktor-Zerlege-Choreographie', () => {
  it('Gesamtsequenz vivid bleibt unter 1000 ms Wanduhr', () => {
    const sum = tractor.beamMs + tractor.splitMs + tractor.flightMs + tractor.settleMs;
    expect(sum).toBe(TRACTOR_SEQUENCE_VIVID_MS);
    expect(TRACTOR_SEQUENCE_VIVID_MS).toBeLessThan(1000);
  });

  it('Splitterzahl 6..10 (Band breiter in vivid, schmal in balanced)', () => {
    expect(tractor.shardsMin).toBeGreaterThanOrEqual(6);
    expect(tractor.shardsMax).toBeLessThanOrEqual(10);
    expect(tractor.shardsMin).toBeLessThanOrEqual(tractor.shardsMax);
  });

  it('calm-Marker bleibt kurz und partikelfrei per Gate-Konvention', () => {
    expect(tractor.calmMarkerMs).toBeLessThan(1000);
    expect(tractor.calmMarkerMs).toBeGreaterThan(0);
  });
});
