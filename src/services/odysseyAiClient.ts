export interface OdysseyStatusResponse {
  geminiConfigured: boolean;
  model: string;
  leaderboardEnabled?: boolean;
  beaconsEnabled?: boolean;
}

export interface OdysseyNarratePayload {
  eventType:
    | 'chapter_start'
    | 'planet_orbit'
    | 'wonder_discovered'
    | 'realm_jump'
    | 'chapter_complete'
    | 'odyssey_finale';
  chapterNumber: number;
  chapterTitle: string;
  realmName: string;
  realmSubtitle: string;
  targetName?: string;
  targetKind?: string;
  choiceTaken?: string;
  branch?: string;
  stats: {
    relics: number;
    relicsGoal: number;
    wonders: number;
    wondersGoal: number;
    planetsVisited: number;
    mode: string;
  };
}

export interface OdysseyNarrationResponse {
  title: string;
  transmission: string;
  scienceNote: string;
  cached?: boolean;
}

export interface CommsHistoryEntry {
  role: 'user' | 'assistant';
  text: string;
}

export type AiCommsDirectiveAction =
  | 'none'
  | 'set_waypoint'
  | 'decode_anomaly'
  | 'boost_overdrive'
  | 'shift_branch';

export type AiBranchAffinity = 'explorer' | 'vanguard' | 'archivist';

export interface AiCommsDirective {
  action: AiCommsDirectiveAction;
  targetName?: string;
  signalTitle?: string;
  signalLore?: string;
  branch?: AiBranchAffinity;
}

export interface OdysseyCommsPayload {
  message: string;
  history: CommsHistoryEntry[];
  context: {
    realmName: string;
    realmSubtitle: string;
    chapterNumber: number;
    chapterTitle: string;
    chapterObjective: string;
    branch?: string;
    decodedAiSignals?: number;
    availableTargets?: string[];
    nearestPlanet?: string;
    nearestPlanetDist?: number;
    relics: number;
    relicsGoal: number;
    wonders: number;
    wondersGoal: number;
    visitedPlanets: string[];
    choicesSummary: string[];
    mode: string;
  };
}

export interface OdysseyCommsResponse {
  reply: string;
  directive?: AiCommsDirective;
}

export interface RemoteLeaderboardEntry {
  id: string;
  captain: string;
  score: number;
  mode: 'explore' | 'combat';
  branch: string;
  bossesDefeated: number;
  createdAt: number;
}

export interface RemoteBeaconEntry {
  id: string;
  captain: string;
  realm: 'helios' | 'crystal' | 'forge' | 'citadel' | 'andromeda';
  message: string;
  x: number;
  y: number;
  z: number;
  createdAt: number;
}

let customApiBase = '';

export function setApiBaseUrl(url: string): void {
  customApiBase = url.trim().replace(/\/+$/, '');
}

export function getApiBaseUrl(): string {
  if (customApiBase) return customApiBase;
  const envBase = (import.meta as unknown as { env?: { VITE_API_BASE?: string } }).env?.VITE_API_BASE;
  return typeof envBase === 'string' ? envBase.trim().replace(/\/+$/, '') : '';
}

export function hasBackendApi(): boolean {
  if (getApiBaseUrl()) return true;
  if (typeof window === 'undefined') return true;
  const host = window.location.hostname.toLowerCase();
  if (host.endsWith('.github.io') || window.location.protocol === 'file:') {
    return false;
  }
  return true;
}

function resolveApiUrl(path: string): string {
  const base = getApiBaseUrl();
  return base ? `${base}${path}` : path;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = 20000,
): Promise<T> {
  if (!hasBackendApi()) {
    throw new Error('Canlı sunucu bağlantısı bu statik oturumda kapalı (yerel mod aktif).');
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(resolveApiUrl(url), {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const msg =
        typeof data.error === 'string' && data.error.trim()
          ? data.error.trim()
          : `Sunucu yanıt hatası (${res.status})`;
      throw new Error(msg);
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('ASTRAEA-IX iletişim isteği zaman aşımına uğradı. Lütfen tekrar deneyin.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export function fetchOdysseyStatus(): Promise<OdysseyStatusResponse> {
  return fetchJsonWithTimeout<OdysseyStatusResponse>('/api/odyssey/status', { method: 'GET' }, 8000);
}

export function requestOdysseyNarration(
  payload: OdysseyNarratePayload,
): Promise<OdysseyNarrationResponse> {
  return fetchJsonWithTimeout<OdysseyNarrationResponse>(
    '/api/odyssey/narrate',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    22000,
  );
}

export function sendOdysseyComms(payload: OdysseyCommsPayload): Promise<OdysseyCommsResponse> {
  return fetchJsonWithTimeout<OdysseyCommsResponse>(
    '/api/odyssey/comms',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    24000,
  );
}

export function fetchLeaderboard(
  mode: 'all' | 'explore' | 'combat' = 'all',
): Promise<{ entries: RemoteLeaderboardEntry[]; source: string }> {
  return fetchJsonWithTimeout(
    `/api/odyssey/leaderboard?mode=${encodeURIComponent(mode)}&limit=20`,
    { method: 'GET' },
    7000,
  );
}

export function submitLeaderboardEntry(payload: {
  captain: string;
  score: number;
  mode: 'explore' | 'combat';
  branch: string;
  bossesDefeated: number;
}): Promise<{ entry: RemoteLeaderboardEntry; entries: RemoteLeaderboardEntry[] }> {
  return fetchJsonWithTimeout(
    '/api/odyssey/leaderboard',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    8000,
  );
}

export function fetchRealmBeacons(
  realm: 'helios' | 'crystal' | 'forge' | 'citadel' | 'andromeda',
): Promise<{ beacons: RemoteBeaconEntry[]; source: string }> {
  return fetchJsonWithTimeout(
    `/api/odyssey/beacons?realm=${encodeURIComponent(realm)}`,
    { method: 'GET' },
    7000,
  );
}

export function postRealmBeacon(payload: {
  captain: string;
  realm: 'helios' | 'crystal' | 'forge' | 'citadel' | 'andromeda';
  message: string;
  x: number;
  y: number;
  z: number;
}): Promise<{ beacon: RemoteBeaconEntry; beacons: RemoteBeaconEntry[] }> {
  return fetchJsonWithTimeout(
    '/api/odyssey/beacons',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    8000,
  );
}
