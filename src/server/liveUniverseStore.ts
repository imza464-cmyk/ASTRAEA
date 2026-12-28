import fs from 'node:fs';
import path from 'node:path';
import type { GameMode, RealmId } from '../game/spaceRules.ts';

export interface LeaderboardEntry {
  id: string;
  captain: string;
  score: number;
  mode: GameMode;
  branch: string;
  bossesDefeated: number;
  createdAt: number;
}

export interface CommunityBeacon {
  id: string;
  captain: string;
  realm: RealmId;
  message: string;
  x: number;
  y: number;
  z: number;
  createdAt: number;
}

interface UniverseFileData {
  version: 1;
  leaderboard: LeaderboardEntry[];
  beacons: CommunityBeacon[];
}

const VALID_REALMS: readonly RealmId[] = ['helios', 'crystal', 'forge', 'citadel'];
const VALID_BRANCHES: readonly string[] = ['undecided', 'explorer', 'vanguard', 'archivist'];
const MAX_LEADERBOARD = 50;
const MAX_BEACONS = 48;

function cleanText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001F\u007F<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function clampNum(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, raw));
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export class LiveUniverseStore {
  private readonly filePath: string | null;
  private data: UniverseFileData = {
    version: 1,
    leaderboard: [],
    beacons: [],
  };

  constructor(filePath: string | null = null) {
    this.filePath = filePath;
    if (filePath) {
      this.loadFromDisk(filePath);
    }
  }

  private loadFromDisk(filePath: string): void {
    try {
      if (!fs.existsSync(filePath)) return;
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<UniverseFileData>;
      if (Array.isArray(parsed.leaderboard)) {
        this.data.leaderboard = parsed.leaderboard.slice(0, MAX_LEADERBOARD);
      }
      if (Array.isArray(parsed.beacons)) {
        this.data.beacons = parsed.beacons.slice(0, MAX_BEACONS);
      }
    } catch {
      // Ignore corrupt file and start clean
    }
  }

  private saveToDisk(): void {
    if (!this.filePath) return;
    try {
      const dir = path.dirname(this.filePath);
      fs.mkdirSync(dir, { recursive: true });
      const tmpPath = `${this.filePath}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf8');
      fs.renameSync(tmpPath, this.filePath);
    } catch {
      // Ignore transient disk errors
    }
  }

  getLeaderboard(mode: 'all' | GameMode = 'all', limit = 25): LeaderboardEntry[] {
    const safeLimit = Math.max(1, Math.min(MAX_LEADERBOARD, Math.round(limit)));
    const filtered =
      mode === 'all'
        ? this.data.leaderboard
        : this.data.leaderboard.filter((e) => e.mode === mode);
    return filtered.slice(0, safeLimit);
  }

  addLeaderboardEntry(raw: Record<string, unknown>): {
    ok: boolean;
    entry?: LeaderboardEntry;
    error?: string;
  } {
    const captain = cleanText(raw.captain, 24);
    if (captain.length < 2) {
      return { ok: false, error: 'Kaptan adı en az 2 karakter olmalıdır.' };
    }
    const score = Math.round(clampNum(raw.score, 0, 250_000, -1));
    if (score < 0) {
      return { ok: false, error: 'Geçersiz skor değeri.' };
    }
    const mode: GameMode = raw.mode === 'combat' ? 'combat' : 'explore';
    const rawBranch = typeof raw.branch === 'string' ? raw.branch.trim() : 'undecided';
    const branch = VALID_BRANCHES.includes(rawBranch) ? rawBranch : 'undecided';
    const bossesDefeated = Math.round(clampNum(raw.bossesDefeated, 0, 4, 0));

    const entry: LeaderboardEntry = {
      id: makeId('lb'),
      captain,
      score,
      mode,
      branch,
      bossesDefeated,
      createdAt: Date.now(),
    };

    this.data.leaderboard.push(entry);
    this.data.leaderboard.sort((a, b) => b.score - a.score || b.createdAt - a.createdAt);
    if (this.data.leaderboard.length > MAX_LEADERBOARD) {
      this.data.leaderboard.length = MAX_LEADERBOARD;
    }
    this.saveToDisk();
    return { ok: true, entry };
  }

  getBeacons(realm?: RealmId, limit = 24): CommunityBeacon[] {
    const safeLimit = Math.max(1, Math.min(MAX_BEACONS, Math.round(limit)));
    const filtered =
      realm && VALID_REALMS.includes(realm)
        ? this.data.beacons.filter((b) => b.realm === realm)
        : this.data.beacons;
    return filtered.slice(0, safeLimit);
  }

  addBeacon(raw: Record<string, unknown>): {
    ok: boolean;
    beacon?: CommunityBeacon;
    error?: string;
  } {
    const captain = cleanText(raw.captain, 24);
    if (captain.length < 2) {
      return { ok: false, error: 'Kaptan adı en az 2 karakter olmalıdır.' };
    }
    const message = cleanText(raw.message, 120);
    if (message.length < 4) {
      return { ok: false, error: 'Fener mesajı en az 4 karakter olmalıdır.' };
    }
    const realmCandidate = typeof raw.realm === 'string' ? raw.realm.trim() : '';
    if (!VALID_REALMS.includes(realmCandidate as RealmId)) {
      return { ok: false, error: 'Geçersiz yıldız diyarı.' };
    }
    const realm = realmCandidate as RealmId;

    const beacon: CommunityBeacon = {
      id: makeId('bcn'),
      captain,
      realm,
      message,
      x: Math.round(clampNum(raw.x, -1200, 1200, 0)),
      y: Math.round(clampNum(raw.y, -1200, 1200, 0)),
      z: Math.round(clampNum(raw.z, -1200, 1200, 0)),
      createdAt: Date.now(),
    };

    this.data.beacons.unshift(beacon);
    if (this.data.beacons.length > MAX_BEACONS) {
      this.data.beacons.length = MAX_BEACONS;
    }
    this.saveToDisk();
    return { ok: true, beacon };
  }
}
