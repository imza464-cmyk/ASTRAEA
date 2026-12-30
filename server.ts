import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  BoundedTtlCache,
  SlidingWindowRateLimiter,
  clampInt,
  isAllowedSameOriginRequest,
  isTransientOverloadError,
  resolveCanonicalNarrationRequest,
  sanitizeCommsDirective,
  sanitizeShortText,
  shouldFailoverModel,
  shouldTrustProxy,
} from './src/server/odysseyGuards.ts';

import { LiveUniverseStore } from './src/server/liveUniverseStore.ts';
import {
  DEFAULT_TELEGRAM_MINI_APP_URL,
  DEFAULT_TELEGRAM_SITE_URL,
  configureTelegramBotUI,
  handleTelegramUpdate,
  startTelegramPolling,
  verifyTelegramWebhookSecret,
  type TelegramBotConfig,
} from './src/server/telegramBot.ts';
import type { RealmId } from './src/game/spaceRules.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const TELEGRAM_BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
const TELEGRAM_BOT_CONFIG: TelegramBotConfig | null = TELEGRAM_BOT_TOKEN
  ? {
      token: TELEGRAM_BOT_TOKEN,
      miniAppUrl: (process.env.TELEGRAM_MINI_APP_URL ?? '').trim() || DEFAULT_TELEGRAM_MINI_APP_URL,
      siteUrl: (process.env.TELEGRAM_SITE_URL ?? '').trim() || DEFAULT_TELEGRAM_SITE_URL,
      webhookUrl: (process.env.TELEGRAM_WEBHOOK_URL ?? '').trim() || undefined,
      webhookSecret: (process.env.TELEGRAM_WEBHOOK_SECRET ?? '').trim() || undefined,
    }
  : null;
const universeStore = new LiveUniverseStore(path.resolve(__dirname, 'data', 'universe.json'));
const leaderboardLimiter = new SlidingWindowRateLimiter(12, 60_000);
const globalLeaderboardLimiter = new SlidingWindowRateLimiter(60, 60_000, 4);
const beaconLimiter = new SlidingWindowRateLimiter(8, 60_000);
const globalBeaconLimiter = new SlidingWindowRateLimiter(40, 60_000, 4);

const GEMINI_MODEL = 'gemini-4-hydrogen';
const FALLBACK_GEMINI_MODEL = 'gemini-2.5-flash';
const PORT = clampInt(process.env.PORT, 1, 65535, 3000);
const HOST = sanitizeShortText(process.env.HOST, 64) || '0.0.0.0';
const TRUST_PROXY_ENABLED = shouldTrustProxy({
  trustProxy: process.env.TRUST_PROXY,
  kService: process.env.K_SERVICE,
});

const narrateLimiter = new SlidingWindowRateLimiter(18, 60_000);
const commsLimiter = new SlidingWindowRateLimiter(12, 60_000);
const globalNarrateLimiter = new SlidingWindowRateLimiter(90, 60_000, 4);
const globalCommsLimiter = new SlidingWindowRateLimiter(60, 60_000, 4);

interface CachedNarration {
  title: string;
  transmission: string;
  scienceNote: string;
}

const narrationCache = new BoundedTtlCache<CachedNarration>(320, 30 * 60_000);

interface NarrateRequestBody {
  eventType?: string;
  chapterNumber?: number;
  chapterTitle?: string;
  realmName?: string;
  realmSubtitle?: string;
  targetName?: string;
  targetKind?: string;
  choiceTaken?: string;
  branch?: string;
  stats?: {
    relics?: number;
    relicsGoal?: number;
    wonders?: number;
    wondersGoal?: number;
    planetsVisited?: number;
    mode?: string;
  };
}

interface CommsHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface CommsRequestBody {
  message?: string;
  history?: CommsHistoryItem[];
  context?: {
    realmName?: string;
    realmSubtitle?: string;
    chapterNumber?: number;
    chapterTitle?: string;
    chapterObjective?: string;
    branch?: string;
    decodedAiSignals?: number;
    availableTargets?: string[];
    nearestPlanet?: string;
    nearestPlanetDist?: number;
    relics?: number;
    relicsGoal?: number;
    wonders?: number;
    wondersGoal?: number;
    visitedPlanets?: string[];
    choicesSummary?: string[];
    mode?: string;
  };
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    throw new Error(
      'Gemini API anahtarı bulunamadı. Lütfen ortam değişkenlerinde GEMINI_API_KEY ayarını kontrol edin.',
    );
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (!isTransientOverloadError(err) || attempt === maxRetries) break;
      await new Promise((resolve) => setTimeout(resolve, 550 * (attempt + 1)));
    }
  }
  throw lastError;
}

async function generateWithFailover(
  ai: GoogleGenAI,
  contents: string,
  primaryConfig: Record<string, unknown>,
) {
  try {
    return await withRetry(() =>
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents,
        config: primaryConfig,
      }),
    );
  } catch (err) {
    if (!shouldFailoverModel(err)) throw err;
    const fallbackConfig = { ...primaryConfig };
    delete fallbackConfig.thinkingConfig;
    return await withRetry(
      () =>
        ai.models.generateContent({
          model: FALLBACK_GEMINI_MODEL,
          contents,
          config: fallbackConfig,
        }),
      1,
    );
  }
}

function extractApiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/GEMINI_API_KEY|API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(raw)) {
    return {
      status: 503,
      message:
        'Gemini bağlantısı yetki doğrulaması gerektiriyor. Lütfen sunucu ortamındaki GEMINI_API_KEY ayarını kontrol edin.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message:
        'Gemini istek kotasına ulaşıldı. Birkaç saniye sonra tekrar deneyebilirsiniz.',
    };
  }
  if (/503|high demand|UNAVAILABLE|overloaded/i.test(raw)) {
    return {
      status: 503,
      message:
        'Gemini sunucusu şu anda geçici olarak yoğun. Lütfen birkaç saniye sonra tekrar deneyin.',
    };
  }
  return {
    status: 502,
    message: 'ASTRAEA-IX iletişim hattında geçici bir parazit oluştu. Lütfen tekrar deneyin.',
  };
}

function getClientKey(req: Request): string {
  const ip = TRUST_PROXY_ENABLED
    ? req.ip || req.socket?.remoteAddress || 'unknown'
    : req.socket?.remoteAddress || 'unknown';
  return ip.slice(0, 64);
}

function verifySameOrigin(req: Request, res: Response, next: NextFunction): void {
  const allowed = isAllowedSameOriginRequest({
    origin: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
    host: typeof req.headers.host === 'string' ? req.headers.host : undefined,
    forwardedHost:
      TRUST_PROXY_ENABLED && typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host']
        : undefined,
    allowedOrigins: ALLOWED_ORIGINS,
  });
  if (!allowed) {
    res.status(403).json({
      error: 'Yetkisiz dış kaynak isteği reddedildi.',
    });
    return;
  }
  next();
}

function createRateLimitMiddleware(
  perClientLimiter: SlidingWindowRateLimiter,
  globalLimiter: SlidingWindowRateLimiter,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const clientResult = perClientLimiter.check(getClientKey(req));
    res.setHeader('X-RateLimit-Remaining', String(clientResult.remaining));
    if (!clientResult.allowed) {
      res.setHeader('Retry-After', String(clientResult.retryAfterSec));
      res.status(429).json({
        error: `Çok fazla telsiz isteği gönderildi. Lütfen ${clientResult.retryAfterSec} saniye bekleyip tekrar deneyin.`,
      });
      return;
    }

    const globalResult = globalLimiter.check('global');
    if (!globalResult.allowed) {
      res.setHeader('Retry-After', String(globalResult.retryAfterSec));
      res.status(429).json({
        error: `Sunucu telsiz hattı şu anda çok yoğun. Lütfen ${globalResult.retryAfterSec} saniye sonra tekrar deneyin.`,
      });
      return;
    }
    next();
  };
}

async function createApp(): Promise<express.Express> {
  const app = express();
  app.set('trust proxy', TRUST_PROXY_ENABLED ? 1 : false);
  app.use(express.json({ limit: '64kb' }));

  // Optional CORS headers for hybrid GitHub Pages + self-hosted API deployments
  app.use('/api/odyssey', (req: Request, res: Response, next: NextFunction) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (
      origin &&
      ALLOWED_ORIGINS.length > 0 &&
      isAllowedSameOriginRequest({
        origin,
        host: typeof req.headers.host === 'string' ? req.headers.host : undefined,
        allowedOrigins: ALLOWED_ORIGINS,
      })
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/odyssey/status', (_req: Request, res: Response) => {
    res.json({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      telegramBotConfigured: Boolean(TELEGRAM_BOT_CONFIG),
      model: GEMINI_MODEL,
      fallbackModel: FALLBACK_GEMINI_MODEL,
      leaderboardEnabled: true,
      beaconsEnabled: true,
    });
  });

  app.post('/api/telegram/webhook', async (req: Request, res: Response) => {
    if (!TELEGRAM_BOT_CONFIG) {
      res.status(503).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN tanımlı değil.' });
      return;
    }
    const secretHeader = req.headers['x-telegram-bot-api-secret-token'];
    if (!verifyTelegramWebhookSecret(secretHeader, TELEGRAM_BOT_CONFIG.webhookSecret)) {
      res.status(403).json({ ok: false, error: 'Geçersiz Telegram webhook imzası.' });
      return;
    }
    try {
      await handleTelegramUpdate(req.body, TELEGRAM_BOT_CONFIG);
      res.json({ ok: true });
    } catch {
      res.status(500).json({ ok: false });
    }
  });

  app.get('/api/odyssey/leaderboard', (req: Request, res: Response) => {
    const modeRaw = sanitizeShortText(req.query.mode, 16);
    const mode = modeRaw === 'combat' || modeRaw === 'explore' ? modeRaw : 'all';
    const limit = clampInt(req.query.limit, 1, 50, 20);
    res.json({ entries: universeStore.getLeaderboard(mode, limit), source: 'server' });
  });

  app.post('/api/odyssey/leaderboard', verifySameOrigin, (req: Request, res: Response) => {
    const rate = leaderboardLimiter.check(getClientKey(req));
    if (!rate.allowed || !globalLeaderboardLimiter.check('global').allowed) {
      res.status(429).json({ error: 'Çok fazla skor gönderimi. Biraz bekleyip tekrar deneyin.' });
      return;
    }
    const result = universeStore.addLeaderboardEntry((req.body ?? {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(400).json({ error: result.error ?? 'Geçersiz skor kaydı.' });
      return;
    }
    res.status(201).json({ entry: result.entry, entries: universeStore.getLeaderboard('all', 20) });
  });

  app.get('/api/odyssey/beacons', (req: Request, res: Response) => {
    const realmRaw = sanitizeShortText(req.query.realm, 16);
    const realm =
      realmRaw === 'helios' || realmRaw === 'crystal' || realmRaw === 'forge' || realmRaw === 'citadel'
        ? (realmRaw as RealmId)
        : undefined;
    res.json({ beacons: universeStore.getBeacons(realm, 24), source: 'server' });
  });

  app.post('/api/odyssey/beacons', verifySameOrigin, (req: Request, res: Response) => {
    const rate = beaconLimiter.check(getClientKey(req));
    if (!rate.allowed || !globalBeaconLimiter.check('global').allowed) {
      res.status(429).json({ error: 'Çok sık fener bırakıldı. Biraz bekleyip tekrar deneyin.' });
      return;
    }
    const result = universeStore.addBeacon((req.body ?? {}) as Record<string, unknown>);
    if (!result.ok) {
      res.status(400).json({ error: result.error ?? 'Geçersiz fener verisi.' });
      return;
    }
    const realm = result.beacon?.realm;
    res.status(201).json({ beacon: result.beacon, beacons: universeStore.getBeacons(realm, 24) });
  });

  app.post(
    '/api/odyssey/narrate',
    verifySameOrigin,
    async (req: Request, res: Response) => {
      try {
        const clientResult = narrateLimiter.check(getClientKey(req));
        res.setHeader('X-RateLimit-Remaining', String(clientResult.remaining));
        if (!clientResult.allowed) {
          res.setHeader('Retry-After', String(clientResult.retryAfterSec));
          res.status(429).json({
            error: `Çok fazla telsiz isteği gönderildi. Lütfen ${clientResult.retryAfterSec} saniye bekleyip tekrar deneyin.`,
          });
          return;
        }

        const body = (req.body ?? {}) as NarrateRequestBody;
        const canonical = resolveCanonicalNarrationRequest(body);

        const cachedNarration = narrationCache.get(canonical.cacheKey);
        if (cachedNarration) {
          res.setHeader('X-Odyssey-Cache', 'HIT');
          res.json({ ...cachedNarration, cached: true });
          return;
        }

        const globalResult = globalNarrateLimiter.check('global');
        if (!globalResult.allowed) {
          res.setHeader('Retry-After', String(globalResult.retryAfterSec));
          res.status(429).json({
            error: `Sunucu telsiz hattı şu anda çok yoğun. Lütfen ${globalResult.retryAfterSec} saniye sonra tekrar deneyin.`,
          });
          return;
        }

        const ai = getGeminiClient();

        const promptLines = [
          `Olay Türü: ${canonical.eventType}`,
          `Aktif Odise Bölümü: Bölüm ${canonical.chapterNumber} - ${canonical.chapterTitle}`,
          `Odise Yolu / Doktrini: ${canonical.branchTitle} (${canonical.branch})`,
          `Mevcut Diyar: ${canonical.realmName} (${canonical.realmSubtitle})`,
          canonical.targetName
            ? `Odak Nesne/Gezegen: ${canonical.targetName} (${canonical.targetKind || 'gök cismi'})`
            : '',
          canonical.choiceTaken ? `Kaptanın Verdiği Karar: ${canonical.choiceTaken}` : '',
          `Oyun Modu: ${canonical.mode === 'explore' ? 'Huzurlu Keşif' : 'Savaş'}.`,
          'Bu an için ASTRAEA-IX gemi bilinci olarak kısa, sinematik, şiirsel ve ilham verici bir Türkçe uzay günlüğü iletisi üret.',
        ].filter(Boolean);

        const response = await generateWithFailover(ai, promptLines.join('\n'), {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Sen ASTRAEA-IX, Samanyolu’nda seyahat eden öncü yıldız gemisinin bilge, şiirsel ve bilimsel yapay zekâ kaptanısın. Her zaman duru, etkileyici Türkçe konuş. Kısa ve sinematik ol: title en fazla 5 kelime, transmission en fazla 2 vurucu cümle (toplam 220 karakteri geçmesin), scienceNote gerçek astrofizik/Samanyolu ilhamlı tek kısa cümle olsun.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: 'Kısa, destansı Türkçe telsiz başlığı (en fazla 5 kelime).',
              },
              transmission: {
                type: Type.STRING,
                description: 'ASTRAEA-IX gemi bilincinden 1-2 cümlelik sinematik Türkçe anlatım.',
              },
              scienceNote: {
                type: Type.STRING,
                description: 'Samanyolu veya astrofizikle bağlantılı tek kısa bilimsel not.',
              },
            },
            required: ['title', 'transmission', 'scienceNote'],
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          res.status(502).json({ error: 'Gemini boş bir yanıt döndürdü.' });
          return;
        }

        const parsed = JSON.parse(rawText) as {
          title?: string;
          transmission?: string;
          scienceNote?: string;
        };

        const result: CachedNarration = {
          title: sanitizeShortText(parsed.title, 70) || canonical.chapterTitle,
          transmission: sanitizeShortText(parsed.transmission, 320),
          scienceNote: sanitizeShortText(parsed.scienceNote, 200),
        };

        if (result.transmission) {
          narrationCache.set(canonical.cacheKey, result);
        }
        res.setHeader('X-Odyssey-Cache', 'MISS');
        res.json({ ...result, cached: false });
      } catch (err) {
        const mapped = extractApiErrorMessage(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    },
  );

  app.post(
    '/api/odyssey/comms',
    verifySameOrigin,
    createRateLimitMiddleware(commsLimiter, globalCommsLimiter),
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as CommsRequestBody;
        const userMessage = sanitizeShortText(body.message, 400);
        if (!userMessage) {
          res.status(400).json({ error: 'Lütfen ASTRAEA-IX için bir mesaj yazın.' });
          return;
        }

        const ctx = body.context ?? {};
        const visited = Array.isArray(ctx.visitedPlanets)
          ? ctx.visitedPlanets
              .slice(0, 12)
              .map((p) => sanitizeShortText(p, 48))
              .filter(Boolean)
              .join(', ')
          : '';
        const choices = Array.isArray(ctx.choicesSummary)
          ? ctx.choicesSummary
              .slice(0, 6)
              .map((c) => sanitizeShortText(c, 96))
              .filter(Boolean)
              .join(' | ')
          : '';
        const availableTargets = Array.isArray(ctx.availableTargets)
          ? ctx.availableTargets
              .slice(0, 10)
              .map((t) => sanitizeShortText(t, 64))
              .filter(Boolean)
          : [];

        const historyLines = Array.isArray(body.history)
          ? body.history
              .slice(-6)
              .map((item) => {
                const speaker = item?.role === 'assistant' ? 'ASTRAEA-IX' : 'Kaptan';
                const text = sanitizeShortText(item?.text, 240);
                return text ? `${speaker}: ${text}` : '';
              })
              .filter(Boolean)
              .join('\n')
          : '';

        const chapterNumber = clampInt(ctx.chapterNumber, 1, 5, 1);
        const relics = clampInt(ctx.relics, 0, 20, 0);
        const relicsGoal = clampInt(ctx.relicsGoal, 1, 20, 10);
        const wonders = clampInt(ctx.wonders, 0, 24, 0);
        const wondersGoal = clampInt(ctx.wondersGoal, 1, 24, 12);
        const decodedAiSignals = clampInt(ctx.decodedAiSignals, 0, 50, 0);
        const nearestPlanet = sanitizeShortText(ctx.nearestPlanet, 60);
        const nearestPlanetDist = clampInt(ctx.nearestPlanetDist, 0, 50000, 0);
        const branch = sanitizeShortText(ctx.branch, 24) || 'undecided';

        const telemetryBlock = [
          `Diyar: ${sanitizeShortText(ctx.realmName, 60) || 'Helios Eşiği'} (${sanitizeShortText(ctx.realmSubtitle, 80) || 'Samanyolu · Orion Kolu'})`,
          `Odise Bölümü: Bölüm ${chapterNumber} - ${sanitizeShortText(ctx.chapterTitle, 80) || 'Orion’dan Uyanış'}`,
          `Mevcut Odise Yolu: ${branch} · Çözülen Gizli Sinyal: ${decodedAiSignals}`,
          `Aktif Hedef: ${sanitizeShortText(ctx.chapterObjective, 160) || 'Gezegen yörüngelerini ve kozmik anomalileri keşfet'}`,
          nearestPlanet
            ? `En Yakın Gezegen: ${nearestPlanet} (~${nearestPlanetDist} m sensör mesafesi)`
            : '',
          availableTargets.length > 0
            ? `Rota Kilitlenebilecek Gerçek Hedefler: ${availableTargets.join(', ')}`
            : '',
          `İlerleme: ${relics}/${relicsGoal} Kalıntı · ${wonders}/${wondersGoal} Anıt`,
          visited ? `Ziyaret Edilen Yörüngeler: ${visited}` : '',
          choices ? `Kaptan Protokolleri: ${choices}` : '',
        ]
          .filter(Boolean)
          .join('\n');

        const prompt = [
          '=== CANLI GEMİ TELEMETRİSİ ===',
          telemetryBlock,
          historyLines ? `\n=== SON İLETİŞİM GEÇMİŞİ ===\n${historyLines}` : '',
          `\n=== KAPTANIN YENİ MESAJI ===\nKaptan: ${userMessage}`,
        ]
          .filter(Boolean)
          .join('\n');

        const ai = getGeminiClient();
        const response = await generateWithFailover(ai, prompt, {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Sen ASTRAEA-IX, ASTRAEA: Kozmik Odise yıldız gemisinin Gemini destekli taktik yapay zekâ yardımcı kaptanısın. Sadece sohbet etmekle kalmaz, gemi sistemlerini gerçek zamanlı yönetirsin! Her zaman "Kaptan" diye hitap et ve akıcı, sinematik, markdownsız Türkçe konuş (2-4 kısa cümle). Kaptanın sorusuna veya talebine göre uygun bir oyun eylemi (action) seç: (1) Rota, gezegen veya portal sorulursa "set_waypoint" seç ve targetName alanına listedeki gerçek hedef adını tam yaz; (2) Gizli sinyal, anomali, frekans taraması veya derin uzay gizemi sorulursa "decode_anomaly" seç ve geminin önüne açılacak benzersiz Türkçe signalTitle + gerçek astrofizik ilhamlı signalLore üret; (3) Hız, motor, itki, kalkan veya acil enerji istenirse "boost_overdrive" seç; (4) Felsefi yönelim, astronomi/arşiv/öncülük tercihi konuşulursa "shift_branch" seç; (5) Aksi halde "none" seç. branch alanına konuşmanın ruhuna göre "explorer" (bilim/keşif), "vanguard" (hız/cesaret/itki) veya "archivist" (hafıza/tarih/armoni) verebilirsin.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'ASTRAEA-IX kokpit yanıtı (2-4 kısa Türkçe cümle, markdownsız).',
              },
              action: {
                type: Type.STRING,
                description:
                  'Tetiklenecek gerçek oyun eylemi: none | set_waypoint | decode_anomaly | boost_overdrive | shift_branch',
              },
              targetName: {
                type: Type.STRING,
                description:
                  'action=set_waypoint ise Rota Kilitlenebilecek Gerçek Hedefler listesinden tam ad.',
              },
              signalTitle: {
                type: Type.STRING,
                description: 'action=decode_anomaly ise 3D uzayda açılacak gizli sinyalin kısa adı.',
              },
              signalLore: {
                type: Type.STRING,
                description:
                  'action=decode_anomaly ise sinyale ulaşıldığında gösterilecek gerçek astrofizik ilhamlı kısa kayıt.',
              },
              branch: {
                type: Type.STRING,
                description: 'Hikâye dalı eğilimi: explorer | vanguard | archivist',
              },
            },
            required: ['reply', 'action'],
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          res.status(502).json({ error: 'ASTRAEA-IX yanıt üretemedi, lütfen tekrar deneyin.' });
          return;
        }

        let reply = '';
        let directive = sanitizeCommsDirective(null, availableTargets);
        try {
          const parsed = JSON.parse(rawText) as Record<string, unknown>;
          reply = sanitizeShortText(parsed.reply, 650);
          directive = sanitizeCommsDirective(parsed, availableTargets);
        } catch {
          reply = sanitizeShortText(rawText, 650);
        }

        if (!reply) {
          res.status(502).json({ error: 'ASTRAEA-IX yanıt üretemedi, lütfen tekrar deneyin.' });
          return;
        }

        res.json({ reply, directive });
      } catch (err) {
        const mapped = extractApiErrorMessage(err);
        res.status(mapped.status).json({ error: mapped.message });
      }
    },
  );

  const distDir = path.resolve(__dirname, 'dist');
  const isProd =
    process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'));

  if (isProd) {
    app.use(express.static(distDir));
    app.get('/play', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'play.html'));
    });
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    app.get('/play', (_req: Request, res: Response) => {
      res.redirect('/play.html');
    });
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  return app;
}

createApp()
  .then((app) => {
    app.listen(PORT, HOST, () => {
      console.log(`ASTRAEA Odyssey server listening on http://${HOST}:${PORT}`);
      if (TELEGRAM_BOT_CONFIG) {
        void configureTelegramBotUI(TELEGRAM_BOT_CONFIG)
          .then((r) => {
            console.log(
              `Telegram Bot UI synced (menu=${r.menuOk}, commands=${r.commandsOk}${
                r.webhookOk !== undefined ? `, webhook=${r.webhookOk}` : ''
              })`,
            );
          })
          .catch(() => {});
        const pollingDisabled = process.env.TELEGRAM_BOT_POLLING === 'false';
        if (!TELEGRAM_BOT_CONFIG.webhookUrl && !pollingDisabled) {
          startTelegramPolling(TELEGRAM_BOT_CONFIG);
          console.log('Telegram Bot /start long-polling active');
        }
      }
    });
  })
  .catch((err) => {
    console.error('Failed to start ASTRAEA Odyssey server:', err);
    process.exit(1);
  });
