import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HIPPARCOS_BRIGHT_STARS,
  equatorialToCartesian,
  magnitudeToStarSize,
  spectralClassToRgb,
} from './starCatalog.ts';

describe('starCatalog', () => {
  it('places Polaris near the north celestial pole (+Y)', () => {
    const polaris = HIPPARCOS_BRIGHT_STARS.find((s) => s.name === 'Polaris');
    assert.ok(polaris);
    const p = equatorialToCartesian(polaris.raHours, polaris.decDeg, 5000);
    assert.ok(p.y > 4990, `Expected Polaris y > 4990, got ${p.y}`);
    const dist = Math.hypot(p.x, p.y, p.z);
    assert.ok(Math.abs(dist - 5000) < 0.01);
  });

  it('orders apparent size so Sirius outshines fainter stars and spectral colors differ', () => {
    const sirius = HIPPARCOS_BRIGHT_STARS.find((s) => s.name === 'Sirius')!;
    const polaris = HIPPARCOS_BRIGHT_STARS.find((s) => s.name === 'Polaris')!;
    assert.ok(magnitudeToStarSize(sirius.mag) > magnitudeToStarSize(polaris.mag));

    const oCol = spectralClassToRgb('O');
    const mCol = spectralClassToRgb('M');
    assert.ok(oCol.b > oCol.r);
    assert.ok(mCol.r > mCol.b);
    assert.ok(HIPPARCOS_BRIGHT_STARS.length >= 50);
  });
});
