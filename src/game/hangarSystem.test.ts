import assert from 'node:assert/strict';
import test from 'node:test';
import { getBossPhase, getRealmBoss } from './bossConfig.ts';
import {
  awardCredits,
  computeShipBonuses,
  createDefaultHangar,
  purchaseOrEquipSkin,
  purchaseUpgrade,
  sanitizeHangar,
} from './hangarSystem.ts';

test('hangar starts with 300 credits and Vanguard skin equipped', () => {
  const h = createDefaultHangar();
  assert.equal(h.credits, 300);
  assert.equal(h.equippedSkin, 'vanguard');
  assert.deepEqual(h.ownedSkins, ['vanguard']);
  assert.equal(computeShipBonuses(h).twinPlasma, false);
});

test('purchaseUpgrade deducts credits, unlocks Twin Plasma at weapon lvl 2, and enforces caps', () => {
  let h = awardCredits(createDefaultHangar(), 2000);
  const w1 = purchaseUpgrade(h, 'weapon');
  assert.equal(w1.ok, true);
  h = w1.hangar;
  assert.equal(computeShipBonuses(h).twinPlasma, false);

  const w2 = purchaseUpgrade(h, 'weapon');
  assert.equal(w2.ok, true);
  h = w2.hangar;
  assert.equal(computeShipBonuses(h).twinPlasma, true);

  const w3 = purchaseUpgrade(h, 'weapon');
  assert.equal(w3.ok, true);
  h = w3.hangar;
  assert.equal(computeShipBonuses(h).boltDamage, 1.5);

  const w4 = purchaseUpgrade(h, 'weapon');
  assert.equal(w4.ok, false);

  const broke = purchaseUpgrade(createDefaultHangar(), 'engine');
  assert.equal(broke.ok, true);
  const broke2 = purchaseUpgrade(broke.hangar, 'engine');
  assert.equal(broke2.ok, false);
});

test('purchaseOrEquipSkin handles insufficient credits, buying, and re-equipping', () => {
  let h = createDefaultHangar();
  const fail = purchaseOrEquipSkin(h, 'helios_gold');
  assert.equal(fail.ok, false);

  h = awardCredits(h, 500);
  const buy = purchaseOrEquipSkin(h, 'helios_gold');
  assert.equal(buy.ok, true);
  assert.equal(buy.purchased, true);
  assert.equal(buy.hangar.equippedSkin, 'helios_gold');
  assert.equal(buy.hangar.credits, 350);

  const equipBack = purchaseOrEquipSkin(buy.hangar, 'vanguard');
  assert.equal(equipBack.ok, true);
  assert.equal(equipBack.purchased, false);
  assert.equal(equipBack.hangar.equippedSkin, 'vanguard');
});

test('sanitizeHangar rejects unowned equipped skins and clamps upgrade levels', () => {
  const clean = sanitizeHangar({
    credits: -50,
    equippedSkin: 'crimson_nova',
    ownedSkins: ['bogus'],
    upgrades: { hull: 9, weapon: -2, engine: 2, scanner: 1 },
  });
  assert.equal(clean.credits, 0);
  assert.equal(clean.equippedSkin, 'vanguard');
  assert.deepEqual(clean.ownedSkins, ['vanguard']);
  assert.equal(clean.upgrades.hull, 3);
  assert.equal(clean.upgrades.weapon, 0);
  assert.equal(clean.upgrades.engine, 2);
});

test('boss phase shifts to 2 at <= 50% HP across all 4 realms', () => {
  const boss = getRealmBoss('citadel');
  assert.equal(getBossPhase(boss.maxHp, boss.maxHp), 1);
  assert.equal(getBossPhase(boss.maxHp * 0.51, boss.maxHp), 1);
  assert.equal(getBossPhase(boss.maxHp * 0.5, boss.maxHp), 2);
  assert.equal(getBossPhase(1, boss.maxHp), 2);
});
