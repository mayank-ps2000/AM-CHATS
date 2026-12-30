import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import crypto from 'node:crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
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
  type SessionPayload,
} from './src/lib/otpAuth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Ephemeral fallback avoids hardcoded secrets when SESSION_SECRET isn't configured.
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

interface StoredUser {
  uid: string;
  displayName: string;
  username?: string;
  phoneNumber: string;
  phoneE164: string;
  countryCode: string;
  dialCode: string;
  region: string;
  language: string;
  about: string;
  avatarUrl: string;
  accountMode?: 'personal' | 'business' | 'parent_managed';
  privacyAcceptedAt: string;
  createdAt: string;
  updatedAt: string;
}

interface StoredOtpChallenge {
  challengeId: string;
  phoneE164: string;
  deliveryMode: 'twilio_verify' | 'sms' | 'preview';
  codeHash: string;
  saltHex: string;
  expiresAt: number;
  attempts: number;
  pendingProfile: {
    displayName: string;
    phoneNumber: string;
    countryCode: string;
    dialCode: string;
    region: string;
    language: string;
    about: string;
    avatarUrl: string;
    accountMode: 'personal' | 'business' | 'parent_managed';
  };
}

interface StoredConversation {
  id: string;
  kind?: 'direct' | 'group' | 'self';
  groupName?: string;
  groupDescription?: string;
  maxMembers?: number;
  participantIds: string[];
  participantNames: Record<string, string>;
  participantAvatars: Record<string, string>;
  participantPhones: Record<string, string>;
  lastMessage: string;
  lastMessageSenderId: string;
  lastMessageType: 'text' | 'image' | 'video' | 'document' | 'audio' | 'call_log' | 'system';
  lastMessageAtMs: number;
}

interface StoredMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName?: string;
  text: string;
  type: 'text' | 'image' | 'video' | 'document' | 'audio' | 'call_log' | 'system';
  mediaUrl?: string;
  fileName?: string;
  fileSizeBytes?: number;
  durationSec?: number;
  status: 'sent' | 'delivered' | 'read';
  replyToId?: string;
  replyToText?: string;
  reaction?: string;
  createdAtMs: number;
}

interface StoredCall {
  id: string;
  callerId: string;
  calleeId: string;
  participantIds: [string, string];
  callerName: string;
  callerAvatar: string;
  calleeName: string;
  calleeAvatar: string;
  calleePhoneMasked?: string;
  type: 'audio' | 'video';
  status: 'ringing' | 'active' | 'declined' | 'missed' | 'ended';
  offer?: { type: 'offer' | 'answer'; sdp: string };
  answer?: { type: 'offer' | 'answer'; sdp: string };
  durationSec: number;
  createdAtMs: number;
}

interface StoredStatus {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerAvatar: string;
  caption: string;
  bgColor: string;
  createdAtMs: number;
}

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

// In-memory runtime stores for OTP challenges, phone-verified accounts, chats, and WebRTC signaling
const otpChallenges = new Map<string, StoredOtpChallenge>();
const phoneCooldowns = new Map<string, number>();
const ipRateLimits = new Map<string, { count: number; resetAt: number }>();

const usersByUid = new Map<string, StoredUser>();
const uidByPhoneE164 = new Map<string, string>();
const conversations = new Map<string, StoredConversation>();
const messagesByConv = new Map<string, StoredMessage[]>();
const callsById = new Map<string, StoredCall>();
const statusesList: StoredStatus[] = [];

// Live SSE connections mapped by uid -> set of Express responses
const sseClients = new Map<string, Set<Response>>();

function isUserOnline(uid: string): boolean {
  const conns = sseClients.get(uid);
  return Boolean(conns && conns.size > 0);
}

function sendSseEvent(uid: string, event: string, data: unknown) {
  const conns = sseClients.get(uid);
  if (!conns || conns.size === 0) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of conns) {
    try {
      res.write(payload);
    } catch {
      conns.delete(res);
    }
  }
}

function broadcastPresence(uid: string, isOnline: boolean) {
  const msg = `event: presence\ndata: ${JSON.stringify({ uid, isOnline })}\n\n`;
  for (const [peerUid, conns] of sseClients.entries()) {
    if (peerUid === uid) continue;
    for (const res of conns) {
      try {
        res.write(msg);
      } catch {
        conns.delete(res);
      }
    }
  }
}

function toDirectoryEntry(user: StoredUser) {
  return {
    uid: user.uid,
    displayName: user.displayName,
    username: user.username,
    maskedPhone: maskE164(user.phoneE164),
    region: user.region,
    language: user.language,
    about: user.about,
    avatarUrl: user.avatarUrl,
    accountMode: user.accountMode || 'personal',
    isOnline: isUserOnline(user.uid),
    isDiscoverable: true,
    lastSeen: user.updatedAt,
  };
}

function getTwilioStatus() {
  return getTwilioConfigStatus(process.env);
}

interface TwilioSendResult {
  ok: boolean;
  httpStatus: number;
  twilioCode?: number;
  message?: string;
  isConfigOrTrialError?: boolean;
}

async function sendTwilioSms(toPhoneE164: string, code: string): Promise<TwilioSendResult> {
  const cfg = getTwilioStatus();
  if (!cfg.valid || cfg.mode !== 'twilio_sms') {
    return { ok: false, httpStatus: 0, message: cfg.reason, isConfigOrTrialError: true };
  }
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.sid)}/Messages.json`;
  const params = new URLSearchParams({
    To: toPhoneE164,
    From: cfg.from,
    Body: `Your AM CHATS verification code is ${code}. It expires in 5 minutes. Do not share this code with anyone.`,
  });
  const basic = Buffer.from(`${cfg.sid}:${cfg.token}`).toString('base64');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) {
      return { ok: true, httpStatus: res.status };
    }
    let twilioCode: number | undefined;
    try {
      const errJson = (await res.json()) as { code?: number };
      if (typeof errJson?.code === 'number') twilioCode = errJson.code;
    } catch {
      // ignore non-JSON body
    }
    const mapped = mapTwilioErrorMessage(res.status, twilioCode);
    console.warn(`[AM CHATS OTP] Twilio SMS failed: HTTP ${res.status}, code=${twilioCode ?? 'none'}`);
    return {
      ok: false,
      httpStatus: res.status,
      twilioCode,
      message: mapped.message,
      isConfigOrTrialError: mapped.isConfigOrTrialError,
    };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'TimeoutError';
    console.warn(`[AM CHATS OTP] Twilio SMS request error: ${timedOut ? 'timeout' : 'network'}`);
    return {
      ok: false,
      httpStatus: 504,
      message: timedOut
        ? 'SMS gateway timed out. Please try again.'
        : 'Could not reach the SMS gateway right now.',
      isConfigOrTrialError: false,
    };
  }
}

async function sendTwilioVerifyOtp(toPhoneE164: string): Promise<TwilioSendResult> {
  const cfg = getTwilioStatus();
  if (!cfg.valid || cfg.mode !== 'twilio_verify') {
    return { ok: false, httpStatus: 0, message: cfg.reason, isConfigOrTrialError: true };
  }
  const url = `https://verify.twilio.com/v2/Services/${encodeURIComponent(cfg.verifyServiceSid)}/Verifications`;
  const params = new URLSearchParams({
    To: toPhoneE164,
    Channel: 'sms',
  });
  const basic = Buffer.from(`${cfg.sid}:${cfg.token}`).toString('base64');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) {
      return { ok: true, httpStatus: res.status };
    }
    let twilioCode: number | undefined;
    try {
      const errJson = (await res.json()) as { code?: number };
      if (typeof errJson?.code === 'number') twilioCode = errJson.code;
    } catch {
      // ignore non-JSON body
    }
    const mapped = mapTwilioErrorMessage(res.status, twilioCode);
    console.warn(`[AM CHATS OTP] Twilio Verify send failed: HTTP ${res.status}, code=${twilioCode ?? 'none'}`);
    return {
      ok: false,
      httpStatus: res.status,
      twilioCode,
      message: mapped.message,
      isConfigOrTrialError: mapped.isConfigOrTrialError,
    };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'TimeoutError';
    console.warn(`[AM CHATS OTP] Twilio Verify request error: ${timedOut ? 'timeout' : 'network'}`);
    return {
      ok: false,
      httpStatus: 504,
      message: timedOut
        ? 'SMS verification service timed out. Please try again.'
        : 'Could not reach the SMS verification service right now.',
      isConfigOrTrialError: false,
    };
  }
}

async function checkTwilioVerifyOtp(toPhoneE164: string, code: string): Promise<{ ok: boolean; error?: string; status: number }> {
  const cfg = getTwilioStatus();
  if (!cfg.valid || cfg.mode !== 'twilio_verify') {
    return { ok: false, status: 503, error: 'Twilio Verify service is not configured.' };
  }
  const url = `https://verify.twilio.com/v2/Services/${encodeURIComponent(cfg.verifyServiceSid)}/VerificationCheck`;
  const params = new URLSearchParams({
    To: toPhoneE164,
    Code: code,
  });
  const basic = Buffer.from(`${cfg.sid}:${cfg.token}`).toString('base64');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      let twilioCode: number | undefined;
      try {
        const errJson = (await res.json()) as { code?: number };
        if (typeof errJson?.code === 'number') twilioCode = errJson.code;
      } catch {
        // ignore non-JSON body
      }
      if (res.status === 404 || twilioCode === 20404) {
        return { ok: false, status: 400, error: 'Verification code expired or already used. Request a new OTP.' };
      }
      return { ok: false, status: 502, error: mapTwilioErrorMessage(res.status, twilioCode).message };
    }
    const json = (await res.json()) as { status?: string };
    return { ok: json.status === 'approved', status: json.status === 'approved' ? 200 : 401 };
  } catch {
    return { ok: false, status: 504, error: 'Could not reach SMS verification service. Please try again.' };
  }
}

function deterministicConvId(a: string, b: string): string {
  return [a, b].sort().join('__');
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Phone OTP verification required.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifySessionToken(token, SESSION_SECRET);
  if (!payload) {
    res.status(401).json({ error: 'Session expired. Please verify your phone number again.' });
    return;
  }
  req.session = payload;
  next();
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (हिन्दी)',
  es: 'Spanish (Español)',
  fr: 'French (Français)',
  ar: 'Arabic (العربية)',
  pt: 'Portuguese (Português)',
  ja: 'Japanese (日本語)',
  de: 'German (Deutsch)',
  bn: 'Bengali (বাংলা)',
  ta: 'Tamil (தமிழ்)',
};

function buildSystemInstruction(language: string, region: string, userName: string): string {
  const langLabel = LANGUAGE_NAMES[language] || 'English';
  const safeRegion = region || 'Global';
  const safeName = userName || 'there';
  return [
    'You are "AM CHATS", a fast, warm, and genuinely helpful personal AI assistant built directly inside the AM CHATS messaging app (similar in spirit to Meta AI inside WhatsApp).',
    `Address the user naturally (their display name is ${safeName}) when appropriate, without overusing their name.`,
    `Always respond in ${langLabel} unless the user explicitly asks you to switch languages or translate something.`,
    `Keep regional context aligned with ${safeRegion} (currency, examples, time idioms, local recommendations) when relevant.`,
    'Write concise, readable messaging-app replies: crisp paragraphs, short bullet lists when helpful, zero robotic boilerplate.',
    'If asked to draft a message, rewrite text, brainstorm, plan a trip, summarize notes, or translate between languages, deliver the ready-to-send answer directly.',
  ].join(' ');
}

function safeStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function safeAvatarUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  const s = val.trim();
  if (!s) return '';
  if (s.startsWith('am-avatar:') && s.length <= 128) {
    return s;
  }
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length <= 220_000) {
    return s;
  }
  if (s.length <= 512 && (s.startsWith('/') || s.startsWith('https://') || s.startsWith('http://'))) {
    return s;
  }
  return '';
}

// Cleanup expired OTP challenges periodically
setInterval(() => {
  const now = Date.now();
  for (const [id, ch] of otpChallenges.entries()) {
    if (ch.expiresAt < now) otpChallenges.delete(id);
  }
}, 60_000).unref();

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  const twilio = getTwilioStatus();
  res.json({
    ok: true,
    service: 'AM CHATS',
    smsConfigured: twilio.valid,
    smsMode: twilio.mode,
    smsStatus: twilio.valid ? 'ready' : twilio.configured ? 'invalid_config' : 'unconfigured',
    ...(twilio.configured && !twilio.valid ? { smsHint: twilio.reason } : {}),
  });
});

// ---- Phone OTP Verification ----
app.post('/api/otp/send', async (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const phoneE164 = safeStr(body.phoneE164, 24);
  const displayName = safeStr(body.displayName, 80);
  const phoneNumber = safeStr(body.phoneNumber, 32);
  const countryCode = safeStr(body.countryCode, 4) || 'IN';
  const dialCode = safeStr(body.dialCode, 8) || '+91';
  const region = safeStr(body.region, 64) || 'India';
  const language = safeStr(body.language, 16) || 'en';
  const about = safeStr(body.about, 160) || 'Available on AM CHATS';
  const avatarUrl = safeAvatarUrl(body.avatarUrl);
  const rawMode = safeStr(body.accountMode, 24);
  const accountMode: 'personal' | 'business' | 'parent_managed' =
    rawMode === 'business' || rawMode === 'parent_managed' ? rawMode : 'personal';
  const privacyAccepted = body.privacyAccepted === true;

  if (!isValidE164(phoneE164)) {
    res.status(400).json({ error: 'Enter a valid phone number with country code.' });
    return;
  }
  if (!displayName) {
    res.status(400).json({ error: 'Enter your display name before requesting an OTP.' });
    return;
  }
  if (!privacyAccepted) {
    res.status(400).json({ error: 'Please accept the Privacy Policy notice to continue.' });
    return;
  }

  // Per-IP rate limit (20 requests / 10 min)
  const ip = req.ip || 'unknown';
  const now = Date.now();
  const ipBucket = ipRateLimits.get(ip);
  if (ipBucket && ipBucket.resetAt > now) {
    if (ipBucket.count >= 20) {
      res.status(429).json({ error: 'Too many OTP requests. Please wait a few minutes.' });
      return;
    }
    ipBucket.count += 1;
  } else {
    ipRateLimits.set(ip, { count: 1, resetAt: now + 10 * 60_000 });
  }

  // Per-phone resend cooldown (20s)
  const lastSent = phoneCooldowns.get(phoneE164) || 0;
  const elapsed = now - lastSent;
  if (elapsed < 20_000) {
    const waitSec = Math.ceil((20_000 - elapsed) / 1000);
    res.status(429).json({ error: `Please wait ${waitSec}s before requesting another OTP.` });
    return;
  }

  const allowPreviewFallback = body.allowPreviewFallback === true;
  const challengeId = `otp_${crypto.randomBytes(16).toString('hex')}`;
  const expiresInSec = 300;
  const isRegisteredNumber = uidByPhoneE164.has(phoneE164);

  const twilio = getTwilioStatus();
  let deliveryMode: StoredOtpChallenge['deliveryMode'] = 'preview';
  let previewCode: string | undefined;
  let codeHash = '';
  let saltHex = '';

  if (twilio.valid) {
    if (twilio.mode === 'twilio_verify') {
      const verifyResult = await sendTwilioVerifyOtp(phoneE164);
      if (!verifyResult.ok) {
        res.status(verifyResult.httpStatus === 504 ? 504 : 502).json({
          error: verifyResult.message || 'Could not send SMS OTP to this phone number right now.',
          code: 'SMS_DELIVERY_FAILED',
          smsErrorCode: verifyResult.twilioCode,
        });
        return;
      }
      deliveryMode = 'twilio_verify';
    } else {
      const code = String(crypto.randomInt(100000, 1000000));
      saltHex = crypto.randomBytes(16).toString('hex');
      codeHash = hashOtpCode(code, saltHex);
      const smsResult = await sendTwilioSms(phoneE164, code);
      if (!smsResult.ok) {
        res.status(smsResult.httpStatus === 504 ? 504 : 502).json({
          error: smsResult.message || 'Could not send SMS OTP to this phone number right now.',
          code: 'SMS_DELIVERY_FAILED',
          smsErrorCode: smsResult.twilioCode,
        });
        return;
      }
      deliveryMode = 'sms';
    }
  } else if (allowPreviewFallback) {
    const code = String(crypto.randomInt(100000, 1000000));
    saltHex = crypto.randomBytes(16).toString('hex');
    codeHash = hashOtpCode(code, saltHex);
    previewCode = code;
    deliveryMode = 'preview';
  } else {
    res.status(503).json({
      error:
        twilio.reason ||
        'Real SMS delivery is not active yet. Set valid Twilio credentials in Settings → Secrets to send OTP codes straight to phone numbers.',
      code: 'SMS_NOT_CONFIGURED',
      smsStatus: twilio.configured ? 'invalid_config' : 'unconfigured',
    });
    return;
  }

  otpChallenges.set(challengeId, {
    challengeId,
    phoneE164,
    deliveryMode,
    codeHash,
    saltHex,
    expiresAt: now + expiresInSec * 1000,
    attempts: 0,
    pendingProfile: {
      displayName,
      phoneNumber: phoneNumber || phoneE164,
      countryCode,
      dialCode,
      region,
      language,
      about,
      avatarUrl,
      accountMode,
    },
  });
  phoneCooldowns.set(phoneE164, now);

  if (deliveryMode === 'sms' || deliveryMode === 'twilio_verify') {
    res.json({
      sent: true,
      challengeId,
      expiresInSec,
      cooldownSec: 20,
      deliveryMode: 'sms',
      smsProvider: deliveryMode,
      isRegisteredNumber,
      maskedPhone: maskE164(phoneE164),
    });
  } else {
    res.json({
      sent: true,
      challengeId,
      expiresInSec,
      cooldownSec: 20,
      deliveryMode: 'preview',
      previewCode,
      isRegisteredNumber,
      maskedPhone: maskE164(phoneE164),
      ...(twilio.reason ? { fallbackReason: twilio.reason } : {}),
    });
  }
});

app.post('/api/otp/verify', async (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const challengeId = safeStr(body.challengeId, 128);
  const otp = safeStr(body.otp, 12).replace(/\D/g, '');

  if (!challengeId || otp.length !== 6) {
    res.status(400).json({ error: 'Enter the 6-digit verification code.' });
    return;
  }

  const challenge = otpChallenges.get(challengeId);
  if (!challenge) {
    res.status(400).json({ error: 'Verification code expired or already used. Request a new OTP.' });
    return;
  }

  if (challenge.expiresAt < Date.now()) {
    otpChallenges.delete(challengeId);
    res.status(400).json({ error: 'Verification code has expired. Request a new OTP.' });
    return;
  }

  if (challenge.attempts >= 5) {
    otpChallenges.delete(challengeId);
    res.status(429).json({ error: 'Too many invalid attempts. Please request a new OTP.' });
    return;
  }

  let ok = false;
  if (challenge.deliveryMode === 'twilio_verify') {
    const check = await checkTwilioVerifyOtp(challenge.phoneE164, otp);
    if (check.error) {
      if (check.status === 400) otpChallenges.delete(challengeId);
      res.status(check.status).json({ error: check.error });
      return;
    }
    ok = check.ok;
  } else {
    ok = verifyOtpHash(otp, challenge.saltHex, challenge.codeHash);
  }

  if (!ok) {
    challenge.attempts += 1;
    const remaining = Math.max(0, 5 - challenge.attempts);
    res.status(401).json({
      error:
        remaining > 0
          ? `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
          : 'Too many incorrect attempts. Request a new OTP.',
    });
    if (remaining === 0) otpChallenges.delete(challengeId);
    return;
  }

  // Single-use OTP consumed
  otpChallenges.delete(challengeId);

  const uid = derivePhoneUid(challenge.phoneE164, SESSION_SECRET);
  const nowIso = new Date().toISOString();
  const existing = usersByUid.get(uid);
  const saved: StoredUser = {
    uid,
    displayName: challenge.pendingProfile.displayName,
    username: existing?.username,
    phoneNumber: challenge.pendingProfile.phoneNumber,
    phoneE164: challenge.phoneE164,
    countryCode: challenge.pendingProfile.countryCode,
    dialCode: challenge.pendingProfile.dialCode,
    region: challenge.pendingProfile.region,
    language: challenge.pendingProfile.language,
    about: challenge.pendingProfile.about,
    avatarUrl: challenge.pendingProfile.avatarUrl,
    accountMode: challenge.pendingProfile.accountMode || existing?.accountMode || 'personal',
    privacyAcceptedAt: existing?.privacyAcceptedAt || nowIso,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
  };
  usersByUid.set(uid, saved);
  uidByPhoneE164.set(saved.phoneE164, uid);

  const token = signSessionToken({ uid, phoneE164: saved.phoneE164 }, SESSION_SECRET);

  res.json({
    verified: true,
    token,
    user: {
      uid: saved.uid,
      displayName: saved.displayName,
      username: saved.username,
      phoneNumber: saved.phoneNumber,
      phoneE164: saved.phoneE164,
      countryCode: saved.countryCode,
      dialCode: saved.dialCode,
      region: saved.region,
      language: saved.language,
      about: saved.about,
      avatarUrl: saved.avatarUrl,
      accountMode: saved.accountMode,
      isOnline: true,
      privacyAcceptedAt: saved.privacyAcceptedAt,
      createdAt: saved.createdAt,
      updatedAt: saved.updatedAt,
    },
  });
});

// ---- Real-Time Authenticated SSE Stream (Bearer header via fetch reader) ----
app.get('/api/events', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let set = sseClients.get(uid);
  if (!set) {
    set = new Set();
    sseClients.set(uid, set);
  }
  const wasOnline = set.size > 0;
  set.add(res);
  res.write(`event: connected\ndata: ${JSON.stringify({ uid })}\n\n`);
  if (!wasOnline) broadcastPresence(uid, true);

  const ping = setInterval(() => {
    try {
      res.write(`: ping\n\n`);
    } catch {
      clearInterval(ping);
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(ping);
    const group = sseClients.get(uid);
    if (group) {
      group.delete(res);
      if (group.size === 0) {
        sseClients.delete(uid);
        broadcastPresence(uid, false);
      }
    }
  });
});

// ---- User Profile & Phone Directory ----
app.post('/api/users/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const user = usersByUid.get(uid);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  user.displayName = safeStr(body.displayName, 80) || user.displayName;
  user.about = safeStr(body.about, 160);
  user.language = safeStr(body.language, 16) || user.language;
  user.countryCode = safeStr(body.countryCode, 4) || user.countryCode;
  user.dialCode = safeStr(body.dialCode, 8) || user.dialCode;
  user.region = safeStr(body.region, 64) || user.region;
  const nextAvatar = safeAvatarUrl(body.avatarUrl);
  if (nextAvatar || body.avatarUrl === '') user.avatarUrl = nextAvatar;
  const rawUser = safeStr(body.username, 32).replace(/^@/, '').toLowerCase();
  if (rawUser && /^[a-z][a-z0-9_]{3,23}$/.test(rawUser)) {
    user.username = rawUser;
  }
  const mode = safeStr(body.accountMode, 24);
  if (mode === 'personal' || mode === 'business' || mode === 'parent_managed') {
    user.accountMode = mode;
  }
  user.updatedAt = new Date().toISOString();
  res.json({ user: { ...user, isOnline: true } });
});

app.get('/api/directory', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const contacts = Array.from(usersByUid.values())
    .filter((u) => u.uid !== uid)
    .map(toDirectoryEntry);
  res.json({ contacts });
});

app.get('/api/lookup', requireAuth, (req: AuthedRequest, res: Response) => {
  const phoneE164 = safeStr(req.query.phoneE164, 24);
  if (!isValidE164(phoneE164)) {
    res.status(400).json({ error: 'Provide a valid phone number in E.164 format.' });
    return;
  }
  const targetUid = uidByPhoneE164.get(phoneE164);
  if (!targetUid || targetUid === req.session!.uid) {
    res.json({ found: false });
    return;
  }
  const target = usersByUid.get(targetUid);
  if (!target) {
    res.json({ found: false });
    return;
  }
  res.json({ found: true, contact: toDirectoryEntry(target) });
});

app.get('/api/lookup-username', requireAuth, (req: AuthedRequest, res: Response) => {
  const handle = safeStr(req.query.username, 32).replace(/^@/, '').toLowerCase();
  if (!/^[a-z][a-z0-9_]{3,23}$/.test(handle)) {
    res.status(400).json({ error: 'Enter a valid username.' });
    return;
  }
  const target = Array.from(usersByUid.values()).find(
    (u) => u.username === handle && u.uid !== req.session!.uid,
  );
  if (!target) {
    res.json({ found: false });
    return;
  }
  res.json({ found: true, contact: toDirectoryEntry(target) });
});

// ---- Conversations & Real-Time Messages ----
app.get('/api/conversations', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const list = Array.from(conversations.values())
    .filter((c) => c.participantIds.includes(uid))
    .sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
  res.json({ conversations: list });
});

app.post('/api/conversations', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const me = usersByUid.get(uid);
  if (!me) {
    res.status(404).json({ error: 'Sender profile not found.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  if (body.kind === 'group') {
    const groupName = safeStr(body.groupName, 80);
    if (!groupName) {
      res.status(400).json({ error: 'Group name is required.' });
      return;
    }
    const rawMembers = Array.isArray(body.memberIds) ? body.memberIds : [];
    const memberSet = new Set<string>([uid]);
    const names: Record<string, string> = { [uid]: me.displayName };
    const avatars: Record<string, string> = { [uid]: me.avatarUrl };
    const phones: Record<string, string> = { [uid]: maskE164(me.phoneE164) };
    for (const m of rawMembers.slice(0, 1023)) {
      const mUid = safeStr(m, 128);
      if (!mUid) continue;
      memberSet.add(mUid);
      const u = usersByUid.get(mUid);
      if (u) {
        names[mUid] = u.displayName;
        avatars[mUid] = u.avatarUrl;
        phones[mUid] = maskE164(u.phoneE164);
      }
    }
    const convId = `grp_${crypto.randomBytes(8).toString('hex')}`;
    const conv: StoredConversation = {
      id: convId,
      kind: 'group',
      groupName,
      groupDescription: safeStr(body.groupDescription, 200),
      maxMembers: 1024,
      participantIds: Array.from(memberSet),
      participantNames: names,
      participantAvatars: avatars,
      participantPhones: phones,
      lastMessage: `${me.displayName} created "${groupName}"`,
      lastMessageSenderId: uid,
      lastMessageType: 'system',
      lastMessageAtMs: Date.now(),
    };
    conversations.set(convId, conv);
    messagesByConv.set(convId, []);
    for (const pid of conv.participantIds) {
      if (pid !== uid) sendSseEvent(pid, 'conversation.updated', conv);
    }
    res.json({ conversation: conv });
    return;
  }

  let peerUid = safeStr(body.peerUid, 128);
  const peerPhoneE164 = safeStr(body.peerPhoneE164, 24);
  if (!peerUid && isValidE164(peerPhoneE164)) {
    peerUid = uidByPhoneE164.get(peerPhoneE164) || '';
  }
  const peer = usersByUid.get(peerUid);
  if (!peer || peer.uid === uid) {
    res.status(404).json({ error: 'No registered AM CHATS user found for that phone number.' });
    return;
  }

  const convId = deterministicConvId(uid, peer.uid);
  let conv = conversations.get(convId);
  if (!conv) {
    const ids: [string, string] = uid < peer.uid ? [uid, peer.uid] : [peer.uid, uid];
    conv = {
      id: convId,
      kind: 'direct',
      participantIds: ids,
      participantNames: { [uid]: me.displayName, [peer.uid]: peer.displayName },
      participantAvatars: { [uid]: me.avatarUrl, [peer.uid]: peer.avatarUrl },
      participantPhones: { [uid]: maskE164(me.phoneE164), [peer.uid]: maskE164(peer.phoneE164) },
      lastMessage: 'Start a conversation',
      lastMessageSenderId: uid,
      lastMessageType: 'system',
      lastMessageAtMs: Date.now(),
    };
    conversations.set(convId, conv);
    messagesByConv.set(convId, []);
    sendSseEvent(peer.uid, 'conversation.updated', conv);
  }
  res.json({ conversation: conv });
});

app.get('/api/conversations/:id/messages', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const conv = conversations.get(req.params.id);
  if (!conv || !conv.participantIds.includes(uid)) {
    res.status(403).json({ error: 'Conversation not accessible.' });
    return;
  }
  res.json({ messages: messagesByConv.get(conv.id) || [] });
});

app.post('/api/conversations/:id/messages', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const conv = conversations.get(req.params.id);
  if (!conv || !conv.participantIds.includes(uid)) {
    res.status(403).json({ error: 'Conversation not accessible.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  const text = safeStr(body.text, 4000);
  const typeRaw = safeStr(body.type, 16);
  const allowedTypes = new Set(['text', 'image', 'video', 'document', 'audio', 'call_log', 'system']);
  const type = (allowedTypes.has(typeRaw) ? typeRaw : 'text') as StoredMessage['type'];
  if (!text) {
    res.status(400).json({ error: 'Message text is required.' });
    return;
  }

  const senderUser = usersByUid.get(uid);
  const msg: StoredMessage = {
    id: `msg_${crypto.randomBytes(8).toString('hex')}`,
    conversationId: conv.id,
    senderId: uid,
    senderName: senderUser?.displayName,
    text,
    type,
    fileName: safeStr(body.fileName, 160) || undefined,
    fileSizeBytes: typeof body.fileSizeBytes === 'number' ? Math.max(0, Math.min(500_000_000, body.fileSizeBytes)) : undefined,
    durationSec: typeof body.durationSec === 'number' ? Math.max(0, Math.min(86400, body.durationSec)) : undefined,
    status: 'delivered',
    replyToId: safeStr(body.replyToId, 128) || undefined,
    replyToText: safeStr(body.replyToText, 300) || undefined,
    createdAtMs: Date.now(),
  };

  const list = messagesByConv.get(conv.id) || [];
  list.push(msg);
  if (list.length > 250) list.splice(0, list.length - 250);
  messagesByConv.set(conv.id, list);

  conv.lastMessage = text.slice(0, 500);
  conv.lastMessageSenderId = uid;
  conv.lastMessageType = type;
  conv.lastMessageAtMs = msg.createdAtMs;

  for (const pid of conv.participantIds) {
    sendSseEvent(pid, 'message.new', { conversationId: conv.id, message: msg, conversation: conv });
  }
  res.json({ message: msg, conversation: conv });
});

app.patch('/api/conversations/:id/messages/:msgId', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const conv = conversations.get(req.params.id);
  if (!conv || !conv.participantIds.includes(uid)) {
    res.status(403).json({ error: 'Conversation not accessible.' });
    return;
  }
  const reaction = safeStr((req.body as Record<string, unknown>).reaction, 16);
  const list = messagesByConv.get(conv.id) || [];
  const target = list.find((m) => m.id === req.params.msgId);
  if (!target) {
    res.status(404).json({ error: 'Message not found.' });
    return;
  }
  target.reaction = reaction;
  for (const pid of conv.participantIds) {
    sendSseEvent(pid, 'message.reaction', { conversationId: conv.id, messageId: target.id, reaction });
  }
  res.json({ ok: true });
});

// ---- Real Peer-to-Peer WebRTC Phone & Video Call Signaling ----
app.get('/api/calls', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const list = Array.from(callsById.values())
    .filter((c) => c.participantIds.includes(uid))
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, 50);
  res.json({ calls: list });
});

app.post('/api/calls', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const caller = usersByUid.get(uid);
  if (!caller) {
    res.status(404).json({ error: 'Caller account not found.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  let calleeUid = safeStr(body.calleeId, 128);
  const calleePhoneE164 = safeStr(body.calleePhoneE164, 24);
  if (!calleeUid && isValidE164(calleePhoneE164)) {
    calleeUid = uidByPhoneE164.get(calleePhoneE164) || '';
  }
  if (!calleeUid) {
    res.status(404).json({ error: 'That phone number is not registered on AM CHATS yet.' });
    return;
  }
  if (calleeUid === uid) {
    res.status(400).json({ error: 'You cannot call your own phone number.' });
    return;
  }
  const callee = usersByUid.get(calleeUid);
  if (!callee) {
    res.status(404).json({ error: 'Recipient not found on AM CHATS.' });
    return;
  }

  const callType: 'audio' | 'video' = body.type === 'video' ? 'video' : 'audio';
  const rawOffer = body.offer as { type?: string; sdp?: string } | undefined;
  const validOffer =
    rawOffer && (rawOffer.type === 'offer' || rawOffer.type === 'answer') && typeof rawOffer.sdp === 'string' && rawOffer.sdp.length < 65536
      ? { type: rawOffer.type as 'offer' | 'answer', sdp: rawOffer.sdp }
      : undefined;

  const call: StoredCall = {
    id: `call_${crypto.randomBytes(10).toString('hex')}`,
    callerId: uid,
    calleeId: callee.uid,
    participantIds: [uid, callee.uid],
    callerName: caller.displayName,
    callerAvatar: caller.avatarUrl,
    calleeName: callee.displayName,
    calleeAvatar: callee.avatarUrl,
    calleePhoneMasked: maskE164(callee.phoneE164),
    type: callType,
    status: 'ringing',
    offer: validOffer,
    durationSec: 0,
    createdAtMs: Date.now(),
  };
  callsById.set(call.id, call);

  sendSseEvent(callee.uid, 'call.incoming', call);
  res.json({ call, calleeOnline: isUserOnline(callee.uid) });
});

app.post('/api/calls/:id/answer', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const call = callsById.get(req.params.id);
  if (!call || call.calleeId !== uid) {
    res.status(403).json({ error: 'Only the callee can answer this call.' });
    return;
  }
  const rawAnswer = (req.body as Record<string, unknown>).answer as { type?: string; sdp?: string } | undefined;
  if (!rawAnswer || rawAnswer.type !== 'answer' || typeof rawAnswer.sdp !== 'string' || rawAnswer.sdp.length >= 65536) {
    res.status(400).json({ error: 'Invalid WebRTC answer.' });
    return;
  }
  call.answer = { type: 'answer', sdp: rawAnswer.sdp };
  call.status = 'active';
  sendSseEvent(call.callerId, 'call.answered', { callId: call.id, answer: call.answer, status: 'active' });
  res.json({ ok: true, call });
});

app.post('/api/calls/:id/ice', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const call = callsById.get(req.params.id);
  if (!call || !call.participantIds.includes(uid)) {
    res.status(403).json({ error: 'Call not accessible.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  const candidate = safeStr(body.candidate, 2048);
  if (!candidate) {
    res.status(400).json({ error: 'ICE candidate required.' });
    return;
  }
  const targetUid = call.callerId === uid ? call.calleeId : call.callerId;
  sendSseEvent(targetUid, 'call.ice', {
    callId: call.id,
    candidate,
    sdpMid: typeof body.sdpMid === 'string' ? body.sdpMid.slice(0, 64) : null,
    sdpMLineIndex: typeof body.sdpMLineIndex === 'number' ? body.sdpMLineIndex : null,
  });
  res.json({ ok: true });
});

app.post('/api/calls/:id/end', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const call = callsById.get(req.params.id);
  if (!call || !call.participantIds.includes(uid)) {
    res.status(403).json({ error: 'Call not accessible.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  const rawStatus = safeStr(body.status, 16);
  const status: StoredCall['status'] =
    rawStatus === 'declined' || rawStatus === 'missed' ? rawStatus : 'ended';
  call.status = status;
  if (typeof body.durationSec === 'number') {
    call.durationSec = Math.max(0, Math.min(86400, Math.floor(body.durationSec)));
  }
  for (const pid of call.participantIds) {
    sendSseEvent(pid, 'call.ended', { callId: call.id, status: call.status, durationSec: call.durationSec, call });
  }
  res.json({ ok: true, call });
});

// ---- Status Updates ----
app.get('/api/statuses', requireAuth, (_req: AuthedRequest, res: Response) => {
  res.json({ statuses: statusesList.slice(0, 30) });
});

app.post('/api/statuses', requireAuth, (req: AuthedRequest, res: Response) => {
  const uid = req.session!.uid;
  const user = usersByUid.get(uid);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  const body = req.body as Record<string, unknown>;
  const caption = safeStr(body.caption, 300);
  if (!caption) {
    res.status(400).json({ error: 'Status caption cannot be empty.' });
    return;
  }
  const bgColor = safeStr(body.bgColor, 32) || '#005C4B';
  const story: StoredStatus = {
    id: `st_${crypto.randomBytes(8).toString('hex')}`,
    ownerId: uid,
    ownerName: user.displayName,
    ownerAvatar: user.avatarUrl,
    caption,
    bgColor,
    createdAtMs: Date.now(),
  };
  statusesList.unshift(story);
  if (statusesList.length > 60) statusesList.length = 60;
  for (const peerUid of sseClients.keys()) {
    sendSseEvent(peerUid, 'status.new', story);
  }
  res.json({ status: story });
});

// ---- AM CHATS Personal AI ----
app.post('/api/ai/chat', async (req: Request, res: Response) => {
  const body = req.body as {
    message?: unknown;
    history?: unknown;
    language?: unknown;
    region?: unknown;
    userName?: unknown;
    stream?: unknown;
  };

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    res.status(400).json({ error: 'Message cannot be empty.' });
    return;
  }
  if (message.length > 4000) {
    res.status(400).json({ error: 'Message exceeds 4,000 characters.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'AM CHATS AI is not configured yet. Please check the API key in Settings > Secrets.',
    });
    return;
  }

  const language = typeof body.language === 'string' ? body.language.slice(0, 16) : 'en';
  const region = typeof body.region === 'string' ? body.region.slice(0, 64) : 'Global';
  const userName = typeof body.userName === 'string' ? body.userName.slice(0, 80) : '';
  const wantStream = body.stream !== false;

  const rawHistory = Array.isArray(body.history) ? body.history : [];
  const history: ChatTurn[] = rawHistory
    .filter(
      (item): item is ChatTurn =>
        !!item &&
        typeof item === 'object' &&
        ((item as ChatTurn).role === 'user' || (item as ChatTurn).role === 'assistant') &&
        typeof (item as ChatTurn).text === 'string' &&
        (item as ChatTurn).text.trim().length > 0,
    )
    .slice(-16)
    .map((item) => ({ role: item.role, text: item.text.slice(0, 4000) }));

  const systemInstruction = buildSystemInstruction(language, region, userName);

  const inputPayload =
    history.length > 0
      ? [
          ...history.map((turn) =>
            turn.role === 'user'
              ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: turn.text }] }
              : { type: 'model_output' as const, content: [{ type: 'text' as const, text: turn.text }] },
          ),
          { type: 'user_input' as const, content: [{ type: 'text' as const, text: message }] },
        ]
      : message;

  try {
    if (!wantStream) {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: inputPayload,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });
      res.json({ reply: interaction.output_text || '' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const stream = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputPayload,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'minimal' },
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
      }
    }
    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : 'Unable to reach AM CHATS AI right now.';
    console.error('[AM CHATS AI Error]:', errMsg);

    const statusCode = /429|RESOURCE_EXHAUSTED/i.test(errMsg)
      ? 429
      : /403|PERMISSION_DENIED|API_KEY_INVALID/i.test(errMsg)
        ? 403
        : 500;

    const friendly =
      statusCode === 429
        ? 'AM CHATS AI reached its rate limit. Please wait a moment and try again.'
        : statusCode === 403
          ? 'Please verify the GEMINI_API_KEY in Settings > Secrets.'
          : 'AM CHATS AI could not complete that request. Please try again.';

    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: friendly })}\n\n`);
      res.end();
    } else {
      res.status(statusCode).json({ error: friendly });
    }
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AM CHATS server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AM CHATS server:', err);
  process.exit(1);
});
