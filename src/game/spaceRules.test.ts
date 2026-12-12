import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AttackTokenPool,
  MAX_BOOST,
  MAX_HULL_HP,
  TOTAL_RELICS_GOAL,
  TOTAL_WONDERS_GOAL,
  applyPlayerDamage,
  computeFrontArcSpawnPosition,
  createInitialRunState,
  enterAscentCore,
  formatTimeMMSS,
  getRealmConfig,
  getRealmWonders,
  isInFrontArc,
  pickArchetypeForRealm,
  recordEnemyDestroyed,
  recordRelicCollected,
  recordWonderDiscovered,
  returnToTitle,
  setGameMode,
  spheresOverlap,
  startNewRun,
  tickRunTimers,
  togglePause,
  travelToRealm,
} from './spaceRules.ts';
import { normalizeJoystickVector } from './inputHub.ts';

test('state lifecycle transitions title -> playing -> paused -> playing -> title', () => {
  let state = createInitialRunState(500);
  assert.equal(state.phase, 'title');
  assert.equal(state.mode, 'explore');
  assert.equal(state.bestScore, 500);

  state = startNewRun(state);
  assert.equal(state.phase, 'playing');
  assert.equal(state.mode, 'explore');
  assert.equal(state.hp, MAX_HULL_HP);
  assert.equal(state.realm, 'helios');

  state = togglePause(state);
  assert.equal(state.phase, 'paused');

  state = togglePause(state);
  assert.equal(state.phase, 'playing');

  state = returnToTitle(state);
  assert.equal(state.phase, 'title');
  assert.equal(state.bestScore, 500);
});

test('exploration mode prevents damage, sustains boost smoothly, and records cosmic wonders', () => {
  let state = startNewRun(createInitialRunState(0, 'explore'));
  assert.equal(state.mode, 'explore');

  // Peaceful mode ignores damage & never triggers defeat
  const bump = applyPlayerDamage(state, 5);
  assert.equal(bump.applied, false);
  assert.equal(bump.defeated, false);
  assert.equal(bump.state.hp, MAX_HULL_HP);

  // Boost drains gently and never overheats in explore mode
  for (let i = 0; i < 160; i++) {
    state = tickRunTimers(state, 0.05, true).state;
  }
  assert.equal(state.boostOverheated, false);

  // Discover cosmic wonders across realms
  const heliosWonders = getRealmWonders('helios');
  assert.equal(heliosWonders.length, 3);
  assert.equal(state.totalWondersGoal, TOTAL_WONDERS_GOAL);

  const d1 = recordWonderDiscovered(state, heliosWonders[0].key);
  assert.equal(d1.discovered, true);
  assert.equal(d1.pointsAwarded, 350);
  state = d1.state;
  assert.equal(state.totalWondersDiscovered, 1);

  // Duplicate discovery is ignored
  const dup = recordWonderDiscovered(state, heliosWonders[0].key);
  assert.equal(dup.discovered, false);
  assert.equal(dup.pointsAwarded, 0);
  assert.equal(dup.state.totalWondersDiscovered, 1);
});

test('realm portals teleport freely between all 4 realms and preserve collected relics', () => {
  let state = startNewRun(createInitialRunState());
  assert.equal(state.realm, 'helios');

  const jump1 = travelToRealm(state, 'crystal');
  assert.equal(jump1.traveled, true);
  assert.equal(jump1.firstDiscovery, true);
  assert.equal(jump1.bonusPoints, 500);
  state = jump1.state;
  assert.equal(state.realm, 'crystal');

  const r1 = recordRelicCollected(state, 'crystal:0');
  state = r1.state;
  assert.equal(state.totalRelicsCollected, 1);

  state = travelToRealm(state, 'citadel').state;
  assert.equal(state.realm, 'citadel');
  const jumpBack = travelToRealm(state, 'crystal');
  assert.equal(jumpBack.traveled, true);
  assert.equal(jumpBack.firstDiscovery, false);
  assert.equal(jumpBack.bonusPoints, 0);
  state = jumpBack.state;

  const dup = recordRelicCollected(state, 'crystal:0');
  assert.equal(dup.pointsAwarded, 0);
  assert.equal(dup.state.totalRelicsCollected, 1);
});

test('collecting 10 relics across realms unlocks Citadel Ascent Core for victory', () => {
  let state = startNewRun(createInitialRunState());

  const locked = enterAscentCore(state);
  assert.equal(locked.victory, false);
  assert.equal(locked.state.phase, 'playing');

  const keys = [
    'helios:0', 'helios:1', 'helios:2',
    'crystal:0', 'crystal:1', 'crystal:2',
    'forge:0', 'forge:1', 'forge:2',
    'citadel:0',
  ];
  assert.equal(keys.length, TOTAL_RELICS_GOAL);

  for (let i = 0; i < keys.length; i++) {
    const res = recordRelicCollected(state, keys[i]);
    state = res.state;
    assert.ok(res.pointsAwarded > 0);
    assert.equal(res.unlockedAscentNow, i === TOTAL_RELICS_GOAL - 1);
  }

  assert.equal(state.ascentUnlocked, true);
  const win = enterAscentCore(state);
  assert.equal(win.victory, true);
  assert.equal(win.state.phase, 'gameover');
  assert.equal(win.state.outcome, 'victory');
  assert.equal(win.state.snapshot?.totalRelicsCollected, TOTAL_RELICS_GOAL);
});

test('combat mode hull damage honors invulnerability window and reaches defeat at 0 HP', () => {
  let state = startNewRun(setGameMode(createInitialRunState(), 'combat'));
  assert.equal(state.mode, 'combat');

  let hit = applyPlayerDamage(state, 1);
  assert.equal(hit.applied, true);
  assert.equal(hit.defeated, false);
  assert.equal(hit.state.hp, MAX_HULL_HP - 1);
  state = hit.state;

  const blocked = applyPlayerDamage(state, 1);
  assert.equal(blocked.applied, false);

  for (let i = 0; i < 40; i++) {
    state = tickRunTimers(state, 0.04, false).state;
  }
  assert.equal(state.invulnTimer, 0);

  hit = applyPlayerDamage(state, MAX_HULL_HP - 1);
  assert.equal(hit.applied, true);
  assert.equal(hit.defeated, true);
  assert.equal(hit.state.phase, 'gameover');
  assert.equal(hit.state.outcome, 'defeat');
});

test('combat mode boost drains, overheats at 0, and recovers cleanly after cooldown threshold', () => {
  let state = startNewRun(createInitialRunState(), 'combat');
  assert.equal(state.boost, MAX_BOOST);

  let activeCount = 0;
  for (let i = 0; i < 90; i++) {
    const step = tickRunTimers(state, 0.05, true);
    state = step.state;
    if (step.boostActive) activeCount++;
    if (state.boostOverheated) break;
  }
  assert.ok(activeCount > 0);
  assert.equal(state.boost, 0);
  assert.equal(state.boostOverheated, true);

  const stalled = tickRunTimers(state, 0.05, true);
  assert.equal(stalled.boostActive, false);

  for (let i = 0; i < 30; i++) {
    state = tickRunTimers(state, 0.05, false).state;
  }
  assert.equal(state.boostOverheated, false);
  assert.ok(state.boost >= 14);
});

test('realm difficulty ramp scales across Helios -> Crystal -> Forge -> Citadel', () => {
  const r1 = getRealmConfig('helios');
  const r2 = getRealmConfig('crystal');
  const r3 = getRealmConfig('forge');
  const r4 = getRealmConfig('citadel');

  assert.ok(r4.maxEnemies > r3.maxEnemies && r3.maxEnemies > r2.maxEnemies && r2.maxEnemies > r1.maxEnemies);
  assert.ok(r4.enemySpeedScale > r1.enemySpeedScale);
  assert.ok(r4.portals.length >= 2 && r1.portals.length >= 2);

  assert.equal(pickArchetypeForRealm('helios', 0.1), 'interceptor');
  assert.equal(pickArchetypeForRealm('crystal', 0.7), 'orbiter');
  assert.equal(pickArchetypeForRealm('citadel', 0.95), 'dreadnought');
});

test('attack token pool enforces max concurrent attackers and scoring scales with combo', () => {
  const pool = new AttackTokenPool(2);
  assert.equal(pool.acquire(101), true);
  assert.equal(pool.acquire(102), true);
  assert.equal(pool.acquire(103), false);
  pool.release(101);
  assert.equal(pool.acquire(103), true);

  let state = startNewRun(createInitialRunState(), 'combat');
  const kill1 = recordEnemyDestroyed(state, 'interceptor');
  state = kill1.state;
  const kill2 = recordEnemyDestroyed(state, 'dreadnought');
  assert.equal(kill1.pointsAwarded, 120);
  assert.equal(kill2.pointsAwarded, 640);
});

test('enemies spawn strictly inside the player forward cone and rear threats fail front-arc check', () => {
  const shipPos = { x: 0, y: 0, z: 0 };
  const shipForward = { x: 0, y: 0, z: -1 };

  assert.equal(isInFrontArc(shipPos, shipForward, { x: 4, y: 0, z: -30 }), true);
  assert.equal(isInFrontArc(shipPos, shipForward, { x: 0, y: 0, z: 25 }), false);

  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 3]) {
    const fwd = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const pos = computeFrontArcSpawnPosition(shipPos, yaw, 55, u, 0.5);
      assert.equal(isInFrontArc(shipPos, fwd, pos, 0.45), true);
    }
  }

  assert.equal(
    spheresOverlap({ x: 0, y: 0, z: 0 }, 2, { x: 3, y: 0, z: 0 }, 1.5),
    true,
  );
  assert.equal(formatTimeMMSS(125.9), '02:05');
});

test('touch virtual joystick applies deadzone, circular clamp, and upward-forward axis mapping', () => {
  // Inside deadzone -> zero flight output
  const dead = normalizeJoystickVector(3, -2, 50, 0.12);
  assert.equal(dead.x, 0);
  assert.equal(dead.y, 0);

  // Full upward drag (negative screen dy) -> +1 forward thrust, 0 yaw
  const up = normalizeJoystickVector(0, -100, 50, 0.12);
  assert.equal(up.x, 0);
  assert.equal(up.y, 1);
  assert.equal(up.knobY, -50);

  // Full right drag -> +1 x, clamped knob radius
  const right = normalizeJoystickVector(80, 0, 50, 0.12);
  assert.equal(right.x, 1);
  assert.equal(right.y, 0);
  assert.equal(right.knobX, 50);

  // Diagonal drag beyond radius -> knob stays on circle of radius 50, vector length <= 1
  const diag = normalizeJoystickVector(100, -100, 50, 0.12);
  assert.ok(Math.abs(Math.hypot(diag.knobX, diag.knobY) - 50) < 0.001);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 0.001);
  assert.ok(diag.x > 0 && diag.y > 0);
});
