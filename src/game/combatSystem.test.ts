import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCombatLoot,
  createCombatAbilitiesState,
  getEnemyArchetypeLabel,
  rollCombatLootDrop,
  tickCombatAbilities,
  tryFireMissile,
  tryTriggerBarrelRoll,
  tryTriggerEmp,
} from './combatSystem.ts';

describe('combatSystem', () => {
  it('fires homing missiles, enforces cooldown, and recharges over time', () => {
    let st = createCombatAbilitiesState();
    assert.equal(st.missileCharges, 3);

    const shot1 = tryFireMissile(st);
    assert.equal(shot1.fired, true);
    assert.equal(shot1.state.missileCharges, 2);

    // Immediate second shot blocked by fire cooldown
    const blocked = tryFireMissile(shot1.state);
    assert.equal(blocked.fired, false);

    // Tick past cooldown and recharge duration
    st = shot1.state;
    for (let i = 0; i < 30; i++) {
      st = tickCombatAbilities(st, 0.2);
    }
    assert.equal(st.missileCharges, 3);
    assert.equal(st.missileFireCooldown, 0);
  });

  it('triggers EMP nova and barrel roll with cooldowns and overdrive loot', () => {
    let st = createCombatAbilitiesState();

    const emp = tryTriggerEmp(st);
    assert.equal(emp.triggered, true);
    assert.equal(emp.state.empCooldown, emp.state.empCooldownDuration);
    assert.equal(tryTriggerEmp(emp.state).triggered, false);

    const roll = tryTriggerBarrelRoll(emp.state, -1);
    assert.equal(roll.triggered, true);
    assert.equal(roll.state.rollDir, -1);
    assert.ok(roll.state.rollActiveTimer > 0);
    assert.equal(tryTriggerBarrelRoll(roll.state, 1).triggered, false);

    st = applyCombatLoot(roll.state, 'overdrive');
    assert.equal(st.overdriveTimer, st.overdriveDuration);
    st = tickCombatAbilities(st, 0.25);
    assert.ok(st.overdriveTimer < st.overdriveDuration);
  });

  it('rolls loot drops with boss guarantee and low-HP repair bias', () => {
    assert.equal(rollCombatLootDrop('interceptor', false, 1.0, 0.9, 0.1), null);
    assert.equal(rollCombatLootDrop('dreadnought', true, 0.4, 0.99, 0.99), 'repair');
    assert.equal(rollCombatLootDrop('dreadnought', true, 0.9, 0.99, 0.99), 'overdrive');
    assert.equal(rollCombatLootDrop('orbiter', false, 0.3, 0.2, 0.4), 'repair');
    assert.equal(getEnemyArchetypeLabel('dreadnought'), 'AĞIR DRETNOT');
  });
});
