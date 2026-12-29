import type { GameRunState, RealmId } from './spaceRules';
import type { OdysseyState } from './odysseyStory';
import { createDefaultHangar, sanitizeHangar, type HangarState } from './hangarSystem.ts';
import { getTelegramCaptainName } from './telegramBridge.ts';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GameSettings {
  quality: GraphicsQuality;
  bloomEnabled: boolean;
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  sensitivity: number; // 0.5..1.8
  invertPitch: boolean;
  fov: number; // 54..78
  showFps: boolean;
  voiceEnabled: boolean;
  captainName: string;
  apiBaseUrl: string;
}

export interface LocalLeaderboardItem {
  id: string;
  captain: string;
  score: number;
  mode: 'explore' | 'combat';
  branch: string;
  bossesDefeated: number;
  createdAt: number;
}

export interface LocalBeaconItem {
  id: string;
  captain: string;
  realm: RealmId;
  message: string;
  x: number;
  y: number;
  z: number;
  createdAt: number;
}

export type AchievementId =
  | 'first_orbit'
  | 'wonder_hunter'
  | 'all_wonders'
  | 'realm_walker'
  | 'planet_atlas'
  | 'ace_pilot'
  | 'odyssey_victor'
  | 'flawless_combat'
  | 'boss_slayer'
  | 'four_sovereigns';

export interface AchievementDef {
  readonly id: AchievementId;
  readonly glyph: string;
  readonly title: string;
  readonly description: string;
}

export interface PlanetCodexEntry {
  readonly name: string;
  readonly realm: RealmId;
  readonly kindLabel: string;
}

export interface GalacticProfile {
  bestScore: number;
  totalRuns: number;
  victories: number;
  discoveredPlanets: string[];
  discoveredWonders: string[];
  visitedRealms: RealmId[];
  defeatedBossRealms: RealmId[];
  decodedAiSignalsTotal: number;
  unlockedAchievements: AchievementId[];
  tutorialCompleted: boolean;
  hangar: HangarState;
}

export interface SavedRunPayload {
  version: 1;
  savedAt: number;
  state: GameRunState;
  odyssey: OdysseyState;
  shipPos: { x: number; y: number; z: number };
  shipYaw: number;
}

export const SETTINGS_STORAGE_KEY = 'astraea_settings_v1';
export const PROFILE_STORAGE_KEY = 'astraea_profile_v1';
export const ACTIVE_RUN_STORAGE_KEY = 'astraea_active_run_v1';
export const LEGACY_BEST_SCORE_KEY = 'astraea_best_score_v1';
export const LOCAL_LEADERBOARD_KEY = 'astraea_local_leaderboard_v1';
export const LOCAL_BEACONS_KEY = 'astraea_local_beacons_v1';

const VALID_REALMS: readonly RealmId[] = ['helios', 'crystal', 'forge', 'citadel'];

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first_orbit',
    glyph: '◎',
    title: 'İlk Yörünge',
    description: 'İlk kez bir gezegenin yörünge telemetrisini yakala.',
  },
  {
    id: 'wonder_hunter',
    glyph: '✧',
    title: 'Anıt Avcısı',
    description: 'En az 3 farklı Kadim Kozmik Anıt keşfet.',
  },
  {
    id: 'all_wonders',
    glyph: '◈',
    title: 'Kozmik Arkeolog',
    description: 'Samanyolu’ndaki 12 Kadim Anıtın tamamını keşfet.',
  },
  {
    id: 'realm_walker',
    glyph: '⟿',
    title: 'Diyar Gezgini',
    description: 'Dört yıldız diyarının tamamına sıçrama yap.',
  },
  {
    id: 'planet_atlas',
    glyph: '◉',
    title: 'Yıldız Haritacısı',
    description: '10 farklı gezegen yörüngesini kodekse kaydet.',
  },
  {
    id: 'ace_pilot',
    glyph: '✦',
    title: 'As Pilot',
    description: 'Tek görevde 5.000 puan sınırını aş.',
  },
  {
    id: 'odyssey_victor',
    glyph: '★',
    title: 'Odise Fatihi',
    description: 'Yükseliş Çekirdeği’nden geçerek odiseyi tamamla.',
  },
  {
    id: 'flawless_combat',
    glyph: '⛨',
    title: 'Hasarsız Zafer',
    description: 'Savaş Modunda hiç hasar almadan zafere ulaş.',
  },
  {
    id: 'boss_slayer',
    glyph: '⚔',
    title: 'Hükümdar Avcısı',
    description: 'İlk kez bir Diyar Muhafızı (Boss) yok et.',
  },
  {
    id: 'four_sovereigns',
    glyph: '♛',
    title: 'Dört Hükümdar Fatihi',
    description: 'Dört yıldız diyarındaki tüm muhafızları alt et.',
  },
];

export const ALL_PLANET_CODEX: readonly PlanetCodexEntry[] = [
  { name: 'AURELİA PRİME', realm: 'helios', kindLabel: 'Halkalı Gaz Devi' },
  { name: 'YENİ GAİA', realm: 'helios', kindLabel: 'Okyanus & Kara' },
  { name: 'KIZIL VADİ', realm: 'helios', kindLabel: 'Çöl Dünyası' },
  { name: 'BUZUL AYNA', realm: 'helios', kindLabel: 'Buz Dünyası' },
  { name: 'THALASSA', realm: 'helios', kindLabel: 'Derin Okyanus' },
  { name: 'HYPERİON', realm: 'helios', kindLabel: 'Gaz Devi' },
  { name: 'VOLKANİS-IV', realm: 'helios', kindLabel: 'Magma Dünyası' },

  { name: 'KRİSTAL GLACİA', realm: 'crystal', kindLabel: 'Kristal Buzul' },
  { name: 'ZÜMRÜT CENNET', realm: 'crystal', kindLabel: 'Yaşanabilir' },
  { name: 'AMETİST FIRTINA', realm: 'crystal', kindLabel: 'Ametist Devi' },
  { name: 'BOREALİS', realm: 'crystal', kindLabel: 'Buz Dünyası' },
  { name: 'SOLİS-IX', realm: 'crystal', kindLabel: 'Altın Çöl' },
  { name: 'NEREİD', realm: 'crystal', kindLabel: 'Okyanus Dünyası' },

  { name: 'HEPHAESTUS', realm: 'forge', kindLabel: 'Magma Çekirdeği' },
  { name: 'ARRAKİS PRİME', realm: 'forge', kindLabel: 'Kumul Dünyası' },
  { name: 'KEHRİBAR DEV', realm: 'forge', kindLabel: 'Gaz Devi' },
  { name: 'KOR KALESİ', realm: 'forge', kindLabel: 'Volkanik' },
  { name: 'KIZIL ÇÖL', realm: 'forge', kindLabel: 'Çöl Dünyası' },
  { name: 'OBSİDYEN AYNA', realm: 'forge', kindLabel: 'Buz & Bazalt' },

  { name: 'ASTRALİS', realm: 'citadel', kindLabel: 'Ametist Devi' },
  { name: 'EBEDİYET DÜNYASI', realm: 'citadel', kindLabel: 'Yaşanabilir' },
  { name: 'KUTUP YILDIZI-B', realm: 'citadel', kindLabel: 'Buz Dünyası' },
  { name: 'ÇEKİRDEK OCAĞI', realm: 'citadel', kindLabel: 'Magma Dünyası' },
  { name: 'SAMANYOLU TACI', realm: 'citadel', kindLabel: 'Gaz Devi' },
  { name: 'KANYON KADİM', realm: 'citadel', kindLabel: 'Kadim Çöl' },
];

function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function uniqueStrings(list: unknown, maxLen = 64): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    if (typeof item !== 'string') continue;
    const clean = item.trim().slice(0, maxLen);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

function sanitizeApiBase(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (!/^https?:\/\/[a-zA-Z0-9.-]+(:\d+)?(\/.*)?$/.test(trimmed)) return '';
  return trimmed.slice(0, 180);
}

export function createDefaultSettings(): GameSettings {
  return {
    quality: 'high',
    bloomEnabled: true,
    masterVolume: 0.85,
    musicVolume: 0.45,
    sfxVolume: 0.85,
    sensitivity: 1.0,
    invertPitch: false,
    fov: 62,
    showFps: false,
    voiceEnabled: false,
    captainName: 'KAPTAN',
    apiBaseUrl: '',
  };
}

export function sanitizeSettings(raw: unknown): GameSettings {
  const def = createDefaultSettings();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const quality: GraphicsQuality =
    obj.quality === 'low' || obj.quality === 'medium' || obj.quality === 'high'
      ? obj.quality
      : def.quality;

  const capRaw = typeof obj.captainName === 'string' ? obj.captainName.replace(/[<>]/g, '').trim() : '';

  return {
    quality,
    bloomEnabled: typeof obj.bloomEnabled === 'boolean' ? obj.bloomEnabled : def.bloomEnabled,
    masterVolume: Number(clampNum(obj.masterVolume, 0, 1, def.masterVolume).toFixed(2)),
    musicVolume: Number(clampNum(obj.musicVolume, 0, 1, def.musicVolume).toFixed(2)),
    sfxVolume: Number(clampNum(obj.sfxVolume, 0, 1, def.sfxVolume).toFixed(2)),
    sensitivity: Number(clampNum(obj.sensitivity, 0.5, 1.8, def.sensitivity).toFixed(2)),
    invertPitch: typeof obj.invertPitch === 'boolean' ? obj.invertPitch : def.invertPitch,
    fov: Math.round(clampNum(obj.fov, 54, 78, def.fov)),
    showFps: typeof obj.showFps === 'boolean' ? obj.showFps : def.showFps,
    voiceEnabled: typeof obj.voiceEnabled === 'boolean' ? obj.voiceEnabled : def.voiceEnabled,
    captainName: (capRaw || def.captainName).slice(0, 24),
    apiBaseUrl: sanitizeApiBase(obj.apiBaseUrl),
  };
}

export function createDefaultProfile(bestScore = 0): GalacticProfile {
  return {
    bestScore: Math.max(0, Math.round(bestScore)),
    totalRuns: 0,
    victories: 0,
    discoveredPlanets: [],
    discoveredWonders: [],
    visitedRealms: ['helios'],
    defeatedBossRealms: [],
    decodedAiSignalsTotal: 0,
    unlockedAchievements: [],
    tutorialCompleted: false,
    hangar: createDefaultHangar(),
  };
}

export function sanitizeProfile(raw: unknown, legacyBest = 0): GalacticProfile {
  const def = createDefaultProfile(legacyBest);
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;
  const validAchSet = new Set<string>(ACHIEVEMENTS.map((a) => a.id));
  const visitedRealmsRaw = uniqueStrings(obj.visitedRealms, 16).filter((r): r is RealmId =>
    VALID_REALMS.includes(r as RealmId),
  );
  if (!visitedRealmsRaw.includes('helios')) visitedRealmsRaw.unshift('helios');

  const unlockedAchievements = uniqueStrings(obj.unlockedAchievements, 32).filter(
    (id): id is AchievementId => validAchSet.has(id),
  );
  const defeatedBossRealms = uniqueStrings(obj.defeatedBossRealms, 16).filter(
    (r): r is RealmId => VALID_REALMS.includes(r as RealmId),
  );

  return {
    bestScore: Math.max(
      Math.round(clampNum(obj.bestScore, 0, 999_999_999, 0)),
      Math.max(0, Math.round(legacyBest)),
    ),
    totalRuns: Math.round(clampNum(obj.totalRuns, 0, 999_999, 0)),
    victories: Math.round(clampNum(obj.victories, 0, 999_999, 0)),
    discoveredPlanets: uniqueStrings(obj.discoveredPlanets, 64),
    discoveredWonders: uniqueStrings(obj.discoveredWonders, 64),
    visitedRealms: visitedRealmsRaw,
    defeatedBossRealms,
    decodedAiSignalsTotal: Math.round(clampNum(obj.decodedAiSignalsTotal, 0, 999_999, 0)),
    unlockedAchievements,
    tutorialCompleted: obj.tutorialCompleted === true,
    hangar: sanitizeHangar(obj.hangar),
  };
}

export function evaluateNewAchievements(
  profile: GalacticProfile,
  runState?: GameRunState,
): AchievementId[] {
  const owned = new Set<AchievementId>(profile.unlockedAchievements);
  const newlyUnlocked: AchievementId[] = [];
  const check = (id: AchievementId, condition: boolean) => {
    if (condition && !owned.has(id)) {
      owned.add(id);
      newlyUnlocked.push(id);
    }
  };

  check('first_orbit', profile.discoveredPlanets.length >= 1);
  check('wonder_hunter', profile.discoveredWonders.length >= 3);
  check('all_wonders', profile.discoveredWonders.length >= 12);
  check('realm_walker', profile.visitedRealms.length >= 4);
  check('planet_atlas', profile.discoveredPlanets.length >= 10);
  check('ace_pilot', profile.bestScore >= 5000 || (runState?.score ?? 0) >= 5000);
  check('odyssey_victor', profile.victories >= 1 || runState?.outcome === 'victory');
  check(
    'flawless_combat',
    runState?.mode === 'combat' &&
      runState.outcome === 'victory' &&
      runState.damageTaken === 0,
  );
  check('boss_slayer', profile.defeatedBossRealms.length >= 1);
  check('four_sovereigns', profile.defeatedBossRealms.length >= 4);

  return newlyUnlocked;
}

export function mergeRunIntoProfile(
  profile: GalacticProfile,
  state: GameRunState,
  odyssey: OdysseyState,
  options: {
    isRunEnd?: boolean;
    newDecodedSignals?: number;
    defeatedBossRealm?: RealmId;
  } = {},
): { profile: GalacticProfile; newlyUnlocked: AchievementId[] } {
  const planetSet = new Set(profile.discoveredPlanets);
  for (const list of Object.values(odyssey.visitedPlanetsByRealm)) {
    for (const name of list) {
      if (name) planetSet.add(name);
    }
  }

  const wonderSet = new Set(profile.discoveredWonders);
  for (const key of state.discoveredWonderKeys) {
    if (key) wonderSet.add(key);
  }

  const realmSet = new Set<RealmId>(profile.visitedRealms);
  for (const r of state.visitedRealms) {
    if (VALID_REALMS.includes(r)) realmSet.add(r);
  }

  const bossSet = new Set<RealmId>(profile.defeatedBossRealms);
  if (options.defeatedBossRealm && VALID_REALMS.includes(options.defeatedBossRealm)) {
    bossSet.add(options.defeatedBossRealm);
  }

  const next: GalacticProfile = {
    bestScore: Math.max(profile.bestScore, state.bestScore, state.score),
    totalRuns: profile.totalRuns + (options.isRunEnd ? 1 : 0),
    victories: profile.victories + (options.isRunEnd && state.outcome === 'victory' ? 1 : 0),
    discoveredPlanets: Array.from(planetSet),
    discoveredWonders: Array.from(wonderSet),
    visitedRealms: Array.from(realmSet),
    defeatedBossRealms: Array.from(bossSet),
    decodedAiSignalsTotal:
      profile.decodedAiSignalsTotal + Math.max(0, Math.round(options.newDecodedSignals ?? 0)),
    unlockedAchievements: [...profile.unlockedAchievements],
    tutorialCompleted: profile.tutorialCompleted,
    hangar: profile.hangar,
  };

  const newlyUnlocked = evaluateNewAchievements(next, state);
  if (newlyUnlocked.length > 0) {
    next.unlockedAchievements = [...next.unlockedAchievements, ...newlyUnlocked];
  }
  return { profile: next, newlyUnlocked };
}

export function validateSavedRun(raw: unknown): SavedRunPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return null;
  const state = obj.state as GameRunState | undefined;
  const odyssey = obj.odyssey as OdysseyState | undefined;
  const shipPos = obj.shipPos as { x?: unknown; y?: unknown; z?: unknown } | undefined;

  if (!state || !odyssey || !shipPos) return null;
  if (state.phase === 'gameover' || state.phase === 'title') return null;
  if (!VALID_REALMS.includes(state.realm)) return null;
  if (state.mode !== 'explore' && state.mode !== 'combat') return null;
  if (
    typeof shipPos.x !== 'number' ||
    typeof shipPos.y !== 'number' ||
    typeof shipPos.z !== 'number' ||
    !Number.isFinite(shipPos.x) ||
    !Number.isFinite(shipPos.y) ||
    !Number.isFinite(shipPos.z)
  ) {
    return null;
  }

  return {
    version: 1,
    savedAt: clampNum(obj.savedAt, 0, Number.MAX_SAFE_INTEGER, Date.now()),
    state: {
      ...state,
      phase: 'playing',
      snapshot: null,
    },
    odyssey: {
      ...odyssey,
      pendingChoice: odyssey.pendingChoice ?? null,
    },
    shipPos: { x: shipPos.x, y: shipPos.y, z: shipPos.z },
    shipYaw: clampNum(obj.shipYaw, -100, 100, 0),
  };
}

export function getAchievementDef(id: AchievementId): AchievementDef {
  return ACHIEVEMENTS.find((a) => a.id === id) ?? ACHIEVEMENTS[0];
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in sandboxed frames
  }
  return null;
}

export function loadSettings(): GameSettings {
  const storage = getStorage();
  const applyTelegramCaptainFallback = (settings: GameSettings): GameSettings => {
    if (settings.captainName === 'KAPTAN') {
      const tgCaptain = getTelegramCaptainName();
      if (tgCaptain) {
        return { ...settings, captainName: tgCaptain };
      }
    }
    return settings;
  };
  if (!storage) return applyTelegramCaptainFallback(createDefaultSettings());
  try {
    const raw = storage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return applyTelegramCaptainFallback(createDefaultSettings());
    return applyTelegramCaptainFallback(sanitizeSettings(JSON.parse(raw)));
  } catch {
    return applyTelegramCaptainFallback(createDefaultSettings());
  }
}

export function saveSettings(settings: GameSettings): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
  } catch {
    // Ignore quota errors
  }
}

export function loadProfile(): GalacticProfile {
  const storage = getStorage();
  if (!storage) return createDefaultProfile(0);
  let legacyBest = 0;
  try {
    const rawLegacy = storage.getItem(LEGACY_BEST_SCORE_KEY);
    if (rawLegacy) legacyBest = Math.max(0, Number.parseInt(rawLegacy, 10) || 0);
  } catch {
    // Ignore
  }
  try {
    const raw = storage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultProfile(legacyBest);
    return sanitizeProfile(JSON.parse(raw), legacyBest);
  } catch {
    return createDefaultProfile(legacyBest);
  }
}

export function saveProfile(profile: GalacticProfile): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    storage.setItem(LEGACY_BEST_SCORE_KEY, String(Math.round(profile.bestScore)));
  } catch {
    // Ignore quota errors
  }
}

export function loadSavedRun(): SavedRunPayload | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(ACTIVE_RUN_STORAGE_KEY);
    if (!raw) return null;
    return validateSavedRun(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveActiveRun(payload: SavedRunPayload): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_RUN_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors
  }
}

export function clearSavedRun(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(ACTIVE_RUN_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function loadLocalLeaderboard(): LocalLeaderboardItem[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = JSON.parse(storage.getItem(LOCAL_LEADERBOARD_KEY) || '[]');
    return Array.isArray(raw) ? raw.slice(0, 25) : [];
  } catch {
    return [];
  }
}

export function saveLocalLeaderboardEntry(entry: LocalLeaderboardItem): LocalLeaderboardItem[] {
  const list = [...loadLocalLeaderboard(), entry]
    .sort((a, b) => b.score - a.score || b.createdAt - a.createdAt)
    .slice(0, 25);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(LOCAL_LEADERBOARD_KEY, JSON.stringify(list));
    } catch {
      // Ignore
    }
  }
  return list;
}

export function loadLocalBeacons(realm?: RealmId): LocalBeaconItem[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = JSON.parse(storage.getItem(LOCAL_BEACONS_KEY) || '[]');
    const list: LocalBeaconItem[] = Array.isArray(raw) ? raw.slice(0, 32) : [];
    return realm ? list.filter((b) => b.realm === realm) : list;
  } catch {
    return [];
  }
}

export function saveLocalBeacon(beacon: LocalBeaconItem): LocalBeaconItem[] {
  const list = [beacon, ...loadLocalBeacons()].slice(0, 32);
  const storage = getStorage();
  if (storage) {
    try {
      storage.setItem(LOCAL_BEACONS_KEY, JSON.stringify(list));
    } catch {
      // Ignore
    }
  }
  return list.filter((b) => b.realm === beacon.realm);
}
