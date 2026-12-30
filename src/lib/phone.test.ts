import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePhoneE164,
  validatePhoneNumber,
  maskPhoneNumber,
  formatConversationId,
  formatCallDuration,
  getRegionByCode,
  getLanguageByCode,
} from './phone';

test('normalizes local numbers with dial codes and strips leading zero', () => {
  assert.equal(normalizePhoneE164('+91', '098765 43210'), '+919876543210');
  assert.equal(normalizePhoneE164('+1', '(415) 555-0192'), '+14155550192');
});

test('validates region-specific digit counts', () => {
  const goodIn = validatePhoneNumber('IN', '9876543210');
  assert.equal(goodIn.valid, true);
  assert.equal(goodIn.e164, '+919876543210');

  const shortIn = validatePhoneNumber('IN', '98765');
  assert.equal(shortIn.valid, false);
  assert.ok(shortIn.error?.includes('10 digits'));

  const empty = validatePhoneNumber('US', '');
  assert.equal(empty.valid, false);

  const sg = validatePhoneNumber('SG', '8123 4567');
  assert.equal(sg.valid, true);
  assert.equal(sg.e164, '+6581234567');
});

test('masks phone numbers without exposing full digits', () => {
  const masked = maskPhoneNumber('+919876543210');
  assert.ok(masked.startsWith('+91'));
  assert.ok(masked.endsWith('3210'));
  assert.ok(!masked.includes('987654'));
});

test('builds deterministic conversation IDs regardless of participant order', () => {
  assert.equal(formatConversationId('user_b', 'user_a'), formatConversationId('user_a', 'user_b'));
  assert.equal(formatConversationId('alpha', 'beta'), 'alpha__beta');
});

test('formats call duration cleanly including hours', () => {
  assert.equal(formatCallDuration(0), '00:00');
  assert.equal(formatCallDuration(65), '01:05');
  assert.equal(formatCallDuration(3661), '1:01:01');
  assert.equal(formatCallDuration(-5), '00:00');
});

test('resolves region and language lookups with safe defaults', () => {
  assert.equal(getRegionByCode('GB').dialCode, '+44');
  assert.equal(getRegionByCode('UNKNOWN').code, 'IN');
  assert.equal(getLanguageByCode('ar').dir, 'rtl');
  assert.equal(getLanguageByCode('UNKNOWN').code, 'en');
});
