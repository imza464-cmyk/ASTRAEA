import crypto from 'node:crypto';
import { sanitizeShortText } from './odysseyGuards.ts';

export const DEFAULT_TELEGRAM_MINI_APP_URL = 'https://imza464-cmyk.github.io/ASTRAEA/play.html';
export const DEFAULT_TELEGRAM_SITE_URL = 'https://imza464-cmyk.github.io/ASTRAEA/';

export interface TelegramBotConfig {
  readonly token: string;
  readonly miniAppUrl: string;
  readonly siteUrl: string;
  readonly webhookUrl?: string;
  readonly webhookSecret?: string;
}

export interface ParsedTelegramCommand {
  readonly chatId: number;
  readonly firstName: string;
  readonly command: 'start' | 'play';
  readonly startParam: string;
}

export interface TelegramInlineButton {
  readonly text: string;
  readonly web_app?: { readonly url: string };
  readonly url?: string;
}

export interface TelegramStartMessagePayload {
  readonly chat_id: number;
  readonly text: string;
  readonly parse_mode: 'HTML';
  readonly reply_markup: {
    readonly inline_keyboard: readonly (readonly TelegramInlineButton[])[];
  };
}

export interface TelegramMenuButtonPayload {
  readonly menu_button: {
    readonly type: 'web_app';
    readonly text: string;
    readonly web_app: { readonly url: string };
  };
}

export function buildMiniAppModeUrl(baseUrl: string, mode: 'explore' | 'combat'): string {
  try {
    const u = new URL(baseUrl || DEFAULT_TELEGRAM_MINI_APP_URL);
    u.searchParams.set('mode', mode);
    return u.toString();
  } catch {
    const fallback = new URL(DEFAULT_TELEGRAM_MINI_APP_URL);
    fallback.searchParams.set('mode', mode);
    return fallback.toString();
  }
}

function escapeHtmlText(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function buildTelegramStartPayload(
  chatId: number,
  firstName: string,
  miniAppUrl = DEFAULT_TELEGRAM_MINI_APP_URL,
  siteUrl = DEFAULT_TELEGRAM_SITE_URL,
  preferredMode?: 'explore' | 'combat',
): TelegramStartMessagePayload {
  const safeName = sanitizeShortText(firstName, 32) || 'Kaptan';
  const exploreUrl = buildMiniAppModeUrl(miniAppUrl, 'explore');
  const combatUrl = buildMiniAppModeUrl(miniAppUrl, 'combat');

  const primaryButton: TelegramInlineButton =
    preferredMode === 'combat'
      ? { text: '⚔️ ASTRAEA BAŞLAT · SAVAŞ MODU', web_app: { url: combatUrl } }
      : { text: '🚀 ASTRAEA BAŞLAT · KEŞİF MODU', web_app: { url: exploreUrl } };

  const secondaryButton: TelegramInlineButton =
    preferredMode === 'combat'
      ? { text: '🌌 Keşif Modu ile Aç', web_app: { url: exploreUrl } }
      : { text: '⚔️ Savaş Modu ile Aç', web_app: { url: combatUrl } };

  const lines = [
    `✨ <b>Hoş geldin, ${escapeHtmlText(safeName)}!</b>`,
    '',
    '<b>ASTRAEA: Kozmik Odise</b> seni bekliyor:',
    '• 🛸 <b>3B Kokpit İçi</b> &amp; Dış Kamera ile uzay uçuşu',
    '• 🌌 <b>Samanyolu + Andromeda Solucan Deliği</b> &amp; Gargantua Kara Deliği',
    '• 🗺️ <b>3B Yıldız Haritası</b>, SOS Gemi Enkazları &amp; Hayatta Kalma',
    '• ⚔️ Güdümlü Füze, EMP Şok Dalgası &amp; 5 Diyar Boss’u',
    '',
    'Aşağıdaki butona dokunup doğrudan Telegram içinde 3B oynayabilirsin:',
  ];

  return {
    chat_id: chatId,
    text: lines.join('\n'),
    parse_mode: 'HTML',
    reply_markup: {
      inline_keyboard: [
        [primaryButton],
        [secondaryButton],
        [{ text: '🌐 Resmi Web Sitesi', url: siteUrl || DEFAULT_TELEGRAM_SITE_URL }],
      ],
    },
  };
}

export function buildTelegramMenuButtonPayload(
  miniAppUrl = DEFAULT_TELEGRAM_MINI_APP_URL,
): TelegramMenuButtonPayload {
  return {
    menu_button: {
      type: 'web_app',
      text: '🚀 Oyna',
      web_app: {
        url: buildMiniAppModeUrl(miniAppUrl, 'explore'),
      },
    },
  };
}

export function extractStartCommandUpdate(update: unknown): ParsedTelegramCommand | null {
  if (!update || typeof update !== 'object') return null;
  const u = update as Record<string, unknown>;
  const msg = (u.message ?? u.edited_message) as Record<string, unknown> | undefined;
  if (!msg || typeof msg !== 'object') return null;

  const chat = msg.chat as Record<string, unknown> | undefined;
  const chatId = typeof chat?.id === 'number' && Number.isFinite(chat.id) ? chat.id : null;
  if (chatId === null) return null;

  const rawText = typeof msg.text === 'string' ? msg.text.trim() : '';
  if (!rawText) return null;

  const match = /^\/(start|play|oyna)(?:@[A-Za-z0-9_]+)?(?:\s+(.+))?$/i.exec(rawText);
  if (!match) return null;

  const cmdRaw = match[1].toLowerCase();
  const command: 'start' | 'play' = cmdRaw === 'start' ? 'start' : 'play';
  const startParam = sanitizeShortText(match[2] ?? '', 64).toLowerCase();

  const from = msg.from as Record<string, unknown> | undefined;
  const firstName =
    sanitizeShortText(from?.first_name ?? from?.username ?? 'Kaptan', 32) || 'Kaptan';

  return { chatId, firstName, command, startParam };
}

export function verifyTelegramWebhookSecret(
  headerValue: unknown,
  expectedSecret: string | undefined,
): boolean {
  if (!expectedSecret) return true;
  if (typeof headerValue !== 'string' || !headerValue) return false;
  const a = Buffer.from(headerValue);
  const b = Buffer.from(expectedSecret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function callTelegramApi(
  token: string,
  method: string,
  body?: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<{ ok: boolean; result?: unknown; description?: string }> {
  const url = `https://api.telegram.org/bot${encodeURIComponent(token)}/${method}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
    signal,
  });
  const data = (await res.json()) as { ok?: boolean; result?: unknown; description?: string };
  return {
    ok: Boolean(data?.ok),
    result: data?.result,
    description: data?.description,
  };
}

export async function configureTelegramBotUI(config: TelegramBotConfig): Promise<{
  menuOk: boolean;
  commandsOk: boolean;
  webhookOk?: boolean;
}> {
  const menuRes = await callTelegramApi(
    config.token,
    'setChatMenuButton',
    buildTelegramMenuButtonPayload(config.miniAppUrl) as unknown as Record<string, unknown>,
  );

  const cmdRes = await callTelegramApi(config.token, 'setMyCommands', {
    commands: [
      { command: 'start', description: "ASTRAEA: Kozmik Odise'yi başlat" },
      { command: 'play', description: '3B Oyunu doğrudan aç' },
    ],
  });

  let webhookOk: boolean | undefined;
  if (config.webhookUrl) {
    const whBody: Record<string, unknown> = {
      url: config.webhookUrl,
      allowed_updates: ['message'],
    };
    if (config.webhookSecret) {
      whBody.secret_token = config.webhookSecret;
    }
    const whRes = await callTelegramApi(config.token, 'setWebhook', whBody);
    webhookOk = whRes.ok;
  }

  return { menuOk: menuRes.ok, commandsOk: cmdRes.ok, webhookOk };
}

export async function handleTelegramUpdate(
  update: unknown,
  config: TelegramBotConfig,
): Promise<boolean> {
  const parsed = extractStartCommandUpdate(update);
  if (!parsed) return false;

  const preferredMode: 'explore' | 'combat' | undefined =
    parsed.startParam === 'combat' || parsed.startParam === 'savas'
      ? 'combat'
      : parsed.startParam === 'explore' || parsed.startParam === 'kesif'
        ? 'explore'
        : undefined;

  const payload = buildTelegramStartPayload(
    parsed.chatId,
    parsed.firstName,
    config.miniAppUrl,
    config.siteUrl,
    preferredMode,
  );
  const res = await callTelegramApi(
    config.token,
    'sendMessage',
    payload as unknown as Record<string, unknown>,
  );
  return res.ok;
}

export function startTelegramPolling(config: TelegramBotConfig): () => void {
  const controller = new AbortController();
  let offset = 0;

  const loop = async () => {
    try {
      await callTelegramApi(config.token, 'deleteWebhook', { drop_pending_updates: false }, controller.signal);
    } catch {
      // Ignore if offline during startup
    }

    while (!controller.signal.aborted) {
      try {
        const res = await callTelegramApi(
          config.token,
          'getUpdates',
          { offset, timeout: 25, allowed_updates: ['message'] },
          controller.signal,
        );
        if (res.ok && Array.isArray(res.result)) {
          for (const item of res.result) {
            const upd = item as Record<string, unknown>;
            if (typeof upd.update_id === 'number') {
              offset = Math.max(offset, upd.update_id + 1);
            }
            await handleTelegramUpdate(upd, config);
          }
        } else {
          await new Promise((r) => setTimeout(r, 3000));
        }
      } catch {
        if (controller.signal.aborted) break;
        await new Promise((r) => setTimeout(r, 4000));
      }
    }
  };

  void loop();
  return () => controller.abort();
}
