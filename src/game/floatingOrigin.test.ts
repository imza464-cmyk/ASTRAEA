import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createFloatingOriginState,
  evaluateFloatingOriginShift,
  formatAstronomicalDistance,
  toAbsoluteGalacticCoords,
} from './floatingOrigin.ts';

describe('floatingOrigin', () => {
  it('stays unshifted below threshold and recenters smoothly above threshold', () => {
    let st = createFloatingOriginState(1500);
    const r1 = evaluateFloatingOriginShift(st, { x: 400, y: 100, z: -500 });
    assert.equal(r1.shifted, false);
    assert.equal(r1.state.recenterCount, 0);

    const r2 = evaluateFloatingOriginShift(st, { x: 1800, y: -200, z: 600 });
    assert.equal(r2.shifted, true);
    assert.equal(r2.shiftX, 1800);
    assert.equal(r2.state.recenterCount, 1);

    st = r2.state;
    const abs = toAbsoluteGalacticCoords(st, { x: 50, y: 20, z: -10 });
    assert.deepEqual(abs, { x: 1850, y: -180, z: 590 });
  });

  it('formats astronomical distances across meters, kilometers, and AU', () => {
    assert.equal(formatAstronomicalDistance(420), '420 m');
    assert.equal(formatAstronomicalDistance(1080), '1.08 km');
    assert.equal(formatAstronomicalDistance(2400), '2.00 AU');
  });
});
