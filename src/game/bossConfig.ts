import type { RealmId } from './spaceRules';

export interface RealmBossDef {
  readonly realm: RealmId;
  readonly name: string;
  readonly title: string;
  readonly maxHp: number;
  readonly scoreReward: number;
  readonly creditReward: number;
  readonly accentHex: number;
  readonly coreHex: number;
  readonly spawnAfterKills: number;
}

export const REALM_BOSSES: Readonly<Record<RealmId, RealmBossDef>> = {
  helios: {
    realm: 'helios',
    name: 'HELIOS ÖNCÜ KRUVAZÖRÜ',
    title: 'Orion Kolu Muhafızı',
    maxHp: 22,
    scoreReward: 1200,
    creditReward: 350,
    accentHex: 0xf5a623,
    coreHex: 0xffd26a,
    spawnAfterKills: 3,
  },
  crystal: {
    realm: 'crystal',
    name: 'ZÜMRÜT PRİZMA ARKHONU',
    title: 'Perseus Kolu Muhafızı',
    maxHp: 28,
    scoreReward: 1600,
    creditReward: 450,
    accentHex: 0x2ce6a8,
    coreHex: 0x99ffe6,
    spawnAfterKills: 3,
  },
  forge: {
    realm: 'forge',
    name: 'DEMİRHANE TİTANI',
    title: 'Yay Kolu Muhafızı',
    maxHp: 34,
    scoreReward: 2000,
    creditReward: 600,
    accentHex: 0xff6b3d,
    coreHex: 0xffb347,
    spawnAfterKills: 3,
  },
  citadel: {
    realm: 'citadel',
    name: 'ASTRAL HÜKÜMDAR',
    title: 'Galaktik Merkez Muhafızı',
    maxHp: 42,
    scoreReward: 2800,
    creditReward: 800,
    accentHex: 0xd96bff,
    coreHex: 0xf2c2ff,
    spawnAfterKills: 3,
  },
  andromeda: {
    realm: 'andromeda',
    name: 'ANDROMEDA LEVİATHAN',
    title: 'Bilinmeyen Galaksi Boşluk Hükümdarı',
    maxHp: 54,
    scoreReward: 4200,
    creditReward: 1200,
    accentHex: 0x00f5d4,
    coreHex: 0xff4df0,
    spawnAfterKills: 3,
  },
};

export function getRealmBoss(realm: RealmId): RealmBossDef {
  return REALM_BOSSES[realm];
}

export function getBossPhase(hp: number, maxHp: number): 1 | 2 {
  if (maxHp <= 0) return 1;
  return hp / maxHp <= 0.5 ? 2 : 1;
}
