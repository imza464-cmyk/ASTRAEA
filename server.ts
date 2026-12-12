import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  SlidingWindowRateLimiter,
  clampInt,
  isAllowedSameOriginRequest,
  isTransientOverloadError,
  sanitizeShortText,
  shouldFailoverModel,
  shouldTrustProxy,
} from './src/server/odysseyGuards.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

interface NarrateRequestBody {
  eventType?: string;
  chapterNumber?: number;
  chapterTitle?: string;
  realmName?: string;
  realmSubtitle?: string;
  targetName?: string;
  targetKind?: string;
  choiceTaken?: string;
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

  app.get('/api/odyssey/status', (_req: Request, res: Response) => {
    res.json({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: GEMINI_MODEL,
      fallbackModel: FALLBACK_GEMINI_MODEL,
    });
  });

  app.post(
    '/api/odyssey/narrate',
    verifySameOrigin,
    createRateLimitMiddleware(narrateLimiter, globalNarrateLimiter),
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as NarrateRequestBody;
        const eventType = sanitizeShortText(body.eventType, 40) || 'chapter_start';
        const chapterNumber = clampInt(body.chapterNumber, 1, 5, 1);
        const chapterTitle = sanitizeShortText(body.chapterTitle, 80) || 'Orion’dan Uyanış';
        const realmName = sanitizeShortText(body.realmName, 60) || 'Helios Eşiği';
        const realmSubtitle = sanitizeShortText(body.realmSubtitle, 80) || 'Samanyolu · Orion Kolu';
        const targetName = sanitizeShortText(body.targetName, 80);
        const targetKind = sanitizeShortText(body.targetKind, 40);
        const choiceTaken = sanitizeShortText(body.choiceTaken, 120);
        const relics = clampInt(body.stats?.relics, 0, 20, 0);
        const relicsGoal = clampInt(body.stats?.relicsGoal, 1, 20, 10);
        const wonders = clampInt(body.stats?.wonders, 0, 24, 0);
        const wondersGoal = clampInt(body.stats?.wondersGoal, 1, 24, 12);
        const planetsVisited = clampInt(body.stats?.planetsVisited, 0, 50, 0);
        const mode = sanitizeShortText(body.stats?.mode, 20) === 'combat' ? 'combat' : 'explore';

        const ai = getGeminiClient();

        const promptLines = [
          `Olay Türü: ${eventType}`,
          `Aktif Odise Bölümü: Bölüm ${chapterNumber} - ${chapterTitle}`,
          `Mevcut Diyar: ${realmName} (${realmSubtitle})`,
          targetName ? `Odak Nesne/Gezegen: ${targetName} (${targetKind || 'gök cismi'})` : '',
          choiceTaken ? `Kaptanın Verdiği Karar: ${choiceTaken}` : '',
          `Keşif Durumu: ${relics}/${relicsGoal} Galaksi Kalıntısı, ${wonders}/${wondersGoal} Kozmik Anıt, ${planetsVisited} gezegen yörüngesi ziyaret edildi. Mod: ${mode === 'explore' ? 'Huzurlu Keşif' : 'Savaş'}.`,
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

        res.json({
          title: sanitizeShortText(parsed.title, 70) || chapterTitle,
          transmission: sanitizeShortText(parsed.transmission, 320),
          scienceNote: sanitizeShortText(parsed.scienceNote, 200),
        });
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
        const nearestPlanet = sanitizeShortText(ctx.nearestPlanet, 60);
        const nearestPlanetDist = clampInt(ctx.nearestPlanetDist, 0, 50000, 0);

        const telemetryBlock = [
          `Diyar: ${sanitizeShortText(ctx.realmName, 60) || 'Helios Eşiği'} (${sanitizeShortText(ctx.realmSubtitle, 80) || 'Samanyolu · Orion Kolu'})`,
          `Odise Bölümü: Bölüm ${chapterNumber} - ${sanitizeShortText(ctx.chapterTitle, 80) || 'Orion’dan Uyanış'}`,
          `Aktif Hedef: ${sanitizeShortText(ctx.chapterObjective, 160) || 'Gezegen yörüngelerini ve kozmik anomalileri keşfet'}`,
          nearestPlanet
            ? `En Yakın Gezegen: ${nearestPlanet} (~${nearestPlanetDist} km sensör mesafesi)`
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
            'Sen ASTRAEA-IX, ASTRAEA: Kozmik Odise uzay gemisinin Gemini destekli bilge yapay zekâ yardımcı kaptanısın. Kaptana "Kaptan" diye hitap et. Her zaman akıcı, destansı ama anlaşılır Türkçe yanıt ver. Yanıtların 2-4 kısa cümleyi geçmesin (markdown başlık veya madde işareti listesi yığma, doğal bir kokpit telsizi gibi akıcı yaz). Canlı gemi telemetrisindeki diyar, en yakın gezegen ve aktif Odise hedefini yanıtlarına akıllıca yedir; gerçek Samanyolu astronomisi sorulursa doğru bilimsel bilgi ver.',
        });

        const reply = (response.text ?? '').trim();
        if (!reply) {
          res.status(502).json({ error: 'ASTRAEA-IX yanıt üretemedi, lütfen tekrar deneyin.' });
          return;
        }

        res.json({ reply });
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
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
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
    });
  })
  .catch((err) => {
    console.error('Failed to start ASTRAEA Odyssey server:', err);
    process.exit(1);
  });
