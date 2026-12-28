import assert from 'node:assert/strict';
import test from 'node:test';
import { createInitialOdysseyState, recordPlanetOrbitVisit } from './odysseyStory.ts';
import {
  ALL_PLANET_CODEX,
  createDefaultProfile,
  createDefaultSettings,
  mergeRunIntoProfile,
  sanitizeProfile,
  sanitizeSettings,
  validateSavedRun,
} from './saveSystem.ts';
import {
  createInitialRunState,
  finalizeRun,
  recordWonderDiscovered,
  startNewRun,
  travelToRealm,
} from './spaceRules.ts';

test('sanitizeSettings clamps out-of-range numbers and falls back safely', () => {
  const clean = sanitizeSettings({
    quality: 'ultra',
    bloomEnabled: 'yes',
    masterVolume: 4.5,
    musicVolume: -0.2,
    sfxVolume: NaN,
    sensitivity: 9.0,
    invertPitch: true,
    fov: 140,
    showFps: true,
  });

  const def = createDefaultSettings();
  assert.equal(clean.quality, def.quality);
  assert.equal(clean.bloomEnabled, def.bloomEnabled);
  assert.equal(clean.masterVolume, 1);
  assert.equal(clean.musicVolume, 0);
  assert.equal(clean.sfxVolume, def.sfxVolume);
  assert.equal(clean.sensitivity, 1.8);
  assert.equal(clean.invertPitch, true);
  assert.equal(clean.fov, 78);
  assert.equal(clean.showFps, true);
});

test('sanitizeProfile migrates legacy best score and rejects unknown achievements', () => {
  const prof = sanitizeProfile(
    {
      bestScore: 1200,
      discoveredPlanets: ['AURELİA PRİME', 'AURELİA PRİME'],
      visitedRealms: ['crystal', 'bogus'],
      unlockedAchievements: ['first_orbit', 'nonexistent_badge'],
    },
    3400,
  );

  assert.equal(prof.bestScore, 3400);
  assert.deepEqual(prof.discoveredPlanets, ['AURELİA PRİME']);
  assert.ok(prof.visitedRealms.includes('helios'));
  assert.ok(prof.visitedRealms.includes('crystal'));
  assert.ok(!prof.visitedRealms.includes('bogus' as never));
  assert.deepEqual(prof.unlockedAchievements, ['first_orbit']);
});

test('mergeRunIntoProfile unlocks achievements across exploration and flawless combat', () => {
  let profile = createDefaultProfile(0);
  let state = startNewRun(createInitialRunState(0, 'explore'), 'explore');
  let odyssey = createInitialOdysseyState();

  odyssey = recordPlanetOrbitVisit(odyssey, 'helios', 'AURELİA PRİME', 'explore').state;
  state = recordWonderDiscovered(state, 'helios:observatory').state;
  state = recordWonderDiscovered(state, 'helios:beacon').state;
  state = recordWonderDiscovered(state, 'helios:ark').state;
  state = travelToRealm(state, 'crystal').state;
  state = travelToRealm(state, 'forge').state;
  state = travelToRealm(state, 'citadel').state;

  const r1 = mergeRunIntoProfile(profile, state, odyssey);
  profile = r1.profile;
  assert.ok(r1.newlyUnlocked.includes('first_orbit'));
  assert.ok(r1.newlyUnlocked.includes('wonder_hunter'));
  assert.ok(r1.newlyUnlocked.includes('realm_walker'));

  let combat = startNewRun(createInitialRunState(profile.bestScore, 'combat'), 'combat');
  combat = { ...combat, score: 5400, bestScore: 5400, damageTaken: 0 };
  combat = finalizeRun(combat, 'victory');

  const r2 = mergeRunIntoProfile(profile, combat, odyssey, { isRunEnd: true });
  assert.ok(r2.newlyUnlocked.includes('ace_pilot'));
  assert.ok(r2.newlyUnlocked.includes('odyssey_victor'));
  assert.ok(r2.newlyUnlocked.includes('flawless_combat'));
  assert.equal(r2.profile.victories, 1);
  assert.equal(r2.profile.totalRuns, 1);
});

test('validateSavedRun rejects gameover/corrupted payloads and accepts active runs', () => {
  const active = startNewRun(createInitialRunState(0, 'explore'), 'explore');
  const odyssey = createInitialOdysseyState();

  assert.equal(validateSavedRun(null), null);
  assert.equal(
    validateSavedRun({ version: 2, state: active, odyssey, shipPos: { x: 0, y: 0, z: 0 } }),
    null,
  );
  assert.equal(
    validateSavedRun({
      version: 1,
      state: finalizeRun(active, 'victory'),
      odyssey,
      shipPos: { x: 0, y: 0, z: 0 },
    }),
    null,
  );

  const valid = validateSavedRun({
    version: 1,
    savedAt: 123456,
    state: { ...active, phase: 'paused' },
    odyssey,
    shipPos: { x: 10, y: 5, z: -20 },
    shipYaw: 0.4,
  });
  assert.ok(valid !== null);
  assert.equal(valid.state.phase, 'playing');
  assert.equal(valid.shipPos.z, -20);
  assert.equal(ALL_PLANET_CODEX.length, 25);
});
