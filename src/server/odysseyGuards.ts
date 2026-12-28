import {
  ODYSSEY_BRANCHES,
  ODYSSEY_CHAPTERS,
  ODYSSEY_CHOICE_PROMPTS,
  type OdysseyBranchId,
} from '../game/odysseyStory.ts';
import { ALL_PLANET_CODEX } from '../game/saveSystem.ts';
import { REALM_CONFIGS, REALM_WONDERS } from '../game/spaceRules.ts';

export function clampInt(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') {
    return fallback;
  }
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  const rounded = Math.round(num);
  if (rounded < min) return min;
  if (rounded > max) return max;
  return rounded;
}

export function sanitizeShortText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function isTransientOverloadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /500|502|503|504|ECONNRESET|ETIMEDOUT|UNAVAILABLE|high demand|overloaded/i.test(msg);
}

export function shouldFailoverModel(err: unknown): boolean {
  if (isTransientOverloadError(err)) return true;
  const msg = err instanceof Error ? err.message : String(err);
  return /404|NOT_FOUND|not found|unsupported model|model.*not available/i.test(msg);
}

/**
 * Determines whether Express should trust a single upstream reverse proxy
 * (`X-Forwarded-For`). Defaults to `false` for direct/local deployments so
 * clients cannot spoof `X-Forwarded-For` to bypass IP rate limits. Automatically
 * activates on Cloud Run (`K_SERVICE`) unless explicitly disabled via `TRUST_PROXY=0|false`.
 */
export function shouldTrustProxy(env: { trustProxy?: string; kService?: string }): boolean {
  const explicit = env.trustProxy?.trim().toLowerCase();
  if (explicit === '1' || explicit === 'true') return true;
  if (explicit === '0' || explicit === 'false') return false;
  return Boolean(env.kService?.trim());
}

export interface OriginCheckHeaders {
  origin?: string;
  host?: string;
  forwardedHost?: string;
  allowedOrigins?: readonly string[];
}

/**
 * Verifies that browser-originated POST requests (which include an Origin header)
 * come from the same host serving the app (or an explicitly configured CORS origin
 * in ALLOWED_ORIGINS), preventing third-party websites from draining Gemini quota.
 */
export function isAllowedSameOriginRequest(headers: OriginCheckHeaders): boolean {
  const rawOrigin = headers.origin?.trim();
  if (!rawOrigin) return true;

  let originHost = '';
  let originFull = '';
  try {
    const parsed = new URL(rawOrigin);
    originHost = parsed.host.toLowerCase();
    originFull = parsed.origin.toLowerCase();
  } catch {
    return false;
  }

  if (headers.allowedOrigins && headers.allowedOrigins.length > 0) {
    for (const entry of headers.allowedOrigins) {
      const clean = entry.trim().toLowerCase().replace(/\/+$/, '');
      if (clean && (clean === originFull || clean === originHost)) {
        return true;
      }
    }
  }

  const allowedHosts = new Set<string>();
  const addHostHeader = (value?: string) => {
    if (!value) return;
    for (const part of value.split(',')) {
      const clean = part.trim().toLowerCase();
      if (clean) allowedHosts.add(clean);
    }
  };
  addHostHeader(headers.host);
  addHostHeader(headers.forwardedHost);

  if (allowedHosts.size === 0) return false;
  return allowedHosts.has(originHost);
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/**
 * Lightweight in-memory sliding-window rate limiter keyed by client IP/route
 * with strict max-bucket eviction (expired first, then oldest entries) so memory
 * stays strictly bounded even under high-cardinality IP floods.
 */
export class SlidingWindowRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxBuckets: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(maxRequests: number, windowMs: number, maxBuckets = 2000) {
    this.maxRequests = Math.max(1, maxRequests);
    this.windowMs = Math.max(1000, windowMs);
    this.maxBuckets = Math.max(1, maxBuckets);
  }

  get bucketCount(): number {
    return this.buckets.size;
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const cutoff = now - this.windowMs;
    const existing = this.buckets.get(key) ?? [];
    const recent = existing.filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      // Refresh insertion order so actively blocked clients stay tracked
      this.buckets.delete(key);
      this.buckets.set(key, recent);
      const oldest = recent[0] ?? now;
      const retryAfterMs = Math.max(1000, oldest + this.windowMs - now);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.ceil(retryAfterMs / 1000),
      };
    }

    recent.push(now);
    this.buckets.delete(key);
    this.buckets.set(key, recent);
    this.pruneIfNeeded(cutoff);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - recent.length),
      retryAfterSec: 0,
    };
  }

  private pruneIfNeeded(cutoff: number): void {
    if (this.buckets.size <= this.maxBuckets) return;

    // Pass 1: delete expired buckets
    for (const [k, timestamps] of this.buckets.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        this.buckets.delete(k);
      } else {
        this.buckets.set(k, fresh);
      }
      if (this.buckets.size <= this.maxBuckets) return;
    }

    // Pass 2: hard cap via oldest-entry eviction so memory can never grow unbounded
    for (const k of this.buckets.keys()) {
      if (this.buckets.size <= this.maxBuckets) break;
      this.buckets.delete(k);
    }
  }
}

export interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Bounded LRU + TTL cache for repeated narration milestones so high concurrency
 * serves common story beats instantaneously without burning Gemini API quota.
 */
export class BoundedTtlCache<T> {
  private readonly maxEntries: number;
  private readonly ttlMs: number;
  private readonly entries = new Map<string, CacheEntry<T>>();

  constructor(maxEntries = 300, ttlMs = 30 * 60_000) {
    this.maxEntries = Math.max(1, maxEntries);
    this.ttlMs = Math.max(1000, ttlMs);
  }

  get size(): number {
    return this.entries.size;
  }

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= now) {
      this.entries.delete(key);
      return undefined;
    }
    // Refresh recency for LRU eviction
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, now = Date.now()): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: now + this.ttlMs });
    if (this.entries.size > this.maxEntries) {
      for (const [k, entry] of this.entries.entries()) {
        if (entry.expiresAt <= now) {
          this.entries.delete(k);
        }
        if (this.entries.size <= this.maxEntries) return;
      }
      for (const k of this.entries.keys()) {
        if (this.entries.size <= this.maxEntries) break;
        this.entries.delete(k);
      }
    }
  }
}

export function buildNarrationCacheKey(parts: {
  eventType: string;
  chapterNumber: number;
  realmName: string;
  targetName: string;
  choiceTaken: string;
  branch: string;
  mode: string;
}): string {
  return [
    parts.eventType,
    String(parts.chapterNumber),
    parts.realmName,
    parts.targetName,
    parts.choiceTaken,
    parts.branch,
    parts.mode,
  ]
    .map((p) => p.trim().toLowerCase())
    .join('|');
}

export type CanonicalNarrationEventType =
  | 'chapter_start'
  | 'planet_orbit'
  | 'wonder_discovered'
  | 'realm_jump'
  | 'realm_arrival'
  | 'chapter_complete'
  | 'choice_made'
  | 'odyssey_finale'
  | 'odyssey_complete';

export interface CanonicalNarrationRequest {
  eventType: CanonicalNarrationEventType;
  chapterNumber: number;
  chapterTitle: string;
  realmName: string;
  realmSubtitle: string;
  targetName: string;
  targetKind: string;
  choiceTaken: string;
  branch: OdysseyBranchId;
  branchTitle: string;
  mode: 'explore' | 'combat';
  cacheKey: string;
}

const VALID_NARRATION_EVENTS = new Set<CanonicalNarrationEventType>([
  'chapter_start',
  'planet_orbit',
  'wonder_discovered',
  'realm_jump',
  'realm_arrival',
  'chapter_complete',
  'choice_made',
  'odyssey_finale',
  'odyssey_complete',
]);

function normalizeLookupKey(raw: string): string {
  return raw
    .trim()
    .replace(/[İIı]/g, 'i')
    .toLocaleLowerCase('tr-TR')
    .replace(/\u0307/g, '')
    .replace(/\s+/g, ' ');
}

const CANONICAL_REALM_BY_KEY = new Map<string, (typeof REALM_CONFIGS)[number]>();
for (const realm of REALM_CONFIGS) {
  CANONICAL_REALM_BY_KEY.set(normalizeLookupKey(realm.id), realm);
  CANONICAL_REALM_BY_KEY.set(normalizeLookupKey(realm.name), realm);
}

const CANONICAL_TARGET_BY_KEY = new Map<string, { name: string; kind: string }>();
for (const planet of ALL_PLANET_CODEX) {
  CANONICAL_TARGET_BY_KEY.set(normalizeLookupKey(planet.name), {
    name: planet.name,
    kind: planet.kindLabel,
  });
}
for (const wonders of Object.values(REALM_WONDERS)) {
  for (const wonder of wonders) {
    CANONICAL_TARGET_BY_KEY.set(normalizeLookupKey(wonder.name), {
      name: wonder.name,
      kind: 'Kadim Kozmik Anıt',
    });
    CANONICAL_TARGET_BY_KEY.set(normalizeLookupKey(wonder.key), {
      name: wonder.name,
      kind: 'Kadim Kozmik Anıt',
    });
  }
}

const CANONICAL_CHOICE_BY_KEY = new Map<string, string>();
for (const prompt of Object.values(ODYSSEY_CHOICE_PROMPTS)) {
  for (const option of prompt.options) {
    CANONICAL_CHOICE_BY_KEY.set(normalizeLookupKey(option.id), option.narrativeSummary);
    CANONICAL_CHOICE_BY_KEY.set(normalizeLookupKey(option.title), option.narrativeSummary);
    CANONICAL_CHOICE_BY_KEY.set(
      normalizeLookupKey(option.narrativeSummary),
      option.narrativeSummary,
    );
  }
}

/**
 * Resolves and canonicalizes a `/api/odyssey/narrate` payload strictly against
 * server-owned story/planet/wonder/choice tables so untrusted client fields
 * cannot poison shared cache entries or inject arbitrary text into cached prompts.
 */
export function resolveCanonicalNarrationRequest(raw: {
  eventType?: unknown;
  chapterNumber?: unknown;
  realmName?: unknown;
  targetName?: unknown;
  choiceTaken?: unknown;
  branch?: unknown;
  stats?: { mode?: unknown } | null;
}): CanonicalNarrationRequest {
  const rawEvent = sanitizeShortText(raw.eventType, 40).toLowerCase() as CanonicalNarrationEventType;
  const eventType: CanonicalNarrationEventType = VALID_NARRATION_EVENTS.has(rawEvent)
    ? rawEvent
    : 'chapter_start';

  const chapterNumber = clampInt(raw.chapterNumber, 1, 5, 1);
  const chapterDef =
    ODYSSEY_CHAPTERS.find((c) => c.number === chapterNumber) ?? ODYSSEY_CHAPTERS[0];

  const rawRealm = sanitizeShortText(raw.realmName, 60);
  const realmCfg =
    CANONICAL_REALM_BY_KEY.get(normalizeLookupKey(rawRealm)) ??
    CANONICAL_REALM_BY_KEY.get(normalizeLookupKey(chapterDef.realmHint)) ??
    REALM_CONFIGS[0];

  const rawTarget = sanitizeShortText(raw.targetName, 80);
  const canonicalTarget = rawTarget
    ? CANONICAL_TARGET_BY_KEY.get(normalizeLookupKey(rawTarget))
    : undefined;

  const rawChoice = sanitizeShortText(raw.choiceTaken, 160);
  const canonicalChoice = rawChoice
    ? CANONICAL_CHOICE_BY_KEY.get(normalizeLookupKey(rawChoice)) ?? ''
    : '';

  const rawBranch = sanitizeShortText(raw.branch, 24).toLowerCase() as OdysseyBranchId;
  const branch: OdysseyBranchId =
    rawBranch && rawBranch in ODYSSEY_BRANCHES ? rawBranch : 'undecided';
  const branchDef = ODYSSEY_BRANCHES[branch];

  const mode: 'explore' | 'combat' =
    sanitizeShortText(raw.stats?.mode, 20).toLowerCase() === 'combat' ? 'combat' : 'explore';

  const targetName = canonicalTarget?.name ?? '';
  const targetKind = canonicalTarget?.kind ?? '';

  const cacheKey = buildNarrationCacheKey({
    eventType,
    chapterNumber: chapterDef.number,
    realmName: realmCfg.name,
    targetName,
    choiceTaken: canonicalChoice,
    branch,
    mode,
  });

  return {
    eventType,
    chapterNumber: chapterDef.number,
    chapterTitle: chapterDef.title,
    realmName: realmCfg.name,
    realmSubtitle: realmCfg.subtitle,
    targetName,
    targetKind,
    choiceTaken: canonicalChoice,
    branch,
    branchTitle: branchDef.title,
    mode,
    cacheKey,
  };
}

export type CommsDirectiveAction =
  | 'none'
  | 'set_waypoint'
  | 'decode_anomaly'
  | 'boost_overdrive'
  | 'shift_branch';

export type CommsBranchAffinity = 'explorer' | 'vanguard' | 'archivist';

export interface SanitizedCommsDirective {
  action: CommsDirectiveAction;
  targetName?: string;
  signalTitle?: string;
  signalLore?: string;
  branch?: CommsBranchAffinity;
}

const VALID_ACTIONS = new Set<CommsDirectiveAction>([
  'none',
  'set_waypoint',
  'decode_anomaly',
  'boost_overdrive',
  'shift_branch',
]);

const VALID_BRANCHES = new Set<CommsBranchAffinity>(['explorer', 'vanguard', 'archivist']);

export function sanitizeCommsDirective(
  raw: unknown,
  allowedTargets: readonly string[] = [],
): SanitizedCommsDirective {
  if (!raw || typeof raw !== 'object') {
    return { action: 'none' };
  }
  const obj = raw as Record<string, unknown>;
  const rawAction = sanitizeShortText(obj.action, 32).toLowerCase() as CommsDirectiveAction;
  const action: CommsDirectiveAction = VALID_ACTIONS.has(rawAction) ? rawAction : 'none';

  const rawBranch = sanitizeShortText(obj.branch, 24).toLowerCase() as CommsBranchAffinity;
  const branch = VALID_BRANCHES.has(rawBranch) ? rawBranch : undefined;

  if (action === 'set_waypoint') {
    const requested = sanitizeShortText(obj.targetName, 72);
    const matched =
      allowedTargets.find((t) => t.toLowerCase() === requested.toLowerCase()) ??
      allowedTargets.find((t) => t.toLowerCase().includes(requested.toLowerCase()) && requested.length >= 3) ??
      allowedTargets[0];
    if (!matched) {
      return { action: 'none', branch };
    }
    return { action: 'set_waypoint', targetName: matched, branch };
  }

  if (action === 'decode_anomaly') {
    return {
      action: 'decode_anomaly',
      signalTitle: sanitizeShortText(obj.signalTitle, 64) || 'KUANTUM YANKI SİNYALİ',
      signalLore:
        sanitizeShortText(obj.signalLore, 220) ||
        'ASTRAEA-IX tarafından çözümlenen kadim yıldız frekansı geminin ön rotasındaki uzay boşluğunda belirdi.',
      branch: branch ?? 'explorer',
    };
  }

  if (action === 'boost_overdrive') {
    return {
      action: 'boost_overdrive',
      branch: branch ?? 'vanguard',
    };
  }

  if (action === 'shift_branch' && branch) {
    return {
      action: 'shift_branch',
      branch,
    };
  }

  return { action: 'none', branch };
}

