import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_TELEGRAM_MINI_APP_URL,
  DEFAULT_TELEGRAM_SITE_URL,
  configureTelegramBotUI,
} from '../src/server/telegramBot.ts';

// Load local .env if present (without external dotenv dependency)
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
if (!token) {
  console.error(
    'HATA: TELEGRAM_BOT_TOKEN tanımlı değil. .env dosyasına TELEGRAM_BOT_TOKEN=... ekle veya ortam değişkeni olarak ver.',
  );
  process.exit(1);
}

const miniAppUrl = (process.env.TELEGRAM_MINI_APP_URL ?? '').trim() || DEFAULT_TELEGRAM_MINI_APP_URL;
const siteUrl = (process.env.TELEGRAM_SITE_URL ?? '').trim() || DEFAULT_TELEGRAM_SITE_URL;
const webhookUrl = (process.env.TELEGRAM_WEBHOOK_URL ?? '').trim() || undefined;
const webhookSecret = (process.env.TELEGRAM_WEBHOOK_SECRET ?? '').trim() || undefined;

const result = await configureTelegramBotUI({
  token,
  miniAppUrl,
  siteUrl,
  webhookUrl,
  webhookSecret,
});

console.log('Telegram Bot Start/Menu yapılandırma sonucu:', result);
if (!result.menuOk || !result.commandsOk) {
  process.exit(1);
}
console.log(`✓ Kalıcı "🚀 Oyna" Menü Butonu -> ${miniAppUrl}`);
console.log('✓ /start ve /play komutları Telegram Bot API üzerinden kaydedildi.');
