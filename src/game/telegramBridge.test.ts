import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getTelegramCaptainName,
  initTelegramMiniApp,
  isTelegramMiniApp,
  resolveTelegramStartMode,
  sanitizeTelegramCaptainName,
  triggerTelegramHaptic,
  type TelegramWebApp,
} from './telegramBridge.ts';

test('isTelegramMiniApp returns false safely outside Telegram browser environment', () => {
  assert.equal(isTelegramMiniApp(), false);
  assert.equal(getTelegramCaptainName(), null);
});

test('sanitizeTelegramCaptainName formats full name, falls back to username, and strips HTML', () => {
  assert.equal(
    sanitizeTelegramCaptainName({ first_name: 'Serhat', last_name: 'Kaya' }),
    'Serhat Kaya',
  );
  assert.equal(
    sanitizeTelegramCaptainName({ first_name: '<Kaptan>', last_name: '  Nova  ' }),
    'Kaptan Nova',
  );
  assert.equal(sanitizeTelegramCaptainName({ username: '@AstraeaPilot' }), 'AstraeaPilot');
  assert.equal(
    sanitizeTelegramCaptainName({ first_name: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ123456' })?.length,
    24,
  );
  assert.equal(sanitizeTelegramCaptainName({}), null);
});

test('resolveTelegramStartMode supports URL query and Telegram start_param', () => {
  assert.equal(resolveTelegramStartMode('?mode=combat', null), 'combat');
  assert.equal(resolveTelegramStartMode('?mode=explore', { initDataUnsafe: { start_param: 'combat' } }), 'explore');
  assert.equal(resolveTelegramStartMode('', { initDataUnsafe: { start_param: 'combat' } }), 'combat');
  assert.equal(resolveTelegramStartMode('', { initDataUnsafe: { start_param: 'savas' } }), 'combat');
  assert.equal(resolveTelegramStartMode('', { initDataUnsafe: { start_param: 'explore' } }), 'explore');
});

test('initTelegramMiniApp configures fullscreen on mobile and disables vertical swipes', () => {
  const calls: string[] = [];
  const mockTg: TelegramWebApp = {
    platform: 'android',
    initData: 'query_id=test',
    isFullscreen: false,
    ready: () => calls.push('ready'),
    expand: () => calls.push('expand'),
    disableVerticalSwipes: () => calls.push('disableVerticalSwipes'),
    requestFullscreen: () => calls.push('requestFullscreen'),
    setHeaderColor: (c) => calls.push(`header:${c}`),
    setBackgroundColor: (c) => calls.push(`bg:${c}`),
    setBottomBarColor: (c) => calls.push(`bottom:${c}`),
    onEvent: (ev) => calls.push(`on:${ev}`),
    offEvent: (ev) => calls.push(`off:${ev}`),
    disableClosingConfirmation: () => calls.push('disableClosingConfirmation'),
  };

  const dispose = initTelegramMiniApp(mockTg);
  assert.ok(calls.includes('ready'));
  assert.ok(calls.includes('expand'));
  assert.ok(calls.includes('disableVerticalSwipes'));
  assert.ok(calls.includes('requestFullscreen'));
  assert.ok(calls.includes('header:#050814'));
  assert.ok(calls.includes('bg:#050814'));
  assert.ok(calls.includes('bottom:#050814'));

  dispose();
  assert.ok(calls.includes('off:viewportChanged'));
});

test('initTelegramMiniApp skips auto-fullscreen on desktop Telegram client', () => {
  let fullscreenCalled = false;
  const mockTg: TelegramWebApp = {
    platform: 'tdesktop',
    initData: 'query_id=desktop',
    ready: () => {},
    expand: () => {},
    disableVerticalSwipes: () => {},
    requestFullscreen: () => {
      fullscreenCalled = true;
    },
  };

  const dispose = initTelegramMiniApp(mockTg);
  assert.equal(fullscreenCalled, false);
  dispose();
});

test('triggerTelegramHaptic routes impact and notification events properly', () => {
  const events: string[] = [];
  const mockTg: TelegramWebApp = {
    platform: 'ios',
    HapticFeedback: {
      impactOccurred: (style) => events.push(`impact:${style}`),
      notificationOccurred: (type) => events.push(`notify:${type}`),
    },
  };

  triggerTelegramHaptic('heavy', mockTg);
  triggerTelegramHaptic('success', mockTg);
  assert.deepEqual(events, ['impact:heavy', 'notify:success']);
});
