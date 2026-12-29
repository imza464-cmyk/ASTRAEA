export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type GameOutcome = 'none' | 'victory' | 'defeat';
export type GameMode = 'explore' | 'combat';
export type EnemyArchetype = 'interceptor' | 'orbiter' | 'dreadnought';
export type RealmId = 'helios' | 'crystal' | 'forge' | 'citadel' | 'andromeda';
export type CosmicWonderStyle = 'astrolabe' | 'monolith' | 'archway';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface CosmicWonderDef {
  key: string;
  realm: RealmId;
  name: string;
  lore: string;
  style: CosmicWonderStyle;
  colorHex: number;
  position: Vec3Like;
}

export interface PortalDestination {
  targetRealm: RealmId;
  label: string;
  position: Vec3Like;
  colorHex: number;
  isWormhole?: boolean;
}

export interface RealmConfig {
  id: RealmId;
  index: number; // 1..4
  name: string;
  subtitle: string;
  relicCount: number;
  maxEnemies: number;
  spawnInterval: number;
  enemySpeedScale: number;
  enemyFireRateScale: number;
  archetypeWeights: Record<EnemyArchetype, number>;
  accentHex: number;
  skyTopHex: number;
  skyMidHex: number;
  skyBottomHex: number;
  fogHex: number;
  keyLightHex: number;
  hemiSkyHex: number;
  portals: readonly PortalDestination[];
  hasAscentGate?: boolean;
}

export const TOTAL_REALMS = 4;
export const TOTAL_RELICS_GOAL = 10;
export const TOTAL_WONDERS_GOAL = 12;
export const MAX_HULL_HP = 5;
export const MAX_BOOST = 100;
export const BOOST_DRAIN_PER_SEC = 34;
export const BOOST_REGEN_PER_SEC = 28;
export const BOOST_MIN_ACTIVATION = 14;
export const PLAYER_INVULN_DURATION = 1.15;
export const MAX_CONCURRENT_ATTACKERS = 3;
export const COMBO_DECAY_SECONDS = 5.5;

export const REALM_WONDERS: Record<RealmId, readonly CosmicWonderDef[]> = {
  helios: [
    {
      key: 'helios:observatory',
      realm: 'helios',
      name: 'HALKALI DEV GÖZLEMEVİ',
      lore: 'Kadim kâşiflerin Aurelia Prime halkalarını dinlediği sessiz yörünge istasyonu.',
      style: 'astrolabe',
      colorHex: 0x38d9f5,
      position: { x: 86, y: 18, z: -225 },
    },
    {
      key: 'helios:beacon',
      realm: 'helios',
      name: 'GÜNEŞ RÜZGARI FENERİ',
      lore: 'Orion Kolundaki yıldız rüzgarlarından ışık toplayıp uzak dünyalara yol gösteren kadim kule.',
      style: 'monolith',
      colorHex: 0xffcf56,
      position: { x: -245, y: 24, z: -470 },
    },
    {
      key: 'helios:ark',
      realm: 'helios',
      name: 'KAYIP KOLONİ TAKI',
      lore: 'Yeni Gaia yörüngesinin ötesinde süzülen, ilk yıldızlararası yolculuktan kalan altın kemer.',
      style: 'archway',
      colorHex: 0x7ef5ff,
      position: { x: 315, y: -18, z: -560 },
    },
  ],
  crystal: [
    {
      key: 'crystal:altar',
      realm: 'crystal',
      name: 'İKİZ GÜNEŞLER SUNAĞI',
      lore: 'Perseus Kolunda iki yıldızın çekim dengesinde süzülen saf zümrüt rezonans taşı.',
      style: 'monolith',
      colorHex: 0x2ce6a8,
      position: { x: 42, y: 16, z: -175 },
    },
    {
      key: 'crystal:arch',
      realm: 'crystal',
      name: 'ZÜMRÜT YANKI KEMERİ',
      lore: 'İçinden geçen yıldız ışığını sonsuz armonik yankılara bölen kristal kapı.',
      style: 'archway',
      colorHex: 0x62f5d8,
      position: { x: -275, y: -22, z: -485 },
    },
    {
      key: 'crystal:choir',
      realm: 'crystal',
      name: 'KRİSTAL KOROSU',
      lore: 'Derin uzayda titreşerek Samanyolu’nun en eski şarkısını fısıldayan astrolab.',
      style: 'astrolabe',
      colorHex: 0x99ffe6,
      position: { x: 335, y: 28, z: -580 },
    },
  ],
  forge: [
    {
      key: 'forge:spire',
      realm: 'forge',
      name: 'MAGMA ÇEKİRDEK KULESİ',
      lore: 'Kırık magma dünyalarının ısısını saf yıldıza dönüştüren kadim obelisk.',
      style: 'monolith',
      colorHex: 0xff6b3d,
      position: { x: -44, y: 14, z: -172 },
    },
    {
      key: 'forge:heart',
      realm: 'forge',
      name: 'KIZIL YILDIZ KALBİ',
      lore: 'Yay Kolunda bronz halkalar arasında hapsolmuş sönmeyen güneş plazması küresi.',
      style: 'astrolabe',
      colorHex: 0xffb347,
      position: { x: 265, y: -16, z: -475 },
    },
    {
      key: 'forge:gate',
      realm: 'forge',
      name: 'BAZALT GEÇİT ANITI',
      lore: 'Volkanik meteorlardan oyulmuş, demirhane ustalarının sessiz mührü.',
      style: 'archway',
      colorHex: 0xff8a65,
      position: { x: -330, y: 30, z: -575 },
    },
  ],
  citadel: [
    {
      key: 'citadel:bell',
      realm: 'citadel',
      name: 'ASTRAL DYSON ÇANI',
      lore: 'Samanyolu merkezindeki tüm portalları tek bir frekansta buluşturan altın küre.',
      style: 'astrolabe',
      colorHex: 0xffd25a,
      position: { x: -64, y: 16, z: -182 },
    },
    {
      key: 'citadel:archive',
      realm: 'citadel',
      name: 'EBEDİYET KÜTÜPHANESİ',
      lore: 'Evrenin doğuşundan bu yana keşfedilen her yıldızın hafıza kristali.',
      style: 'monolith',
      colorHex: 0xd96bff,
      position: { x: 285, y: 26, z: -495 },
    },
    {
      key: 'citadel:mirror',
      realm: 'citadel',
      name: 'KOZMİK UFUK AYNASI',
      lore: 'Öte galaksilerin parıltısını yansıtan ametist zaman kemeri.',
      style: 'archway',
      colorHex: 0xe6b4ff,
      position: { x: -285, y: -24, z: -565 },
    },
  ],
  andromeda: [
    {
      key: 'andromeda:singularity_eye',
      realm: 'andromeda',
      name: 'GARGANTUA GÖZLEMEVİ',
      lore: 'Bilinmeyen Andromeda Yarığındaki süper kütleli kara deliğin zaman bükülmesini ölçen yabancı yapı.',
      style: 'astrolabe',
      colorHex: 0x00f5d4,
      position: { x: 165, y: 24, z: -310 },
    },
    {
      key: 'andromeda:xeno_monolith',
      realm: 'andromeda',
      name: 'YABANCI MONOLİT AĞI',
      lore: 'Samanyolu dışındaki eski bir uygarlığın bıraktığı, yıldız haritası yayan gizemli kara dikilitaş.',
      style: 'monolith',
      colorHex: 0xff3df0,
      position: { x: -290, y: 18, z: -480 },
    },
    {
      key: 'andromeda:einstein_arch',
      realm: 'andromeda',
      name: 'EINSTEIN-ROSEN ÇEKİRDEĞİ',
      lore: 'İki galaksiyi birbirine bağlayan hiper-uzay solucan deliğinin titreşen kuantum kapısı.',
      style: 'archway',
      colorHex: 0x55d8ff,
      position: { x: 260, y: -26, z: -580 },
    },
  ],
};

export const REALM_CONFIGS: readonly RealmConfig[] = [
  {
    id: 'helios',
    index: 1,
    name: 'HELIOS EŞİĞİ',
    subtitle: 'Samanyolu · Orion Kolu',
    relicCount: 3,
    maxEnemies: 5,
    spawnInterval: 5.2,
    enemySpeedScale: 1.0,
    enemyFireRateScale: 1.0,
    archetypeWeights: {
      interceptor: 0.6,
      orbiter: 0.3,
      dreadnought: 0.1,
    },
    accentHex: 0x38d9f5,
    skyTopHex: 0x050918,
    skyMidHex: 0x0c1b3a,
    skyBottomHex: 0x080d22,
    fogHex: 0x070c1c,
    keyLightHex: 0xffdfb2,
    hemiSkyHex: 0x7cb8ff,
    portals: [
      {
        targetRealm: 'crystal',
        label: 'KRİSTAL NEBULA',
        position: { x: 225, y: 14, z: -315 },
        colorHex: 0x2ce6a8,
      },
      {
        targetRealm: 'forge',
        label: 'KIZIL DEMİRHANE',
        position: { x: -275, y: -16, z: -265 },
        colorHex: 0xff6b3d,
      },
      {
        targetRealm: 'andromeda',
        label: 'SOLUCAN DELİĞİ · ANDROMEDA',
        position: { x: 18, y: 36, z: -520 },
        colorHex: 0x00f5d4,
        isWormhole: true,
      },
    ],
  },
  {
    id: 'crystal',
    index: 2,
    name: 'KRİSTAL NEBULA',
    subtitle: 'Samanyolu · Perseus Kolu',
    relicCount: 3,
    maxEnemies: 6,
    spawnInterval: 4.4,
    enemySpeedScale: 1.14,
    enemyFireRateScale: 1.15,
    archetypeWeights: {
      interceptor: 0.4,
      orbiter: 0.42,
      dreadnought: 0.18,
    },
    accentHex: 0x2ce6a8,
    skyTopHex: 0x031618,
    skyMidHex: 0x0b3536,
    skyBottomHex: 0x051c24,
    fogHex: 0x061b20,
    keyLightHex: 0xc2fff0,
    hemiSkyHex: 0x62f5d8,
    portals: [
      {
        targetRealm: 'citadel',
        label: 'KADİM ÇEKİRDEK',
        position: { x: 142, y: 14, z: -282 },
        colorHex: 0xd96bff,
      },
      {
        targetRealm: 'helios',
        label: 'HELIOS EŞİĞİ',
        position: { x: -174, y: -10, z: -245 },
        colorHex: 0x38d9f5,
      },
    ],
  },
  {
    id: 'forge',
    index: 3,
    name: 'KIZIL DEMİRHANE',
    subtitle: 'Samanyolu · Yay Kolu',
    relicCount: 3,
    maxEnemies: 7,
    spawnInterval: 3.9,
    enemySpeedScale: 1.24,
    enemyFireRateScale: 1.25,
    archetypeWeights: {
      interceptor: 0.32,
      orbiter: 0.36,
      dreadnought: 0.32,
    },
    accentHex: 0xff6b3d,
    skyTopHex: 0x1a060c,
    skyMidHex: 0x3c1118,
    skyBottomHex: 0x160712,
    fogHex: 0x1c080f,
    keyLightHex: 0xffb380,
    hemiSkyHex: 0xff8a65,
    portals: [
      {
        targetRealm: 'citadel',
        label: 'KADİM ÇEKİRDEK',
        position: { x: -148, y: 14, z: -282 },
        colorHex: 0xd96bff,
      },
      {
        targetRealm: 'helios',
        label: 'HELIOS EŞİĞİ',
        position: { x: 170, y: -10, z: -245 },
        colorHex: 0x38d9f5,
      },
    ],
  },
  {
    id: 'citadel',
    index: 4,
    name: 'KADİM ÇEKİRDEK',
    subtitle: 'Samanyolu · Galaktik Merkez',
    relicCount: 3,
    maxEnemies: 8,
    spawnInterval: 3.4,
    enemySpeedScale: 1.32,
    enemyFireRateScale: 1.32,
    archetypeWeights: {
      interceptor: 0.28,
      orbiter: 0.36,
      dreadnought: 0.36,
    },
    accentHex: 0xd96bff,
    skyTopHex: 0x100522,
    skyMidHex: 0x26104a,
    skyBottomHex: 0x0d0824,
    fogHex: 0x120826,
    keyLightHex: 0xffe4b8,
    hemiSkyHex: 0xc299ff,
    hasAscentGate: true,
    portals: [
      {
        targetRealm: 'crystal',
        label: 'KRİSTAL NEBULA',
        position: { x: -195, y: -8, z: -225 },
        colorHex: 0x2ce6a8,
      },
      {
        targetRealm: 'forge',
        label: 'KIZIL DEMİRHANE',
        position: { x: 195, y: -8, z: -225 },
        colorHex: 0xff6b3d,
      },
      {
        targetRealm: 'andromeda',
        label: 'SOLUCAN DELİĞİ · ANDROMEDA',
        position: { x: 0, y: 42, z: -480 },
        colorHex: 0x00f5d4,
        isWormhole: true,
      },
    ],
  },
  {
    id: 'andromeda',
    index: 5,
    name: 'ANDROMEDA YARIĞI',
    subtitle: 'Bilinmeyen Galaksi · Gargantua Tekilliği',
    relicCount: 3,
    maxEnemies: 9,
    spawnInterval: 3.1,
    enemySpeedScale: 1.42,
    enemyFireRateScale: 1.38,
    archetypeWeights: {
      interceptor: 0.25,
      orbiter: 0.35,
      dreadnought: 0.4,
    },
    accentHex: 0x00f5d4,
    skyTopHex: 0x040718,
    skyMidHex: 0x160934,
    skyBottomHex: 0x031822,
    fogHex: 0x07091e,
    keyLightHex: 0xb8f6ff,
    hemiSkyHex: 0x45e8d8,
    portals: [
      {
        targetRealm: 'helios',
        label: 'SAMANYOLU DÖNÜŞ SOLUCAN DELİĞİ',
        position: { x: 0, y: 24, z: -380 },
        colorHex: 0xf5a623,
        isWormhole: true,
      },
    ],
  },
];

export interface RunSnapshot {
  mode: GameMode;
  outcome: GameOutcome;
  score: number;
  bestScore: number;
  realmsVisited: number;
  totalRelicsCollected: number;
  totalRelicsGoal: number;
  totalWondersDiscovered: number;
  totalWondersGoal: number;
  enemiesDestroyed: number;
  elapsedSeconds: number;
  damageTaken: number;
}

export interface GameRunState {
  phase: GamePhase;
  mode: GameMode;
  outcome: GameOutcome;
  realm: RealmId;
  visitedRealms: readonly RealmId[];
  collectedRelicKeys: readonly string[];
  discoveredWonderKeys: readonly string[];
  hp: number;
  maxHp: number;
  boost: number;
  boostOverheated: boolean;
  invulnTimer: number;
  score: number;
  bestScore: number;
  combo: number;
  comboTimer: number;
  totalRelicsCollected: number;
  totalRelicsGoal: number;
  totalWondersDiscovered: number;
  totalWondersGoal: number;
  enemiesDestroyed: number;
  damageTaken: number;
  elapsedSeconds: number;
  ascentUnlocked: boolean;
  snapshot: RunSnapshot | null;
}

export function getRealmConfig(realm: RealmId): RealmConfig {
  return REALM_CONFIGS.find((r) => r.id === realm) ?? REALM_CONFIGS[0];
}

export function getRealmWonders(realm: RealmId): readonly CosmicWonderDef[] {
  return REALM_WONDERS[realm] ?? [];
}

export function createInitialRunState(
  bestScore = 0,
  mode: GameMode = 'explore',
): GameRunState {
  return {
    phase: 'title',
    mode,
    outcome: 'none',
    realm: 'helios',
    visitedRealms: ['helios'],
    collectedRelicKeys: [],
    discoveredWonderKeys: [],
    hp: MAX_HULL_HP,
    maxHp: MAX_HULL_HP,
    boost: MAX_BOOST,
    boostOverheated: false,
    invulnTimer: 0,
    score: 0,
    bestScore,
    combo: 1,
    comboTimer: 0,
    totalRelicsCollected: 0,
    totalRelicsGoal: TOTAL_RELICS_GOAL,
    totalWondersDiscovered: 0,
    totalWondersGoal: TOTAL_WONDERS_GOAL,
    enemiesDestroyed: 0,
    damageTaken: 0,
    elapsedSeconds: 0,
    ascentUnlocked: false,
    snapshot: null,
  };
}

export function setGameMode(state: GameRunState, mode: GameMode): GameRunState {
  return { ...state, mode };
}

export function startNewRun(state: GameRunState, mode?: GameMode): GameRunState {
  const chosenMode = mode ?? state.mode;
  return {
    ...createInitialRunState(state.bestScore, chosenMode),
    phase: 'playing',
  };
}

export function togglePause(state: GameRunState): GameRunState {
  if (state.phase === 'playing') {
    return { ...state, phase: 'paused' };
  }
  if (state.phase === 'paused') {
    return { ...state, phase: 'playing' };
  }
  return state;
}

export function returnToTitle(state: GameRunState): GameRunState {
  return createInitialRunState(Math.max(state.bestScore, state.score), state.mode);
}

export function tickRunTimers(
  state: GameRunState,
  dt: number,
  isBoosting: boolean,
): { state: GameRunState; boostActive: boolean } {
  if (state.phase !== 'playing') {
    return { state, boostActive: false };
  }

  const clampedDt = Math.max(0, Math.min(dt, 0.05));
  let boost = state.boost;
  let boostOverheated = state.boostOverheated;
  let boostActive = false;

  const isExplore = state.mode === 'explore';
  const drainRate = isExplore ? 15 : BOOST_DRAIN_PER_SEC;
  const regenRate = isExplore ? 55 : BOOST_REGEN_PER_SEC;

  if (isBoosting && (!boostOverheated || isExplore) && boost > 0.5) {
    boostActive = true;
    boost = Math.max(0, boost - drainRate * clampedDt);
    if (!isExplore && boost <= 0.5) {
      boost = 0;
      boostOverheated = true;
    }
  } else {
    boost = Math.min(MAX_BOOST, boost + regenRate * clampedDt);
    if (boostOverheated && boost >= BOOST_MIN_ACTIVATION) {
      boostOverheated = false;
    }
  }

  const invulnTimer = Math.max(0, state.invulnTimer - clampedDt);
  let combo = state.combo;
  let comboTimer = Math.max(0, state.comboTimer - clampedDt);
  if (comboTimer === 0 && combo > 1) {
    combo = 1;
  }

  return {
    boostActive,
    state: {
      ...state,
      boost,
      boostOverheated,
      invulnTimer,
      combo,
      comboTimer,
      elapsedSeconds: state.elapsedSeconds + clampedDt,
    },
  };
}

export function recordRelicCollected(
  state: GameRunState,
  relicKey: string,
): {
  state: GameRunState;
  pointsAwarded: number;
  unlockedAscentNow: boolean;
} {
  if (state.phase !== 'playing' || state.collectedRelicKeys.includes(relicKey)) {
    return { state, pointsAwarded: 0, unlockedAscentNow: false };
  }

  const cfg = getRealmConfig(state.realm);
  const nextCombo = Math.min(6, state.combo + 1);
  const pointsAwarded = Math.round(250 * cfg.index * state.combo);
  const nextScore = state.score + pointsAwarded;
  const nextBest = Math.max(state.bestScore, nextScore);
  const nextKeys = [...state.collectedRelicKeys, relicKey];
  const nextTotal = nextKeys.length;
  const unlockedAscentNow = !state.ascentUnlocked && nextTotal >= state.totalRelicsGoal;

  return {
    pointsAwarded,
    unlockedAscentNow,
    state: {
      ...state,
      score: nextScore,
      bestScore: nextBest,
      combo: nextCombo,
      comboTimer: COMBO_DECAY_SECONDS,
      collectedRelicKeys: nextKeys,
      totalRelicsCollected: nextTotal,
      ascentUnlocked: state.ascentUnlocked || unlockedAscentNow,
    },
  };
}

export function recordWonderDiscovered(
  state: GameRunState,
  wonderKey: string,
): {
  state: GameRunState;
  discovered: boolean;
  pointsAwarded: number;
} {
  if (state.phase !== 'playing' || state.discoveredWonderKeys.includes(wonderKey)) {
    return { state, discovered: false, pointsAwarded: 0 };
  }

  const pointsAwarded = 350;
  const nextScore = state.score + pointsAwarded;
  const nextBest = Math.max(state.bestScore, nextScore);
  const nextKeys = [...state.discoveredWonderKeys, wonderKey];

  return {
    discovered: true,
    pointsAwarded,
    state: {
      ...state,
      score: nextScore,
      bestScore: nextBest,
      discoveredWonderKeys: nextKeys,
      totalWondersDiscovered: nextKeys.length,
    },
  };
}

export function recordEnemyDestroyed(
  state: GameRunState,
  archetype: EnemyArchetype,
): { state: GameRunState; pointsAwarded: number } {
  if (state.phase !== 'playing') {
    return { state, pointsAwarded: 0 };
  }

  const basePoints =
    archetype === 'dreadnought' ? 320 : archetype === 'orbiter' ? 180 : 120;
  const pointsAwarded = Math.round(basePoints * state.combo);
  const nextScore = state.score + pointsAwarded;
  const nextBest = Math.max(state.bestScore, nextScore);
  const nextCombo = Math.min(6, state.combo + 1);

  return {
    pointsAwarded,
    state: {
      ...state,
      score: nextScore,
      bestScore: nextBest,
      combo: nextCombo,
      comboTimer: COMBO_DECAY_SECONDS,
      enemiesDestroyed: state.enemiesDestroyed + 1,
    },
  };
}

export function applyPlayerDamage(
  state: GameRunState,
  amount = 1,
): { state: GameRunState; applied: boolean; defeated: boolean } {
  // Peaceful Exploration Mode: player can never be hurt or defeated while exploring
  if (
    state.phase !== 'playing' ||
    state.mode === 'explore' ||
    state.invulnTimer > 0 ||
    amount <= 0
  ) {
    return { state, applied: false, defeated: false };
  }

  const nextHp = Math.max(0, state.hp - Math.round(amount));
  const defeated = nextHp <= 0;
  const nextBest = Math.max(state.bestScore, state.score);

  const nextState: GameRunState = {
    ...state,
    hp: nextHp,
    bestScore: nextBest,
    combo: 1,
    comboTimer: 0,
    damageTaken: state.damageTaken + Math.round(amount),
    invulnTimer: defeated ? 0 : PLAYER_INVULN_DURATION,
  };

  if (defeated) {
    return {
      applied: true,
      defeated: true,
      state: finalizeRun(nextState, 'defeat'),
    };
  }

  return { applied: true, defeated: false, state: nextState };
}

/**
 * Transitions the player immediately through an active Realm Portal into another
 * realm's distinct map. Awards a discovery bonus + hull repair on first visit.
 */
export function travelToRealm(
  state: GameRunState,
  targetRealm: RealmId,
): {
  state: GameRunState;
  traveled: boolean;
  firstDiscovery: boolean;
  bonusPoints: number;
} {
  if (state.phase !== 'playing' || state.realm === targetRealm) {
    return { state, traveled: false, firstDiscovery: false, bonusPoints: 0 };
  }

  const firstDiscovery = !state.visitedRealms.includes(targetRealm);
  const bonusPoints = firstDiscovery ? 500 : 0;
  const nextVisited = firstDiscovery
    ? [...state.visitedRealms, targetRealm]
    : state.visitedRealms;
  const nextScore = state.score + bonusPoints;
  const nextBest = Math.max(state.bestScore, nextScore);

  return {
    traveled: true,
    firstDiscovery,
    bonusPoints,
    state: {
      ...state,
      realm: targetRealm,
      visitedRealms: nextVisited,
      score: nextScore,
      bestScore: nextBest,
      hp: firstDiscovery ? Math.min(state.maxHp, state.hp + 1) : state.hp,
      boost: MAX_BOOST,
      boostOverheated: false,
      comboTimer: COMBO_DECAY_SECONDS,
    },
  };
}

/**
 * Attempts to enter the Astral Citadel's Grand Ascent Core to complete the odyssey.
 * Succeeds only once TOTAL_RELICS_GOAL relics have been gathered across the realms.
 */
export function enterAscentCore(state: GameRunState): {
  state: GameRunState;
  victory: boolean;
  bonusPoints: number;
} {
  if (state.phase !== 'playing' || !state.ascentUnlocked) {
    return { state, victory: false, bonusPoints: 0 };
  }

  const bonusPoints = 1500;
  const nextScore = state.score + bonusPoints;
  const nextBest = Math.max(state.bestScore, nextScore);
  return {
    victory: true,
    bonusPoints,
    state: finalizeRun(
      {
        ...state,
        score: nextScore,
        bestScore: nextBest,
      },
      'victory',
    ),
  };
}

export function finalizeRun(
  state: GameRunState,
  outcome: 'victory' | 'defeat',
): GameRunState {
  const bestScore = Math.max(state.bestScore, state.score);
  const snapshot: RunSnapshot = {
    mode: state.mode,
    outcome,
    score: Math.round(state.score),
    bestScore: Math.round(bestScore),
    realmsVisited: state.visitedRealms.length,
    totalRelicsCollected: state.totalRelicsCollected,
    totalRelicsGoal: state.totalRelicsGoal,
    totalWondersDiscovered: state.totalWondersDiscovered,
    totalWondersGoal: state.totalWondersGoal,
    enemiesDestroyed: state.enemiesDestroyed,
    elapsedSeconds: state.elapsedSeconds,
    damageTaken: state.damageTaken,
  };
  return {
    ...state,
    phase: 'gameover',
    outcome,
    bestScore,
    snapshot,
  };
}

export function pickArchetypeForRealm(
  realm: RealmId,
  roll: number,
): EnemyArchetype {
  const cfg = getRealmConfig(realm);
  const r = Math.max(0, Math.min(0.99999, roll));
  const w1 = cfg.archetypeWeights.interceptor;
  const w2 = w1 + cfg.archetypeWeights.orbiter;
  if (r < w1) return 'interceptor';
  if (r < w2) return 'orbiter';
  return 'dreadnought';
}

export class AttackTokenPool {
  private readonly maxTokens: number;
  private readonly holders = new Set<number>();

  constructor(maxTokens = MAX_CONCURRENT_ATTACKERS) {
    this.maxTokens = Math.max(1, maxTokens);
  }

  acquire(enemyId: number): boolean {
    if (this.holders.has(enemyId)) return true;
    if (this.holders.size >= this.maxTokens) return false;
    this.holders.add(enemyId);
    return true;
  }

  release(enemyId: number): void {
    this.holders.delete(enemyId);
  }

  has(enemyId: number): boolean {
    return this.holders.has(enemyId);
  }

  count(): number {
    return this.holders.size;
  }

  clear(): void {
    this.holders.clear();
  }
}

export function distanceSq3D(a: Vec3Like, b: Vec3Like): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

export function spheresOverlap(
  a: Vec3Like,
  radiusA: number,
  b: Vec3Like,
  radiusB: number,
): boolean {
  const r = radiusA + radiusB;
  return distanceSq3D(a, b) <= r * r;
}

export function formatTimeMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Returns true if targetPos lies in front of shipPos along shipForward
 * (dot product >= minDot). Used to guarantee enemies never attack from behind.
 */
export function isInFrontArc(
  shipPos: Vec3Like,
  shipForward: Vec3Like,
  targetPos: Vec3Like,
  minDot = 0.12,
): boolean {
  const dx = targetPos.x - shipPos.x;
  const dy = targetPos.y - shipPos.y;
  const dz = targetPos.z - shipPos.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.0001) return true;
  const dot = (dx * shipForward.x + dy * shipForward.y + dz * shipForward.z) / len;
  return dot >= minDot;
}

/**
 * Computes a world-space enemy spawn point strictly inside the player's forward
 * ±58° cone (relative to shipYaw where yaw=0 faces -Z) across the expanded cosmic map.
 */
export function computeFrontArcSpawnPosition(
  shipPos: Vec3Like,
  shipYaw: number,
  distance: number,
  angleUnit: number,
  verticalUnit: number,
): Vec3Like {
  const maxHalfAngle = (58 * Math.PI) / 180;
  const clampedAngle = Math.max(0, Math.min(1, angleUnit));
  const clampedVert = Math.max(0, Math.min(1, verticalUnit));
  const offsetAngle = (clampedAngle * 2 - 1) * maxHalfAngle;
  const worldAngle = shipYaw + offsetAngle;
  const fwdX = -Math.sin(worldAngle);
  const fwdZ = -Math.cos(worldAngle);
  return {
    x: Math.max(-245, Math.min(245, shipPos.x + fwdX * distance)),
    y: Math.max(-42, Math.min(46, shipPos.y + (clampedVert * 2 - 1) * 16)),
    z: Math.max(-255, Math.min(220, shipPos.z + fwdZ * distance)),
  };
}
