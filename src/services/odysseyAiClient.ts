export interface OdysseyStatusResponse {
  geminiConfigured: boolean;
  model: string;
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

async function fetchJsonWithTimeout<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = 20000,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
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
