import crypto from 'node:crypto';

export interface SessionPayload {
  uid: string;
  phoneE164: string;
  iat: number;
  exp: number;
}

export function hashOtpCode(code: string, saltHex: string): string {
  return crypto.scryptSync(code, saltHex, 32).toString('hex');
}

export function verifyOtpHash(code: string, saltHex: string, expectedHex: string): boolean {
  const actualBuf = Buffer.from(hashOtpCode(code, saltHex), 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function derivePhoneUid(phoneE164: string, secret: string): string {
  const digest = crypto.createHmac('sha256', secret).update(`uid:${phoneE164}`).digest('hex');
  return `u_${digest.slice(0, 20)}`;
}

export function signSessionToken(payload: Omit<SessionPayload, 'iat' | 'exp'>, secret: string, ttlSec = 60 * 60 * 24 * 7): string {
  const now = Math.floor(Date.now() / 1000);
  const full: SessionPayload = { ...payload, iat: now, exp: now + ttlSec };
  const body = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string, secret: string): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.uid || !parsed.phoneE164 || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isValidE164(phone: string): boolean {
  return /^\+[1-9][0-9]{5,15}$/.test(phone);
}

export function maskE164(e164: string): string {
  if (!e164) return '';
  if (e164.length <= 6) return e164;
  return `${e164.slice(0, 3)} ${'•'.repeat(Math.max(3, e164.length - 7))} ${e164.slice(-4)}`;
}

export type TwilioMode = 'twilio_verify' | 'twilio_sms' | 'none';

export interface TwilioConfigStatus {
  configured: boolean;
  valid: boolean;
  mode: TwilioMode;
  sid: string;
  token: string;
  from: string;
  verifyServiceSid: string;
  reason?: string;
}

const PLACEHOLDER_RE = /^(my_|your_|placeholder|example|replace|sample|test_|xxx|<)/i;

function cleanEnv(raw: string | undefined): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^["']|["']$/g, '').trim();
}

export function getTwilioConfigStatus(env: NodeJS.ProcessEnv | Record<string, string | undefined>): TwilioConfigStatus {
  const sid = cleanEnv(env.TWILIO_ACCOUNT_SID);
  const token = cleanEnv(env.TWILIO_AUTH_TOKEN);
  const from = cleanEnv(env.TWILIO_PHONE_NUMBER);
  const verifyServiceSid = cleanEnv(env.TWILIO_VERIFY_SERVICE_SID);

  if (!sid && !token && !from && !verifyServiceSid) {
    return {
      configured: false,
      valid: false,
      mode: 'none',
      sid: '',
      token: '',
      from: '',
      verifyServiceSid: '',
      reason: 'SMS delivery credentials are not configured in Settings → Secrets.',
    };
  }
  if (!sid || !token || (!from && !verifyServiceSid)) {
    return {
      configured: true,
      valid: false,
      mode: 'none',
      sid,
      token,
      from,
      verifyServiceSid,
      reason:
        'Incomplete SMS setup: provide TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and either TWILIO_PHONE_NUMBER (e.g. +14155551234) or TWILIO_VERIFY_SERVICE_SID (VA...).',
    };
  }
  if (
    PLACEHOLDER_RE.test(sid) ||
    PLACEHOLDER_RE.test(token) ||
    (from && PLACEHOLDER_RE.test(from)) ||
    (verifyServiceSid && PLACEHOLDER_RE.test(verifyServiceSid))
  ) {
    return {
      configured: true,
      valid: false,
      mode: 'none',
      sid,
      token,
      from,
      verifyServiceSid,
      reason: 'SMS credentials contain placeholder text. Replace them with real Twilio values in Settings → Secrets.',
    };
  }
  if (/^VA[0-9a-fA-F]{32}$/.test(sid)) {
    return {
      configured: true,
      valid: false,
      mode: 'none',
      sid,
      token,
      from,
      verifyServiceSid,
      reason:
        'That looks like a Verify Service SID (VA...). Put it in TWILIO_VERIFY_SERVICE_SID and set TWILIO_ACCOUNT_SID to your AC... Account SID.',
    };
  }
  if (/^SK[0-9a-fA-F]{32}$/.test(sid)) {
    return {
      configured: true,
      valid: false,
      mode: 'none',
      sid,
      token,
      from,
      verifyServiceSid,
      reason:
        'That looks like a Twilio API Key SID (SK...). Set TWILIO_ACCOUNT_SID to your main Account SID starting with AC...',
    };
  }
  if (!/^AC[0-9a-fA-F]{32}$/.test(sid)) {
    return {
      configured: true,
      valid: false,
      mode: 'none',
      sid,
      token,
      from,
      verifyServiceSid,
      reason: 'TWILIO_ACCOUNT_SID must start with "AC" followed by 32 hex characters.',
    };
  }
  if (token.length < 16) {
    return {
      configured: true,
      valid: false,
      mode: 'none',
      sid,
      token,
      from,
      verifyServiceSid,
      reason: 'TWILIO_AUTH_TOKEN appears too short or invalid.',
    };
  }
  // Prefer Twilio Verify API when a valid VA... Service SID is configured.
  if (verifyServiceSid) {
    if (!/^VA[0-9a-fA-F]{32}$/.test(verifyServiceSid)) {
      return {
        configured: true,
        valid: false,
        mode: 'none',
        sid,
        token,
        from,
        verifyServiceSid,
        reason: 'TWILIO_VERIFY_SERVICE_SID must start with "VA" followed by 32 hex characters.',
      };
    }
    return { configured: true, valid: true, mode: 'twilio_verify', sid, token, from, verifyServiceSid };
  }
  if (!/^\+[1-9][0-9]{6,15}$/.test(from)) {
    return {
      configured: true,
      valid: false,
      mode: 'none',
      sid,
      token,
      from,
      verifyServiceSid,
      reason: 'TWILIO_PHONE_NUMBER must be in E.164 format (e.g. +14155551234).',
    };
  }
  return { configured: true, valid: true, mode: 'twilio_sms', sid, token, from, verifyServiceSid: '' };
}

export function mapTwilioErrorMessage(httpStatus: number, twilioCode?: number): { message: string; isConfigOrTrialError: boolean } {
  switch (twilioCode) {
    case 20003:
      return {
        message: 'SMS gateway rejected authentication. Check TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN in Settings → Secrets.',
        isConfigOrTrialError: true,
      };
    case 20404:
      return {
        message: 'Twilio Account SID or Verify Service SID was not found. Check your values in Settings → Secrets.',
        isConfigOrTrialError: true,
      };
    case 21211:
      return {
        message: 'The phone number format was rejected by the SMS gateway. Check the country code and digits.',
        isConfigOrTrialError: false,
      };
    case 21408:
      return {
        message: 'SMS delivery is not enabled for this country/region on your Twilio account. Enable it under Twilio Geo Permissions.',
        isConfigOrTrialError: true,
      };
    case 21606:
      return {
        message: 'The configured TWILIO_PHONE_NUMBER cannot send SMS messages.',
        isConfigOrTrialError: true,
      };
    case 21608:
      return {
        message: 'Twilio trial account: verify this recipient phone number in your Twilio console before receiving SMS.',
        isConfigOrTrialError: true,
      };
    case 21614:
      return {
        message: 'This phone number cannot receive SMS messages.',
        isConfigOrTrialError: false,
      };
    case 21659:
      return {
        message: 'The configured TWILIO_PHONE_NUMBER does not belong to this Twilio account.',
        isConfigOrTrialError: true,
      };
    case 60200:
      return {
        message: 'Invalid phone number parameter for Twilio Verify.',
        isConfigOrTrialError: false,
      };
    case 60203:
      return {
        message: 'Maximum OTP send attempts reached for this number. Please wait before trying again.',
        isConfigOrTrialError: false,
      };
    default:
      if (httpStatus === 401 || httpStatus === 403 || httpStatus === 404) {
        return {
          message: `SMS gateway configuration error (HTTP ${httpStatus}). Check Twilio values in Settings → Secrets.`,
          isConfigOrTrialError: true,
        };
      }
      return {
        message: `Could not deliver SMS OTP right now (gateway HTTP ${httpStatus}). Please try again.`,
        isConfigOrTrialError: false,
      };
  }
}

