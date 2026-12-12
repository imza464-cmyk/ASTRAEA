import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ODYSSEY_CHAPTERS,
  applyAiBranchInfluence,
  applyOdysseyChoice,
  createInitialOdysseyState,
  evaluateOrbitApproach,
  getAllVisitedPlanetNames,
  getOdysseyBranchDef,
  getOdysseyObjectiveText,
  getOdysseyProgressRatio,
  getPlanetOrbitCaptureRadius,
  getPlanetOrbitScanRadius,
  recordAiSignalDecoded,
  recordPlanetOrbitVisit,
  setOdysseyAiWaypoint,
  syncOdysseyProgress,
} from './odysseyStory.ts';

test('Odyssey defines 5 sequential chapters spanning all 4 Milky Way realms', () => {
  assert.equal(ODYSSEY_CHAPTERS.length, 5);
  assert.equal(ODYSSEY_CHAPTERS[0].roman, 'I');
  assert.equal(ODYSSEY_CHAPTERS[4].roman, 'V');
  assert.deepEqual(
    ODYSSEY_CHAPTERS.map((c) => c.realmHint),
    ['helios', 'crystal', 'crystal', 'forge', 'citadel'],
  );
});

test('Explore mode completes all 5 Odyssey chapters with both branching choices and ship upgrades', () => {
  let state = createInitialOdysseyState();
  assert.equal(state.chapter, 1);
  assert.equal(getOdysseyProgressRatio(state, 'explore'), 0);

  // Visit a Helios planet orbit -> 50% of Chapter 1, idempotent on second visit
  const firstVisit = recordPlanetOrbitVisit(state, 'helios', 'Aurelia Prime', 'explore');
  assert.equal(firstVisit.firstTimeForPlanet, true);
  assert.equal(firstVisit.advancedChapter, null);
  state = firstVisit.state;
  assert.equal(getOdysseyProgressRatio(state, 'explore'), 0.5);

  const dupVisit = recordPlanetOrbitVisit(state, 'helios', 'Aurelia Prime', 'explore');
  assert.equal(dupVisit.firstTimeForPlanet, false);
  assert.equal(dupVisit.state.visitedPlanetTotal, 1);

  // Discover 1 wonder -> completes Chapter 1 and unlocks Choice 1
  const ch1Done = syncOdysseyProgress(state, {
    realm: 'helios',
    mode: 'explore',
    totalRelicsCollected: 0,
    totalWondersDiscovered: 1,
  });
  assert.equal(ch1Done.advancedChapter?.number, 1);
  assert.equal(ch1Done.state.chapter, 2);
  assert.equal(ch1Done.unlockedChoice?.id, 'chapter1_protocol');
  state = ch1Done.state;

  // Apply Choice 1 ('science') -> boosts scanner range by +25% and awards +400 bonus
  const applied1 = applyOdysseyChoice(state, 'science');
  assert.equal(applied1.chosen?.id, 'science');
  state = applied1.state;
  assert.equal(state.pendingChoice, null);
  assert.equal(state.scannerRangeMult, 1.25);
  assert.equal(state.speedMult, 1);
  assert.equal(state.bonusScoreAwarded, 400);

  // Chapter 2: collect 2 relics + jump to Crystal Nebula
  const ch2Done = syncOdysseyProgress(state, {
    realm: 'crystal',
    mode: 'explore',
    totalRelicsCollected: 2,
    totalWondersDiscovered: 1,
  });
  assert.equal(ch2Done.advancedChapter?.number, 2);
  assert.equal(ch2Done.state.chapter, 3);
  state = ch2Done.state;

  // Chapter 3: visit a Crystal Nebula planet + reach 3 wonders -> unlocks Choice 2
  state = recordPlanetOrbitVisit(state, 'crystal', 'Cryo-IX', 'explore').state;
  const ch3Done = syncOdysseyProgress(state, {
    realm: 'crystal',
    mode: 'explore',
    totalRelicsCollected: 3,
    totalWondersDiscovered: 3,
  });
  assert.equal(ch3Done.advancedChapter?.number, 3);
  assert.equal(ch3Done.state.chapter, 4);
  assert.equal(ch3Done.unlockedChoice?.id, 'chapter3_resonance');
  state = ch3Done.state;

  // Apply Choice 2 ('harmony') -> +12% speed & +15% scanner & +600 bonus
  const applied2 = applyOdysseyChoice(state, 'harmony');
  assert.equal(applied2.chosen?.id, 'harmony');
  state = applied2.state;
  assert.equal(state.scannerRangeMult, 1.4);
  assert.equal(state.speedMult, 1.12);
  assert.equal(state.bonusScoreAwarded, 1000);

  // Chapter 4: visit a Crimson Forge planet + reach 6 relics
  state = recordPlanetOrbitVisit(state, 'forge', 'Pyroclast', 'explore').state;
  const ch4Done = syncOdysseyProgress(state, {
    realm: 'forge',
    mode: 'explore',
    totalRelicsCollected: 6,
    totalWondersDiscovered: 4,
  });
  assert.equal(ch4Done.advancedChapter?.number, 4);
  assert.equal(ch4Done.state.chapter, 5);
  state = ch4Done.state;

  // Chapter 5: complete Ascent Core in Ancient Citadel -> Odyssey completed!
  const finale = syncOdysseyProgress(state, {
    realm: 'citadel',
    mode: 'explore',
    totalRelicsCollected: 10,
    totalWondersDiscovered: 6,
    ascentCompleted: true,
  });
  assert.equal(finale.odysseyCompletedNow, true);
  assert.equal(finale.state.odysseyCompleted, true);
  assert.equal(getOdysseyProgressRatio(finale.state, 'explore'), 1);
  assert.deepEqual(getAllVisitedPlanetNames(finale.state), ['Aurelia Prime', 'Cryo-IX', 'Pyroclast']);
  assert.equal(finale.state.branch, 'explorer');
  assert.ok(getOdysseyObjectiveText(finale.state, 'explore').includes('YILDIZ HARİTACISI FİNALİ'));
});

test('Combat mode progresses Chapters 1 & 3 using Star Relics instead of Cosmic Wonders', () => {
  let state = createInitialOdysseyState();
  state = recordPlanetOrbitVisit(state, 'helios', 'Yeni Gaia', 'combat').state;

  // In combat mode, 1 relic + 1 planet orbit finishes Chapter 1
  const ch1 = syncOdysseyProgress(state, {
    realm: 'helios',
    mode: 'combat',
    totalRelicsCollected: 1,
    totalWondersDiscovered: 0,
  });
  assert.equal(ch1.advancedChapter?.number, 1);
  assert.equal(ch1.state.chapter, 2);
  state = applyOdysseyChoice(ch1.state, 'velocity').state;
  assert.equal(state.speedMult, 1.18);
  assert.equal(state.branch, 'vanguard');

  // Chapter 2 & 3 in combat mode
  state = syncOdysseyProgress(state, {
    realm: 'crystal',
    mode: 'combat',
    totalRelicsCollected: 2,
    totalWondersDiscovered: 0,
  }).state;
  assert.equal(state.chapter, 3);

  state = recordPlanetOrbitVisit(state, 'crystal', 'Thalassa-V', 'combat').state;
  const ch3 = syncOdysseyProgress(state, {
    realm: 'crystal',
    mode: 'combat',
    totalRelicsCollected: 4,
    totalWondersDiscovered: 0,
  });
  assert.equal(ch3.advancedChapter?.number, 3);
  assert.equal(ch3.state.chapter, 4);
  state = applyOdysseyChoice(ch3.state, 'archive').state;
  assert.equal(state.bonusScoreAwarded, 1600);
});

test('ASTRAEA-IX comms directives shift Odyssey branch, lock waypoints, and track decoded AI signals', () => {
  let state = createInitialOdysseyState();
  assert.equal(state.branch, 'undecided');

  // AI conversation shifts branch toward archivist and updates flavor
  const shift1 = applyAiBranchInfluence(state, 'archivist', 2);
  assert.equal(shift1.branchChanged, true);
  assert.equal(shift1.state.branch, 'archivist');
  assert.equal(getOdysseyBranchDef(shift1.state.branch).badge, 'ARŞİV YOLU');
  state = shift1.state;

  // Setting an AI waypoint for a decoded signal and capturing it clears signal waypoint and increments counter
  state = setOdysseyAiWaypoint(state, { label: 'KUANTUM YANKI', kind: 'signal' });
  assert.equal(state.activeAiWaypoint?.label, 'KUANTUM YANKI');
  state = recordAiSignalDecoded(state);
  assert.equal(state.decodedAiSignals, 1);
  assert.equal(state.activeAiWaypoint, null);
});

test('evaluateOrbitApproach computes capture radius, scanner-orbit range, and remaining distance accurately', () => {
  // Yeni Gaia has radius 185 -> capture at ~471.75m, scan capture at ~629m
  const capture = getPlanetOrbitCaptureRadius(185);
  const scan = getPlanetOrbitScanRadius(185);
  assert.ok(capture > 450 && capture < 500);
  assert.ok(scan > 600);

  // At 565m (right where a playtester felt close to Yeni Gaia): within scan range & guide range!
  const mid = evaluateOrbitApproach(565, 185);
  assert.equal(mid.inOrbit, false);
  assert.equal(mid.inScanRange, true);
  assert.equal(mid.withinGuideRange, true);
  assert.ok(mid.remainingToOrbit > 80 && mid.remainingToOrbit < 110);
  assert.ok(mid.progress > 0.7 && mid.progress < 1);

  // Inside capture radius -> inOrbit = true, remaining = 0, progress = 1
  const inside = evaluateOrbitApproach(440, 185);
  assert.equal(inside.inOrbit, true);
  assert.equal(inside.remainingToOrbit, 0);
  assert.equal(inside.progress, 1);

  // Far away -> outside guide range (185 * 7.8 = 1443m)
  const far = evaluateOrbitApproach(1700, 185);
  assert.equal(far.withinGuideRange, false);
  assert.equal(far.inScanRange, false);
  assert.equal(far.progress, 0);
});

