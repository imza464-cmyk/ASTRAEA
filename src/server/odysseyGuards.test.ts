import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SlidingWindowRateLimiter,
  clampInt,
  isAllowedSameOriginRequest,
  sanitizeShortText,
  shouldFailoverModel,
} from './odysseyGuards';

test('clampInt rejects NaN, Infinity, booleans, and clamps out-of-range numbers', () => {
  assert.equal(clampInt(NaN, 1, 5, 1), 1);
  assert.equal(clampInt(Infinity, 0, 10, 0), 0);
  assert.equal(clampInt('not-a-number', 0, 10, 3), 3);
  assert.equal(clampInt(true, 0, 10, 2), 2);
  assert.equal(clampInt(-50, 0, 20, 0), 0);
  assert.equal(clampInt(999999, 0, 20, 0), 20);
  assert.equal(clampInt(3.6, 1, 5, 1), 4);
  assert.equal(clampInt('7', 0, 10, 0), 7);
});

test('sanitizeShortText strips control chars, collapses whitespace, and caps length', () => {
  assert.equal(sanitizeShortText('  Helios\n\t\x00Eşiği  ', 40), 'Helios Eşiği');
  assert.equal(sanitizeShortText('abcdef', 4), 'abcd');
  assert.equal(sanitizeShortText(12345, 10), '');
});

test('shouldFailoverModel triggers for both transient 503 overload and 404 model not found errors', () => {
  assert.equal(shouldFailoverModel(new Error('503 UNAVAILABLE: high demand')), true);
  assert.equal(shouldFailoverModel(new Error('404 NOT_FOUND: model gemini-4-hydrogen is not found')), true);
  assert.equal(shouldFailoverModel(new Error('401 API_KEY_INVALID')), false);
  assert.equal(shouldFailoverModel(new Error('429 RESOURCE_EXHAUSTED')), false);
});

test('isAllowedSameOriginRequest permits matching host/forwardedHost and rejects cross-site origins', () => {
  assert.equal(
    isAllowedSameOriginRequest({ origin: 'https://game.example.com', host: 'game.example.com' }),
    true,
  );
  assert.equal(
    isAllowedSameOriginRequest({
      origin: 'https://preview.run.app',
      host: 'localhost:3000',
      forwardedHost: 'preview.run.app',
    }),
    true,
  );
  assert.equal(
    isAllowedSameOriginRequest({ origin: 'https://evil.example', host: 'localhost:3000' }),
    false,
  );
  assert.equal(isAllowedSameOriginRequest({ host: 'localhost:3000' }), true);
});

test('SlidingWindowRateLimiter blocks requests over quota and recovers after window expires', () => {
  const limiter = new SlidingWindowRateLimiter(3, 60_000);
  const t0 = 1_000_000;

  assert.equal(limiter.check('1.2.3.4', t0).allowed, true);
  assert.equal(limiter.check('1.2.3.4', t0 + 1000).allowed, true);
  assert.equal(limiter.check('1.2.3.4', t0 + 2000).allowed, true);

  const blocked = limiter.check('1.2.3.4', t0 + 3000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSec >= 55);

  // Separate client IP is unaffected
  assert.equal(limiter.check('9.9.9.9', t0 + 3000).allowed, true);

  // After window passes, original client is allowed again
  assert.equal(limiter.check('1.2.3.4', t0 + 61_000).allowed, true);
});
