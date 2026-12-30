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
