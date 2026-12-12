import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GEMINI_MODEL = 'gemini-4-hydrogen';
const FALLBACK_GEMINI_MODEL = 'gemini-2.5-flash';
const PORT = Number(process.env.PORT) || 3000;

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
      'Gemini API anahtarı bulunamadı. Lütfen Settings > Secrets panelinden GEMINI_API_KEY ayarını kontrol edin.',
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

function isTransientOverloadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /500|502|503|504|ECONNRESET|ETIMEDOUT|UNAVAILABLE|high demand|overloaded/i.test(msg);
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
    if (!isTransientOverloadError(err)) throw err;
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

function sanitizeShortText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function extractApiErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/GEMINI_API_KEY|API_KEY_INVALID|PERMISSION_DENIED|401|403/i.test(raw)) {
    return {
      status: 503,
      message:
        'Gemini bağlantısı yetki doğrulaması gerektiriyor. Lütfen Settings > Secrets panelinden API anahtarınızı kontrol edin.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message:
        'Gemini istek kotasına ulaşıldı. Birkaç saniye sonra tekrar deneyebilir veya Settings > Secrets üzerinden faturalandırmalı bir anahtar seçebilirsiniz.',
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

async function createApp(): Promise<express.Express> {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/odyssey/status', (_req: Request, res: Response) => {
    res.json({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: GEMINI_MODEL,
    });
  });

  app.post('/api/odyssey/narrate', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as NarrateRequestBody;
      const eventType = sanitizeShortText(body.eventType, 40) || 'chapter_start';
      const chapterNumber = Number.isFinite(body.chapterNumber) ? Number(body.chapterNumber) : 1;
      const chapterTitle = sanitizeShortText(body.chapterTitle, 80) || 'Orion’dan Uyanış';
      const realmName = sanitizeShortText(body.realmName, 60) || 'Helios Eşiği';
      const realmSubtitle = sanitizeShortText(body.realmSubtitle, 80) || 'Samanyolu · Orion Kolu';
      const targetName = sanitizeShortText(body.targetName, 80);
      const targetKind = sanitizeShortText(body.targetKind, 40);
      const choiceTaken = sanitizeShortText(body.choiceTaken, 120);
      const relics = Number(body.stats?.relics ?? 0);
      const relicsGoal = Number(body.stats?.relicsGoal ?? 10);
      const wonders = Number(body.stats?.wonders ?? 0);
      const wondersGoal = Number(body.stats?.wondersGoal ?? 12);
      const planetsVisited = Number(body.stats?.planetsVisited ?? 0);
      const mode = sanitizeShortText(body.stats?.mode, 20) || 'explore';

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
  });

  app.post('/api/odyssey/comms', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as CommsRequestBody;
      const userMessage = sanitizeShortText(body.message, 400);
      if (!userMessage) {
        res.status(400).json({ error: 'Lütfen ASTRAEA-IX için bir mesaj yazın.' });
        return;
      }

      const ctx = body.context ?? {};
      const visited = Array.isArray(ctx.visitedPlanets)
        ? ctx.visitedPlanets.slice(0, 12).join(', ')
        : '';
      const choices = Array.isArray(ctx.choicesSummary)
        ? ctx.choicesSummary.slice(0, 6).join(' | ')
        : '';

      const historyLines = Array.isArray(body.history)
        ? body.history
            .slice(-6)
            .map((item) => {
              const speaker = item.role === 'assistant' ? 'ASTRAEA-IX' : 'Kaptan';
              return `${speaker}: ${sanitizeShortText(item.text, 240)}`;
            })
            .join('\n')
        : '';

      const telemetryBlock = [
        `Diyar: ${sanitizeShortText(ctx.realmName, 60) || 'Helios Eşiği'} (${sanitizeShortText(ctx.realmSubtitle, 80) || 'Samanyolu · Orion Kolu'})`,
        `Odise Bölümü: Bölüm ${Number(ctx.chapterNumber ?? 1)} - ${sanitizeShortText(ctx.chapterTitle, 80) || 'Orion’dan Uyanış'}`,
        `Aktif Hedef: ${sanitizeShortText(ctx.chapterObjective, 160) || 'Gezegen yörüngelerini ve kozmik anomalileri keşfet'}`,
        ctx.nearestPlanet
          ? `En Yakın Gezegen: ${sanitizeShortText(ctx.nearestPlanet, 60)} (~${Math.round(Number(ctx.nearestPlanetDist ?? 0))} km sensör mesafesi)`
          : '',
        `İlerleme: ${Number(ctx.relics ?? 0)}/${Number(ctx.relicsGoal ?? 10)} Kalıntı · ${Number(ctx.wonders ?? 0)}/${Number(ctx.wondersGoal ?? 12)} Anıt`,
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
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'));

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
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`ASTRAEA Odyssey server listening on http://0.0.0.0:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start ASTRAEA Odyssey server:', err);
    process.exit(1);
  });
