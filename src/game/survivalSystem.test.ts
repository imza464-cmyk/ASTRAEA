import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyWreckSalvage,
  createInitialSurvivalState,
  getSurvivalSpeedMultiplier,
  tickSurvivalState,
  triggerWormholeMalfunction,
} from './survivalSystem.ts';

describe('survivalSystem', () => {
  it('triggers wormhole hull breakup, reduces flight efficiency, and repairs after 3 salvages', () => {
    let st = createInitialSurvivalState();
    assert.equal(st.hullDamaged, false);
    assert.equal(getSurvivalSpeedMultiplier(st), 1.0);

    st = triggerWormholeMalfunction(st);
    assert.equal(st.hullDamaged, true);
    assert.equal(st.damageStage, 3);
    assert.ok(getSurvivalSpeedMultiplier(st) < 0.85);

    const s1 = applyWreckSalvage(st);
    assert.equal(s1.repairedNow, false);
    assert.equal(s1.state.damageStage, 2);

    const s2 = applyWreckSalvage(s1.state);
    assert.equal(s2.repairedNow, false);
    assert.equal(s2.state.damageStage, 1);

    const s3 = applyWreckSalvage(s2.state);
    assert.equal(s3.repairedNow, true);
    assert.equal(s3.state.hullDamaged, false);
    assert.equal(s3.state.damageStage, 0);
    assert.equal(s3.state.malfunctionsSurvived, 1);
  });

  it('ticks reserve oxygen down while breached and fires criticalTick at zero', () => {
    let st = triggerWormholeMalfunction(createInitialSurvivalState());
    st = { ...st, oxygenTimerSec: 0.1 };
    const step = tickSurvivalState(st, 0.2);
    assert.equal(step.criticalTick, true);
    assert.equal(step.state.oxygenTimerSec, 0);
  });
});
