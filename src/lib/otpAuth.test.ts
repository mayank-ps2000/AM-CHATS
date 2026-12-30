import assert from 'node:assert/strict';
import { test } from 'node:test';
import crypto from 'node:crypto';
import {
  derivePhoneUid,
  getTwilioConfigStatus,
  hashOtpCode,
  isValidE164,
  mapTwilioErrorMessage,
  maskE164,
  signSessionToken,
  verifyOtpHash,
  verifySessionToken,
} from './otpAuth.ts';

test('hashes and verifies 6-digit OTP codes with timing-safe comparison', () => {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashOtpCode('482910', salt);
  assert.equal(verifyOtpHash('482910', salt, hash), true);
  assert.equal(verifyOtpHash('482911', salt, hash), false);
  assert.equal(verifyOtpHash('000000', salt, hash), false);
});

test('derives deterministic user IDs from E.164 phone numbers', () => {
  const secret = 'test-secret-value';
  const id1 = derivePhoneUid('+919876543210', secret);
  const id2 = derivePhoneUid('+919876543210', secret);
  const id3 = derivePhoneUid('+14155550199', secret);
  assert.equal(id1, id2);
  assert.notEqual(id1, id3);
  assert.match(id1, /^u_[a-f0-9]{20}$/);
});

test('signs, verifies, and rejects tampered or expired session tokens', () => {
  const secret = 'unit-test-signing-key';
  const token = signSessionToken({ uid: 'u_abc123', phoneE164: '+919876543210' }, secret, 60);
  const payload = verifySessionToken(token, secret);
  assert.ok(payload);
  assert.equal(payload.uid, 'u_abc123');
  assert.equal(payload.phoneE164, '+919876543210');

  assert.equal(verifySessionToken(token + 'x', secret), null);
  assert.equal(verifySessionToken(token, 'wrong-secret'), null);

  const expired = signSessionToken({ uid: 'u_abc123', phoneE164: '+919876543210' }, secret, -5);
  assert.equal(verifySessionToken(expired, secret), null);
});

test('validates E.164 phone format and masks digits cleanly', () => {
  assert.equal(isValidE164('+919876543210'), true);
  assert.equal(isValidE164('+14155550199'), true);
  assert.equal(isValidE164('9876543210'), false);
  assert.equal(isValidE164('+0123456'), false);
  assert.match(maskE164('+919876543210'), /^\+91 •+ 3210$/);
});

test('validates Twilio configuration strictly and rejects placeholders', () => {
  assert.equal(getTwilioConfigStatus({}).valid, false);
  assert.equal(getTwilioConfigStatus({}).configured, false);

  const partial = getTwilioConfigStatus({ TWILIO_ACCOUNT_SID: 'AC' + 'a'.repeat(32) });
  assert.equal(partial.configured, true);
  assert.equal(partial.valid, false);

  const placeholder = getTwilioConfigStatus({
    TWILIO_ACCOUNT_SID: 'MY_TWILIO_SID',
    TWILIO_AUTH_TOKEN: 'MY_TWILIO_TOKEN_12345',
    TWILIO_PHONE_NUMBER: '+14155551234',
  });
  assert.equal(placeholder.configured, true);
  assert.equal(placeholder.valid, false);

  const badSid = getTwilioConfigStatus({
    TWILIO_ACCOUNT_SID: 'AC12345',
    TWILIO_AUTH_TOKEN: 'a'.repeat(32),
    TWILIO_PHONE_NUMBER: '+14155551234',
  });
  assert.equal(badSid.valid, false);

  const valid = getTwilioConfigStatus({
    TWILIO_ACCOUNT_SID: ` "AC${'a1b2c3d4'.repeat(4)}" `,
    TWILIO_AUTH_TOKEN: 'f'.repeat(32),
    TWILIO_PHONE_NUMBER: '+14155551234',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.mode, 'twilio_sms');
  assert.equal(valid.sid, `AC${'a1b2c3d4'.repeat(4)}`);

  const verifyMode = getTwilioConfigStatus({
    TWILIO_ACCOUNT_SID: `AC${'1234abcd'.repeat(4)}`,
    TWILIO_AUTH_TOKEN: 'f'.repeat(32),
    TWILIO_VERIFY_SERVICE_SID: `VA${'deadbeef'.repeat(4)}`,
  });
  assert.equal(verifyMode.valid, true);
  assert.equal(verifyMode.mode, 'twilio_verify');

  const swappedVa = getTwilioConfigStatus({
    TWILIO_ACCOUNT_SID: `VA${'deadbeef'.repeat(4)}`,
    TWILIO_AUTH_TOKEN: 'f'.repeat(32),
    TWILIO_PHONE_NUMBER: '+14155551234',
  });
  assert.equal(swappedVa.valid, false);
  assert.match(swappedVa.reason || '', /TWILIO_VERIFY_SERVICE_SID/);
});

test('maps Twilio error codes to actionable messages', () => {
  assert.equal(mapTwilioErrorMessage(401, 20003).isConfigOrTrialError, true);
  assert.equal(mapTwilioErrorMessage(400, 21608).isConfigOrTrialError, true);
  assert.equal(mapTwilioErrorMessage(400, 21211).isConfigOrTrialError, false);
  assert.match(mapTwilioErrorMessage(400, 21608).message, /trial/i);
  assert.match(mapTwilioErrorMessage(429, 60203).message, /maximum/i);
});
