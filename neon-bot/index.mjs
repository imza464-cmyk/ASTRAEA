import crypto from 'node:crypto';

const MINI_APP_URL =
  (process.env.TELEGRAM_MINI_APP_URL || '').trim() ||
  'https://imza464-cmyk.github.io/ASTRAEA/play.html';
const SITE_URL =
  (process.env.TELEGRAM_SITE_URL || '').trim() ||
  'https://imza464-cmyk.github.io/ASTRAEA/';
const BOT_SHARE_URL =
  'https://t.me/share/url?url=' +
  encodeURIComponent('https://t.me/AstraeaKozmikOdiseBot') +
  '&text=' +
  encodeURIComponent(
    "🚀 ASTRAEA: Kozmik Odise — Telegram'da 3B kokpit, Andromeda Solucan Deliği ve uzay savaşı! Gel birlikte keşfedelim:",
  );

function buildModeUrl(mode) {
  const u = new URL(MINI_APP_URL);
  u.searchParams.set('mode', mode);
  return u.toString();
}

function escapeHtml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function verifySecret(headerVal, expected) {
  if (!expected) return true;
  if (typeof headerVal !== 'string' || !headerVal) return false;
  const a = Buffer.from(headerVal);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function sendTelegramMessage(token, payload) {
  const res = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.ok;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return Response.json({
        ok: true,
        service: 'ASTRAEA Telegram Bot Webhook',
        miniAppUrl: MINI_APP_URL,
      });
    }

    if (request.method !== 'POST') {
      return Response.json({ ok: false, error: 'Method not allowed' }, { status: 405 });
    }

    const token = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const expectedSecret = (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
    if (!token) {
      return Response.json({ ok: false, error: 'Missing bot token' }, { status: 503 });
    }

    const headerSecret = request.headers.get('x-telegram-bot-api-secret-token');
    if (!verifySecret(headerSecret, expectedSecret)) {
      return Response.json({ ok: false, error: 'Invalid webhook secret' }, { status: 403 });
    }

    let update;
    try {
      update = await request.json();
    } catch {
      return Response.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
    }

    const msg = update?.message || update?.edited_message;
    const chatId = msg?.chat?.id;
    const rawText = typeof msg?.text === 'string' ? msg.text.trim() : '';
    if (typeof chatId !== 'number' || !rawText) {
      return Response.json({ ok: true, ignored: true });
    }

    const firstName =
      String(msg?.from?.first_name || msg?.from?.username || 'Kaptan')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 32) || 'Kaptan';

    const lower = rawText.toLowerCase();
    const isHelp = /^\/help(?:@\w+)?\b/.test(lower);
    const isCombat =
      /^\/combat(?:@\w+)?\b/.test(lower) ||
      /^\/start(?:@\w+)?\s+(combat|savas)\b/.test(lower);
    const isPrivateChat = msg?.chat?.type === 'private';
    const isLaunchCmd = /^\/(start|play|oyna|combat)(?:@\w+)?\b/.test(lower);

    if (!isLaunchCmd && !isHelp && !isPrivateChat) {
      return Response.json({ ok: true, ignored: true });
    }

    const exploreUrl = buildModeUrl('explore');
    const combatUrl = buildModeUrl('combat');

    const text = isHelp
      ? [
          '🛰️ <b>ASTRAEA: Kozmik Odise — Hızlı Rehber</b>',
          '',
          '• <b>Mobil / Telegram:</b> Sol alt joystick ile uç, <b>TARA / ATEŞ</b> ve <b>İTKİ</b> ile aksiyona gir.',
          '• <b>Masaüstü:</b> <code>WASD</code> uçuş, <code>Shift</code> Hiper-İtki, <code>Space</code> Tarama/Ateş, <code>K</code> 3B Kokpit ↔ Dış Kamera, <code>Tab</code> 3B Yıldız Haritası.',
          '• <b>Savaş Sistemleri:</b> <code>Z</code> Güdümlü Füze, <code>T</code> EMP Şok Dalgası, <code>X</code> Kaçış Taklası.',
          '• <b>Gizem:</b> Helios’taki <b>Andromeda Solucan Deliği</b>nden geçip Gargantua Kara Deliği ve SOS Gemi Enkazlarını keşfet!',
        ].join('\n')
      : [
          `✨ <b>Hoş geldin, ${escapeHtml(firstName)}!</b>`,
          '',
          '<b>ASTRAEA: Kozmik Odise</b> seni bekliyor:',
          '• 🛸 <b>3B Kokpit İçi</b> &amp; Dış Kamera ile uzay uçuşu',
          '• 🌌 <b>Samanyolu + Andromeda Solucan Deliği</b> &amp; Gargantua Kara Deliği',
          '• 🗺️ <b>3B Yıldız Haritası</b>, SOS Gemi Enkazları &amp; Hayatta Kalma',
          '• ⚔️ Güdümlü Füze, EMP Şok Dalgası &amp; 5 Diyar Boss’u',
          '',
          'Aşağıdaki butona dokunup doğrudan Telegram içinde 3B oynayabilirsin:',
        ].join('\n');

    const primaryBtn = isCombat
      ? { text: '⚔️ ASTRAEA BAŞLAT · SAVAŞ MODU', web_app: { url: combatUrl } }
      : { text: '🚀 ASTRAEA BAŞLAT · KEŞİF MODU', web_app: { url: exploreUrl } };
    const secondaryBtn = isCombat
      ? { text: '🌌 Keşif Modu ile Aç', web_app: { url: exploreUrl } }
      : { text: '⚔️ Savaş Modu ile Aç', web_app: { url: combatUrl } };

    await sendTelegramMessage(token, {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      reply_markup: {
        inline_keyboard: [
          [primaryBtn],
          [secondaryBtn],
          [
            { text: '🔗 Arkadaşını Davet Et', url: BOT_SHARE_URL },
            { text: '🌐 Web Sitesi', url: SITE_URL },
          ],
        ],
      },
    });

    return Response.json({ ok: true });
  },
};
