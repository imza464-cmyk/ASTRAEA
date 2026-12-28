import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { LiveUniverseStore } from './liveUniverseStore.ts';
import { isAllowedSameOriginRequest } from './odysseyGuards.ts';

test('LiveUniverseStore sorts, filters, sanitizes, and caps leaderboard entries', () => {
  const store = new LiveUniverseStore(null);

  const bad = store.addLeaderboardEntry({ captain: 'A', score: 100, mode: 'explore' });
  assert.equal(bad.ok, false);

  store.addLeaderboardEntry({
    captain: 'Nova',
    score: 4200,
    mode: 'combat',
    branch: 'vanguard',
    bossesDefeated: 2,
  });
  store.addLeaderboardEntry({
    captain: 'Orion<script>',
    score: 999999,
    mode: 'explore',
    branch: 'explorer',
  });

  const all = store.getLeaderboard('all');
  assert.equal(all.length, 2);
  assert.equal(all[0].score, 250_000);
  assert.ok(!all[0].captain.includes('<'));
  assert.equal(store.getLeaderboard('combat').length, 1);
  assert.equal(store.getLeaderboard('combat')[0].bossesDefeated, 2);
});

test('LiveUniverseStore manages beacons and persists atomically to disk', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astraea-store-'));
  const filePath = path.join(tmpDir, 'universe.json');
  try {
    const store = new LiveUniverseStore(filePath);
    const bad = store.addBeacon({ captain: 'Vega', realm: 'mars', message: 'Selam' });
    assert.equal(bad.ok, false);

    const ok = store.addBeacon({
      captain: 'Vega',
      realm: 'crystal',
      message: 'Zümrüt halkalar harika görünüyor!',
      x: 4200,
      y: -15,
      z: -310,
    });
    assert.equal(ok.ok, true);
    assert.equal(ok.beacon?.x, 1200);

    const reloaded = new LiveUniverseStore(filePath);
    const list = reloaded.getBeacons('crystal');
    assert.equal(list.length, 1);
    assert.equal(list[0].captain, 'Vega');
    assert.equal(reloaded.getBeacons('helios').length, 0);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('isAllowedSameOriginRequest honors explicit allowedOrigins list for hybrid Pages + VPS', () => {
  assert.equal(
    isAllowedSameOriginRequest({
      origin: 'https://imza464-cmyk.github.io',
      host: 'api.astraea.example.com',
      allowedOrigins: ['https://imza464-cmyk.github.io'],
    }),
    true,
  );
  assert.equal(
    isAllowedSameOriginRequest({
      origin: 'https://evil.example.org',
      host: 'api.astraea.example.com',
      allowedOrigins: ['https://imza464-cmyk.github.io'],
    }),
    false,
  );
});
