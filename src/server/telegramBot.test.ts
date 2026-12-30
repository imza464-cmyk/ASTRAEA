import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TELEGRAM_MINI_APP_URL,
  buildMiniAppModeUrl,
  buildTelegramMenuButtonPayload,
  buildTelegramStartPayload,
  extractStartCommandUpdate,
  verifyTelegramWebhookSecret,
} from './telegramBot.ts';

describe('telegramBot', () => {
  it('builds Mini App mode URLs and Start inline keyboard with web_app buttons', () => {
    assert.equal(
      buildMiniAppModeUrl('https://example.com/play.html', 'combat'),
      'https://example.com/play.html?mode=combat',
    );
    const payload = buildTelegramStartPayload(12345, 'Serit', DEFAULT_TELEGRAM_MINI_APP_URL);
    assert.equal(payload.chat_id, 12345);
    assert.match(payload.text, /Serit/);
    assert.equal(payload.reply_markup.inline_keyboard.length, 3);
    assert.equal(
      payload.reply_markup.inline_keyboard[0][0].web_app?.url,
      `${DEFAULT_TELEGRAM_MINI_APP_URL}?mode=explore`,
    );
    assert.equal(
      payload.reply_markup.inline_keyboard[1][0].web_app?.url,
      `${DEFAULT_TELEGRAM_MINI_APP_URL}?mode=combat`,
    );

    const combatFirst = buildTelegramStartPayload(
      99,
      'Pilot',
      DEFAULT_TELEGRAM_MINI_APP_URL,
      undefined,
      'combat',
    );
    assert.equal(
      combatFirst.reply_markup.inline_keyboard[0][0].web_app?.url,
      `${DEFAULT_TELEGRAM_MINI_APP_URL}?mode=combat`,
    );
  });

  it('builds persistent web_app chat menu button payload', () => {
    const menu = buildTelegramMenuButtonPayload('https://example.com/play.html');
    assert.equal(menu.menu_button.type, 'web_app');
    assert.equal(menu.menu_button.web_app.url, 'https://example.com/play.html?mode=explore');
  });

  it('parses /start, /start@Bot combat, and /play commands and ignores plain text', () => {
    const s1 = extractStartCommandUpdate({
      message: { chat: { id: 777 }, from: { first_name: 'Kaan' }, text: '/start@AstraeaBot combat' },
    });
    assert.deepEqual(s1, {
      chatId: 777,
      firstName: 'Kaan',
      command: 'start',
      startParam: 'combat',
    });

    const s2 = extractStartCommandUpdate({
      message: { chat: { id: 888 }, from: { username: 'pilot01' }, text: '/oyna' },
    });
    assert.deepEqual(s2, {
      chatId: 888,
      firstName: 'pilot01',
      command: 'play',
      startParam: '',
    });

    assert.equal(
      extractStartCommandUpdate({ message: { chat: { id: 1 }, text: 'merhaba' } }),
      null,
    );
  });

  it('validates webhook secret token using timing-safe comparison', () => {
    assert.equal(verifyTelegramWebhookSecret(undefined, undefined), true);
    assert.equal(verifyTelegramWebhookSecret('secret123', 'secret123'), true);
    assert.equal(verifyTelegramWebhookSecret('wrong', 'secret123'), false);
    assert.equal(verifyTelegramWebhookSecret(undefined, 'secret123'), false);
  });
});
