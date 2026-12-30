import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FOURTEEN_DAYS_MS,
  buildQrMatrix,
  detectSuspiciousMessage,
  generatePhoneLinkingCode,
  hashSecretCode,
  pruneExpiredLinkedDevices,
  validateUsername,
  verifySecretCode,
} from './securityUtils.ts';
import { decodeCustomAvatar, encodeCustomAvatar } from './avatarStudio.ts';

test('validateUsername enforces AM CHATS handle rules', () => {
  assert.equal(validateUsername('@Mayank_01').valid, true);
  assert.equal(validateUsername('@Mayank_01').normalized, 'mayank_01');
  assert.equal(validateUsername('12abc').valid, false);
  assert.equal(validateUsername('ab').valid, false);
});

test('hashSecretCode and verifySecretCode work with salted SHA-256', async () => {
  const hash = await hashSecretCode('482910');
  assert.equal(await verifySecretCode('482910', hash), true);
  assert.equal(await verifySecretCode('000000', hash), false);
});

test('generatePhoneLinkingCode outputs XXXX-XXXX format', () => {
  const code = generatePhoneLinkingCode();
  assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}$/);
});

test('detectSuspiciousMessage flags OTP scams and high-risk links', () => {
  assert.equal(detectSuspiciousMessage('Please share your OTP immediately').suspicious, true);
  assert.equal(detectSuspiciousMessage('See you at dinner tonight!').suspicious, false);
});

test('pruneExpiredLinkedDevices logs out devices inactive over 14 days', () => {
  const now = Date.now();
  const { active, expired } = pruneExpiredLinkedDevices(
    [
      { id: '1', name: 'Phone', kind: 'companion_phone', platform: 'Android', linkedAtMs: now, lastActiveAtMs: now - FOURTEEN_DAYS_MS - 1000, isPrimary: true, syncStatus: 'independent' },
      { id: '2', name: 'Old Web', kind: 'web', platform: 'Chrome', linkedAtMs: now, lastActiveAtMs: now - FOURTEEN_DAYS_MS - 5000, syncStatus: 'independent' },
      { id: '3', name: 'Tablet', kind: 'tablet', platform: 'iPad', linkedAtMs: now, lastActiveAtMs: now - 1000, syncStatus: 'independent' },
    ],
    now,
  );
  assert.equal(active.length, 2);
  assert.equal(expired.length, 1);
  assert.equal(expired[0].id, '2');
});

test('encodeCustomAvatar and decodeCustomAvatar round-trip cleanly', () => {
  const encoded = encodeCustomAvatar({ style: 'badge', paletteIndex: 2, emoji: '🚀', showRing: true });
  const decoded = decodeCustomAvatar(encoded);
  assert.deepEqual(decoded, { style: 'badge', paletteIndex: 2, emoji: '🚀', showRing: true });
});

test('buildQrMatrix creates a deterministic 21x21 finder grid', () => {
  const grid = buildQrMatrix('amchats-test');
  assert.equal(grid.length, 21);
  assert.equal(grid[0][0], true);
  assert.equal(grid[0][20], true);
  assert.equal(grid[20][0], true);
});
